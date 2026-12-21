"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Star,
  Plus,
  Film as FilmIcon,
  ArchiveRestore,
  Copy,
  Trash2,
  HardDrive,
  ArrowUpRight,
} from "lucide-react";
import { Loading, Media, Modal, useData } from "@/components/studio-ui";
import { request, errorText, clock, type Summary, type Asset } from "@/lib/film";
import { oldDrafts, importDraft, type Legacy } from "@/lib/library";
export default function Projects() {
  const data = useData<Summary[]>("/projects"),
    assets = useData<Asset[]>("/assets");
  const [mode, tab] = useState(0),
    [q, search] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Legacy[] | null>(null);
  const router = useRouter();
  const films = data.value?.filter(
    (f) =>
      (mode === 2 ? f.deleted_at : !f.deleted_at && (!mode || f.favorite)) &&
      f.title.toLowerCase().includes(q.trim().toLowerCase()),
  );
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setErr("");
    try {
      await task();
      data.refresh();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function action(f: Summary, op: string) {
    void run(async () => {
      const path = "/projects/" + f.id;
      if (op === "copy") {
        const copy = await request<{ id: string }>(path + "/copy?revision=" + f.revision, "POST");
        router.push("/projects/" + copy.id);
      } else await request(path + "/" + op + "?revision=" + f.revision, "POST");
    });
  }
  return (
    <main className="bound page">
      <div className="headline">
        <div>
          <div className="eyebrow">Không gian sáng tạo</div>
          <h1>
            Dự án <em>của tôi</em>
          </h1>
        </div>
        <div className="row wrapline">
          <button
            className="soft"
            disabled={busy}
            onClick={() => run(async () => setDrafts(await oldDrafts()))}
          >
            <HardDrive />
            Nhập bản nháp cũ
          </button>
          <Link className="primary" href="/">
            <Plus />
            Tạo phim
          </Link>
        </div>
      </div>
      <div className="filters">
        <div className="row tabs">
          {["Tất cả", "Yêu thích", "Thùng rác"].map((s, i) => (
            <button key={s} aria-pressed={i === mode} onClick={() => tab(i)}>
              {s}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Tìm phim"
          placeholder="Tìm theo tên phim"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {err && <p role="alert">{err}</p>}
      {!films ? (
        <Loading error={data.error} retry={data.refresh} />
      ) : !films.length ? (
        <div className="blank">
          <FilmIcon />
          <h2>
            {q
              ? "Không tìm thấy phim"
              : mode === 2
                ? "Thùng rác trống"
                : mode === 1
                  ? "Chưa có phim yêu thích"
                  : "Bắt đầu bộ phim đầu tiên"}
          </h2>
          {!mode && !q && (
            <Link href="/" className="primary">
              Viết cốt truyện
            </Link>
          )}
        </div>
      ) : (
        <div className="grid">
          {films.map((f) => {
            const content = (
              <>
                <div className="art">
                  <Media item={assets.value?.find((a) => a.id === f.cover)} />
                  <span className="stamp">
                    {f.style} · {clock(f.seconds)}
                  </span>
                </div>
                <h3 className="truncate">{f.title}</h3>
              </>
            );
            return (
              <article className="tile" key={f.id}>
                {mode === 2 ? content : <Link href={"/projects/" + f.id}>{content}</Link>}
                <div className="row spread">
                  <small>
                    {f.count} cảnh · {new Date(f.updated_at).toLocaleDateString("vi-VN")}
                  </small>
                  <div className="row action">
                    {mode === 2 ? (
                      <button className="soft" disabled={busy} onClick={() => action(f, "restore")}>
                        <ArchiveRestore />
                        Khôi phục
                      </button>
                    ) : (
                      <>
                        <button
                          aria-label="Yêu thích"
                          aria-pressed={f.favorite}
                          disabled={busy}
                          onClick={() => action(f, "favorite")}
                        >
                          <Star fill={f.favorite ? "currentColor" : "none"} />
                        </button>
                        <button aria-label="Nhân bản" disabled={busy} onClick={() => action(f, "copy")}>
                          <Copy />
                        </button>
                        <button
                          aria-label="Chuyển vào thùng rác"
                          disabled={busy}
                          onClick={() => action(f, "trash")}
                        >
                          <Trash2 />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {drafts && (
        <Modal title="Nhập từ trình duyệt" onClose={() => setDrafts(null)}>
          <p>
            Giữ nguyên bản gốc trên trình duyệt này. Tệp đã nhập trước đây sẽ được chép lên máy chủ local
            cùng dự án. Ảnh mẫu cũ không được chuyển.
          </p>
          {drafts.length === 0 && (
            <p>
              Không có bản nháp tại địa chỉ này. Kiểm tra đúng trình duyệt và địa chỉ đã dùng trước đây.
            </p>
          )}
          {drafts.map((d) => (
            <button
              className="soft"
              key={d.id}
              disabled={busy || !!data.value?.some((f) => f.id === d.id)}
              onClick={() =>
                run(async () => {
                  await importDraft(d);
                  setDrafts(null);
                  assets.refresh();
                })
              }
            >
              {d.title} {data.value?.some((f) => f.id === d.id) ? "· Đã nhập" : <ArrowUpRight />}
            </button>
          ))}
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
    </main>
  );
}
