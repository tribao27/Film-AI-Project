"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { apiBase, checkConnection, type Connection } from "@/lib/api";
import Link from "next/link";
import "./system.css";

const messages: Record<Connection | "checking", [string, string]> = {
  checking: ["Đang kiểm tra", "Đang kết nối tới FastAPI và PostgreSQL…"],
  connected: ["Studio sẵn sàng", "Đã kết nối cơ sở dữ liệu. Cả ba dịch vụ đều hoạt động."],
  offline: ["Chờ kết nối API", "Chạy FastAPI trong thư mục apps/backend. Xem lệnh trong mục Hướng dẫn."],
  unavailable: ["Chờ dữ liệu", "Kiểm tra dịch vụ PostgreSQL và tài khoản kết nối của FastAPI."],
  unconfigured: ["Chưa kết nối", "Điền DB_PASSWORD trong apps/backend/.env rồi khởi động lại FastAPI."],
  no_permission: ["Thiếu quyền", "Tài khoản ứng dụng cần quyền tạo bảng trong schema public."],
};

type State = Connection | "checking";
type Signal = "ok" | "error" | "pending";

function Service({ icon, title, label, signal, text }: {
  icon: "web" | "api" | "db"; title: string; label: string; signal: Signal; text: string;
}) {
  return (
    <li className="service">
      <div className="flex items-center justify-between gap-2">
        <span className={"tile " + icon}><Icon name={icon} size={23} /></span>
        <span className={"signal " + signal}><i />{text}</span>
      </div>
      <h3>{title}</h3>
      <p>{label}</p>
    </li>
  );
}

export default function Home() {
  const [status, setStatus] = useState<State>("checking");
  const [busy, setBusy] = useState(true);
  const [last, setLast] = useState("");
  const current = useRef<AbortController | null>(null);
  const help = useRef<HTMLDialogElement>(null);

  const refresh = useCallback(async (manual = false) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    if (manual) setBusy(true);
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    const result = await checkConnection(controller.signal);
    window.clearTimeout(timeout);
    if (current.current !== controller) return;
    setStatus(result);
    setBusy(false);
    setLast(new Date().toLocaleTimeString("vi-VN", { hour12: false }));
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(refresh, 0);
    const interval = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      current.current?.abort();
      current.current = null;
    };
  }, [refresh]);

  const [heading, detail] = messages[status];
  const waiting = status === "checking";
  const offline = status === "offline";
  const ready = status === "connected";

  return (
    <div className="system-shell">
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand flex items-center gap-2.5">
            <svg width="36" height="33" viewBox="0 0 36 33" aria-hidden="true">
              <path fill="#ffb665" d="M0 14 18 21 36 14 28 29H8Z"/>
              <path fill="#ffda9a" d="M7 14 18 1V18Z"/>
              <path fill="#fe8956" d="M20 5 28 15 20 18Z"/>
            </svg>
            <Link href="/">Phim AI</Link>
          </div>
          <nav aria-label="Hỗ trợ" className="flex items-center">
            <button onClick={() => help.current?.showModal()}><Icon name="book" />Hướng dẫn</button>
            <a href={apiBase + "/docs"} target="_blank" rel="noreferrer">Tài liệu API<Icon name="arrow" size={16} /></a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="hero-text">
            <div className="eyebrow flex items-center gap-2.5"><span />Phòng dựng phim</div>
            <div aria-live="polite">
              <h1>{heading}</h1>
              <p>{detail}</p>
            </div>
            <button className="refresh" disabled={busy} onClick={() => refresh(true)}>
              <Icon name="refresh" />{busy ? "Đang kiểm tra…" : "Kiểm tra lại"}
            </button>
          </div>
        </section>
        <section aria-labelledby="connections">
          <div className="section-heading flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="connections">Trạng thái kết nối</h2>
            <span>{last && "Cập nhật lúc " + last}</span>
          </div>
          <ul className="services grid grid-cols-1 gap-4 md:grid-cols-3">
            <Service icon="web" title="Giao diện" label="Next.js" signal="ok" text="Đang chạy" />
            <Service icon="api" title="Máy chủ API" label="FastAPI"
              signal={waiting ? "pending" : offline ? "error" : "ok"}
              text={waiting ? "Đang kiểm tra" : offline ? "Mất kết nối" : "Đang chạy"} />
            <Service icon="db" title="Cơ sở dữ liệu" label="PostgreSQL"
              signal={waiting || offline ? "pending" : ready ? "ok" : "error"}
              text={waiting ? "Đang kiểm tra" : offline ? "Chưa kiểm tra" : ready ? "Đã kết nối" :
                status === "no_permission" ? "Thiếu quyền" : "Chưa kết nối"} />
          </ul>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Icon name="monitor" size={16} />Môi trường local</span>
          <span>Tự kiểm tra mỗi 15 giây</span>
        </footer>
      </main>
      <dialog ref={help} aria-labelledby="help-title">
        <div className="flex items-center justify-between">
          <h2 id="help-title">Chạy Phim AI trên máy</h2>
          <button aria-label="Đóng" onClick={() => help.current?.close()}><Icon name="close" size={21} /></button>
        </div>
        <p>Điền mật khẩu của <code>phim_ai_app</code> vào <code>DB_PASSWORD</code> trong <code>apps/backend/.env</code> ở lần đầu.</p>
        <h3>CMD 1 · Giao diện</h3>
        <pre><code>{String.raw`cd /d E:\phim-AI\apps\web
npm run dev`}</code></pre>
        <h3>CMD 2 · Backend</h3>
        <pre><code>{String.raw`cd /d E:\phim-AI\apps\backend
D:\PhimAI\.venv\Scripts\activate
uvicorn app.main:app --reload`}</code></pre>
        <p>Giữ hai cửa sổ mở. Chọn <a href={apiBase + "/docs"} target="_blank" rel="noreferrer">Tài liệu API</a> để thử các API. Nhấn <code>Ctrl+C</code> ở mỗi cửa sổ để dừng.</p>
      </dialog>
    </div>
  );
}
