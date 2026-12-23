"""PostgreSQL operations for a single-user local studio."""
import json
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import Engine, text

from .db import database
from .storyboard import Model


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Preferences(Strict):
    model: Model | Literal["manual"] = "manual"
    ratio: Literal["16:9", "9:16", "1:1"] = "16:9"
    style: str = Field(default="Điện ảnh", min_length=1, max_length=40)
    seconds: int = Field(default=15, ge=3, le=60)


class Character(Strict):
    id: UUID
    name: str = Field(min_length=1, max_length=80)
    role: str = Field(max_length=80)
    description: str = Field(max_length=1500)
    portrait: UUID | None = None


class Scene(Strict):
    id: UUID
    title: str = Field(max_length=90)
    text: str = Field(max_length=600)
    duration: int = Field(ge=1, le=60)
    camera: str = Field(max_length=120)
    asset_id: UUID | None = None
    locked: bool = False
    cast: list[UUID] = Field(default_factory=list, max_length=60)


class Message(Strict):
    who: Literal["user", "ai"]
    model: str = Field(max_length=60)
    text: str = Field(max_length=700)
    scene_id: UUID | None = None


class Project(Strict):
    id: UUID
    revision: int = Field(ge=0)
    title: str = Field(min_length=1, max_length=90)
    story: str = Field(min_length=1, max_length=4000)
    model: Model | Literal["manual"]
    ratio: Literal["16:9", "9:16", "1:1"]
    style: str = Field(min_length=1, max_length=40)
    favorite: bool = False
    shots: list[Scene] = Field(min_length=1, max_length=24)
    characters: list[Character] = Field(default_factory=list, max_length=60)
    messages: list[Message] = Field(default_factory=list, max_length=1000)

    @model_validator(mode="after")
    def references(self):
        people = {c.id for c in self.characters}
        if not self.title.strip() or not self.story.strip():
            raise ValueError("Cần tên phim và cốt truyện.")
        if len(people) != len(self.characters) or len({s.id for s in self.shots}) != len(self.shots):
            raise ValueError("Trùng mã cảnh hoặc nhân vật.")
        for scene in self.shots:
            if not set(scene.cast) <= people or len(set(scene.cast)) != len(scene.cast):
                raise ValueError("Nhân vật không thuộc dự án.")
        return self


def row_for(conn, pid, lock=False):
    sql = "SELECT * FROM projects WHERE id=:id" + (" FOR UPDATE" if lock else "")
    row = conn.execute(text(sql), {"id": pid}).mappings().first()
    if row is None:
        raise HTTPException(404, "Không tìm thấy dự án.")
    return dict(row)


def read_project(conn, pid):
    project = row_for(conn, pid)
    if project["deleted_at"]:
        raise HTTPException(409, "Dự án đã chuyển vào thùng rác.")
    def rows(query):
        return [dict(r) for r in conn.execute(text(query), {"id":pid}).mappings()]
    project["characters"] = rows("""
        SELECT id,name,role,description,portrait FROM characters
        WHERE project_id=:id ORDER BY position""")
    project["shots"] = rows("""
        SELECT id,title,text,camera,duration,asset_id,locked,
          ARRAY(SELECT character_id FROM scene_characters
                WHERE project_id=s.project_id AND scene_id=s.id ORDER BY character_id) AS cast
        FROM scenes s WHERE project_id=:id ORDER BY position""")
    project["messages"] = rows("""
        SELECT who,model,text,scene_id FROM messages WHERE project_id=:id ORDER BY position""")
    return project


