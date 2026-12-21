"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Server, Settings2, Orbit, ArrowUpRight } from "lucide-react";
import { Loading, Controls, StylePicker, useData } from "@/components/studio-ui";
import { request, errorText, type Settings } from "@/lib/film";
export default function SettingsPage() {
  const prefs = useData<Settings>("/settings"),
    ai = useData<{ groq: boolean }>("/storyboard/models");
  const [draft, edit] = useState<Settings | null>(null),
    [status, report] = useState(""),
    [busy, wait] = useState(false);
  const value = draft ?? prefs.value;
  function change(s: Settings) {
    edit(s);
    report("");
  }
  return (
    <main className="bound page">
      <div className="headline">
        <div>
          <div className="eyebrow">Tùy chỉnh</div>
          <h1>
            Cài đặt <em>AI</em>
          </h1>
        </div>
        <Link className="soft" href="/system">
          <Server />
          Trạng thái hệ thống
        </Link>
      </div>
      <div className="two">
        <section className="panel">
          <h2>
            <Settings2 /> Mặc định cho phim mới
          </h2>
          {!value ? (
            <Loading error={prefs.error} retry={prefs.refresh} />
          ) : (
            <>
              <p>Mô hình viết kịch bản, khung hình và thời lượng mục tiêu</p>
              <Controls value={value} change={change} />
              <StylePicker style={value.style} onChange={(style) => change({ ...value, style })} />
              <p>
                Viết tay dùng chính câu chữ bạn nhập. GPT-OSS gửi nội dung tới Groq khi bạn bấm tạo hoặc
                nhắn trợ lý. Ảnh và clip lưu trên máy.
              </p>
              <button
                className="primary"
                disabled={busy || (value.model !== "manual" && !ai.value?.groq)}
                onClick={async () => {
                  wait(true);
                  try {
                    edit(await request("/settings", "PUT", value));
                    report("Đã lưu cài đặt cho dự án mới.");
                  } catch (e) {
                    report(errorText(e));
                  } finally {
                    wait(false);
                  }
                }}
              >
                <Check />
                Lưu cài đặt
              </button>
              {status && <p role="status">{status}</p>}
            </>
          )}
        </section>
        <section className="panel">
          <h2>
            <Orbit /> Groq · Trợ lý kịch bản
          </h2>
          {!ai.value ? (
            <Loading error={ai.error} retry={ai.refresh} />
          ) : (
            <>
              <strong className="badge">
                {ai.value.groq ? "Đã cấu hình khóa" : "Chưa có khóa API"}
              </strong>
              <p>
                Đặt <code>GROQ_API_KEY</code> trong <code>apps/backend/.env</code>, lưu và khởi động lại
                Uvicorn. Tình trạng này chỉ xác nhận có khóa. Phản hồi đầu tiên mới xác nhận dịch vụ chấp
                nhận khóa.
              </p>
              <div className="row wrapline">
                <button className="soft" onClick={ai.refresh}>
                  Đọc lại cấu hình
                </button>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="link"
                >
                  Lấy khóa Groq
                  <ArrowUpRight />
                </a>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
