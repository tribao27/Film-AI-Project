"use client";

import { useRef, useState } from "react";
import { Check, CirclePlay, History, Lock, ChevronRight, ImagePlus } from "lucide-react";
import { type Shot } from "@/lib/film";
import { Loading, Media, Modal, useData } from "./studio-ui";
import { useFilm } from "./workspace";

type Version = {
  version: number;
  asset_id: string;
  name: string;
  kind: "image" | "video";
  mime: string;
  size_bytes: number;
  created_at: string | null;
};

type VersionProps = {
  scene: Shot;
  number: number;
  choose: (id: string) => void;
};

export function SceneVersions(props: VersionProps) {
  const { assets, saved } = useFilm();
  const [open, show] = useState(false);
  const active = assets.find((item) => item.id === props.scene.asset_id);
  return (
    <>
      <button className="version-entry" disabled={!saved} onClick={() => show(true)}>
        <History />
        <span>
          <strong>Phiên bản tư liệu</strong>
          <small className="truncate">{active?.name ?? "Xem lại ảnh và clip đã gắn"}</small>
        </span>
        <ChevronRight />
      </button>
      {open && (
        <Modal title="Phiên bản tư liệu" wide onClose={() => show(false)}>
          <VersionHistory
            {...props}
            choose={(id) => {
              props.choose(id);
              show(false);
            }}
          />
        </Modal>
      )}
    </>
  );
}

function VersionHistory({ scene, number, choose }: VersionProps) {
  const { film, base, saved } = useFilm();
  const { value, error, refresh } = useData<Version[]>(
    `${base}/scenes/${scene.id}/versions?revision=${film.revision}`,
  );
  if (!value) return <Loading error={error} retry={refresh} />;
  if (!value.length)
    return (
      <div className="blank">
        <ImagePlus />
        <h3>Cảnh {number} chưa có phiên bản</h3>
        <p>Gắn ảnh hoặc clip vào cảnh để lưu bản đầu tiên. Mỗi tệp mới sẽ tạo thêm một phiên bản.</p>
      </div>
    );

  return (
    <>
      <div className="row spread version-info">
        <span className="truncate">
          Cảnh {number}
          {scene.title && " · " + scene.title}
        </span>
        <small>{value.length} phiên bản</small>
      </div>
      <Comparison
        versions={value}
        current={scene.asset_id}
        locked={scene.locked || !saved}
        choose={choose}
      />
      {scene.locked ? (
        <p className="hint row">
          <Lock />
          Mở khóa cảnh để đổi phiên bản.
        </p>
      ) : (
        <p className="hint">
          {value.length === 1
            ? "Chọn “Thay tư liệu” trong Phân cảnh để thêm bản thứ hai."
            : "Chọn số phiên bản ở mỗi bên để so sánh. Đổi bản chỉ thay tư liệu của cảnh này."}
        </p>
      )}
    </>
  );
}

function Comparison({
  versions,
  current,
  locked,
  choose,
}: {
  versions: Version[];
  current: string | null;
  locked: boolean;
  choose: (id: string) => void;
}) {
  const [pair, setPair] = useState(() => {
    const first = versions.find((v) => v.asset_id === current) ?? versions[0];
    const second = versions.find((v) => v !== first);
    return second ? [first, second] : [first];
  });
  const cards = useRef<HTMLDivElement>(null);
  const [error, fail] = useState("");

  function change(side: number, version: number) {
    const next = versions.find((v) => v.version === version);
    if (!next) return;
    fail("");
    setPair(pair.map((v, i) => (i === side ? next : v === next ? pair[side] : v)));
  }

  async function playBoth() {
    const videos = Array.from(cards.current?.querySelectorAll("video") ?? []);
    fail("");
    try {
      await Promise.all(
        videos.map((video) => {
          video.muted = true;
          video.currentTime = 0;
          return video.play();
        }),
      );
    } catch {
      videos.forEach((video) => video.pause());
      fail("Không thể phát đồng thời. Hãy thử phát từng clip.");
    }
  }

  return (
    <>
      <div className="version-pair" ref={cards}>
        {pair.map((v, i) => {
          const active = current === v.asset_id;
          const label = i === 0 ? "A" : "B";
          return (
            <section className="take" aria-label={"Bản " + label} data-active={active} key={label}>
              <header className="row spread">
                <div className="row">
                  {pair.length > 1 && <b>{label}</b>}
                  <label className="pick">
                    <select
                      aria-label={"Phiên bản " + label}
                      value={v.version}
                      onChange={(event) => change(i, Number(event.target.value))}
                    >
                      {versions.map((option) => (
                        <option value={option.version} key={option.version}>
                          Bản {option.version}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <small>
                  {v.kind === "image" ? "Ảnh" : "Video"} · {Math.ceil(v.size_bytes / 1024)} KB
                </small>
              </header>
              <div className="art viewer">
                <Media key={v.asset_id} item={{ id: v.asset_id, name: v.name, kind: v.kind }} play />
              </div>
              <div>
                <strong className="truncate" title={v.name}>
                  {v.name}
                </strong>
                <small>
                  {v.created_at
                    ? new Date(v.created_at).toLocaleString("vi-VN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "Có sẵn trước khi nâng cấp"}
                </small>
              </div>
              {active ? (
                <span className="row take-active">
                  <Check /> Đang dùng
                </span>
              ) : (
                <button className="primary" disabled={locked} onClick={() => choose(v.asset_id)}>
                  Dùng bản này
                </button>
              )}
            </section>
          );
        })}
      </div>
      {pair.length === 2 && pair.every((v) => v.kind === "video") && (
        <button className="soft" onClick={playBoth}>
          <CirclePlay /> Phát cả hai từ đầu
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
