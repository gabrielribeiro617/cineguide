// Armazenamento local: IndexedDB para dados (catálogo, cache TMDB) e localStorage para configurações simples.
const DB = 'cineguide', STORE = 'kv', mem = new Map(); let dbp = null;
const open = () => {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbp ||= new Promise((res) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch { res(null); } });
  return dbp;
};
export async function idbGet(k) {
  const db = await open(); if (!db) return mem.has(k) ? mem.get(k) : null;
  return new Promise((res) => { try { const q = db.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); } catch { res(null); } });
}
export async function idbSet(k, v) {
  const db = await open(); if (!db) { mem.set(k, v); return true; }
  return new Promise((res) => { try { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch { res(false); } });
}
export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem('cg:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cg:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('cg:' + k); } catch { /* sem armazenamento */ } },
};
