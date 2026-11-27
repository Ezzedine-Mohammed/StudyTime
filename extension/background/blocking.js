import { api } from "../utils/browser-api.js";
import { getSites } from "../shared/siteRepository.js";
import {
  getSettings,
  getExceptions,
} from "../shared/settingsRepository.js";
import { formatOriginPattern } from "../shared/permission.js";

let queue = Promise.resolve();

// Blocking on only while the session is active (calls queued)
export function syncBlocking() {
  queue = queue.then(runSync).catch((error) => {
    console.error("Could not update blocking:", error);
  });

  return queue;
}

async function runSync() {
  const { currentSession } = await api.storage.local.get("currentSession");
  const isActive = currentSession?.status === "active";

  await syncSiteRules(isActive);
  await syncNotifications(isActive);

  if (isActive) await blockOpenTabs();
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getBlockedPageUrl(domain, alreadyOpen = false) {
  const page = api.runtime.getURL("popup/blocked.html");
  const open = alreadyOpen ? "&open=1" : "";

  return `${page}?site=${encodeURIComponent(domain)}${open}`;
}

// Redirects the site (and subdomains) to the blocked page and keeps the
// requested URL after "#" so the page can return to it later
function createRule(domain, id) {
  return {
    id,
    priority: 1,
    action: {
      type: "redirect",
      redirect: {
        regexSubstitution: `${getBlockedPageUrl(domain)}#\\1`,
      },
    },
    condition: {
      regexFilter: `^(https?://(?:[^/?#]*\\.)?${escapeRegex(domain)}(?:[:/?#].*)?)$`,
      resourceTypes: ["main_frame"],
    },
  };
}

async function syncSiteRules(isActive) {
  const oldRules = await api.declarativeNetRequest.getDynamicRules();
  const sites = isActive ? await getSites() : [];

  const addRules = sites
    .filter((site) => site.isSelected)
    .map((site, index) => createRule(site.domain, index + 1));

  await api.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: oldRules.map((rule) => rule.id),
    addRules,
  });
}

// Tabs already open on a blocked site when blocking starts (session start,
// resume, or a site added to the list) are sent to the blocked page too
async function blockOpenTabs() {
  const sites = (await getSites()).filter((site) => site.isSelected);

  for (const site of sites) {
    const tabs = await api.tabs.query({
      url: formatOriginPattern(site.domain),
    });

    for (const tab of tabs) {
      await api.tabs.update(tab.id, {
        url: `${getBlockedPageUrl(site.domain, true)}#${tab.url}`,
      });
    }
  }
}

function areNotificationsSupported() {
  return Boolean(api.contentSettings?.notifications);
}

// clear() restores the user's own settings; exceptions keep them
async function syncNotifications(isActive) {
  if (!areNotificationsSupported()) return;

  const notifications = api.contentSettings.notifications;
  await notifications.clear({});

  if (!isActive) return;

  const settings = await getSettings();
  if (!settings.blockNotifications) return;

  for (const { domain } of await getExceptions()) {
    const { setting } = await notifications.get({
      primaryUrl: `https://${domain}/`,
    });

    await notifications.set({
      primaryPattern: formatOriginPattern(domain),
      setting,
    });
  }

  await notifications.set({ primaryPattern: "<all_urls>", setting: "block" });
}
