import { createFilm, upload, type Film, type Line, type Settings, type Message } from "./film";

export type Legacy = Settings & {
  id: string;
  title: string;
  story: string;
  messages: Message[];
  shots: (Line & { image?: string; clip?: Blob; duration: number })[];
};

// Read the previous browser database on request. Never delete or mutate its records.
export async function oldDrafts(): Promise<Legacy[]> {
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === "phim-ai-studio"))
    return [];
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("phim-ai-studio");
    open.onerror = () => reject(new Error("Không đọc được bộ nhớ trình duyệt."));
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("drafts")) {
        db.close();
        resolve([]);
        return;
      }
      const req = db.transaction("drafts", "readonly").objectStore("drafts").getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      db.close();
    };
  });
}

export async function importDraft(d: Legacy) {
  const shots: Film["shots"] = [];
  for (const s of d.shots) {
    let asset_id = null;
    const blob =
      s.clip ?? (s.image?.startsWith("data:image/") ? await (await fetch(s.image)).blob() : null);
    if (blob) {
      const name = "canh-" + (shots.length + 1) + "." + blob.type.split("/")[1];
      asset_id = (await upload(new File([blob], name, { type: blob.type }))).id;
    }
    shots.push({
      id: crypto.randomUUID(),
      title: s.title,
      text: s.text,
      duration: s.duration,
      camera: s.camera,
      locked: false,
      asset_id,
      cast: [],
    });
  }
  return createFilm({
    id: d.id,
    title: d.title.trim() || "Phim chưa đặt tên",
    story: d.story,
    style: d.style,
    ratio: d.ratio,
    model: d.model === "openai/gpt-oss-20b" || d.model === "openai/gpt-oss-120b" ? d.model : "manual",
    revision: 0,
    favorite: false,
    characters: [],
    shots,
    messages: d.messages.map((m) => ({ ...m, scene_id: null, model: m.model ?? "manual" })),
  });
}
