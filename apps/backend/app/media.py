"""Small local uploads. Only UUID storage keys resolve to disk."""
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy import Engine, text
from starlette.concurrency import run_in_threadpool

from .studio import database

LIMIT = 25 * 1024 * 1024


def media_type(data: bytes):
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF":
        return {b"WEBP":"image/webp", b"WAVE":"audio/wav"}.get(data[8:12])
    if data[4:8] == b"ftyp" and data[8:12] in (
            b"isom",b"iso2",b"mp41",b"mp42",b"avc1",b"M4V ",b"MSNV",b"iso5",b"iso6"):
        return "video/mp4"
    if data.startswith(b"\x1aE\xdf\xa3") and b"webm" in data[:128]:
        return "video/webm"
    if data.startswith((b"ID3",b"\xff\xfb",b"\xff\xf3",b"\xff\xf2")):
        return "audio/mpeg"
    return None


def media_router(engine: Engine | None, root: Path):
    router = APIRouter(prefix="/api/v1/assets",tags=["Thư viện"])

    @router.get("")
    def assets():
        with database(engine) as conn:
            return conn.execute(text("""
              SELECT a.id,a.name,a.kind,a.mime,a.size_bytes,a.created_at,
                (SELECT count(*) FROM scenes WHERE asset_id=a.id) +
                (SELECT count(*) FROM characters WHERE portrait=a.id) AS uses,
                (SELECT count(*) FROM scene_versions v
                 WHERE v.asset_id=a.id AND NOT EXISTS (
                    SELECT 1 FROM scenes s
                    WHERE s.project_id=v.project_id AND s.id=v.scene_id AND s.asset_id=v.asset_id
                 )) AS history_uses,
                (SELECT count(DISTINCT job_id) FROM export_inputs WHERE asset_id=a.id) +
                (SELECT count(*) FROM exports WHERE asset_id=a.id) AS export_uses
              FROM assets a ORDER BY created_at DESC""")).mappings().all()

    def persist(name: str, data: bytearray):
        mime = media_type(bytes(data[:160]))
        if not mime:
            raise HTTPException(415,"Chọn ảnh JPG, PNG, WebP, clip MP4, WebM hoặc âm thanh MP3, WAV.")
        aid = uuid4()
        item = dict(id=aid,name=name,kind=mime.split("/")[0],mime=mime,size_bytes=len(data))
        path = root / str(aid)
        root.mkdir(parents=True,exist_ok=True)
        try:
            with path.open("xb") as file:
                file.write(data)
            with database(engine) as conn:
                conn.execute(text("""
                    INSERT INTO assets (id,name,kind,mime,size_bytes,storage_key)
                    VALUES (:id,:name,:kind,:mime,:size_bytes,:key)
                """),dict(item,key=str(aid)))
        except Exception:
            path.unlink(missing_ok=True)
            raise
        return item

    @router.post("",status_code=201,openapi_extra={"requestBody":{"required":True,"content":{
        "application/octet-stream":{"schema":{"type":"string","format":"binary"}}}}})
    async def upload(request:Request,name:str=Query(min_length=1,max_length=200)):
        if request.headers.get("content-type") != "application/octet-stream":
            raise HTTPException(415,"Cần tải tệp dạng nhị phân.")
        data=bytearray()
        async for part in request.stream():
            if len(data)+len(part)>LIMIT:
                raise HTTPException(413,"Tệp vượt giới hạn 25 MB.")
            data.extend(part)
        try:
            return await run_in_threadpool(persist,name,data)
        except OSError as exc:
            raise HTTPException(503,"Không ghi được tệp. Hãy kiểm tra STORAGE_ROOT.") from exc

    @router.get("/{aid}/content")
    def content(aid: UUID, download:bool=False):
        with database(engine) as conn:
            row=conn.execute(text("SELECT name,mime FROM assets WHERE id=:id"),{"id":aid}).first()
        path=root/str(aid)
        if not row or not path.is_file():
            raise HTTPException(404,"Không tìm thấy tệp.")
        return FileResponse(path, media_type=row.mime, filename=row.name if download else None,
                            headers={"X-Content-Type-Options":"nosniff",
                                     "Content-Security-Policy":"default-src 'none'; sandbox"})

    @router.delete("/{aid}")
    def remove(aid:UUID):
        with database(engine) as conn:
            keys = {"id": aid}
            if not conn.scalar(text("SELECT id FROM assets WHERE id=:id FOR UPDATE"), keys):
                raise HTTPException(404,"Tệp không tồn tại.")
            if conn.scalar(text("""
                SELECT EXISTS (SELECT 1 FROM scenes WHERE asset_id=:id)
                    OR EXISTS (SELECT 1 FROM characters WHERE portrait=:id)
                    OR EXISTS (SELECT 1 FROM scene_versions WHERE asset_id=:id)
                    OR EXISTS (SELECT 1 FROM export_inputs WHERE asset_id=:id)
                    OR EXISTS (SELECT 1 FROM exports WHERE asset_id=:id)
                    OR EXISTS (SELECT 1 FROM generation_jobs WHERE asset_id=:id)
            """), keys):
                raise HTTPException(409, "Tệp đang được dùng trong dự án, lịch sử phiên bản, tác vụ hoặc bản xuất.")
            conn.execute(text("DELETE FROM assets WHERE id=:id"), keys)
        (root/str(aid)).unlink(missing_ok=True)
        return {"id":aid}
    return router
