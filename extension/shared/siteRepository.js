import { runRequest } from "./db.js";

export function getSites() {
  return runRequest("blockedSites", "readonly", (store) => store.getAll());
}

// false if it already exists
export async function addSite(domain) {
  try {
    await runRequest("blockedSites", "readwrite", (store) =>
      store.add({ domain, isSelected: true }),
    );
    return true;
  } catch (error) {
    if (error.name === "ConstraintError") return false;
    throw error;
  }
}

export function deleteSite(domain) {
  return runRequest("blockedSites", "readwrite", (store) =>
    store.delete(domain),
  );
}

// Returns the new isSelected
export async function toggleSite(domain) {
  const site = await runRequest("blockedSites", "readwrite", (store) => {
    const request = store.get(domain);

    request.onsuccess = () => {
      if (!request.result) return;
      request.result.isSelected = !request.result.isSelected;
      store.put(request.result);
    };

    return request;
  });

  if (!site) throw new Error(`${domain} is not in the list.`);

  return site.isSelected;
}
