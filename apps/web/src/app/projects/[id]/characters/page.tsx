"use client";
import { useState } from "react";
import { Plus, UserRound, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useFilm } from "@/components/workspace";
import { AssetPicker, Media, Modal } from "@/components/studio-ui";
import type { Person } from "@/lib/film";
export default function Characters() {
  const { film, assets, added, update } = useFilm();
  const [person, edit] = useState<Person | null>(null),
    [picking, pick] = useState(false);
  const [query, search] = useState("");
  const cast = film.characters.filter((c) =>
    (c.name + " " + c.role).toLowerCase().includes(query.toLowerCase()),
  );
  const add = () =>
    edit({ id: crypto.randomUUID(), name: "", role: "", description: "", portrait: null });
  return (
    <section>
      <div className="headline">
        <h2>Hồ sơ nhân vật</h2>
        <div className="row wrapline">
          <input
            type="search"
            placeholder="Tìm nhân vật"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button className="primary" disabled={film.characters.length >= 60} onClick={add}>
            <Plus />
            Thêm nhân vật
          </button>
        </div>
      </div>
      {!cast.length ? (
        <div className="blank">
          <UserRound />
          <h2>{query ? "Không tìm thấy nhân vật" : "Ai sẽ xuất hiện trong phim?"}</h2>
          <p>Tạo hồ sơ, chọn ảnh tham chiếu rồi gắn nhân vật vào từng cảnh.</p>
        </div>
      ) : (
        <div className="grid">
          {cast.map((c) => (
            <article className="tile" key={c.id}>
              <div className="art portrait">
                {c.portrait ? (
                  <Media item={assets.find((a) => a.id === c.portrait)} />
                ) : (
                  <span className="missing">
                    <UserRound />
                  </span>
                )}
              </div>
              <div className="row spread">
                <h3 className="truncate">{c.name}</h3>
                <button aria-label={"Sửa " + c.name} className="round" onClick={() => edit(c)}>
                  <Pencil />
                </button>
              </div>
              <small>
                {c.role} · {film.shots.filter((s) => s.cast.includes(c.id)).length} cảnh
              </small>
              <p className="excerpt">{c.description}</p>
            </article>
          ))}
        </div>
      )}
      {person && (
        <Modal title="Hồ sơ nhân vật" onClose={() => edit(null)}>
          <div className="row wrapline">
            <button className="soft" onClick={() => pick(true)}>
              <ImagePlus />
              {person.portrait ? "Thay ảnh" : "Chọn ảnh"}
            </button>
            {person.portrait && (
              <>
                <span className="thumb">
                  <Media item={assets.find((a) => a.id === person.portrait)} />
                </span>
                <button className="link" onClick={() => edit({ ...person, portrait: null })}>
                  Gỡ ảnh
                </button>
              </>
            )}
          </div>
          <label>
            Tên nhân vật
            <input
              value={person.name}
              maxLength={80}
              onChange={(e) => edit({ ...person, name: e.target.value })}
            />
          </label>
          <label>
            Vai trò
            <input
              value={person.role}
              placeholder="Nhân vật chính, người dẫn chuyện…"
              maxLength={80}
              onChange={(e) => edit({ ...person, role: e.target.value })}
            />
          </label>
          <label>
            Mô tả
            <textarea
              maxLength={1500}
              rows={5}
              placeholder="Ngoại hình, trang phục, tính cách, giọng nói…"
              value={person.description}
              onChange={(e) => edit({ ...person, description: e.target.value })}
            />
          </label>
          <div className="row spread wrapline">
            <button
              className="primary"
              disabled={!person.name.trim()}
              onClick={() => {
                const people = film.characters.slice();
                const i = people.findIndex((c) => c.id === person.id);
                if (i === -1) people.push(person);
                else people[i] = person;
                update({ characters: people });
                edit(null);
              }}
            >
              Lưu nhân vật
            </button>
            {film.characters.some((c) => c.id === person.id) && (
              <button
                className="soft"
                disabled={film.shots.some((s) => s.locked && s.cast.includes(person.id))}
                onClick={() => {
                  if (!confirm("Xóa nhân vật và gỡ khỏi tất cả các cảnh?")) return;
                  update({
                    characters: film.characters.filter((c) => c.id !== person.id),
                    shots: film.shots.map((s) => ({
                      ...s,
                      cast: s.cast.filter((id) => id !== person.id),
                    })),
                  });
                  edit(null);
                }}
              >
                <Trash2 />
                Xóa
              </button>
            )}
          </div>
          {film.shots.some((s) => s.locked && s.cast.includes(person.id)) && (
            <small>Mở khóa cảnh chứa nhân vật trước khi xóa.</small>
          )}
          {picking && (
            <AssetPicker
              portrait
              items={assets}
              close={() => pick(false)}
              choose={(a, newFile) => {
                if (newFile) added(a);
                edit({ ...person, portrait: a.id });
                pick(false);
              }}
            />
          )}
        </Modal>
      )}
    </section>
  );
}
