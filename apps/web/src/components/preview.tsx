import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Captions, Expand, Pause, Play, Download, FileText, Film, X } from "lucide-react";
import { atTime, clock, type Project } from "@/lib/film";
import { exportBoard, script } from "@/lib/export";
import { Modal } from "./studio-ui";

function Clip({ clip, playing, position }: { clip: string; playing: boolean; position: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    const url = clip;
    video.src = url;
    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [clip]);
  useEffect(() => {
    const video = ref.current!;
    function sync() {
      if (video.readyState < 1) return;
      const target = Math.min(position, Math.max(0, video.duration - 0.04));
      if (Math.abs(video.currentTime - target) > (playing ? 0.35 : 0.04)) video.currentTime = target;
      if (!playing) video.pause();
      else if (video.paused && !video.ended && position < video.duration)
        void video.play().catch(() => {});
    }
    sync();
    video.addEventListener("loadedmetadata", sync);
    return () => video.removeEventListener("loadedmetadata", sync);
  }, [clip, position, playing]);
  return <video ref={ref} className="clip" muted playsInline aria-hidden />;
}

export function Preview({
  film,
  autoPlay = false,
  focus = 0,
}: {
  film: Project;
  autoPlay?: boolean;
  focus?: number;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [time, setTime] = useState(() => film.shots.slice(0, focus).reduce((t, s) => t + s.duration, 0));
  const [captions, setCaptions] = useState(true);
  const index = atTime(film.shots, time);
  const shot = film.shots[index];
  const total = film.seconds;
  const [width, height] = film.ratio.split(":").map(Number);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(
      () => setTime((t) => Math.min(total, Math.round((t + 0.1) * 10) / 10)),
      100,
    );
    return () => clearInterval(timer);
  }, [playing, total]);
  const done = time >= total;
  useEffect(() => {
    if (playing && done) {
      const timer = window.setTimeout(() => setPlaying(false), 0);
      return () => clearTimeout(timer);
    }
  }, [playing, done]);
  function play() {
    if (done) setTime(0);
    setPlaying(!playing || done);
  }
  return (
    <div className="player" ref={stage}>
      <div className="screen">
        <button
          aria-label={playing ? "Tạm dừng phim" : "Phát phim"}
          onClick={play}
          style={{ aspectRatio: width / height, maxHeight: (100 * height) / width + "cqw" }}
        >
          {shot.image ? (
            <span
              className="projection"
              style={{
                backgroundImage: "url(" + shot.image + ")",
                aspectRatio: width / height,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            />
          ) : (
            !shot.clip && <span className="emptyFrame">Chưa có tư liệu</span>
          )}
          {shot.clip && (
            <Clip
              key={shot.id}
              clip={shot.clip}
              playing={playing}
              position={time - film.shots.slice(0, index).reduce((t, s) => t + s.duration, 0)}
            />
          )}
          {!playing && (
            <span className="big-play">
              <Play fill="currentColor" />
            </span>
          )}
          {captions && <span className="sub">{shot.text}</span>}
        </button>
        <span className="scene-stamp">Cảnh {index + 1}</span>
      </div>
      <div className="transport row">
        <button className="icon-btn" onClick={play} aria-label={playing ? "Tạm dừng" : "Phát"}>
          {playing ? <Pause /> : <Play fill="currentColor" />}
        </button>
        <span>{clock(Math.min(time, total))}</span>
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={Math.min(time, total)}
          aria-label="Thời gian"
          onChange={(e) => {
            setPlaying(false);
            setTime(Number(e.target.value));
          }}
        />
        <span>{clock(total)}</span>
        <button
          className="icon-btn"
          title="Phụ đề"
          aria-pressed={captions}
          aria-label="Phụ đề"
          onClick={() => setCaptions(!captions)}
        >
          <Captions />
        </button>
        <button
          className="icon-btn"
          title="Toàn màn hình"
          aria-label="Toàn màn hình"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void stage.current?.requestFullscreen?.();
          }}
        >
          <Expand />
        </button>
      </div>
    </div>
  );
}

export function ExportModal({ film, close }: { film: Project; close: () => void }) {
  const [percent, setPercent] = useState<number | null>(null);
  const [captions, setCaptions] = useState(true);
  const [notice, setNotice] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      current.current?.abort();
    },
    [],
  );
  const busy = percent !== null;
  const missing = film.shots.filter((s) => !s.image && !s.clip).length;
  async function render() {
    current.current = new AbortController();
    setNotice("");
    setPercent(0);
    try {
      await exportBoard(film, captions, setPercent, current.current.signal);
      setNotice("Đã tạo tệp WebM. Kiểm tra mục tải xuống của trình duyệt.");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setPercent(null);
      current.current = null;
    }
  }
  return (
    <Modal title="Xuất bản dựng" onClose={close}>
      <p className="hint">
        {film.title} · {film.ratio} · {film.seconds} giây
      </p>
      <p className="explain">
        MP4 ghép các clip trong nền và lưu từng bản để tải lại. WebM dùng được cả ảnh và clip,
        cần giữ tab mở khi xuất. Cả hai định dạng đều chưa có âm thanh.
      </p>
      <label className="row checkline">
        <input
          type="checkbox"
          checked={captions}
          disabled={busy}
          onChange={(e) => setCaptions(e.target.checked)}
        />
        <Captions />
        Thêm mô tả cảnh làm phụ đề cho WebM
      </label>
      {busy ? (
        <>
          <progress max="100" value={percent!} />
          <div className="row between">
            <span>Đang xuất {percent}%</span>
            <button className="soft" onClick={() => current.current?.abort()}>
              <X />
              Hủy
            </button>
          </div>
        </>
      ) : (
        <div className="exports">
          <Link className="soft" href={"/projects/" + film.id + "#mp4"} onClick={close}>
            <Film /> Xuất MP4 và xem lịch sử
          </Link>
          {missing > 0 && (
            <p className="hint">
              Còn {missing} cảnh cần gắn ảnh hoặc clip trong mục Phân cảnh để xuất WebM.
            </p>
          )}
          <button className="primary" disabled={missing > 0} onClick={render}>
            <Film />
            Xuất video WebM
            <Download />
          </button>
          <button className="soft" onClick={() => script(film)}>
            <FileText />
            Tải kịch bản TXT
            <Download />
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="hint">
          {notice}
        </p>
      )}
    </Modal>
  );
}
