const DB_NAME = "StudyTime";
const DB_VERSION = 1;

export const db = new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, DB_VERSION);

  request.onupgradeneeded = () => {
    const database = request.result;

    if (!database.objectStoreNames.contains("sessions")) {
      database.createObjectStore("sessions", {
        keyPath: "id",
        autoIncrement: true,
      });
    }

    if (!database.objectStoreNames.contains("settings")) {
      const settingsStore = database.createObjectStore("settings", {
        keyPath: "id",
      });

      settingsStore.add({ id: "preferences", blockNotifications: false });
    }

    if (!database.objectStoreNames.contains("blockedSites")) {
      database.createObjectStore("blockedSites", { keyPath: "domain" });
    }

    if (!database.objectStoreNames.contains("notificationExceptions")) {
      database.createObjectStore("notificationExceptions", {
        keyPath: "domain",
      });
    }

    if (!database.objectStoreNames.contains("blockedAttempts")) {
      const attemptsStore = database.createObjectStore("blockedAttempts", {
        keyPath: "id",
        autoIncrement: true,
      });

      attemptsStore.createIndex("sessionId", "sessionId", { unique: false });
    }
  };

  request.onsuccess = () => {
    const database = request.result;

    database.onversionchange = () => {
      database.close();
      console.warn("Database changed. Reload this page.");
    };

    resolve(database);
  };

  request.onerror = () => reject(request.error);
});

// Runs one store request; resolves with its result after saving
export async function runRequest(storeName, mode, makeRequest) {
  const database = await db;

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const request = makeRequest(transaction.objectStore(storeName));

    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () =>
      reject(transaction.error ?? new Error(`Database error in ${storeName}.`));
  });
}
