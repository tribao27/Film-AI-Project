"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CircleCheck,
  CircleHelp,
  Clock3,
  LoaderCircle,
  RefreshCw,
  ScanLine,
  TriangleAlert,
  X,
} from "lucide-react";
import { request, errorText, type Shot } from "@/lib/film";

export const states = {
  queued: ["Đang chờ", Clock3],
  running: ["Đang kiểm tra", LoaderCircle],
  succeeded: ["Hoàn tất", CircleCheck],
  failed: ["Thất bại", TriangleAlert],
  cancelled: ["Đã hủy", X],
  needs_review: ["Cần kiểm tra", CircleHelp],
} as const;
export type ExportScene = {
  scene_id: string;
  scene_title: string;
  scene_number: number;
  scene_seconds: number;
  asset_id: string | null;
  name: string | null;
  clip_ms: number;
  state: "missing" | "unchecked" | "checking" | "ready" | "short" | "failed";
  message: string;
};
type MediaInfo = {
  width: number;
  height: number;
  duration_ms: number;
  codec: string | null;
};
type BaseJob = {
  id: string;
  project_id: string;
  provider: string;
  provider_task_id: string | null;
  status: keyof typeof states;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  project_title: string;
  scene_position: number | null;
  current_asset_id: string | null;
  trashed: boolean;
  attempts: number;
  error_message: string | null;
};
export type ExportJob = BaseJob & {
  kind: "export";
  scene_id: null;
  asset_id: null;
  output_asset_id: string | null;
  input_json: {
    project_title: string;
    seconds: number;
    ratio: string;
    revision: number;
    scenes: ExportScene[];
  };
  result_json: (MediaInfo & { name: string; size_bytes: number; fps: number }) | null;
};
type ProbeJob = BaseJob & {
  kind: "probe";
  scene_id: string;
  asset_id: string;
  input_json: {
    name: string;
    scene_title: string;
    scene_number: number;
    scene_seconds: number;
    size_bytes: number;
  };
  result_json: (MediaInfo & { estimated: boolean }) | null;
};
export type Job = ProbeJob | ExportJob;
type Queue = { items: Job[]; worker_online: boolean; checks?: ExportScene[]; revision?: number };
export const pending = (j: Job) => j.status === "running" || j.status === "queued";
export const retryable = (j: Job) =>
  !j.trashed &&
  (j.kind === "probe" || j.kind === "export") &&
  j.provider === "local" &&
  !j.provider_task_id &&
  (j.status === "failed" || j.status === "cancelled");

