
import { writable, get } from "svelte/store";

// User情報
export type User = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

// IndexedDB
const DB_NAME = "DesideBaseDB";
const DB_VERSION = 1;
const STORE_NAME = "users";

let db: IDBDatabase | null = null;

export const user = writable<User | null>(null);
export const dbReady = writable(false);

// IndexedDB初期化
export async function initDB(): Promise<void> {
  if (db) {
    dbReady.set(true);
    return;
  }

  db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db!.onversionchange = () => {
    db?.close();
    db = null;
    dbReady.set(false);
  };

  dbReady.set(true);
}

// User保存
export async function saveUser(data: User): Promise<void> {
  if (!db) {
    throw new Error("IndexedDB is not initialized");
  }

  const updatedUser: User = {
    ...data,
    updatedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const transaction = db!.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).put(updatedUser);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

  user.set(updatedUser);
}

// User取得
export async function loadUser(id: string): Promise<User | undefined> {
  if (!db) {
    throw new Error("IndexedDB is not initialized");
  }

  const result = await new Promise<User | undefined>((resolve, reject) => {
    const request = db!
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .get(id);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  if (result) {
    user.set(result);
  }

  return result;
}

// User削除
export async function deleteUser(id: string): Promise<void> {
  if (!db) {
    throw new Error("IndexedDB is not initialized");
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db!.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

  if (get(user)?.id === id) {
    user.set(null);
  }
}
