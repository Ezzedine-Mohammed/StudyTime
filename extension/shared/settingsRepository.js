import { runRequest } from "./db.js";

export async function getSettings() {
  const settings = await runRequest("settings", "readonly", (store) =>
    store.get("preferences"),
  );

  return settings ?? { id: "preferences", blockNotifications: false };
}

export async function setBlockNotifications(enabled) {
  const settings = await getSettings();

  return runRequest("settings", "readwrite", (store) =>
    store.put({ ...settings, blockNotifications: enabled }),
  );
}

export function getExceptions() {
  return runRequest("notificationExceptions", "readonly", (store) =>
    store.getAll(),
  );
}

// false if it already exists
export async function addException(domain) {
  try {
    await runRequest("notificationExceptions", "readwrite", (store) =>
      store.add({ domain }),
    );
    return true;
  } catch (error) {
    if (error.name === "ConstraintError") return false;
    throw error;
  }
}

export function deleteException(domain) {
  return runRequest("notificationExceptions", "readwrite", (store) =>
    store.delete(domain),
  );
}
