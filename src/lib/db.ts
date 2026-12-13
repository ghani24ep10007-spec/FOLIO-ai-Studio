import type { BoardItem, Collection } from '../types/folio';

const DB_NAME = 'folio-archival-db';
const DB_VERSION = 1;
const STORE_ITEMS = 'items';
const STORE_COLLECTIONS = 'collections';
const STORE_META = 'meta';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) {
        db.createObjectStore(STORE_COLLECTIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local library database.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

export async function getAllItems(): Promise<BoardItem[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, 'readonly');
  const store = tx.objectStore(STORE_ITEMS);
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as BoardItem[]) ?? [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read board items.'));
  });
}

export async function saveItem(item: BoardItem): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, 'readwrite');
  tx.objectStore(STORE_ITEMS).put(item);
  await txDone(tx);
}

export async function saveItemsBatch(items: BoardItem[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, 'readwrite');
  const store = tx.objectStore(STORE_ITEMS);
  for (const item of items) {
    store.put(item);
  }
  await txDone(tx);
}

export async function deleteItem(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_ITEMS, 'readwrite');
  tx.objectStore(STORE_ITEMS).delete(id);
  await txDone(tx);
}

export async function getAllCollections(): Promise<Collection[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_COLLECTIONS, 'readonly');
  const store = tx.objectStore(STORE_COLLECTIONS);
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => {
      const collections = (req.result as Collection[]) ?? [];
      collections.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(collections);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read collections.'));
  });
}

export async function saveCollection(collection: Collection): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_COLLECTIONS, 'readwrite');
  tx.objectStore(STORE_COLLECTIONS).put(collection);
  await txDone(tx);
}

export async function saveCollectionsBatch(collections: Collection[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_COLLECTIONS, 'readwrite');
  const store = tx.objectStore(STORE_COLLECTIONS);
  for (const col of collections) {
    store.put(col);
  }
  await txDone(tx);
}

export async function deleteCollection(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_COLLECTIONS, 'readwrite');
  tx.objectStore(STORE_COLLECTIONS).delete(id);
  await txDone(tx);
}

export async function isStarterSeeded(): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction(STORE_META, 'readonly');
  const store = tx.objectStore(STORE_META);
  return new Promise((resolve, reject) => {
    const req = store.get('starterSeeded');
    req.onsuccess = () => resolve(Boolean(req.result?.value));
    req.onerror = () => reject(req.error ?? new Error('Failed to check starter flag.'));
  });
}

export async function markStarterSeeded(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: 'starterSeeded', value: true });
  await txDone(tx);
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(
    [STORE_ITEMS, STORE_COLLECTIONS, STORE_META],
    'readwrite'
  );
  tx.objectStore(STORE_ITEMS).clear();
  tx.objectStore(STORE_COLLECTIONS).clear();
  tx.objectStore(STORE_META).clear();
  await txDone(tx);
}