def sync_children(conn, project: Project):
    """Reconcile by stable IDs. The transaction already owns the project row."""
    pid = project.id

    def batch(sql, rows):
        if rows:
            conn.execute(text(sql), rows)

    def ordered(items):
        return [
            dict(item.model_dump(exclude={"cast"}), pid=pid, pos=i)
            for i, item in enumerate(items)
        ]

    for table, items in (("characters", project.characters), ("scenes", project.shots)):
        conn.execute(text(f"""
            DELETE FROM {table}
            WHERE project_id=:pid AND NOT (id=ANY(CAST(:ids AS uuid[])))
        """), {"pid": pid, "ids": [item.id for item in items]})

    batch("""
        INSERT INTO characters AS c(project_id,id,position,name,role,description,portrait)
        VALUES (:pid,:id,:pos,:name,:role,:description,:portrait)
        ON CONFLICT (project_id,id) DO UPDATE SET
            position=excluded.position, name=excluded.name, role=excluded.role,
            description=excluded.description, portrait=excluded.portrait
        WHERE c IS DISTINCT FROM excluded
    """, ordered(project.characters))
    batch("""
        INSERT INTO scenes AS s(project_id,id,position,title,text,camera,duration,locked,asset_id)
        VALUES (:pid,:id,:pos,:title,:text,:camera,:duration,:locked,:asset_id)
        ON CONFLICT (project_id,id) DO UPDATE SET
            position=excluded.position, title=excluded.title, text=excluded.text,
            camera=excluded.camera, duration=excluded.duration, locked=excluded.locked,
            asset_id=excluded.asset_id
        WHERE s IS DISTINCT FROM excluded
    """, ordered(project.shots))

    current = set(conn.execute(text("""
        SELECT scene_id,character_id FROM scene_characters WHERE project_id=:pid
    """), {"pid": pid}).all())
    wanted = {(shot.id, cid) for shot in project.shots for cid in shot.cast}

    def bindings(pairs):
        return [{"pid": pid, "sid": sid, "cid": cid} for sid, cid in pairs]

    batch("""
        DELETE FROM scene_characters
        WHERE project_id=:pid AND scene_id=:sid AND character_id=:cid
    """, bindings(current - wanted))
    batch("""
        INSERT INTO scene_characters(project_id,scene_id,character_id) VALUES (:pid,:sid,:cid)
    """, bindings(wanted - current))

    conn.execute(text("""
        DELETE FROM messages WHERE project_id=:pid AND position>=:length
    """), {"pid": pid, "length": len(project.messages)})
    recorded = {
        row["pos"]: dict(row) for row in conn.execute(text("""
            SELECT project_id AS pid,position AS pos,who,model,text,scene_id
            FROM messages WHERE project_id=:pid
        """), {"pid": pid}).mappings()
    }
    changes = [row for row in ordered(project.messages) if row != recorded.get(row["pos"])]
    batch("""
        INSERT INTO conversations(project_id,scene_id) VALUES (:pid,:sid)
        ON CONFLICT (project_id,scene_id) DO NOTHING
    """, [dict(pid=pid, sid=sid) for sid in {r["scene_id"] for r in changes}])
    batch("""
        INSERT INTO messages(project_id,position,who,model,text,scene_id,conversation_id)
        SELECT :pid,:pos,:who,:model,:text,c.scene_id,c.id FROM conversations c
        WHERE c.project_id=:pid AND c.scene_id IS NOT DISTINCT FROM CAST(:scene_id AS uuid)
        ON CONFLICT (project_id,position) DO UPDATE SET
            who=excluded.who, model=excluded.model, text=excluded.text, scene_id=excluded.scene_id,
            conversation_id=excluded.conversation_id
    """, changes)


def remember_media(conn, pid: UUID, copy_from: UUID | None):
    if copy_from:
        # Copy the history of active scenes only. The actual files are shared.
        conn.execute(text("""
            INSERT INTO scene_versions (project_id,scene_id,version,asset_id,created_at)
            SELECT :pid,v.scene_id,v.version,v.asset_id,v.created_at
            FROM scene_versions v
            JOIN scenes s ON s.project_id=:pid AND s.id=v.scene_id
            WHERE v.project_id=:source
        """), {"pid": pid, "source": copy_from})

    # The project lock serializes version numbers and optimistic revision checks.
    # Assigning a known asset again just changes the active selection.
    conn.execute(text("""
        INSERT INTO scene_versions (project_id,scene_id,version,asset_id)
        SELECT s.project_id,s.id,1 + COALESCE((
            SELECT max(v.version) FROM scene_versions v
            WHERE v.project_id=s.project_id AND v.scene_id=s.id
        ),0),s.asset_id
        FROM scenes s
        WHERE s.project_id=:pid AND s.asset_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM scene_versions v
            WHERE v.project_id=s.project_id AND v.scene_id=s.id AND v.asset_id=s.asset_id
        )
    """), {"pid": pid})


