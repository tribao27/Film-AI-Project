"use client";
import { useState } from "react";
import { Library, Download, Trash2 } from "lucide-react";
import { Loading, Modal, Media, UploadButton, useData } from "@/components/studio-ui";
import { request, fileUrl, errorText, type Asset } from "@/lib/film";
export default function LibraryPage() {
  const data = useData<Asset[]>("/assets");
  const [mode, filter] = useState(""),
    [query, search] = useState(""),
    [item, open] = useState<Asset | null>(null),
    [error, fail] = useState("");
  const visible = data.value?.filter(
    (a) => (!mode || mode === a.kind) && a.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main className="bound page">
      <div className="headline">
        <div>
          <div className="eyebrow">Kho tư liệu</div>
          <h1>
            Thư viện <em>của tôi</em>
          </h1>
        </div>
        <UploadButton done={() => data.refresh()} />
      </div>
      <p className="hint">JPG, PNG, WebP, MP4, WebM, MP3 hoặc WAV · Tối đa 25 MB mỗi tệp</p>
      <div className="filters">
        <div className="row tabs">
          {Object.entries({ "": "Tất cả", image: "Ảnh", video: "Video", audio: "Âm thanh" }).map(
            ([key, label]) => (
              <button key={key} aria-pressed={mode === key} onClick={() => filter(key)}>
                {label}
              </button>
            ),
          )}
        </div>
        <input
          aria-label="Tìm tư liệu"
          placeholder="Tìm tên tệp"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {!visible ? (
        <Loading error={data.error} retry={data.refresh} />
      ) : !visible.length ? (
        <div className="blank">
          <Library />
          <h2>{query || mode ? "Không có tệp phù hợp" : "Thư viện còn trống"}</h2>
          <p>Ảnh và video tải lên sẽ có thể dùng lại trong các dự án.</p>
        </div>
      ) : (
        <div className="grid">
          {visible.map((a) => (
            <button
              key={a.id}
              className="tile"
              onClick={() => {
                open(a);
                fail("");
              }}
            >
              <span className="art">
                <Media item={a} />
              </span>
              <b className="truncate">{a.name}</b>
              <small>
                {a.mime} · {Math.ceil(a.size_bytes / 1024)} KB · {a.uses} lượt gắn
                {!!a.history_uses && ` · ${a.history_uses} bản lưu`}
                {!!a.export_uses && " · Đã dùng để xuất MP4"}
              </small>
            </button>
          ))}
        </div>
      )}
      {item && (
        <Modal title={item.name} wide onClose={() => open(null)}>
          <div className="art viewer">
            <Media item={item} play />
          </div>
          <div className="row spread">
            <a className="soft" href={fileUrl(item.id) + "?download=true"}>
              <Download />
              Tải xuống
            </a>
            <button
              disabled={!!item.uses || !!item.history_uses || !!item.export_uses}
              className="soft"
              onClick={async () => {
                if (!confirm("Xóa vĩnh viễn tệp " + item.name + " khỏi máy chủ?")) return;
                try {
                  await request("/assets/" + item.id, "DELETE");
                  open(null);
                  data.refresh();
                } catch (e) {
                  fail(errorText(e));
                }
              }}
            >
              <Trash2 />
              Xóa tệp
            </button>
          </div>
          {!!item.uses && <p>Tệp đang gắn với cảnh hoặc nhân vật, kể cả trong thùng rác.</p>}
          {!!item.export_uses && (
            <p>Tệp thuộc một lần xuất MP4. Hệ thống giữ lại để bạn có thể tải hoặc thử lại.</p>
          )}
          {!!item.history_uses && (
            <p>
              Tệp được giữ trong lịch sử phiên bản để bạn có thể khôi phục, kể cả sau khi gỡ khỏi cảnh.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </main>
  );
}
