// IndexedDB ラッパー。画像は Blob のまま保存する。
// IndexedDB が使えない環境（埋め込み表示の制限、プライベートモードなど）では、
// ページを開いている間だけ有効な一時保存（メモリ）に切り替えて動かす。
const DB_NAME = 'sake-label-book';
const VERSION = 1;
const STORE = 'labels';
const OPEN_TIMEOUT = 4000;

let dbPromise;
let memory = null; // Map<id, record>（一時保存に切り替えたとき）

function idb() {
  try {
    return globalThis.indexedDB || null;
  } catch {
    return null; // 参照しただけで例外になる環境がある
  }
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    let req;
    try {
      req = idb().open(DB_NAME, VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    const timer = setTimeout(() => reject(new Error('IndexedDB timeout')), OPEN_TIMEOUT);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: 'id' });
        s.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
    req.onerror = () => { clearTimeout(timer); reject(req.error); };
    req.onblocked = () => { clearTimeout(timer); reject(new Error('IndexedDB blocked')); };
  });
}

function open() {
  if (!dbPromise) {
    dbPromise = (idb() ? openIndexedDB() : Promise.reject(new Error('no IndexedDB')))
      .catch((err) => {
        console.warn('IndexedDB を使えないため一時保存に切り替えます', err);
        memory = new Map();
        return null;
      });
  }
  return dbPromise;
}

async function run(mode, fn, memFn) {
  const db = await open();
  if (!db) return memFn(memory);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const all = () => run('readonly', (s) => s.getAll(), (m) => [...m.values()]);
export const get = (id) => run('readonly', (s) => s.get(id), (m) => m.get(id));
export const put = (rec) => run('readwrite', (s) => s.put(rec), (m) => { m.set(rec.id, rec); });
export const del = (id) => run('readwrite', (s) => s.delete(id), (m) => { m.delete(id); });

/** 端末に保存できているか（false なら一時保存で、ページを閉じると消える） */
export async function isPersistent() {
  return !!(await open());
}
