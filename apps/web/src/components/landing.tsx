"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  Move3D,
  Pause,
  Play,
  Sparkles,
  ArrowRight,
  Paperclip,
  Check,
  LoaderCircle,
} from "lucide-react";
import { Controls, useData, Loading } from "./studio-ui";
import {
  styles,
  initial,
  generate,
  createFilm,
  fromStory,
  errorText,
  type Summary,
  type Settings,
} from "@/lib/film";

function Planet() {
  const host = useRef<HTMLDivElement>(null);
  const [spin, setSpin] = useState(true),
    [flat, fallback] = useState(false);
  const handle = useRef<{ setSpin: (on: boolean) => void; destroy: () => void } | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    import("@/lib/orbit")
      .then(({ mountOrbit }) => {
        if (!alive || !host.current) return;
        const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setSpin(motion);
        handle.current = mountOrbit(host.current, motion, () => fallback(true));
      })
      .catch(() => {
        if (alive) fallback(true);
      });
    return () => {
      alive = false;
      handle.current?.destroy();
      handle.current = undefined;
    };
  }, []);
  return (
    <>
      <div
        className={"orbit" + (flat ? " flat" : "")}
        ref={host}
        role="img"
        aria-label="Hành tinh Quỹ đạo"
      />
      {!flat && (
        <div className="telemetry row">
          <Move3D />
          <span>Kéo để xoay</span>
          <button
            className="round"
            aria-label={spin ? "Tạm dừng" : "Tự xoay"}
            onClick={() => {
              handle.current?.setSpin(!spin);
              setSpin(!spin);
            }}
          >
            {spin ? <Pause /> : <Play />}
          </button>
        </div>
      )}
    </>
  );
}

export default function Home() {
  const prefs = useData<Settings>("/settings"),
    list = useData<Summary[]>("/projects");
  const ai = useData<{ groq: boolean }>("/storyboard/models");
  const [story, write] = useState(""),
    [custom, config] = useState<Settings | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const opts = custom ?? prefs.value ?? initial;
  const router = useRouter(),
    field = useRef<HTMLTextAreaElement>(null);
  const recent = list.value?.filter((f) => !f.deleted_at).slice(0, 3);
  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#du-an" || hash.startsWith("#phim/")) router.replace("/projects");
  }, [router]);
  async function submit() {
    if (busy) return;
    const text = story.trim();
    if (!text) {
      fail("Nhập cốt truyện để bắt đầu.");
      field.current?.focus();
      return;
    }
    if (opts.model !== "manual" && !ai.value?.groq) {
      fail("Chưa thể dùng AI. Kiểm tra khóa Groq hoặc chọn Viết tay.");
      return;
    }
    wait(true);
    fail("");
    try {
      const board = opts.model === "manual" ? undefined : await generate(text, opts);
      const project = fromStory(text, opts, board);
      const result = await createFilm(project);
      router.push("/projects/" + result.id + "/script");
    } catch (e) {
      fail(errorText(e));
      wait(false);
    }
  }
  return (
    <main>
      <section className="space">
        <Planet />
        <div className="bound">
          <div className="copy">
            <div className="eyebrow row">Phòng sáng tạo AI</div>
            <h1>
              Một ý tưởng.
              <br />
              <em>Cả một vũ trụ.</em>
            </h1>
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <textarea
                ref={field}
                aria-label="Cốt truyện"
                maxLength={4000}
                placeholder="Kể câu chuyện bạn muốn đưa lên màn ảnh…"
                value={story}
                disabled={busy}
                onChange={(e) => {
                  write(e.target.value);
                  fail("");
                }}
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key === "Enter") void submit();
                }}
              />
              <footer className="row spread">
                <Controls
                  value={opts}
                  change={(v) => {
                    config(v);
                    fail("");
                  }}
                />
                <button className="primary" disabled={busy || !prefs.value}>
                  {busy ? <LoaderCircle className="spin" /> : <Sparkles />}
                  {busy ? "Đang tạo…" : "Tạo phân cảnh"}
                </button>
              </footer>
            </form>
            <div className="row below">
              <label className="link">
                <Paperclip />
                Nhập tệp
                <input
                  type="file"
                  accept=".txt,.md"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      if (f.size > 18000) throw Error("Tối đa 4.000 ký tự.");
                      const s = await f.text();
                      if (s.length > 4000) throw Error("Tối đa 4.000 ký tự.");
                      write(s);
                      fail("");
                    } catch (ex) {
                      fail(errorText(ex));
                    }
                  }}
                />
              </label>
              <span>
                {opts.style} · {story.length}/4000
              </span>
              <Link href="/settings/ai" className="link">
                {ai.value?.groq ? "AI đã cấu hình" : "Thiết lập AI"}
                <ArrowUpRight />
              </Link>
            </div>
            {opts.model !== "manual" && (
              <p className="hint">Khi tạo, văn bản cốt truyện sẽ được gửi tới Groq để viết ba cảnh.</p>
            )}
            {error && <p role="alert">{error}</p>}
            {prefs.error && (
              <Loading
                error={prefs.error}
                retry={() => {
                  prefs.refresh();
                  ai.refresh();
                  list.refresh();
                }}
              />
            )}
          </div>
        </div>
      </section>
      <section className="bound styles">
        <div className="row spread">
          <h2>Phong cách điện ảnh</h2>
          <Link className="link" href="/library">
            Thư viện
            <ArrowUpRight />
          </Link>
        </div>
        <div className="style-grid">
          {styles.map((s, i) => (
            <button
              className="styleCard"
              key={s}
              aria-pressed={opts.style === s}
              onClick={() => {
                config({ ...opts, style: s });
                field.current?.focus();
              }}
            >
              <span
                className="cover"
                style={{
                  backgroundImage: "url(/films/" + ["signal", "cloud", "ember", "summer"][i] + ".webp)",
                }}
              />
              <span className="row spread">
                {s}
                <span className="round">{opts.style === s ? <Check /> : <ArrowUpRight />}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="hint">
          Viết tay chia cảnh theo câu hoặc dòng, tối đa 24 cảnh. Cốt truyện gốc được lưu đầy đủ. Ảnh minh
          họa phong cách không tự gắn vào phim.
        </p>
        {!!recent?.length && (
          <section className="resume">
            <h2>Tiếp tục dự án</h2>
            {recent.map((f) => (
              <Link key={f.id} className="row spread" href={"/projects/" + f.id}>
                <b>{f.title}</b>
                <span className="row">
                  {f.count} cảnh <ArrowRight />
                </span>
              </Link>
            ))}
          </section>
        )}
      </section>
    </main>
  );
}
