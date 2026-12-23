"""Run with python -m app.worker. PostgreSQL is the queue and the ownership lock."""
import argparse
import json
import logging
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from .config import Settings
from .db import make_engine
from .jobs import LOCK_KEY
from .probe import ProbeError, inspect_clip
from .render import publish, render

log = logging.getLogger("phim_ai.worker")


def recover(conn):
    # Local checks and renders are safe to repeat without a provider receipt.
    conn.execute(text("""
        UPDATE generation_jobs SET
            status=CASE WHEN (provider='local' AND kind IN ('probe','export')) OR provider_task_id IS NOT NULL
                        THEN 'queued' ELSE 'needs_review' END,
            error_message=CASE WHEN (provider='local' AND kind IN ('probe','export')) OR provider_task_id IS NOT NULL
                               THEN NULL ELSE 'Chưa rõ dịch vụ đã nhận yêu cầu. Kiểm tra trước khi gửi lại.' END
        WHERE status='running'
    """))


def claim(conn):
    row = conn.execute(text("""
        WITH next_job AS (
            SELECT id FROM generation_jobs WHERE status='queued'
            ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1
        )
        UPDATE generation_jobs j SET status='running', attempts=attempts+1,
            started_at=now(), finished_at=NULL, error_message=NULL
        FROM next_job WHERE j.id=next_job.id
        RETURNING j.*
    """)).mappings().first()
    return dict(row) if row else None


def process(job, settings, lookups):
    # An existing provider ID may only go through a read-only status lookup.
    # There is deliberately no submission path for paid jobs in phase 1B.
    if job["provider_task_id"]:
        lookup = lookups.get(job["provider"])
        if lookup:
            return "succeeded", lookup(job["provider_task_id"]), None
        return "needs_review", None, "Đã có mã tác vụ. Chưa có kết nối để tra cứu dịch vụ này."
    if job["provider"] != "local" or job["kind"] != "probe":
        return "needs_review", None, "Cần đối chiếu với dịch vụ trước khi tiếp tục."
    try:
        result = inspect_clip(settings, job["asset_id"], job["input_json"]["mime"])
        return "succeeded", result, None
    except ProbeError as exc:
        return "failed", None, str(exc)


def finish(conn, job, status, result, error):
    payload = json.dumps(result) if result is not None else None
    return conn.execute(text("""
        UPDATE generation_jobs SET status=:status, result_json=CAST(:result AS jsonb),
               error_message=:error, finished_at=now()
        WHERE id=:id AND status='running' AND attempts=:attempt
    """), {"status": status, "result": payload, "error": error,
           "id": job["id"], "attempt": job["attempts"]}).rowcount == 1


def run_one(conn, settings, lookups):
    with conn.begin():
        job = claim(conn)
    if not job:
        return False
    # No open transaction during probing or encoding. The session lock is still held.
    try:
        if job["kind"] == "export" and job["provider"] == "local" and not job["provider_task_id"]:
            with TemporaryDirectory(dir=settings.storage_root, prefix=f".mp4-{job['id']}-") as temp:
                folder = Path(temp)
                result = render(settings, job, folder)
                with conn.begin():
                    if finish(conn, job, "succeeded", result, None):
                        publish(conn, settings, job, result, folder)
                        log.info("%s · MP4", job["id"])
            return True
        status, result, error = process(job, settings, lookups)
    except SQLAlchemyError:
        raise
    except ProbeError as exc:
        status, result, error = "failed", None, str(exc)
    except OSError:
        status, result, error = "failed", None, "Kiểm tra dung lượng và quyền đọc ghi kho tư liệu."
    except Exception:
        log.error("Không xử lý được tác vụ %s", job["id"])
        status = "needs_review" if job["provider"] != "local" or job["provider_task_id"] else "failed"
        result, error = None, "Không xử lý được tác vụ. Kiểm tra worker và dữ liệu đầu vào."
    with conn.begin():
        finish(conn, job, status, result, error)
    log.info("%s · %s", job["id"], status)
    return True


def serve(engine, settings, stop, *, once=False, lookups=None):
    with engine.connect() as conn:
        try:
            with conn.begin():
                if not conn.scalar(text(f"SELECT pg_try_advisory_lock({LOCK_KEY})")):
                    raise RuntimeError("Đã có một worker chạy cho database này.")
                recover(conn)
            log.info("Worker sẵn sàng. Nhấn Ctrl+C để dừng.")
            while not stop.is_set():
                worked = run_one(conn, settings, lookups or {})
                if once:
                    break
                if not worked:
                    stop.wait(1)
        finally:
            # Never return a session holding a lock to the connection pool.
            conn.invalidate()


def main():
    parser = argparse.ArgumentParser(description="Phim AI · Worker")
    parser.add_argument("--once", action="store_true", help="Xử lý tối đa một việc rồi dừng.")
    options = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    settings = Settings()
    engine = make_engine(settings)
    if engine is None:
        raise SystemExit("Thiếu DB_PASSWORD trong apps/backend/.env.")
    stop = Event()
    try:
        while True:
            try:
                serve(engine, settings, stop, once=options.once)
                return
            except SQLAlchemyError:
                log.error("Kiểm tra kết nối PostgreSQL và alembic upgrade head.")
                if options.once:
                    raise SystemExit(1)
                stop.wait(5)
            except RuntimeError as exc:
                raise SystemExit(str(exc))
    except KeyboardInterrupt:
        log.info("Đã dừng worker.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
