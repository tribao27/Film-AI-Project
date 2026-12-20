import type { Project } from "./film";

// Keep drafts and local image overrides on the device, including when FastAPI is offline.
function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("phim-ai-studio", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("drafts", {keyPath:"id"});
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("drafts", mode);
      const request = run(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
export const projects = () => transaction<Project[]>("readonly", store => store.getAll());
export const save = (film: Project) => transaction("readwrite", store => store.put(film));
export const remove = (id:string) => transaction("readwrite", store => store.delete(id));
