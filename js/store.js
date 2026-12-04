// Keeps work in this browser only. Pictures go in IndexedDB, settings in
// localStorage. Nothing is sent anywhere.

const DB_NAME = 'bento';
const STORE = 'images';
const STATE_KEY = 'bento:state:v1';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req && req.result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

export const putImage = (rec) => tx('readwrite', (s) => s.put(rec));
export const getImage = (id) => tx('readonly', (s) => s.get(id));
export const deleteImage = (id) => tx('readwrite', (s) => s.delete(id));
export const clearImages = () => tx('readwrite', (s) => s.clear());

export function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}
