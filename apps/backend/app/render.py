"""Normalize one clip at a time to bound memory use, then stream-copy the edit."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from uuid import UUID, uuid4

from sqlalchemy import text

from .config import Settings
from .probe import ProbeError, executable, inspect_clip

SIZES = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (720, 720)}
FPS = 24
MIN_FREE = 32 * 1024 * 1024


def ffmpeg_path(settings: Settings):
    if settings.ffmpeg_path:
        return str(settings.ffmpeg_path)
    probe = Path(executable(settings))
    sibling = probe.with_name("ffmpeg" + probe.suffix)
    return str(sibling) if sibling.is_file() else shutil.which("ffmpeg") or "ffmpeg"


def check_space(folder):
    if shutil.disk_usage(folder).free < MIN_FREE:
        raise ProbeError("Kho tư liệu sắp hết chỗ. Hãy giải phóng dung lượng rồi thử lại.")


def run(command, folder, timeout, failure):
    check_space(folder)
    try:
        return subprocess.run(
            command, cwd=folder, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, timeout=timeout, check=True,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        ).stdout
    except FileNotFoundError:
        raise ProbeError("Thiếu công cụ xuất phim. Kiểm tra FFMPEG_PATH và FFPROBE_PATH rồi khởi động lại worker.")
    except subprocess.TimeoutExpired:
        raise ProbeError(f"{failure} Quá thời gian xử lý.")
    except subprocess.CalledProcessError:
        check_space(folder)
        raise ProbeError(failure)


def verify(settings, folder, width, height, seconds):
    # Decode every frame. Header duration alone cannot detect a truncated encode.
    failure = "Bản MP4 không vượt qua kiểm tra hình ảnh hoặc thời lượng. Chưa lưu bản xuất."
    raw = run([
        executable(settings), "-v", "error", "-protocol_whitelist", "file", "-f", "mov",
        "-threads", "2", "-count_frames", "-show_entries",
        "stream=codec_name,pix_fmt,width,height,avg_frame_rate,duration,nb_read_frames",
        "-of", "json", "-i", "film.mp4",
    ], folder, max(60, seconds * 2), failure)
    try:
        video, = json.loads(raw)["streams"]
        if (video["codec_name"] != "h264" or video["pix_fmt"] != "yuv420p"
                or (video["width"], video["height"]) != (width, height)
                or video["avg_frame_rate"] != f"{FPS}/1"
                or int(video["nb_read_frames"]) != seconds * FPS
                or abs(float(video["duration"]) - seconds) > 1 / FPS):
            raise ValueError()
    except (ValueError, KeyError, TypeError):
        raise ProbeError(failure)


def render(settings, job, folder: Path):
    snapshot = job["input_json"]
    width, height = SIZES[snapshot["ratio"]]
    root = settings.storage_root.resolve()
    ffmpeg = [ffmpeg_path(settings), "-hide_banner", "-nostdin", "-v", "error",
              "-xerror", "-filter_threads", "2", "-protocol_whitelist", "file"]
    parts = []
    for index, scene in enumerate(snapshot["scenes"]):
        label = f"Cảnh {index+1} · {scene['scene_title']}"
        seconds = int(scene["scene_seconds"])
        aid = UUID(scene["asset_id"])
        try:
            info = inspect_clip(settings, aid, scene["mime"])
        except ProbeError as exc:
            raise ProbeError(f"{label} · {exc}") from exc
        path = (root / str(aid)).resolve()
        if (path.parent != root or path.stat().st_size != scene["size_bytes"]
                or info["duration_ms"] != scene["clip_ms"]):
            raise ProbeError(f"{label} · Tệp nguồn đã thay đổi. Gắn lại clip trước khi xuất.")
        if info["duration_ms"] < seconds * 1000 and not snapshot["hold_last_frame"]:
            raise ProbeError(f"{label} · Cần xác nhận giữ khung hình cuối.")
        demuxer = {"video/mp4": "mov", "video/webm": "matroska"}[scene["mime"]]
        filters = (
            f"setpts=PTS-STARTPTS,fps={FPS},"
            f"scale={width}:{height}:force_original_aspect_ratio=decrease:force_divisible_by=2:reset_sar=1,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p,"
            f"tpad=stop_mode=clone:stop_duration={seconds},trim=end_frame={seconds * FPS},setpts=N/({FPS}*TB)"
        )
        part = f"scene-{index:02d}.mp4"
        run([*ffmpeg, "-threads", "2", "-f", demuxer, "-i", str(path), "-map", "0:V:0",
             "-an", "-sn", "-dn", "-map_metadata", "-1", "-vf", filters,
             "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "20",
             "-pix_fmt", "yuv420p", "-video_track_timescale", "24000", part],
            folder, max(90, seconds * 10), f"{label} · Không giải mã hoặc chuẩn hóa được clip.")
        parts.append(f"file '{part}'\n")
    # Only generated relative names enter the concat manifest.
    (folder / "parts.txt").write_text("".join(parts), encoding="ascii")
    total = snapshot["seconds"]
    run([*ffmpeg, "-f", "concat", "-safe", "1", "-i", "parts.txt", "-map", "0:v:0",
         "-c:v", "copy", "-an", "-movflags", "+faststart", "film.mp4"],
        folder, max(90, total), "Không ghép được phim. Kiểm tra dung lượng kho tư liệu.")
    verify(settings, folder, width, height, total)
    title = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", snapshot["project_title"]).strip(" .") or "Phim"
    return dict(name=f"{title}-{str(job['id'])[:8]}.mp4", size_bytes=(folder / "film.mp4").stat().st_size,
                codec="h264", width=width, height=height, duration_ms=total * 1000, fps=FPS)


def publish(conn, settings, job, result, folder):
    # The caller has fenced this attempt by updating the still-running job.
    # Use a stable key so recovery replaces only this job's unpublished file.
    aid = job["id"]
    params = dict(result, aid=aid, key=str(aid), eid=uuid4(), pid=job["project_id"], jid=job["id"])
    conn.execute(text("""
        INSERT INTO assets (id,name,kind,mime,size_bytes,storage_key)
        VALUES (:aid,:name,'video','video/mp4',:size_bytes,:key)
    """), params)
    conn.execute(text("""
        INSERT INTO exports (id,project_id,job_id,asset_id,width,height,duration_ms)
        VALUES (:eid,:pid,:jid,:aid,:width,:height,:duration_ms)
    """), params)
    # Same volume, so files are never visible partially written. A failed move rolls back both inserts.
    (folder / "film.mp4").replace(settings.storage_root / str(aid))
