"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  LockOpen,
  Trash2,
  Plus,
  Copy,
  ImagePlus,
  Clapperboard,
  Undo2,
} from "lucide-react";
import { useFilm } from "./workspace";
import { AssetPicker, Media } from "./studio-ui";
import { Preview } from "./preview";
import { SceneVersions } from "./scene-versions";
import { SceneCheck, states, useJobs } from "./jobs";
import { fresh, renderFilm, clock, type Shot } from "@/lib/film";

export default function Storyboard({ initialScene }: { initialScene?: string }) {
  const { film, assets, added, update, base, saved } = useFilm();
  const queue = useJobs(film.id);
  const [index, focus] = useState(() =>
      Math.max(
        0,
        film.shots.findIndex((shot) => shot.id === initialScene),
      ),
    ),
    [picker, open] = useState(false),
    [undo, snap] = useState<Shot[] | null>(null),
    [seek, jump] = useState(0);
  const { shots } = film,
    s = shots[index];
  const checks = shots.map((shot) =>
    queue.data?.items.find(
      (j) => j.scene_id === shot.id && j.asset_id === shot.asset_id && j.kind === "probe",
    ),
  );
  const [drag, dragging] = useState<number | null>(null);
  function select(i: number) {
    focus(i);
    jump((n) => n + 1);
  }
  function replace(next: Shot[], i: number) {
    snap(shots);
    update({ shots: next });
    select(i);
  }
  function patch(patch: Partial<Shot>, remember = false) {
    if (remember) snap(shots);
    update({ shots: shots.map((v) => (v === s ? { ...v, ...patch } : v)) }, "asset_id" in patch);
  }
  function applyAsset(id: string | null) {
    if (s.locked || id === s.asset_id) return;
    patch({ asset_id: id }, true);
    select(index);
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= shots.length || from === to) return;
    const next = shots.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    replace(next, to);
  }
  function insert(copy: boolean) {
    const next = shots.slice();
    next.splice(index + 1, 0, copy ? { ...s, id: crypto.randomUUID(), locked: false } : fresh());
    replace(next, index + 1);
  }
  return (
    <section className="two board">
      <div>
        <div className="row spread">
          <h2>
            <Clapperboard /> Bản dựng thử
          </h2>
          <button
            className="link"
            disabled={!undo}
            onClick={() => {
              if (undo) {
                update({ shots: undo });
                select(Math.min(index, undo.length - 1));
                snap(null);
              }
            }}
          >
            <Undo2 />
            Hoàn tác
          </button>
        </div>
        <Preview
          key={seek + "-" + s.id + "-" + s.duration}
          film={renderFilm(film, assets)}
          focus={index}
        />
        <div className="row spread timeline-header">
          <h3>{shots.length} phân cảnh</h3>
          <button className="soft" disabled={shots.length >= 24} onClick={() => insert(false)}>
            <Plus />
            Thêm cảnh
          </button>
        </div>
        <div className="shots">
          {shots.map((shot, i) => (
            <button
              key={shot.id}
              className="shot"
              aria-label={"Chọn cảnh " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => select(i)}
              draggable
              onDragStart={() => dragging(i)}
              onDragEnd={() => dragging(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (drag !== null) move(drag, i);
                dragging(null);
              }}
            >
              <span className="art">
                <Media item={assets.find((a) => a.id === shot.asset_id)} />
                <small className="stamp">
                  {i + 1} · {clock(shot.duration)} {shot.locked && <Lock />}
                </small>
              </span>
              <span className="truncate">{shot.title || "Cảnh " + (i + 1)}</span>
              {checks[i] && (
                <small className={"shot-job " + checks[i].status}>
                  {states[checks[i].status][0]}
                </small>
              )}
            </button>
          ))}
        </div>
      </div>
      <aside className="panel">
        <div className="row spread">
          <h2>Cảnh {index + 1}</h2>
          <div className="row action">
            <button
              title="Sang trái"
              aria-label="Sang trái"
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowLeft />
            </button>
            <button
              title="Sang phải"
              aria-label="Sang phải"
              disabled={index === shots.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowRight />
            </button>
            <button
              aria-label="Nhân bản cảnh"
              title="Nhân bản cảnh"
              disabled={shots.length >= 24}
              onClick={() => insert(true)}
            >
              <Copy />
            </button>
            <button
              aria-label={s.locked ? "Mở khóa" : "Khóa cảnh"}
              aria-pressed={s.locked}
              title="Khóa nội dung cảnh"
              onClick={() => patch({ locked: !s.locked }, true)}
            >
              {s.locked ? <Lock /> : <LockOpen />}
            </button>
            <button
              aria-label="Xóa cảnh"
              title="Xóa cảnh"
              disabled={s.locked || shots.length === 1}
              onClick={() => {
                if (confirm("Xóa cảnh đang chọn?"))
                  replace(
                    shots.filter((v) => v !== s),
                    Math.max(0, index - 1),
                  );
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
        <fieldset disabled={s.locked}>
          <div className="row">
            <label className="flex1">
              Tên cảnh
              <input
                maxLength={90}
                value={s.title}
                onFocus={() => snap(shots)}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <label>
              Thời lượng
              <select value={s.duration} onChange={(e) => patch({ duration: +e.target.value }, true)}>
                {Array.from({ length: 60 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} giây
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Nội dung cảnh
            <textarea
              rows={4}
              maxLength={600}
              value={s.text}
              onFocus={() => snap(shots)}
              onChange={(e) => patch({ text: e.target.value })}
            />
          </label>
          <label>
            Góc máy
            <input
              placeholder="Cận cảnh, toàn cảnh…"
              maxLength={120}
              value={s.camera}
              onFocus={() => snap(shots)}
              onChange={(e) => patch({ camera: e.target.value })}
            />
          </label>
          <div className="row spread">
            <small>Nhân vật trong cảnh</small>
            <Link className="link" href={base + "/characters"}>
              Quản lý <ArrowRight />
            </Link>
          </div>
          <div className="row wrapline tabs cast">
            {film.characters.map((c) => (
              <button
                key={c.id}
                aria-pressed={s.cast.includes(c.id)}
                onClick={() =>
                  patch(
                    {
                      cast: s.cast.includes(c.id)
                        ? s.cast.filter((id) => id !== c.id)
                        : [...s.cast, c.id],
                    },
                    true,
                  )
                }
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="row wrapline">
            <button className="soft" disabled={!saved} onClick={() => open(true)}>
              <ImagePlus />
              {s.asset_id ? "Thay tư liệu" : "Gắn ảnh hoặc clip"}
            </button>
            {s.asset_id && (
              <button className="link" disabled={!saved} onClick={() => applyAsset(null)}>
                Gỡ khỏi cảnh
              </button>
            )}
          </div>
        </fieldset>
        <SceneVersions key={s.id} scene={s} number={index + 1} choose={applyAsset} />
        {assets.some((a) => a.id === s.asset_id && a.kind === "video") && (
          <SceneCheck
            key={s.id + "-" + s.asset_id}
            scene={s}
            project={film.id}
            saved={saved}
            job={checks[index]}
            queue={queue}
          />
        )}
        <p className="hint">
          {s.locked
            ? "Mở khóa để chỉnh nội dung."
            : "Clip phát từ đầu và tắt tiếng. Đoạn ngắn hơn thời lượng cảnh sẽ giữ khung hình cuối."}
        </p>
      </aside>
      {picker && (
        <AssetPicker
          items={assets}
          close={() => open(false)}
          choose={(a, isNew) => {
            if (isNew) added(a);
            applyAsset(a.id);
            open(false);
          }}
        />
      )}
    </section>
  );
}
