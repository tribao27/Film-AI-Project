"""Read a single local clip. Never pass a user-supplied path or URL to FFprobe."""
import json
import math
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryFile
from uuid import UUID

from .config import Settings


class ProbeError(Exception):
    """Safe to display to the user."""


def executable(settings: Settings) -> str:
    if settings.ffprobe_path:
        return str(settings.ffprobe_path)
    local = Path("D:/PhimAI/ffmpeg/bin/ffprobe.exe")
    return str(local) if local.is_file() else shutil.which("ffprobe") or "ffprobe"


def seconds(value):
    try:
        number = float(value)
        return number if math.isfinite(number) else None
    except (TypeError, ValueError):
        return None


def inspect_clip(settings: Settings, asset_id: UUID, mime: str):
    root = settings.storage_root.resolve()
    path = (root / str(UUID(str(asset_id)))).resolve()
    if path.parent != root or not path.is_file():
        raise ProbeError("Thiếu tệp video trong kho tư liệu. Kiểm tra ổ đĩa và STORAGE_ROOT.")
    demuxer = {"video/mp4": "mov", "video/webm": "matroska"}.get(mime)
    if not demuxer:
        raise ProbeError("Chỉ hỗ trợ clip MP4 hoặc WebM.")

    def read(*args, output=subprocess.PIPE):
        try:
            return subprocess.run(
                [executable(settings), "-v", "error", "-protocol_whitelist", "file",
                 "-f", demuxer, "-select_streams", "V:0", *args, "-i", str(path)],
                stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.DEVNULL,
                timeout=25, check=True,
                creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            ).stdout
        except FileNotFoundError:
            raise ProbeError("Không tìm thấy ffprobe. Kiểm tra FFPROBE_PATH rồi khởi động lại worker.")
        except subprocess.TimeoutExpired:
            raise ProbeError("Đọc video quá 25 giây. Kiểm tra tệp trước khi thử lại.")
        except subprocess.CalledProcessError:
            raise ProbeError("Không đọc được clip. Tệp có thể bị hỏng hoặc sai định dạng.")
        except OSError:
            raise ProbeError("Không chạy được ffprobe. Kiểm tra quyền đọc tệp và FFPROBE_PATH.")

    raw = read("-show_entries", "stream=width,height,codec_name,duration:format=duration", "-of", "json")
    try:
        data = json.loads(raw)
        video = data["streams"][0]
        width, height = int(video["width"]), int(video["height"])
        if width < 1 or height < 1:
            raise ValueError()
    except (ValueError, IndexError, TypeError, KeyError):
        raise ProbeError("Không tìm thấy luồng hình ảnh hợp lệ trong clip.")

    length = seconds(video.get("duration")) or seconds(data.get("format", {}).get("duration"))
    measured = not length or length <= 0
    if measured:
        # MediaRecorder WebM can omit duration. Measure the packet timeline on disk
        # instead of buffering an unbounded list of frames in Python.
        first, end = None, None
        with TemporaryFile() as packets:
            read("-show_entries", "packet=pts_time,duration_time", "-of", "csv=p=0", output=packets)
            packets.seek(0)
            for line in packets:
                pts, _, span = line.partition(b",")
                start = seconds(pts)
                if start is None:
                    continue
                finish = start + max(0, seconds(span.strip()) or 0)
                first = start if first is None else min(first, start)
                end = finish if end is None else max(end, finish)
        length = end - first if first is not None else None
    if not length or length <= 0:
        raise ProbeError("Không xác định được thời lượng video.")
    return {"width": width, "height": height, "codec": video.get("codec_name"),
            "duration_ms": round(length * 1000), "estimated": measured}
