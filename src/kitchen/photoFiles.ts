import type { Size } from '../domain/photos';

/* The pictures themselves, on this device. What was seen once is there without a connection as well. */

const NAME = 'secret-recipe-photos';
/** Large ones of other devices that are kept here. They can always be brought again. */
const MOST_LARGE = 80;
interface Kept { bytes: ArrayBuffer; at: number }

let opened: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((done, fail) => {
    const asked = indexedDB.open(NAME, 1);
    asked.onupgradeneeded = () => { for (const size of ['large', 'small']) asked.result.createObjectStore(size).createIndex('at', 'at'); };
    asked.onsuccess = () => {
      const db = asked.result;
      // Safari closes it at times while the app is in the background. The next one who asks opens it again.
      db.onclose = () => { opened = undefined; };
      db.onversionchange = () => { db.close(); opened = undefined; };
      done(db);
    };
    asked.onerror = asked.onblocked = () => fail(asked.error ?? new Error('blocked'));
  }).catch((e: unknown) => { opened = undefined; throw e; });
  return opened;
}
async function within<T>(sizes: Size[], mode: IDBTransactionMode, work: (of: (size: Size) => IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const attempt = async () => {
    const t = (await open()).transaction(sizes, mode);
    return new Promise<T | undefined>((done, fail) => {
      const asked = work(size => t.objectStore(size));
      t.oncomplete = () => done(asked?.result);
      t.onerror = t.onabort = () => fail(t.error ?? new Error('aborted'));
    });
  };
  try { return await attempt(); } catch (e) {
    if (!(e instanceof DOMException) || e.name !== 'InvalidStateError') throw e;
    opened = undefined;
    return attempt();
  }
}

/** Both sizes or none of them. Fails when there is no room, or where nothing can be kept. */
export const keepFiles = (id: string, files: Partial<Record<Size, ArrayBuffer>>) => {
  const sizes = Object.keys(files) as Size[];
  return within(sizes, 'readwrite', of => { for (const size of sizes) of(size).put({ bytes: files[size]!, at: Date.now() } satisfies Kept, id); });
};
/** Undefined when it is not here. Fails when it cannot be known. */
export const fileOf = async (id: string, size: Size) => (await within<Kept | undefined>([size], 'readonly', of => of(size).get(id) as IDBRequest<Kept | undefined>))?.bytes;
export const dropFiles = (id: string) => within(['large', 'small'], 'readwrite', of => { of('large').delete(id); of('small').delete(id); });

/** Takes away what was deleted on another device, and the large ones that were looked at longest ago. `waiting` are only here, and stay. */
export async function tidyFiles(known: ReadonlySet<string>, waiting: ReadonlySet<string>) {
  await within(['large', 'small'], 'readwrite', of => {
    for (const size of ['large', 'small'] as const) {
      let count = 0;
      const asked = of(size).index('at').openKeyCursor(null, 'prev');
      asked.onsuccess = () => {
        const cursor = asked.result;
        if (!cursor) return;
        const id = String(cursor.primaryKey);
        // One that is just being added is not on any list yet.
        if (!waiting.has(id) && ((!known.has(id) && Number(cursor.key) < Date.now() - 600_000) || (size === 'large' && ++count > MOST_LARGE))) of(size).delete(cursor.primaryKey);
        cursor.continue();
      };
    }
  });
}
