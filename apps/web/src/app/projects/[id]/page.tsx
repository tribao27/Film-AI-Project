"use client";
import Link from "next/link";
import { ArrowRight, Clapperboard, FileText, Users, Film as FilmIcon } from "lucide-react";
import { useFilm } from "@/components/workspace";
import { Controls, StylePicker } from "@/components/studio-ui";
import { Preview } from "@/components/preview";
import { ExportPanel } from "@/components/export-panel";
import { duration, renderFilm } from "@/lib/film";

export default function Overview() {
  const { film, assets, base, update } = useFilm();
  const media = film.shots.filter((s) => s.asset_id).length;
  const links = [
    ["Kịch bản", film.story.length + " ký tự", "script", FileText],
    ["Nhân vật", film.characters.length + " hồ sơ", "characters", Users],
    ["Phân cảnh", film.shots.length + " cảnh", "storyboard", Clapperboard],
  ] as const;
  return (
    <section className="two overview">
      <div>
        <div className="row spread">
          <h2>
            <FilmIcon /> Bản dựng
          </h2>
          <small>
            {media}/{film.shots.length} cảnh có tư liệu
          </small>
        </div>
        <Preview key={film.ratio} film={renderFilm(film, assets)} />
        <div className="progress">
          <span style={{ width: (media * 100) / film.shots.length + "%" }} />
        </div>
        <p className="hint">
          {media < film.shots.length
            ? "Gắn ảnh hoặc clip vào từng cảnh để xuất WebM. Bạn vẫn có thể tải kịch bản TXT."
            : "Đã đủ tư liệu cho bản dựng. Kiểm tra khung hình trước khi xuất."}
        </p>
        <ExportPanel />
      </div>
      <section className="panel">
        <div className="eyebrow">Tổng quan</div>
        <h2 className="long">{film.title}</h2>
        <p className="excerpt">{film.story}</p>
        <Controls
          value={{ ...film, seconds: duration(film.shots) }}
          hideTime
          change={({ model, ratio }) => update({ model, ratio })}
        />
        <StylePicker style={film.style} onChange={(style) => update({ style })} />
        <div className="resume">
          {links.map(([label, sub, url, I]) => (
            <Link href={base + "/" + url} key={url} className="row spread">
              <b className="row">
                <I />
                {label}
              </b>
              <small className="row">
                {sub}
                <ArrowRight />
              </small>
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}
