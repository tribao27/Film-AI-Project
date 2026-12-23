"""Inspect the saved timeline and submit an immutable MP4 edit to the local worker."""
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import Engine, text

from .jobs import ONLINE, VIEW, ClipCheck, Key, enqueue, get_job, insert_export
from .studio import Strict, database, row_for


class Timeline(Strict):
    project_id: UUID
    revision: int = Field(ge=1)


class Export(Timeline):
    request_key: Key
    hold_last_frame: bool = False


def checks(conn, root, pid):
    # Assets are immutable. A probe can cover several scenes using the same file.
    rows = conn.execute(text("""
        SELECT s.id AS scene_id, s.position+1 AS scene_number, s.title AS scene_title,
               s.duration AS scene_seconds, s.asset_id, a.name, a.mime, a.size_bytes,
               j.status, j.error_message, j.result_json->>'duration_ms' AS clip_ms
        FROM scenes s LEFT JOIN assets a ON a.id=s.asset_id
        LEFT JOIN LATERAL (
            SELECT status,error_message,result_json FROM generation_jobs
            WHERE project_id=s.project_id AND asset_id=s.asset_id
              AND kind='probe' AND provider='local' AND provider_task_id IS NULL
            ORDER BY created_at DESC,id DESC LIMIT 1
        ) j ON true
        WHERE s.project_id=:pid ORDER BY s.position
    """), {"pid": pid}).mappings()
    scenes = []
    for row in rows:
        scene = dict(row)
        status = scene.pop("status")
        error = scene.pop("error_message")
        scene["clip_ms"] = int(scene["clip_ms"] or 0)
        path = root / str(scene["asset_id"])
        try:
            if not scene["asset_id"]:
                state, message = "missing", "Chưa gắn clip."
            elif scene["mime"] not in ("video/mp4", "video/webm"):
                state, message = "missing", "Cần thay ảnh bằng clip MP4 hoặc WebM."
            elif not path.is_file() or path.stat().st_size != scene["size_bytes"]:
                state, message = "missing", "Tệp bị mất hoặc đã thay đổi. Hãy gắn lại clip."
            elif status in ("queued", "running"):
                state, message = "checking", "Đang chờ kết quả kiểm tra."
            elif status == "failed":
                state, message = "failed", error or "Không đọc được clip."
            elif status != "succeeded" or not scene["clip_ms"]:
                state, message = "unchecked", "Cần kiểm tra clip."
            elif scene["clip_ms"] < scene["scene_seconds"] * 1000:
                state, message = "short", "Clip ngắn hơn cảnh."
            else:
                state, message = "ready", ""
        except OSError:
            state, message = "missing", "Không đọc được tệp trong kho tư liệu."
        scenes.append(dict(scene, state=state, message=message))
    return scenes


def current(project, revision):
    if project["deleted_at"]:
        raise HTTPException(409, "Hãy khôi phục phim trước khi xuất.")
    if project["revision"] != revision:
        raise HTTPException(409, "Phim đã thay đổi. Tải lại dự án để xem bản mới nhất.")


def exports_router(engine: Engine | None, root: Path):
    router = APIRouter(prefix="/api/v1/exports", tags=["Xuất MP4"])

    @router.get("")
    def overview(project_id: UUID):
        with database(engine) as conn:
            project = row_for(conn, project_id)
            items = conn.execute(text(VIEW + """
                WHERE j.project_id=:pid AND j.kind='export' ORDER BY j.created_at DESC,j.id DESC
            """), {"pid": project_id}).mappings().all()
            return {"worker_online": conn.scalar(ONLINE), "items": items,
                    "revision": project["revision"], "checks": checks(conn, root, project_id)}

    @router.post("/check", status_code=202)
    def check_clips(data: Timeline):
        with database(engine) as conn:
            pid = data.project_id
            current(row_for(conn, pid, lock=True), data.revision)
            seen = set()
            for scene in checks(conn, root, pid):
                aid = scene["asset_id"]
                if scene["state"] in ("unchecked", "failed") and aid not in seen:
                    enqueue(conn, ClipCheck(project_id=pid, scene_id=scene["scene_id"],
                                            asset_id=aid, request_key=str(uuid4())))
                    seen.add(aid)
            return {"queued": len(seen)}

    @router.post("", status_code=202)
    def submit(data: Export):
        with database(engine) as conn:
            pid = data.project_id
            project = row_for(conn, pid, lock=True)
            previous = conn.execute(text("""
                SELECT id,kind,input_json,retry_of FROM generation_jobs
                WHERE project_id=:pid AND request_key=:key
            """), dict(pid=pid, key=data.request_key)).first()
            if previous:
                if (previous.kind != "export" or previous.retry_of
                        or previous.input_json["revision"] != data.revision
                        or previous.input_json["hold_last_frame"] != data.hold_last_frame):
                    raise HTTPException(409, "Mã yêu cầu đã dùng cho một thao tác khác.")
                return get_job(conn, previous.id)
            current(project, data.revision)
            scenes = checks(conn, root, pid)
            if not scenes:
                raise HTTPException(422, "Cần ít nhất một cảnh để xuất MP4.")
            for scene in scenes:
                if scene["state"] == "ready" or (scene["state"] == "short" and data.hold_last_frame):
                    continue
                issue = ("Clip ngắn. Hãy xác nhận giữ khung hình cuối hoặc chỉnh thời lượng."
                         if scene["state"] == "short" else scene["message"])
                raise HTTPException(422, f"Cảnh {scene['scene_number']} · {scene['scene_title']} · {issue}")
            snapshot = dict(project_title=project["title"], revision=data.revision, ratio=project["ratio"],
                            seconds=sum(s["scene_seconds"] for s in scenes), scenes=scenes,
                            hold_last_frame=data.hold_last_frame)
            return insert_export(conn, pid, data.request_key, snapshot)

    return router
