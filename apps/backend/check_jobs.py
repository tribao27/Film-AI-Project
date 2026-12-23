"""Integration checks called only by check_studio with isolated DB and storage."""
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

from sqlalchemy import text

from app.jobs import LOCK_KEY, ONLINE
from app.render import ffmpeg_path
from app.worker import claim, serve
from check_exports import check_exports


def check_jobs(engine, settings, name, base):
    with engine.connect() as conn:
        if not name.startswith("test_orbit_") or conn.scalar(text("SELECT current_schema()")) != name:
            raise RuntimeError("Requires a temporary studio schema")

    def call(path, data=None, status=200, method=None):
        binary = isinstance(data, bytes)
        body = data if binary or data is None else json.dumps(data).encode()
        headers = {"Content-Type": "application/octet-stream" if binary else "application/json"}
        try:
            req = Request(base + "/api/v1" + path, data=body, headers=headers, method=method)
            with urlopen(req, timeout=10) as r:
                assert r.status == status
                return json.load(r)
        except HTTPError as e:
            assert e.code == status, (path, e.code, status)
            return None

    ffmpeg = ffmpeg_path(settings)
    path = settings.storage_root / "test.mp4"
    subprocess.run([ffmpeg, "-v", "error", "-f", "lavfi", "-i", "color=s=320x180:r=24",
                    "-t", "2", "-c:v", "mpeg4", str(path)], check=True, timeout=20)
    aid = call("/assets?name=clip.mp4", path.read_bytes(), 201)["id"]
    pid, sid = str(uuid4()), str(uuid4())
    film = dict(id=pid, revision=0, title="Queue", story="Film", style="Cinema", model="manual",
                ratio="16:9", shots=[dict(id=sid, asset_id=aid, title="A", text="", camera="", duration=3)])
    film["revision"] = call("/projects", film, 201)["revision"]
    job = dict(project_id=pid, scene_id=sid, asset_id=aid, request_key="submit")
    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = pool.map(lambda _: call("/jobs", job, 202), range(2))
    assert a["id"] == b["id"] and a["status"] == "queued"
    assert len(call("/jobs?project_id=" + pid)["items"]) == 1
    call("/jobs", dict(job, request_key="another"), 409)
    call("/jobs", dict(job, asset_id=str(uuid4())), 409)
    call("/jobs", dict(job, scene_id=str(uuid4()), request_key="alien"), 404)
    old = "/jobs/" + a["id"]
    assert call(old + "/cancel", {})["status"] == "cancelled"
    retry = call(old + "/retry", {"request_key": "retry"}, 202)
    assert call(old + "/retry", {"request_key": "retry"}, 202)["id"] == retry["id"]
    current = "/jobs/" + retry["id"]
    # Simulate the end of a worker process just after it durably claimed the job.
    with engine.begin() as conn:
        assert str(claim(conn)["id"]) == retry["id"]
    call(current + "/cancel", {}, 409)
    film["shots"][0]["asset_id"] = None
    call("/projects/" + pid, film, method="PUT")
    serve(engine, settings, Event(), once=True)
    result = call(current)
    assert result["attempts"] == 2 and result["status"] == "succeeded", result["error_message"]
    assert result["current_asset_id"] is None and result["asset_id"] == aid
    info = result["result_json"]
    assert (info["width"], info["height"], info["duration_ms"]) == (320, 180, 2000)
    call(current + "/retry", {"request_key": "unsafe"}, 409)

    with engine.begin() as conn:
        assert not conn.scalar(ONLINE)
        conn.scalar(text(f"SELECT pg_advisory_xact_lock({LOCK_KEY})"))
        assert call("/jobs")["worker_online"]
        try:
            serve(engine, settings, Event(), once=True)
        except RuntimeError as e:
            assert "worker" in str(e)
        else:
            raise AssertionError("A second worker obtained the same lock")

    # Never send an external job twice after a crash. Only look up a known receipt.
    with engine.begin() as conn:
        conn.execute(text("""
            UPDATE generation_jobs SET status='running', provider='test', kind='remote',
            provider_task_id=CASE WHEN request_key='retry' THEN 'existing' END
            WHERE project_id=:pid
        """), {"pid": pid})
    looked_up = []

    def lookup(receipt):
        looked_up.append(receipt)
        return {"verified": True}

    serve(engine, settings, Event(), once=True, lookups={"test": lookup})
    assert looked_up == ["existing"] and call(current)["result_json"]["verified"]
    assert call(old)["status"] == "needs_review"
    call(old + "/retry", {"request_key": "blocked"}, 409)
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM projects WHERE id=:pid"), {"pid": pid})
        conn.execute(text("DELETE FROM assets WHERE id=:aid"), {"aid": aid})
    print("Queue checks passed: MP4, concurrency, cancel, retry, restart, provider receipts", flush=True)
    check_exports(engine, settings, base, call)
