"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, CirclePlay, Download, Film, LoaderCircle, ScanLine } from "lucide-react";
import { clock, duration, errorText, fileUrl, request } from "@/lib/film";
import { useFilm } from "./workspace";
import { JobAction, JobStatus, pending, useJobs, type ExportJob, type ExportScene } from "./jobs";
import { Modal } from "./studio-ui";

function issue(scene: ExportScene) {
  if (scene.state !== "short") return scene.message;
  const missing = (scene.scene_seconds * 1000 - scene.clip_ms) / 1000;
  return `Thiếu ${missing.toLocaleString("vi-VN")} giây so với cảnh ${scene.scene_seconds} giây.`;
}

export function ExportPanel() {
  const { film, saved, base } = useFilm();
  const { data, error, refresh } = useJobs(film.id, film.revision);
  const [busy, wait] = useState(false);
  const [problem, fail] = useState("");
  const [approval, approve] = useState("");
  const [preview, view] = useState<ExportJob>();
  const [limit, show] = useState(3);
  const key = useRef({ signature: "", value: "" });
  const inFlight = useRef(false);
  const jobs = data?.items.filter((j): j is ExportJob => j.kind === "export") ?? [];
  const active = jobs.find(pending);
  const output = jobs.filter((j) => j.output_asset_id);
  const checks = data?.checks ?? [];
  const issues = checks.filter((s) => ["missing", "failed", "short"].includes(s.state));
  const toCheck = new Set(
    checks.filter((s) => s.state === "unchecked" || s.state === "failed").map((s) => s.asset_id),
  ).size;
  const checking = checks.some((s) => s.state === "checking");
  const missing = checks.some((s) => s.state === "missing");
  const short = checks.filter((s) => s.state === "short");
  const signature = [film.revision, ...short.map((s) => s.scene_id + "/" + s.clip_ms)].join("-");
  const hold = short.length > 0 && approval === signature;
  const stale = data && data.revision !== film.revision;
  const blocked = !saved || !data || !!stale || !!error || busy || !!active || checking;
  const ready = !blocked && !missing && !toCheck && (!short.length || hold) && checks.length > 0;
  const link = "/tasks?project=" + film.id;

  async function submit() {
    if (inFlight.current || blocked || (!toCheck && !ready)) return;
    inFlight.current = true;
    wait(true);
    fail("");
    const timeline = { project_id: film.id, revision: film.revision };
    try {
      if (toCheck) {
        await request("/exports/check", "POST", timeline);
        refresh();
      } else {
        if (key.current.signature !== signature) key.current = { signature, value: crypto.randomUUID() };
        const job = await request<ExportJob>("/exports", "POST", {
          ...timeline,
          hold_last_frame: hold,
          request_key: key.current.value,
        });
        key.current.signature = "";
        approve("");
        refresh(job);
      }
    } catch (e) {
      fail(errorText(e));
      refresh();
    } finally {
      inFlight.current = false;
      wait(false);
    }
  }

  return (
    <section className="mp4" id="mp4" aria-label="Xuất MP4">
      <div className="row spread wrapline">
        <h2>
          <Film /> Phim MP4
        </h2>
        <Link className="link" href={link}>
          Tác vụ <ArrowUpRight />
        </Link>
      </div>
      <div className="mp4-spec row wrapline">
        <b>{clock(duration(film.shots))}</b>
        <span>{film.ratio}</span>
        <span>720p</span>
        <span>24 fps</span>
        <span>H.264</span>
        <span>Không tiếng</span>
      </div>
      {error && <p role="alert">{error}</p>}
      {!saved ? (
        <small>Đang chờ lưu thay đổi…</small>
      ) : stale ? (
        <p className="hint">Đang đối chiếu phiên bản. Nếu bạn sửa phim ở tab khác, hãy tải lại trang.</p>
      ) : !data ? (
        !error && <small>Đang đọc danh sách clip…</small>
      ) : (
        <>
          {issues.length > 0 && (
            <div className="mp4-issues">
              {issues.map((s) => (
                <Link key={s.scene_id} href={base + "/storyboard?scene=" + s.scene_id}>
                  <span>
                    <b>
                      Cảnh {s.scene_number}
                      {s.scene_title && " · " + s.scene_title}
                    </b>
                    <small>{issue(s)}</small>
                  </span>
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
          )}
          {!!short.length && !missing && !toCheck && !checking && !active && (
            <label className="row checkline">
              <input
                type="checkbox"
                checked={hold}
                onChange={(e) => approve(e.target.checked ? signature : "")}
              />
              Giữ khung hình cuối cho phần thời gian còn thiếu
            </label>
          )}
          {!data.worker_online && (
            <small>
              Worker đang tắt. Công việc sẽ chờ đến khi bạn chạy <code>python -m app.worker</code>.
            </small>
          )}
          {active ? (
            <div className="row spread wrapline" aria-live="polite">
              <JobStatus job={active} />
              <small>
                Bản đã chốt · {active.input_json.scenes.length} cảnh · {active.input_json.seconds} giây
              </small>
              <JobAction job={active} refresh={refresh} disabled={!!error} />
            </div>
          ) : (
            <div className="mp4-submit">
              <small>
                {missing
                  ? "Cần một clip MP4 hoặc WebM cho mỗi cảnh."
                  : checking || toCheck
                    ? "Kiểm tra thời lượng và định dạng trước khi ghép."
                    : "Có thể đóng tab sau khi gửi. Mỗi lần xuất tạo một bản riêng."}
              </small>
              <button
                type="button"
                className="primary"
                onClick={submit}
                disabled={toCheck ? blocked : !ready}
              >
                {busy || checking ? (
                  <LoaderCircle className="spin" />
                ) : toCheck ? (
                  <ScanLine />
                ) : (
                  <Film />
                )}
                {checking ? "Đang kiểm tra" : toCheck ? `Kiểm tra ${toCheck} clip` : "Xuất MP4"}
              </button>
            </div>
          )}
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
      {jobs[0]?.error_message && (
        <p role="alert">
          Lần xuất gần nhất · {jobs[0].error_message} <Link href={link}>Xem tác vụ</Link>
        </p>
      )}
      <div className="mp4-history">
        <div className="row spread">
          <h3>Bản đã xuất</h3>
          <small>{output.length} bản</small>
        </div>
        {!output.length && data && (
          <small>Phim hoàn tất sẽ xuất hiện ở đây để bạn xem và tải lại.</small>
        )}
        {output.slice(0, limit).map((job) => (
          <div className="mp4-output" key={job.id}>
            <button onClick={() => view(job)} aria-label={"Xem bản " + job.result_json?.name}>
              <CirclePlay />
              <span>
                <b>{job.result_json?.name}</b>
                <small>
                  {new Date(job.finished_at!).toLocaleString("vi-VN")} · {job.input_json.ratio} ·{" "}
                  {clock(job.input_json.seconds)}
                </small>
              </span>
            </button>
            <a className="soft" href={fileUrl(job.output_asset_id!) + "?download=true"}>
              <Download /> Tải MP4
            </a>
          </div>
        ))}
        {limit < output.length && (
          <button className="link" onClick={() => show(limit + 5)}>
            Xem thêm bản xuất
          </button>
        )}
      </div>
      {preview?.output_asset_id && (
        <Modal title={preview.input_json.project_title} onClose={() => view(undefined)} wide>
          <video
            className="mp4-player"
            aria-label="Bản MP4 đã lưu"
            src={fileUrl(preview.output_asset_id)}
            controls
            playsInline
            autoPlay
            muted
          />
          <div className="row spread wrapline">
            <small>
              {preview.result_json?.width} × {preview.result_json?.height} · {preview.input_json.seconds}{" "}
              giây · Không tiếng
            </small>
            <a className="soft" href={fileUrl(preview.output_asset_id) + "?download=true"}>
              <Download /> Tải MP4
            </a>
          </div>
        </Modal>
      )}
    </section>
  );
}
