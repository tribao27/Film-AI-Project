"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Download, Film, ListChecks, RefreshCw, ScanLine } from "lucide-react";
import { Loading, useData } from "@/components/studio-ui";
import {
  JobAction,
  JobStatus,
  ProbeInfo,
  WorkerStatus,
  pending,
  states,
  useJobs,
  type Job,
} from "@/components/jobs";
import { fileUrl, type Summary } from "@/lib/film";

const filters = ["Tất cả", "Đang xử lý", "Hoàn tất", "Cần chú ý", "Đã hủy"];
function matches(j: Job, i: number) {
  if (i === 1) return pending(j);
  if (i === 2) return j.status === "succeeded";
  if (i === 3) return j.status === "failed" || j.status === "needs_review";
  if (i === 4) return j.status === "cancelled";
  return true;
}

export default function TaskBoard({ initial }: { initial: string }) {
  const queue = useJobs();
  const projects = useData<Summary[]>("/projects");
  const [filter, setFilter] = useState(0);
  const [project, choose] = useState(initial);
  const [limit, show] = useState(20);
  const items = queue.data?.items.filter((j) => !project || j.project_id === project) ?? [];
  const visible = items.filter((j) => matches(j, filter));
  const films = new Map(queue.data?.items.map((j) => [j.project_id, j.project_title]));
  projects.value?.forEach((p) => films.set(p.id, p.title));
  function selectProject(id: string) {
    choose(id);
    show(20);
    window.history.replaceState(null, "", id ? "/tasks?project=" + encodeURIComponent(id) : "/tasks");
  }
  return (
    <main className="bound page task-board">
      <div className="headline">
        <div>
          <div className="eyebrow">Phòng sản xuất</div>
          <h1>
            Tác vụ <em>của tôi</em>
          </h1>
        </div>
        <div className="row wrapline">
          {queue.data && !queue.error && <WorkerStatus online={queue.data.worker_online} />}
          <button
            className="soft"
            onClick={() => {
              queue.refresh();
              projects.refresh();
            }}
          >
            <RefreshCw /> Làm mới
          </button>
        </div>
      </div>
      {queue.error && queue.data && <p role="alert">Chưa cập nhật được trạng thái. {queue.error}</p>}
      {queue.data && !queue.data.worker_online && !queue.error && (
        <details className="worker-help" open={items.some(pending)}>
          <summary>Worker đang tắt. Cách chạy trên Windows</summary>
          <p>
            Trong PowerShell, mở thư mục <code>apps\backend</code> rồi chạy lệnh sau. Giữ cửa sổ này mở
            trong lúc xử lý.
          </p>
          <code>&amp; &apos;D:\PhimAI\.venv\Scripts\python.exe&apos; -m app.worker</code>
        </details>
      )}
      <div className="filters">
        <div className="row tabs">
          {filters.map((label, i) => (
            <button
              key={label}
              aria-pressed={filter === i}
              onClick={() => {
                setFilter(i);
                show(20);
              }}
            >
              {label} <small>{items.filter((j) => matches(j, i)).length}</small>
            </button>
          ))}
        </div>
        <label className="pick">
          <select
            aria-label="Lọc theo phim"
            value={project}
            onChange={(e) => selectProject(e.target.value)}
          >
            <option value="">Tất cả phim</option>
            {Array.from(films, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!queue.data ? (
        <Loading error={queue.error} retry={() => queue.refresh()} />
      ) : !visible.length ? (
        <div className="blank">
          <ListChecks />
          <h2>{filter || project ? "Không có tác vụ phù hợp" : "Chưa có tác vụ"}</h2>
          <p>Gắn video trong Phân cảnh để kiểm tra clip hoặc vào Tổng quan để xuất MP4.</p>
          {filter || project ? (
            <button
              className="soft"
              onClick={() => {
                selectProject("");
                setFilter(0);
              }}
            >
              Xóa bộ lọc
            </button>
          ) : (
            <Link href="/projects" className="primary">
              Mở dự án <ArrowUpRight />
            </Link>
          )}
        </div>
      ) : (
        <div className="task-list">
          {visible.slice(0, limit).map((j) => {
            const changed = j.asset_id !== j.current_asset_id;
            const link = "/projects/" + j.project_id + "/storyboard?scene=" + j.scene_id;
            const hasActive = items.some(
              (other) =>
                other.scene_id === j.scene_id &&
                other.project_id === j.project_id &&
                other.asset_id === j.asset_id &&
                pending(other),
            );
            return (
              <article key={j.id} className="task-row">
                <div className="task-icon">{j.kind === "export" ? <Film /> : <ScanLine />}</div>
                <div className="task-meta">
                  <div className="row wrapline">
                    <h3>{j.kind === "export" ? "Xuất MP4" : "Kiểm tra clip"}</h3>
                    <JobStatus job={j} />
                  </div>
                  {j.kind === "export" ? (
                    <>
                      <p>{j.input_json.project_title}</p>
                      <small>
                        {j.input_json.scenes.length} cảnh · {j.input_json.seconds} giây ·{" "}
                        {j.input_json.ratio} · H.264 · 24 fps · Không tiếng
                      </small>
                    </>
                  ) : (
                    <>
                      <p>{j.input_json.name}</p>
                      <small>
                        {j.project_title} · Cảnh {j.input_json.scene_number}
                        {j.input_json.scene_title && " · " + j.input_json.scene_title}
                      </small>
                    </>
                  )}
                  <ProbeInfo job={j} />
                  <details>
                    <summary>Chi tiết tác vụ</summary>
                    <small>
                      Mã {j.id} · {j.attempts} lần nhận việc
                    </small>
                    <small>Đã gửi {new Date(j.created_at).toLocaleString("vi-VN")}</small>
                    {j.finished_at && (
                      <small>
                        {states[j.status][0]} lúc {new Date(j.finished_at).toLocaleString("vi-VN")}
                      </small>
                    )}
                    {j.provider_task_id && <small>Mã dịch vụ {j.provider_task_id}</small>}
                    {j.kind === "export" &&
                      j.input_json.scenes.map((s) => (
                        <small key={s.scene_id}>
                          Cảnh {s.scene_number} · {s.scene_title} · {s.name} · {s.scene_seconds} giây
                        </small>
                      ))}
                  </details>
                </div>
                <div className="task-controls">
                  <small>
                    {new Date(j.created_at).toLocaleString("vi-VN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </small>
                  {j.kind === "export" && j.output_asset_id && (
                    <a className="soft" href={fileUrl(j.output_asset_id) + "?download=true"}>
                      <Download /> Tải MP4
                    </a>
                  )}
                  {j.trashed ? (
                    <small>Phim trong thùng rác</small>
                  ) : j.kind === "export" ? (
                    <Link className="link" href={"/projects/" + j.project_id + "#mp4"}>
                      Mở bản dựng <ArrowUpRight />
                    </Link>
                  ) : j.scene_position === null ? (
                    <small>Cảnh đã xóa</small>
                  ) : (
                    <>
                      {changed && <small>Cảnh đã đổi tư liệu</small>}
                      <Link className="link" href={link}>
                        Mở cảnh {j.scene_position + 1} <ArrowUpRight />
                      </Link>
                    </>
                  )}
                  <JobAction
                    job={j}
                    refresh={queue.refresh}
                    disabled={!!queue.error || (j.status !== "queued" && hasActive)}
                  />
                </div>
              </article>
            );
          })}
          {limit < visible.length && (
            <button className="soft" onClick={() => show(limit + 20)}>
              Xem thêm
            </button>
          )}
        </div>
      )}
    </main>
  );
}