def snapshot(conn, project: Project, reason: str):
    """Keep legacy revisions readable. Only the current revision can be completed."""
    conn.execute(text("""
        INSERT INTO script_versions(project_id,revision,story,shots,reason)
        VALUES (:pid,:revision,:story,CAST(:shots AS jsonb),:reason)
        ON CONFLICT (project_id,revision) DO UPDATE
            SET shots=excluded.shots,reason=excluded.reason
        WHERE script_versions.shots IS NULL OR excluded.reason='checkpoint'
    """), dict(pid=project.id, revision=project.revision, story=project.story,
               shots=json.dumps(project.model_dump(mode="json")["shots"]), reason=reason))


def store(conn, project: Project, creating: bool, copy_from: UUID | None = None, *, reason=None):
    pid = project.id
    base = project.model_dump(exclude={"characters","shots","messages"})
    changed = True
    if creating:
        if project.revision != 0:
            raise HTTPException(409, "Dự án mới cần phiên bản 0.")
        conn.execute(text("""
            INSERT INTO projects (id,title,story,model,style,ratio,favorite)
            VALUES (:id,:title,:story,:model,:style,:ratio,:favorite)"""), base)
    else:
        previous = row_for(conn, pid, lock=True)
        if previous["deleted_at"] or project.revision != previous["revision"]:
            raise HTTPException(409, "Phim đã thay đổi ở tab khác. Sao chép phần sửa trước khi tải lại.")
        incoming = {s.id: s for s in project.shots}
        for original in conn.execute(text("""
            SELECT id,title,text,camera,duration,asset_id,
              ARRAY(SELECT character_id FROM scene_characters
                    WHERE project_id=:pid AND scene_id=s.id ORDER BY character_id) AS cast
            FROM scenes s WHERE project_id=:pid AND locked
        """), {"pid": pid}).mappings():
            scene = incoming.get(original["id"])
            if (not scene or sorted(scene.cast) != original["cast"] or
                    any(getattr(scene, k) != v for k, v in original.items() if k != "cast")):
                raise HTTPException(409, "Mở khóa cảnh trước khi thay đổi hoặc xóa nội dung đã khóa.")
        changed = previous["story"] != project.story
        conn.execute(text("""
            UPDATE projects SET title=:title,story=:story,model=:model,style=:style,ratio=:ratio,
            favorite=:favorite,updated_at=now(),revision=revision+1 WHERE id=:id"""),base)

    portraits = {c.portrait for c in project.characters if c.portrait}
    sources = {s.asset_id for s in project.shots if s.asset_id}
    if portraits or sources:
        kinds = dict(conn.execute(text("SELECT id,kind FROM assets WHERE id=ANY(:ids) FOR KEY SHARE"),
                                  {"ids":list(portraits | sources)}).all())
        if (any(kinds.get(key) != "image" for key in portraits)
                or any(kinds.get(key) not in ("video","image") for key in sources)):
            raise HTTPException(422, "Tư liệu không tồn tại hoặc sai định dạng.")

    if changed or reason:
        snapshot(conn, project.model_copy(update={"revision": project.revision + 1}),
                 reason or ("initial" if creating else "story"))
    sync_children(conn, project)
    remember_media(conn, pid, copy_from)
    return {"id":pid,"revision":project.revision+1}


