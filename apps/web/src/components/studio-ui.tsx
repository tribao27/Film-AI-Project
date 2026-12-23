"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useEffect, useState, type ReactNode } from "react";
import {
  X,
  Orbit,
  Monitor,
  Timer,
  Sparkles,
  Settings2,
  Library,
  ListChecks,
  FolderOpen,
  House,
  Film,
  ImageIcon,
  Music,
  Video,
  Upload,
  LoaderCircle,
  Server,
} from "lucide-react";
import {
  models,
  fileUrl,
  styles,
  upload,
  errorText,
  type Asset,
  type Settings,
  request,
} from "@/lib/film";
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={"studio-modal" + (wide ? " wide" : "")}
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-body">
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Nav() {
  const path = usePathname();
  const [help, setHelp] = useState(false);
  if (path === "/system") return null;
  return (
    <header className="top">
      <div className="bound bar">
        <Link href="/" className="brand">
          <svg viewBox="0 0 42 40" fill="none" aria-hidden="true">
            <path d="m1 15 18 7L41 13 31 33H11Z" fill="var(--accent)" />
            <path d="M10 15 20 1 19 20Z" fill="currentColor" />
            <path d="M23 6 32 15 22 20Z" fill="var(--accent)" />
            <path d="M19 22 31 33H11Z" fill="currentColor" opacity=".5" />
          </svg>
          Phim AI
        </Link>
        <nav>
          {(
            [
              [House, "Tạo phim", "/"],
              [FolderOpen, "Dự án của tôi", "/projects"],
              [Library, "Thư viện", "/library"],
              [ListChecks, "Tác vụ", "/tasks"],
            ] as const
          ).map(([Icon, t, url]) => (
            <Link
              key={url}
              href={url}
              aria-current={path === url || (url !== "/" && path.startsWith(url)) ? "page" : undefined}
            >
              <Icon />
              {t}
            </Link>
          ))}
        </nav>
        <div className="row tools">
          <Link href="/settings/ai" className="round" aria-label="Cài đặt AI" title="Cài đặt AI">
            <Settings2 />
          </Link>
          <button
            className="round"
            onClick={() => setHelp(true)}
            title="Hướng dẫn"
            aria-label="Hướng dẫn"
          >
            <Orbit />
          </button>
          <Link href="/projects" aria-label="Không gian cá nhân" className="avatar">
            <Film />
          </Link>
        </div>
      </div>
      {help && (
        <Modal title="Bắt đầu với Quỹ đạo" onClose={() => setHelp(false)}>
          <p>
            Nhập truyện và chọn Viết tay để chia theo câu, hoặc dùng GPT-OSS để AI viết ba cảnh. Bạn có
            thể thêm, đổi thứ tự và khóa cảnh sau khi tạo.
          </p>
          <p>
            Chọn cảnh trong Kịch bản để trò chuyện với AI. Tạo hồ sơ nhân vật, gắn tư liệu trong Phân
            cảnh rồi bấm Xuất phim.
          </p>
          <p>Bản nháp lưu trong PostgreSQL trên máy. Đợi dấu Đã lưu trước khi rời dự án.</p>
          <Link className="soft" href="/system" onClick={() => setHelp(false)}>
            <Server />
            Kiểm tra kết nối
          </Link>
        </Modal>
      )}
    </header>
  );
}
export function Controls({
  value,
  change,
  modelOnly = false,
  hideTime = false,
}: {
  value: Settings;
  change: (value: Settings) => void;
  modelOnly?: boolean;
  hideTime?: boolean;
}) {
  return (
    <div className="row choices">
      <label className="pick">
        <Sparkles />
        <select
          aria-label="Mô hình kịch bản"
          value={value.model}
          onChange={(e) => change({ ...value, model: e.target.value as Settings["model"] })}
        >
          {Object.entries(models).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {!modelOnly && (
        <>
          <label className="pick">
            <Monitor />
            <select
              aria-label="Tỉ lệ"
              value={value.ratio}
              onChange={(e) => change({ ...value, ratio: e.target.value as Settings["ratio"] })}
            >
              {["16:9", "9:16", "1:1"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          {!hideTime && (
            <label className="pick">
              <Timer />
              <select
                aria-label="Thời lượng"
                value={value.seconds}
                onChange={(e) => change({ ...value, seconds: +e.target.value })}
              >
                {[9, 15, 30, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} giây
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
    </div>
  );
}
export function StylePicker({ style, onChange }: { style: string; onChange: (s: string) => void }) {
  return (
    <label className="pick">
      Phong cách
      <select value={style} onChange={(e) => onChange(e.target.value)}>
        {styles.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
}
export function useData<T>(path: string) {
  const [state, set] = useState<{ value?: T; error?: string }>({});
  const [count, reload] = useState(0);
  useEffect(() => {
    let active = true;
    request<T>(path)
      .then((value) => {
        if (active) set({ value });
      })
      .catch((e) => {
        if (active) set({ error: errorText(e) });
      });
    return () => {
      active = false;
    };
  }, [path, count]);
  return { ...state, refresh: () => reload((n) => n + 1) };
}
export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  return (
    <div className="blank">
      {error ? (
        <>
          <p role="alert">{error}</p>
          {retry && (
            <button className="soft" onClick={retry}>
              Thử lại
            </button>
          )}
          <Link href="/system">Kiểm tra hệ thống</Link>
        </>
      ) : (
        <span className="row">
          <LoaderCircle className="spin" />
          Đang tải…
        </span>
      )}
    </div>
  );
}
export function UploadButton({
  accept = "image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mpeg,audio/wav",
  done,
}: {
  accept?: string;
  done: (a: Asset) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, set] = useState("");
  const [busy, wait] = useState(false);
  return (
    <div>
      <input
        ref={ref}
        type="file"
        hidden
        accept={accept}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          set("");
          wait(true);
          try {
            done(await upload(file));
          } catch (e) {
            set(errorText(e));
          } finally {
            wait(false);
          }
        }}
      />
      <button type="button" disabled={busy} className="primary" onClick={() => ref.current?.click()}>
        <Upload />
        {busy ? "Đang tải…" : "Tải tệp lên"}
      </button>
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
export function Media({
  item,
  play = false,
}: {
  item?: Pick<Asset, "id" | "kind" | "name">;
  play?: boolean;
}) {
  if (!item)
    return (
      <span className="missing">
        <ImageIcon />
      </span>
    );
  if (item.kind === "image")
    return (
      <span
        className="picture"
        role="img"
        aria-label={item.name}
        style={{ backgroundImage: "url(" + fileUrl(item.id) + ")" }}
      />
    );
  if (item.kind === "video")
    return (
      <>
        <video preload="metadata" playsInline src={fileUrl(item.id)} controls={play} />
        {!play && <Video className="corner" />}
      </>
    );
  return play ? (
    <audio controls src={fileUrl(item.id)} />
  ) : (
    <span className="missing">
      <Music />
    </span>
  );
}
export function AssetPicker({
  portrait = false,
  items,
  choose,
  close,
}: {
  portrait?: boolean;
  items: Asset[];
  choose: (a: Asset, added: boolean) => void;
  close: () => void;
}) {
  const [q, set] = useState("");
  const visible = items.filter(
    (a) =>
      (a.kind === "image" || (!portrait && a.kind === "video")) &&
      a.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Modal title={portrait ? "Ảnh nhân vật" : "Chọn tư liệu"} onClose={close} wide>
      <div className="row spread wrapline">
        <input placeholder="Tìm tên tệp" value={q} onChange={(e) => set(e.target.value)} />
        <UploadButton
          accept={"image/jpeg,image/webp,image/png" + (portrait ? "" : ",video/mp4,video/webm")}
          done={(a) => choose(a, true)}
        />
      </div>
      <p className="hint">
        Tối đa 25 MB mỗi tệp. {portrait ? "Chọn JPG, WebP hoặc PNG." : "Chọn ảnh hoặc clip MP4, WebM."}
      </p>
      <div className="grid">
        {visible.map((a) => (
          <button type="button" key={a.id} onClick={() => choose(a, false)}>
            <span className="art">
              <Media item={a} />
            </span>
            <span className="truncate">{a.name}</span>
          </button>
        ))}
      </div>
      {!visible.length && <p>Chưa có tệp phù hợp. Tải lên để bắt đầu.</p>}
    </Modal>
  );
}