export function useJobs(pid?: string, exportRevision?: number) {
  const path = (exportRevision === undefined ? "/jobs" : "/exports") + (pid ? "?project_id=" + pid : "");
  const [data, setData] = useState<Queue>();
  const [error, fail] = useState("");
  const [change, reload] = useState(0);
  useEffect(() => {
    let active = true,
      timer: number;
    async function read() {
      let delay = 10000;
      try {
        const queue = await request<Queue>(path);
        if (!active) return;
        setData(queue);
        fail("");
        if (queue.items.some(pending) || queue.checks?.some((s) => s.state === "checking")) delay = 2000;
      } catch (e) {
        if (!active) return;
        fail(errorText(e));
        delay = 5000;
      }
      timer = window.setTimeout(read, delay);
    }
    void read();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [path, change, exportRevision]);
  function refresh(job?: Job) {
    if (job) setData((q) => q && { ...q, items: [job, ...q.items.filter((j) => j.id !== job.id)] });
    reload((n) => n + 1);
  }
  return { data, error, refresh };
}

export function JobStatus({ job }: { job: Job }) {
  const [title, Icon] = states[job.status];
  return (
    <span className={"job-state " + job.status}>
      <Icon className={job.status === "running" ? "spin" : ""} />
      {job.kind === "export" && job.status === "running" ? "Đang ghép" : title}
    </span>
  );
}

export function WorkerStatus({ online }: { online: boolean }) {
  return (
    <span className="worker-status" data-online={online}>
      <Activity />
      {online ? "Worker đang chạy" : "Worker đang tắt"}
    </span>
  );
}

export function ProbeInfo({ job, duration }: { job: Job; duration?: number }) {
  if (job.error_message) return <p className="job-failure">{job.error_message}</p>;
  if (job.kind !== "probe" || !job.result_json) return null;
  const info = job.result_json;
  const seconds = info.duration_ms / 1000;
  const short = duration !== undefined && seconds < duration - 0.05;
  return (
    <div className="probe-info">
      <strong>
        {info.width} × {info.height}
      </strong>
      <span>
        {info.estimated ? "≈ " : ""}
        {seconds.toLocaleString("vi-VN", { maximumFractionDigits: 3 })} giây
      </span>
      {info.codec && <span>{info.codec.toUpperCase()}</span>}
      {short && <small>Clip ngắn hơn cảnh {duration} giây. Bản xem thử giữ khung hình cuối.</small>}
    </div>
  );
}

type ActionProps = {
  job?: Job;
  input?: { project_id: string; scene_id: string; asset_id: string };
  refresh: (job?: Job) => void;
  disabled?: boolean;
};
export function JobAction({ job, input, refresh, disabled }: ActionProps) {
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const key = useRef("");
  const inFlight = useRef(false);
  const cancel = job?.status === "queued";
  const retry = job && retryable(job);
  if (!input && !cancel && !retry) return null;

  async function run() {
    if (inFlight.current) return;
    inFlight.current = true;
    wait(true);
    fail("");
    // Reuse the same request key if the connection drops after the server accepts the job.
    key.current ||= crypto.randomUUID();
    const path = job ? "/jobs/" + job.id + (cancel ? "/cancel" : "/retry") : "/jobs";
    try {
      const result = await request<Job>(
        path,
        "POST",
        cancel ? undefined : { ...input, request_key: key.current },
      );
      key.current = "";
      refresh(result);
    } catch (e) {
      fail(errorText(e));
      refresh();
    } finally {
      wait(false);
      inFlight.current = false;
    }
  }
  return (
    <div className="job-action">
      <button
        type="button"
        className={input ? "primary" : "soft"}
        disabled={disabled || busy}
        onClick={run}
      >
        {busy ? (
          <LoaderCircle className="spin" />
        ) : cancel ? (
          <X />
        ) : retry ? (
          <RefreshCw />
        ) : (
          <ScanLine />
        )}
        {cancel
          ? "Hủy tác vụ"
          : retry
            ? job?.kind === "export"
              ? "Thử lại bản này"
              : "Thử lại"
            : "Kiểm tra clip"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function SceneCheck({
  scene,
  project,
  saved,
  queue,
  job,
}: {
  scene: Shot;
  project: string;
  saved: boolean;
  queue: ReturnType<typeof useJobs>;
  job?: Job;
}) {
  const active = job && pending(job);
  const action = job && (active || retryable(job)) ? job : undefined;
  return (
    <div className="scene-check">
      <div className="row spread wrapline">
        <Link className="link" href={"/tasks?project=" + project}>
          <Activity />
          Tác vụ
        </Link>
        {job && <JobStatus job={job} />}
      </div>
      {job && <ProbeInfo job={job} duration={scene.duration} />}
      {!job && <small>Đọc độ phân giải, thời lượng và định dạng của clip trên máy.</small>}
      {queue.error ? (
        <p role="alert">{queue.error}</p>
      ) : (
        queue.data &&
        !queue.data.worker_online && (
          <small>
            Worker đang tắt. Tác vụ sẽ chờ đến khi bạn chạy <code>python -m app.worker</code>.
          </small>
        )
      )}
      {scene.asset_id && (
        <JobAction
          key={action?.id ?? scene.asset_id}
          job={action}
          input={
            action ? undefined : { project_id: project, scene_id: scene.id, asset_id: scene.asset_id }
          }
          refresh={queue.refresh}
          disabled={!saved || !queue.data || !!queue.error}
        />
      )}
    </div>
  );
}
