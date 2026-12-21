"use client";
import { useState } from "react";
import Link from "next/link";
import { History, ArrowRight, Sparkles, Send, Check, X, FilePenLine } from "lucide-react";
import { useFilm } from "@/components/workspace";
import { Controls, Modal, useData } from "@/components/studio-ui";
import { generate, duration, errorText, request, type Line, type Shot } from "@/lib/film";
type Version = { revision: number; created_at: string; story: string };
export default function Script() {
  const { film, base, update, saved } = useFilm();
  const [index, focus] = useState(0),
    [input, type] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [proposal, set] = useState<{
    original: Shot;
    newLine: Line;
    reply: string;
    story: string;
  } | null>(null);
  const [history, show] = useState<Version[] | null>(null);
  const ai = useData<{ groq: boolean }>("/storyboard/models");
  const scene = film.shots[index],
    opts = { ...film, seconds: duration(film.shots) };
  const ready = film.model !== "manual" && ai.value?.groq;
  async function send() {
    if (!ready || busy || !input.trim() || !saved || scene.locked || proposal) return;
    wait(true);
    fail("");
    try {
      const result = await generate(film.story, opts, { film, focus: index, instruction: input });
      update({
        messages: [
          ...film.messages,
          { who: "user" as const, text: input, model: film.model, scene_id: scene.id },
          { who: "ai" as const, text: result.reply, model: film.model, scene_id: scene.id },
        ].slice(-1000),
      });
      set({ original: scene, newLine: result.shots[index], reply: result.reply, story: film.story });
      type("");
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="two writing">
      <div className="panel">
        <div className="row spread">
          <h2>
            <FilePenLine /> Kịch bản
          </h2>
          <button
            className="soft"
            disabled={!saved}
            onClick={async () => {
              try {
                show(await request(base + "/history"));
              } catch (e) {
                fail(errorText(e));
              }
            }}
          >
            <History />
            Lịch sử
          </button>
        </div>
        <label>
          Cốt truyện
          <textarea
            className="script"
            maxLength={4000}
            value={film.story}
            disabled={busy}
            onChange={(e) => update({ story: e.target.value })}
          />
        </label>
        <div className="row spread">
          <small>{film.story.length} / 4000</small>
          <Link className="link" href={base + "/storyboard"}>
            Mở phân cảnh <ArrowRight />
          </Link>
        </div>
        <p className="hint">
          Sửa cốt truyện giữ nguyên những cảnh đã dựng. Chọn cảnh bên dưới để viết lại lời cảnh hoặc nhờ
          trợ lý chỉnh sửa.
        </p>
        <div className="row wrapline tabs">
          {film.shots.map((s, i) => (
            <button
              key={s.id}
              disabled={busy || !!proposal}
              aria-pressed={i === index}
              onClick={() => focus(i)}
            >
              Cảnh {i + 1}
            </button>
          ))}
        </div>
        <label>
          {scene.title || "Nội dung cảnh"}
          <textarea
            rows={4}
            aria-label="Lời cảnh"
            value={scene.text}
            maxLength={600}
            disabled={scene.locked || busy}
            onChange={(e) =>
              update({
                shots: film.shots.map((s) => (s === scene ? { ...s, text: e.target.value } : s)),
              })
            }
          />
        </label>
        {scene.locked && <p>Cảnh đã khóa. Hãy mở khóa trong Phân cảnh để chỉnh sửa.</p>}
      </div>
      <aside className="panel assistant">
        <div className="row spread wrapline">
          <h2>
            <Sparkles /> Trợ lý kịch bản
          </h2>
          <Controls modelOnly value={opts} change={(v) => update({ model: v.model })} />
        </div>
        {!ready ? (
          <div className="aiNote">
            <b>{film.model === "manual" ? "Đang viết tay" : "Groq chưa sẵn sàng"}</b>
            <p>
              {ai.value?.groq
                ? "Chọn một mô hình GPT-OSS để trò chuyện về cảnh đã chọn."
                : "Bạn có thể tự biên tập ngay. Cấu hình khóa Groq để bật trợ lý AI."}
            </p>
            <Link className="link" href="/settings/ai">
              Cài đặt AI <ArrowRight />
            </Link>
          </div>
        ) : (
          <small>
            Groq nhận truyện, mô tả nhân vật, nội dung cảnh và tối đa 4 tin gần nhất với mô hình này. Ảnh
            và clip không được gửi.
          </small>
        )}
        <div className="thread">
          {[...film.messages].reverse().map((m, i) => (
            <div key={film.messages.length - i} className={"msg " + m.who}>
              {m.text}
            </div>
          ))}
        </div>
        {proposal && (
          <div className="proposal">
            <strong>{proposal.newLine.title}</strong>
            <p>{proposal.newLine.text}</p>
            <small>{proposal.newLine.camera}</small>
            {(proposal.original !== scene || proposal.story !== film.story) && (
              <p role="alert">Nội dung đã thay đổi. Hãy bỏ qua và gửi lại.</p>
            )}
            <div className="row wrapline">
              <button
                className="primary"
                disabled={proposal.original !== scene || proposal.story !== film.story}
                onClick={() => {
                  update({
                    shots: film.shots.map((s) => (s === scene ? { ...s, ...proposal.newLine } : s)),
                  });
                  set(null);
                }}
              >
                <Check />
                Áp dụng
              </button>
              <button className="soft" onClick={() => set(null)}>
                <X />
                Bỏ qua
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            maxLength={600}
            placeholder={"Góp ý cho cảnh " + (index + 1) + "…"}
            aria-label="Nhắn trợ lý"
            value={input}
            disabled={!ready || busy || !!proposal || scene.locked}
            onChange={(e) => type(e.target.value)}
          />
          <button
            aria-label="Gửi"
            className="primary"
            disabled={!saved || !input.trim() || !ready || busy || !!proposal || scene.locked}
          >
            {busy ? "Đang viết…" : <Send />}
          </button>
        </form>
      </aside>
      {history && (
        <Modal title="Lịch sử cốt truyện" onClose={() => show(null)}>
          {history.map((v) => (
            <section key={v.revision} className="version">
              <small>
                Phiên bản {v.revision} · {new Date(v.created_at).toLocaleString("vi-VN")}
              </small>
              <p>{v.story}</p>
              <button
                className="soft"
                disabled={v.story === film.story}
                onClick={() => {
                  update({ story: v.story });
                  show(null);
                }}
              >
                Khôi phục nội dung
              </button>
            </section>
          ))}
        </Modal>
      )}
    </section>
  );
}
