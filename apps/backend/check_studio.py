"""Run Playwright against a disposable PostgreSQL schema and a local FastAPI instance."""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from uuid import uuid4

import uvicorn
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, event, text
from sqlalchemy.schema import CreateSchema, DropSchema

from app.config import Settings
from app.db import make_engine
from app.main import create_app
from app.worker import serve
from check_jobs import check_jobs

ROOT = Path(__file__).resolve().parent


def check_upgrade(settings, name):
    """Exercise the real upgrade with existing media and an empty scene."""
    config = Config(str(ROOT / "alembic.ini"))
    command.upgrade(config, "0001_studio")
    engine = make_engine(settings)
    ids = {"pid": uuid4(), "sid": uuid4(), "empty": uuid4(), "aid": uuid4()}
    try:
        with engine.begin() as conn:
            assert conn.scalar(text("SELECT current_schema()")) == name
            conn.execute(text("""
                INSERT INTO projects(id, title, story, style, ratio, model, revision)
                VALUES (:pid, 'Migration', 'Existing story', 'Film', '16:9', 'manual', 7)
            """), ids)
            conn.execute(text("""
                INSERT INTO assets(id, name, kind, mime, size_bytes, storage_key)
                VALUES (:aid, 'test.jpg', 'image', 'image/jpeg', 25, 'test')
            """), ids)
            conn.execute(text("""
                INSERT INTO scenes(project_id,id,position,title,text,camera,duration,asset_id)
                VALUES (:pid,:sid,0,'A','One','',4,:aid), (:pid,:empty,1,'B','Two','',5,NULL)
            """), ids)
            conn.execute(text("""
                INSERT INTO messages(project_id,position,who,model,text,scene_id)
                VALUES (:pid,0,'ai','old','First',NULL),(:pid,1,'user','old','Second',:sid)
            """), ids)
            conn.execute(text("""
                INSERT INTO script_versions(project_id,revision,story) VALUES (:pid,2,'Earlier story')
            """), ids)
        command.upgrade(config, "head")
        with engine.begin() as conn:
            assert conn.execute(text("""
                SELECT project_id,scene_id,version,asset_id,created_at FROM scene_versions
            """)).all() == [(ids["pid"], ids["sid"], 1, ids["aid"], None)]
            assert conn.scalar(text("SELECT revision FROM projects")) == 7
            assert conn.execute(text("""
                SELECT m.text,c.scene_id FROM messages m JOIN conversations c
                ON c.project_id=m.project_id AND c.id=m.conversation_id ORDER BY m.position
            """)).all() == [("First", None), ("Second", ids["sid"])]
            assert conn.execute(text("SELECT story,shots FROM script_versions")).one() == ("Earlier story", None)
            assert conn.scalar(text("SELECT asset_id FROM scenes WHERE id=:sid"), ids) == ids["aid"]
            conn.execute(text("DELETE FROM projects WHERE id=:pid"), ids)
            conn.execute(text("DELETE FROM assets WHERE id=:aid"), ids)
            assert conn.scalar(text("SELECT count(*) FROM projects")) == 0
    finally:
        engine.dispose()


def run():
    settings = Settings(groq_api_key=None)
    if settings.db_host not in ("localhost", "127.0.0.1", "::1"):
        raise RuntimeError("Requires local PostgreSQL")
    engine = make_engine(settings)
    if not engine:
        raise RuntimeError("DB_PASSWORD is missing")
    name = "test_orbit_" + uuid4().hex
    with engine.begin() as conn:
        conn.execute(CreateSchema(name))

    def isolate(dbapi, _):
        old = dbapi.autocommit
        dbapi.autocommit = True
        try:
            dbapi.execute('SET search_path TO "' + name + '"')
        finally:
            dbapi.autocommit = old

    event.listen(Engine, "connect", isolate)
    try:
        check_upgrade(settings, name)
        with tempfile.TemporaryDirectory(prefix="orbit-tests-") as folder, socket.socket() as sock:
            settings.storage_root = Path(folder)
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            server = uvicorn.Server(uvicorn.Config(create_app(settings), log_level="error"))
            thread = threading.Thread(target=server.run, kwargs={"sockets":[sock]}, daemon=True)
            thread.start()
            queue = make_engine(settings)
            stop = threading.Event()
            worker = threading.Thread(target=serve, args=(queue, settings, stop), daemon=True)
            try:
                for _ in range(100):
                    if server.started:
                        break
                    time.sleep(.05)
                if not server.started:
                    raise RuntimeError("Test server could not start")
                base = f"http://127.0.0.1:{port}"
                check_jobs(queue, settings, name, base)
                if "--jobs-only" in sys.argv:
                    return 0
                worker.start()
                npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
                return subprocess.run(
                    [npm, "test"], cwd=ROOT.parent/"web",
                    env={**os.environ, "ORBIT_TEST_API":base,"LIVE_DB":"1"},
                    check=False
                ).returncode
            finally:
                stop.set()
                if worker.is_alive():
                    worker.join(timeout=60)
                queue.dispose()
                server.should_exit = True
                thread.join(timeout=10)
    finally:
        event.remove(Engine, "connect", isolate)
        with engine.begin() as conn:
            conn.execute(DropSchema(name,cascade=True))
        engine.dispose()


if __name__ == "__main__":
    sys.exit(run())
