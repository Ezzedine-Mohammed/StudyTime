import { api } from "../utils/browser-api.js";
import { addSite, deleteSite, toggleSite } from "../shared/siteRepository.js";
import {
  formatOriginPattern,
  removeSitePermission,
} from "../shared/permission.js";
import { syncBlocking } from "./blocking.js";

// Sites awaiting the permission prompt (the popup may close meanwhile)
const pendingStorage = api.storage.session ?? api.storage.local;
const PENDING_TIMEOUT = 10 * 60 * 1000;

async function getPending() {
  const { pendingSites } = await pendingStorage.get("pendingSites");
  return pendingSites ?? {};
}

async function setPending(pendingSites) {
  await pendingStorage.set({ pendingSites });
}

export async function markSitePending(domain) {
  const pending = await getPending();
  pending[domain] = Date.now();
  await setPending(pending);
}

export async function cancelPendingSite(domain) {
  const pending = await getPending();
  delete pending[domain];
  await setPending(pending);
}

export async function confirmSite(domain) {
  await addSite(domain);
  await cancelPendingSite(domain);
  await syncBlocking();
}

export async function handlePermissionsAdded({ origins = [] }) {
  const pending = await getPending();
  const now = Date.now();

  for (const [domain, requestedAt] of Object.entries(pending)) {
    const isRecent = now - requestedAt < PENDING_TIMEOUT;

    if (isRecent && origins.includes(formatOriginPattern(domain))) {
      await confirmSite(domain);
    }
  }

  await syncBlocking();
}

export async function removeSite(domain) {
  await deleteSite(domain);
  await removeSitePermission(domain);
  await syncBlocking();
}

export async function toggleSiteBlocking(domain) {
  const isSelected = await toggleSite(domain);
  await syncBlocking();
  return isSelected;
}
