"""Durable, project-scoped jobs. Only the worker decodes media files."""
import json
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import Engine, text

from .studio import database, row_for

# Two-key PostgreSQL advisory lock, scoped to the schema (including test schemas).
LOCK_CLASS = 71031
LOCK_KEY = f"{LOCK_CLASS}, current_schema()::regnamespace::oid::int"
ONLINE = text(f"""
    SELECT EXISTS (
        SELECT 1 FROM pg_locks WHERE locktype='advisory' AND granted
        AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
        AND classid={LOCK_CLASS} AND objid=current_schema()::regnamespace::oid AND objsubid=2
    )
""")

Key = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_key: Key


class ClipCheck(Submission):
    project_id: UUID
    scene_id: UUID
    asset_id: UUID
    kind: Literal["probe"] = "probe"


# The job keeps a snapshot. The live join is only for linking back to the right scene.
VIEW = """
    SELECT j.*, p.title AS project_title, p.deleted_at IS NOT NULL AS trashed,
           s.position AS scene_position, s.asset_id AS current_asset_id,
           e.id AS export_id, e.asset_id AS output_asset_id
    FROM generation_jobs j JOIN projects p ON p.id=j.project_id
    LEFT JOIN scenes s ON s.project_id=j.project_id AND s.id=j.scene_id
    LEFT JOIN exports e ON e.job_id=j.id
"""


def get_job(conn, jid):
    job = conn.execute(text(VIEW + " WHERE j.id=:id"), {"id": jid}).mappings().first()
    if job is None:
        raise HTTPException(404, "Không tìm thấy tác vụ.")
    return dict(job)


def insert_export(conn, pid, key, snapshot, parent=None):
    # The caller holds the project lock. Protect every input even after scene removal.
    if conn.scalar(text("""
        SELECT 1 FROM generation_jobs WHERE project_id=:pid
            AND kind='export' AND status IN ('queued','running')
    """), {"pid": pid}):
        raise HTTPException(409, "Phim này đang chờ xuất hoặc đang ghép. Xem tiến độ trong Tác vụ.")
    jid = uuid4()
    conn.execute(text("""
        INSERT INTO generation_jobs (id,project_id,kind,request_key,input_json,retry_of)
        VALUES (:id,:pid,'export',:key,CAST(:snapshot AS jsonb),:parent)
    """), dict(id=jid, pid=pid, key=key, parent=parent, snapshot=json.dumps(snapshot, default=str)))
    conn.execute(text("""
        INSERT INTO export_inputs (job_id,position,asset_id) VALUES (:job,:pos,:aid)
    """), [dict(job=jid, pos=i, aid=scene["asset_id"]) for i, scene in enumerate(snapshot["scenes"])])
    return get_job(conn, jid)


