// IndexedDB ラッパー。画像は Blob のまま保存する。
// 飲んだ記録（labels）と「気になる酒」（wishes）は別の入れ物に分け、互いに混ざらないようにする。
// IndexedDB が使えない環境（埋め込み表示の制限、プライベートモードなど）では、
// ページを開いている間だけ有効な一時保存（メモリ）に切り替えて動かす。
const DB_NAME = 'sake-label-book';
const VERSION = 3;
const STORES = ['labels', 'wishes', 'chars'];
const OPEN_TIMEOUT = 4000;

let dbPromise;
let memory = null; // { labels: Map, wishes: Map }（一時保存に切り替えたとき）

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
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          const s = db.createObjectStore(name, { keyPath: 'id' });
          s.createIndex('createdAt', 'createdAt');
        }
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
        memory = Object.fromEntries(STORES.map((n) => [n, new Map()]));
        return null;
      });
  }
  return dbPromise;
}

async function run(store, mode, fn, memFn) {
  const db = await open();
  if (!db) return memFn(memory[store]);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function storeApi(store) {
  return {
    all: () => run(store, 'readonly', (s) => s.getAll(), (m) => [...m.values()]),
    get: (id) => run(store, 'readonly', (s) => s.get(id), (m) => m.get(id)),
    put: (rec) => run(store, 'readwrite', (s) => s.put(rec), (m) => { m.set(rec.id, rec); }),
    del: (id) => run(store, 'readwrite', (s) => s.delete(id), (m) => { m.delete(id); }),
  };
}

// 飲んだ記録
const labels = storeApi('labels');
export const { all, get, put, del } = labels;
// 気になる酒（飲んだ記録とは完全に別）
export const wish = storeApi('wishes');
// 読み込んだ看板キャラ（漫画スタジオのキャラなど。画像は Blob で持つ）
export const chars = storeApi('chars');

/** 端末に保存できているか（false なら一時保存で、ページを閉じると消える） */
export async function isPersistent() {
  return !!(await open());
}