def studio_router(engine: Engine | None):
    router=APIRouter(prefix="/api/v1",tags=["Studio"])

    @router.get("/projects")
    def projects():
        with database(engine) as conn:
            return conn.execute(text("""
                SELECT p.id,p.title,p.favorite,p.style,p.updated_at,p.deleted_at,p.ratio,p.revision,
                count(s.id) AS count,coalesce(sum(s.duration),0) AS seconds,
                (array_agg(s.asset_id ORDER BY s.position) FILTER (WHERE s.asset_id IS NOT NULL))[1] AS cover
                FROM projects p LEFT JOIN scenes s ON s.project_id=p.id
                GROUP BY p.id ORDER BY p.updated_at DESC""")).mappings().all()

    @router.post("/projects",status_code=201)
    def create(project: Project):
        with database(engine) as conn:
            return store(conn,project,True)

    @router.get("/projects/{pid}")
    def get_project(pid: UUID):
        with database(engine) as conn:
            conn.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"))
            return read_project(conn,pid)

    @router.put("/projects/{pid}")
    def save_project(pid: UUID, project: Project):
        if pid != project.id:
            raise HTTPException(422,"Mã dự án không khớp.")
        with database(engine) as conn:
            return store(conn,project,False)

    @router.get("/projects/{pid}/scenes/{sid}/versions")
    def versions(pid: UUID, sid: UUID, revision: int | None = None):
        with database(engine) as conn:
            conn.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"))
            project = row_for(conn, pid)
            if project["deleted_at"]:
                raise HTTPException(409, "Dự án đã chuyển vào thùng rác.")
            if revision is not None and revision != project["revision"]:
                raise HTTPException(409, "Phim đã thay đổi ở tab khác. Tải lại dự án để xem bản mới.")
            keys = {"pid": pid, "sid": sid}
            if not conn.scalar(text("""
                SELECT 1 FROM scenes WHERE project_id=:pid AND id=:sid
            """), keys):
                raise HTTPException(404, "Không tìm thấy cảnh trong dự án.")
            return conn.execute(text("""
                SELECT v.version,v.created_at,v.asset_id,a.name,a.kind,a.mime,a.size_bytes
                FROM scene_versions v JOIN assets a ON a.id=v.asset_id
                WHERE v.project_id=:pid AND v.scene_id=:sid ORDER BY v.version DESC
            """), keys).mappings().all()

    @router.post("/projects/{pid}/copy", status_code=201)
    def copy_project(pid: UUID, revision: int):
        with database(engine) as conn:
            if row_for(conn, pid, lock=True)["revision"] != revision:
                raise HTTPException(409, "Phim đã thay đổi. Hãy tải lại danh sách.")
            original = read_project(conn, pid)
            data = {key: original[key] for key in Project.model_fields}
            data.update(id=uuid4(), revision=0, favorite=False,
                        title=original["title"][:78] + " (bản sao)")
            return store(conn, Project.model_validate(data), creating=True, copy_from=pid)

    @router.post("/projects/{pid}/{action}")
    def change(pid:UUID, action:Literal["trash","restore","favorite"], revision:int):
        with database(engine) as conn:
            previous=row_for(conn,pid,True)
            if revision!=previous["revision"]:
                raise HTTPException(409,"Dự án đã thay đổi. Hãy tải lại danh sách.")
            field={"trash":"deleted_at=now()","restore":"deleted_at=NULL",
                   "favorite":"favorite=NOT favorite"}[action]
            conn.execute(text(f"UPDATE projects SET {field},updated_at=now(),revision=revision+1 WHERE id=:id"),
                         {"id":pid})
            return {"revision":revision+1}

    @router.get("/projects/{pid}/history")
    def history(pid:UUID):
        with database(engine) as conn:
            return conn.execute(text("""
                SELECT story,revision,created_at,shots,reason FROM script_versions
                WHERE project_id=:pid ORDER BY revision DESC"""),{"pid":pid}).mappings().all()

    @router.get("/settings",response_model=Preferences)
    def preferences():
        with database(engine) as conn:
            row=conn.execute(text("SELECT model,ratio,style,seconds FROM studio_settings")).mappings().first()
            return row or Preferences()

    @router.put("/settings",response_model=Preferences)
    def update_preferences(opts:Preferences):
        with database(engine) as conn:
            conn.execute(text("""
              INSERT INTO studio_settings (model,ratio,style,seconds) VALUES (:model,:ratio,:style,:seconds)
              ON CONFLICT (id) DO UPDATE SET model=:model,ratio=:ratio,style=:style,seconds=:seconds
            """),opts.model_dump())
        return opts

    return router
