"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react";
import {
  ArrowLeft,
  CheckCheck,
  FilePenLine,
  Users,
  Clapperboard,
  LayoutGrid,
  Download,
} from "lucide-react";
import { request, errorText, duration, renderFilm, payload, type Asset, type Film } from "@/lib/film";
import { ExportModal } from "./preview";
import { Loading, useData } from "./studio-ui";

type Context = {
  film: Film;
  update: (patch: Partial<Film>, immediate?: boolean) => void;
  assets: Asset[];
  added: (a: Asset) => void;
  base: string;
  saved: boolean;
};
const StudioContext = createContext<Context | null>(null);
export function useFilm() {
  return useContext(StudioContext)!;
}

export function Workspace({ id, children }: { id: string; children: ReactNode }) {
  const result = useData<Film>("/projects/" + id);
  const library = useData<Asset[]>("/assets");
  if (!result.value || !library.value)
    return (
      <Loading
        error={result.error || library.error}
        retry={() => {
          result.refresh();
          library.refresh();
        }}
      />
    );
  return (
    <Session key={result.value.id} initial={result.value} library={library.value}>
      {children}
    </Session>
  );
}

function Session({
  initial,
  library,
  children,
}: {
  initial: Film;
  library: Asset[];
  children: ReactNode;
}) {
  const [assets, list] = useState(library),
    [film, setFilm] = useState(initial),
    [error, fail] = useState(""),
    [saved, mark] = useState(true),
    [dialog, show] = useState(false);
  const current = useRef(initial),
    revision = useRef(initial.revision),
    saving = useRef(false),
    dirty = useRef(false),
    timer = useRef<number | undefined>(undefined);
  const base = "/projects/" + film.id,
    path = usePathname();
  const router = useRouter(),
    destination = useRef<string | null>(null);
  async function flush() {
    window.clearTimeout(timer.current);
    if (saving.current || !dirty.current) return;
    saving.current = true;
    fail("");
    try {
      // Serialize revisions and coalesce changes made during an earlier request.
      while (dirty.current) {
        const snapshot = current.current;
        if (!snapshot.title.trim() || !snapshot.story.trim())
          throw Error("Cần tên phim và cốt truyện để lưu.");
        const data = await request<{ revision: number }>(base, "PUT", {
          ...payload(snapshot),
          revision: revision.current,
        });
        revision.current = data.revision;
        dirty.current = current.current !== snapshot;
      }
      current.current = { ...current.current, revision: revision.current };
      setFilm(current.current);
      mark(true);
      if (destination.current) {
        router.push(destination.current);
        destination.current = null;
      }
    } catch (e) {
      destination.current = null;
      fail(errorText(e));
    } finally {
      saving.current = false;
    }
  }
  function update(patch: Partial<Film>, immediate = false) {
    const next = { ...current.current, ...patch };
    current.current = next;
    setFilm(next);
    mark(false);
    dirty.current = true;
    window.clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = window.setTimeout(() => void flush(), 400);
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function guard(e: MouseEvent) {
      const a = (e.target as Element)?.closest("a");
      if (!dirty.current || !a || a.pathname.startsWith(base) || e.ctrlKey || e.metaKey) return;
      if (a.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      destination.current = a.pathname + a.search + a.hash;
      void flush();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guard, true);
      void flush();
    };
    // The session is keyed by project id. Saving reads the most recent snapshot from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const links = [
    ["", "Tổng quan", LayoutGrid],
    ["/script", "Kịch bản", FilePenLine],
    ["/characters", "Nhân vật", Users],
    ["/storyboard", "Phân cảnh", Clapperboard],
  ] as const;
  return (
    <StudioContext.Provider
      value={{ film, update, assets, added: (a) => list((old) => [a, ...old]), base, saved }}
    >
      <main className="workspace bound">
        <header className="row spread project-head">
          <Link href="/projects" aria-label="Về dự án" className="round">
            <ArrowLeft />
          </Link>
          <input
            aria-label="Tên phim"
            maxLength={90}
            value={film.title}
            onChange={(e) => update({ title: e.target.value })}
          />
          <span role="status" className="row save">
            {error ? (
              "Chưa lưu"
            ) : saved ? (
              <>
                <CheckCheck />
                Đã lưu
              </>
            ) : (
              "Đang lưu…"
            )}
          </span>
          <button className="primary" disabled={!saved} onClick={() => show(true)}>
            <Download />
            Xuất phim
          </button>
        </header>
        {error && (
          <div className="row wrapline">
            <p role="alert">{error}</p>
            <button className="soft" onClick={flush}>
              Thử lưu lại
            </button>
            <button
              className="soft"
              onClick={() => {
                if (confirm("Bỏ thay đổi chưa lưu và tải lại từ PostgreSQL?")) {
                  dirty.current = false;
                  location.reload();
                }
              }}
            >
              Tải bản trên máy chủ
            </button>
          </div>
        )}
        <div className="subbar row spread">
          <nav className="row tabs">
            {links.map(([href, label, Icon]) => (
              <Link
                key={href}
                href={base + href}
                aria-current={path === base + href ? "page" : undefined}
              >
                <Icon />
                {label}
              </Link>
            ))}
          </nav>
          <small>
            {film.style} · {film.ratio} · {duration(film.shots)} giây
          </small>
        </div>
        {children}
        {dialog && <ExportModal film={renderFilm(film, assets)} close={() => show(false)} />}
      </main>
    </StudioContext.Provider>
  );
}
