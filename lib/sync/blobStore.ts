import type { BlobStore } from './store';

const STORE = 'pending';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('falcon-voice', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const idbBlobs: BlobStore = {
  get: (p) => run('readonly', (s) => s.get(p)) as Promise<Blob | undefined>,
  put: async (p, b) => void (await run('readwrite', (s) => s.put(b, p))),
  delete: async (p) => void (await run('readwrite', (s) => s.delete(p))),
};
export const clearPendingVoice = () => run('readwrite', (s) => s.clear());
