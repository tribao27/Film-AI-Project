import { apiBase } from "./api";
export const models = {
  manual: "Viết tay",
  "openai/gpt-oss-20b": "GPT-OSS 20B",
  "openai/gpt-oss-120b": "GPT-OSS 120B",
};
export const styles = ["Điện ảnh", "Kỳ ảo", "Hoạt hình", "Hoài niệm"];
export type Settings = {
  model: keyof typeof models;
  style: string;
  ratio: "16:9" | "9:16" | "1:1";
  seconds: number;
};
export const initial: Settings = { model: "manual", style: styles[0], ratio: "16:9", seconds: 15 };
export type Asset = {
  id: string;
  name: string;
  mime: string;
  kind: "video" | "image" | "audio";
  size_bytes: number;
  uses: number;
  history_uses?: number;
  export_uses?: number;
  created_at: string;
};
export type Person = {
  id: string;
  name: string;
  role: string;
  description: string;
  portrait: string | null;
};
export type Line = { title: string; text: string; camera: string };
export type Shot = Line & {
  id: string;
  asset_id: string | null;
  duration: number;
  locked: boolean;
  cast: string[];
};
export type Message = { who: "ai" | "user"; text: string; model: string; scene_id: string | null };
export type Film = Omit<Settings, "seconds"> & {
  id: string;
  revision: number;
  favorite: boolean;
  title: string;
  story: string;
  shots: Shot[];
  characters: Person[];
  messages: Message[];
};
export type Summary = Pick<Film, "id" | "title" | "revision" | "favorite" | "style" | "ratio"> & {
  seconds: number;
  count: number;
  cover: string | null;
  updated_at: string;
  deleted_at: string | null;
};
export type Project = Omit<Film, "shots"> & {
  seconds: number;
  shots: (Shot & { image?: string; clip?: string })[];
};
export type Board = { title: string; shots: Line[]; reply: string };
export const fileUrl = (id: string) => apiBase + "/api/v1/assets/" + id + "/content";
export const duration = (shots: Shot[]) => shots.reduce((n, s) => n + s.duration, 0);
export const clock = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, "0")).join(":");
export const atTime = (shots: Shot[], t: number) => {
  let sum = 0;
  const n = shots.findIndex((s) => (sum += s.duration) > t);
  return n < 0 ? shots.length - 1 : n;
};
export function renderFilm(film: Film, assets: Asset[]): Project {
  return {
    ...film,
    seconds: duration(film.shots),
    shots: film.shots.map((s) => {
      const a = assets.find((x) => x.id === s.asset_id);
      return {
        ...s,
        image: a?.kind === "image" ? fileUrl(a.id) : undefined,
        clip: a?.kind === "video" ? fileUrl(a.id) : undefined,
      };
    }),
  };
}
export function fresh(text = "", duration = 5): Shot {
  return {
    id: crypto.randomUUID(),
    title: "",
    text,
    camera: "",
    asset_id: null,
    locked: false,
    cast: [],
    duration,
  };
}
export function fromStory(story: string, opts: Settings, board?: Board): Film {
  const { model, style, ratio, seconds } = opts;
  const parts = story
    .split(/\n+|(?<=[.!?…])\s+/)
    .flatMap((s) => s.trim().match(/[\s\S]{1,600}/gu) ?? [])
    .filter(Boolean);
  const lines =
    board?.shots ??
    parts
      .slice(0, 24)
      .map((text) => ({
        title: text.split(/\s+/).slice(0, 6).join(" ").slice(0, 72),
        text,
        camera: "",
      }));
  const total = Math.max(lines.length, seconds);
  return {
    id: crypto.randomUUID(),
    revision: 0,
    story,
    style,
    ratio,
    model,
    favorite: false,
    title:
      board?.title ??
      (story
        .split(/[.\n!?]/)[0]
        .slice(0, 65)
        .trim() ||
        "Phim chưa đặt tên"),
    characters: [],
    messages: board ? [{ model, who: "ai", text: board.reply, scene_id: null }] : [],
    shots: lines.map((line, i) => ({
      ...fresh("", Math.floor(total / lines.length) + (i < total % lines.length ? 1 : 0)),
      ...line,
    })),
  };
}
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Không thể hoàn tất thao tác.";
export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const binary = body instanceof Blob;
  const res = await fetch(apiBase + "/api/v1" + path, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(48000),
    headers: body ? { "Content-Type": binary ? "application/octet-stream" : "application/json" } : {},
    body: binary ? body : JSON.stringify(body),
  }).catch(() => {
    throw new Error("Không kết nối được API. Kiểm tra FastAPI hoặc thử lại.");
  });
  if (!res.ok) {
    const result = await res.json().catch(() => ({}));
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Dữ liệu chưa hợp lệ. Kiểm tra nội dung, thời lượng và thử lại.",
    );
  }
  return res.json();
}
export function payload(f: Film): Film {
  const { id, revision, title, story, model, style, ratio, favorite, characters, shots, messages } = f;
  return { id, revision, title, story, model, style, ratio, favorite, characters, shots, messages };
}
export const createFilm = (film: Film) =>
  request<{ id: string; revision: number }>("/projects", "POST", payload(film));
export function upload(file: File) {
  if (file.size > 25 * 1024 * 1024) throw new Error("Mỗi tệp tối đa 25 MB.");
  return request<Asset>("/assets?name=" + encodeURIComponent(file.name), "POST", file);
}
export async function generate(
  story: string,
  opts: Settings,
  edit?: { film: Film; focus: number; instruction: string },
) {
  const f = edit?.film;
  return request<Board>("/storyboard", "POST", {
    story,
    model: opts.model,
    ratio: opts.ratio,
    style: opts.style,
    seconds: opts.seconds,
    count: f?.shots.length ?? 3,
    current: f?.shots.map(({ title, text, camera }, i) => ({
      title: title || "Cảnh " + (i + 1),
      text: text || "Cảnh trống",
      camera: camera || "Tùy chọn",
    })),
    focus: edit?.focus,
    instruction: edit?.instruction,
    history: f?.messages
      .filter((m) => m.model === opts.model && m.text.trim())
      .slice(-4)
      .map(({ who, text }) => ({ who, text })),
    cast: f?.characters
      .map((c) => [c.name, c.role, c.description].join(" · "))
      .join("\n")
      .slice(0, 2000),
  });
}