def enqueue(conn, data: ClipCheck, retry=None):
    # Serialize even two simultaneous requests for an empty queue. Never reuse a
    # key for different input, even if its original scene has since been edited.
    project = row_for(conn, data.project_id, lock=True)
    keys = data.model_dump()
    previous = conn.execute(text("""
        SELECT * FROM generation_jobs WHERE project_id=:project_id AND request_key=:request_key
    """), keys).mappings().first()
    parent = retry["id"] if retry else None
    if previous:
        if previous["retry_of"] != parent or any(previous[k] != keys[k] for k in ("kind","scene_id","asset_id")):
            raise HTTPException(409, "Mã yêu cầu đã được dùng cho một thao tác khác.")
        return get_job(conn, previous["id"])
    if project["deleted_at"]:
        raise HTTPException(409, "Hãy khôi phục phim trước khi kiểm tra clip.")
    if retry:
        if (retry["kind"] != "probe" or retry["provider"] != "local" or retry["provider_task_id"]
                or retry["status"] not in ("failed", "cancelled")):
            raise HTTPException(409, "Tác vụ này không thể thử lại tự động.")
        snapshot = retry["input_json"]
    else:
        scene = conn.execute(text("""
            SELECT s.asset_id, s.title AS scene_title, s.position+1 AS scene_number,
                   s.duration AS scene_seconds, a.name, a.kind, a.mime, a.size_bytes
            FROM scenes s LEFT JOIN assets a ON a.id=s.asset_id
            WHERE s.project_id=:project_id AND s.id=:scene_id
        """), keys).mappings().first()
        if not scene:
            raise HTTPException(404, "Cảnh không thuộc dự án.")
        if scene["asset_id"] != data.asset_id:
            raise HTTPException(409, "Tư liệu của cảnh đã đổi. Tải lại dự án trước khi kiểm tra.")
        if scene["kind"] != "video":
            raise HTTPException(422, "Hãy gắn clip MP4 hoặc WebM vào cảnh.")
        snapshot = dict(scene, revision=project["revision"], project_title=project["title"])
    if conn.scalar(text("""
        SELECT 1 FROM generation_jobs
        WHERE project_id=:project_id AND scene_id=:scene_id AND asset_id=:asset_id
          AND kind=:kind AND status IN ('queued','running')
    """), keys):
        raise HTTPException(409, "Clip này đã có tác vụ đang chờ hoặc đang xử lý.")
    jid = uuid4()
    conn.execute(text("""
        INSERT INTO generation_jobs (id,project_id,scene_id,asset_id,kind,request_key,input_json,retry_of)
        VALUES (:id,:project_id,:scene_id,:asset_id,:kind,:request_key,CAST(:snapshot AS jsonb),:parent)
    """), dict(keys, id=jid, parent=parent, snapshot=json.dumps(snapshot, default=str)))
    return get_job(conn, jid)


def jobs_router(engine: Engine | None):
    router = APIRouter(prefix="/api/v1/jobs", tags=["Tác vụ"])

    @router.post("", status_code=202)
    def submit(data: ClipCheck):
        with database(engine) as conn:
            return enqueue(conn, data)

    @router.get("")
    def jobs(project_id: UUID | None = None):
        where = " WHERE j.project_id=:pid" if project_id else ""
        with database(engine) as conn:
            rows = conn.execute(text(VIEW + where + " ORDER BY j.created_at DESC,j.id DESC"),
                                {"pid": project_id}).mappings().all()
            return {"worker_online": conn.scalar(ONLINE), "items": rows}

    @router.get("/{job_id}")
    def detail(job_id: UUID):
        with database(engine) as conn:
            return get_job(conn, job_id)

    @router.post("/{job_id}/cancel")
    def cancel(job_id: UUID):
        with database(engine) as conn:
            conn.execute(text("""
                UPDATE generation_jobs SET status='cancelled',finished_at=now()
                WHERE id=:id AND status='queued' AND provider='local' AND provider_task_id IS NULL
            """), {"id": job_id})
            job = get_job(conn, job_id)
            if job["status"] != "cancelled":
                raise HTTPException(409, "Chỉ có thể hủy tác vụ đang chờ.")
            return job

    @router.post("/{job_id}/retry", status_code=202)
    def retry(job_id: UUID, data: Submission):
        with database(engine) as conn:
            source = get_job(conn, job_id)
            if source["kind"] == "export":
                pid = source["project_id"]
                project = row_for(conn, pid, lock=True)
                if (project["deleted_at"] or source["provider"] != "local" or source["provider_task_id"]
                        or source["status"] not in ("failed", "cancelled")):
                    raise HTTPException(409, "Không thể thử lại bản xuất này.")
                previous = conn.execute(text("""
                    SELECT id,retry_of FROM generation_jobs WHERE project_id=:pid AND request_key=:key
                """), dict(pid=pid, key=data.request_key)).first()
                if previous:
                    if previous.retry_of != job_id:
                        raise HTTPException(409, "Mã yêu cầu đã dùng cho một thao tác khác.")
                    return get_job(conn, previous.id)
                return insert_export(conn, pid, data.request_key, source["input_json"], job_id)
            return enqueue(conn, ClipCheck(project_id=source["project_id"], scene_id=source["scene_id"],
                                           asset_id=source["asset_id"], request_key=data.request_key), source)

    return router
