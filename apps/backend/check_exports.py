"""MP4 acceptance checks in check_studio's disposable schema and media folder."""
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from unittest.mock import patch
from urllib.request import urlopen
from uuid import uuid4

from sqlalchemy import text

from app.probe import executable
from app.render import ffmpeg_path
from app.worker import claim, serve


def check_exports(engine, settings, base, call):
    root = settings.storage_root
    ffmpeg = ffmpeg_path(settings)
    pid = str(uuid4())
    assets = []
    for color, size, rate in [("red", "320x180", 24), ("lime", "180x320", 30),
                               ("blue", "320x320", 25), ("yellow", "320x180", 24)]:
        path = root / f"{color}.mp4"
        subprocess.run([ffmpeg, "-v", "error", "-f", "lavfi", "-i", f"color={color}:s={size}:r={rate}",
                        "-f", "lavfi", "-i", "sine=frequency=440", "-t", "5",
                        "-c:v", "mpeg4", "-c:a", "aac", str(path)], check=True, timeout=20)
        assets.append(call("/assets?name=" + path.name, path.read_bytes(), 201)["id"])

    shots = [dict(id=str(uuid4()), title=f"Shot {i+1}", text="", camera="", duration=5, asset_id=aid)
             for i, aid in enumerate(assets[:3])]
    film = dict(id=pid, revision=0, title="Test export", story="Film", style="Cinema", model="manual",
                ratio="16:9", shots=shots)
    shots[1]["asset_id"] = None
    film["revision"] = call("/projects", film, 201)["revision"]

    def save():
        film["revision"] = call("/projects/" + pid, film, method="PUT")["revision"]

    def overview():
        return call("/exports?project_id=" + pid)

    def timeline():
        return dict(project_id=pid, revision=film["revision"])

    def once():
        serve(engine, settings, Event(), once=True)

    def download(job):
        with urlopen(base + "/api/v1/assets/" + job["output_asset_id"] + "/content?download=true") as r:
            assert r.headers["Content-Type"] == "video/mp4" and ".mp4" in r.headers["Content-Disposition"]
            return r.read()

    def validate(job, colors, width, height, length):
        assert job["status"] == "succeeded" and job["export_id"], job.get("error_message")
        path = root / (job["id"] + ".mp4")
        path.write_bytes(download(job))
        meta = subprocess.check_output([executable(settings), "-v", "error", "-show_streams",
                                        "-of", "json", str(path)], timeout=15)
        stream, = json.loads(meta)["streams"]
        assert (stream["width"], stream["height"], stream["codec_name"]) == (width, height, "h264")
        assert stream["avg_frame_rate"] == "24/1" and float(stream["duration"]) == length
        # Decode the downloaded file independently. Read the central pixel once a second.
        raw = subprocess.check_output([ffmpeg, "-v", "error", "-xerror", "-i", str(path),
                                       "-vf", "fps=1,crop=2:2,scale=1:1", "-pix_fmt", "rgb24",
                                       "-f", "rawvideo", "-"], timeout=30)
        assert len(raw) == length * 3
        for second, color in enumerate(colors):
            pixel = tuple(int(n > 125) for n in raw[second*3:second*3+3])
            assert pixel == color, (second, pixel, color)
        return path.read_bytes()

    assert overview()["checks"][1]["state"] == "missing"
    call("/exports", dict(timeline(), request_key="missing"), 422)
    shots[1]["asset_id"] = assets[1]
    save()
    call("/exports", dict(timeline(), revision=1, request_key="old"), 409)
    first = dict(timeline(), request_key="first")
    call("/exports", first, 422)
    assert call("/exports/check", timeline(), 202)["queued"] == 3
    assert call("/exports/check", timeline(), 202)["queued"] == 0
    for _ in shots:
        once()
    assert all(s["state"] == "ready" for s in overview()["checks"])
    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = pool.map(lambda _: call("/exports", first, 202), range(2))
    assert a["id"] == b["id"]
    call("/exports", dict(first, request_key="duplicate"), 409)
    call("/exports", dict(first, hold_last_frame=True), 409)
    # Recover a claimed job, then edit the timeline while the new worker is rendering.
    with engine.begin() as conn:
        assert str(claim(conn)["id"]) == a["id"]
    with ThreadPoolExecutor(max_workers=1) as pool:
        work = pool.submit(once)
        for _ in range(500):
            if work.done() or any(root.glob(".mp4-*/scene-*.mp4")):
                break
            time.sleep(.01)
        assert call("/jobs/" + a["id"])["status"] == "running"
        shots[1]["asset_id"] = assets[3]
        film["ratio"] = "9:16"
        save()
        call("/assets/" + assets[1], method="DELETE", status=409)
        work.result()
    red, green, blue, yellow = (1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0)
    old, = overview()["items"]
    assert old["attempts"] == 2 and old["id"] == call("/exports", first, 202)["id"]
    original = validate(old, [red]*5 + [green]*5 + [blue]*5, 1280, 720, 15)
    call("/assets/" + old["output_asset_id"], method="DELETE", status=409)
    assert call("/exports/check", timeline(), 202)["queued"] == 1
    once()
    second = call("/exports", dict(timeline(), request_key="second"), 202)
    once()
    latest, previous = overview()["items"]
    assert latest["id"] == second["id"] and previous["id"] == old["id"]
    validate(latest, [red]*5 + [yellow]*5 + [blue]*5, 720, 1280, 15)
    assert download(old) == original and latest["output_asset_id"] != old["output_asset_id"]

    film.update(ratio="1:1", shots=[dict(shots[1], duration=6), dict(shots[0], duration=1)])
    save()
    assert overview()["checks"][0]["state"] == "short"
    call("/exports", dict(timeline(), request_key="short"), 422)
    short = dict(timeline(), request_key="short", hold_last_frame=True)
    cancelled = call("/exports", short, 202)
    url = "/jobs/" + cancelled["id"]
    assert call(url + "/cancel", {})["status"] == "cancelled"
    retry = call(url + "/retry", {"request_key": "retry"}, 202)
    assert retry["id"] == call(url + "/retry", {"request_key": "retry"}, 202)["id"]
    with patch("app.render.shutil.disk_usage") as disk:
        disk.return_value.free = 0
        once()
    failed = call("/jobs/" + retry["id"])
    assert failed["status"] == "failed" and not failed["output_asset_id"]
    assert not list(root.glob(".mp4-*")) and not (root / retry["id"]).exists()
    call("/jobs/" + retry["id"] + "/retry", {"request_key": "retry-again"}, 202)
    once()
    validate(overview()["items"][0], [yellow]*6 + [red], 720, 720, 7)

    # Copying a project shares the sources, but not the original film's render history.
    copy = call(f"/projects/{pid}/copy?revision={film['revision']}", {}, 201)
    copied = call("/exports?project_id=" + copy["id"])
    assert not copied["items"] and len(copied["checks"]) == 2
    assert all(s["state"] == "unchecked" for s in copied["checks"])
    assert call("/exports/check", {"project_id": copy["id"], "revision": copy["revision"]}, 202)["queued"] == 2
    once()
    once()
    assert call("/exports?project_id=" + copy["id"])["checks"][0]["state"] == "short"
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM projects WHERE id=:pid"), {"pid": copy["id"]})

    bad = call("/exports", dict(short, request_key="broken"), 202)
    (root / assets[0]).write_bytes(b"broken")
    once()
    failure = call("/jobs/" + bad["id"])
    assert "Shot 1" in failure["error_message"] and not failure["output_asset_id"]
    assert overview()["checks"][1]["state"] == "missing" and not list(root.glob(".mp4-*"))
    assert download(old) == original
    # The original third scene has already been removed from the timeline.
    library = {item["id"]: item for item in call("/assets")}
    assert library[assets[2]]["uses"] == 0 and library[assets[2]]["export_uses"] == 2
    assert library[old["output_asset_id"]]["export_uses"] == 1
    call("/assets/" + assets[2], method="DELETE", status=409)
    with engine.begin() as conn:
        outputs = conn.scalars(text("SELECT asset_id FROM exports WHERE project_id=:pid"), {"pid": pid}).all()
        assert len(outputs) == 3
        conn.execute(text("DELETE FROM projects WHERE id=:pid"), {"pid": pid})
        for aid in assets + outputs:
            conn.execute(text("DELETE FROM assets WHERE id=:aid"), {"aid": aid})
    print("MP4 passed: 15s RGB -> RYB, 3 ratios, no audio, recovery, short clip, full disk, broken file", flush=True)
