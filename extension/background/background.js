import { api } from "../utils/browser-api.js";
import {
  getCurrentSession,
  startSession,
  pauseSession,
  resumeSession,
  endSession,
  completeIfTimeIsOver,
  markAlive,
  pauseForBrowserClose,
  recoverAfterRestart,
  recordAttempt,
  reapplySession,
} from "./session.js";
import {
  markSitePending,
  cancelPendingSite,
  confirmSite,
  handlePermissionsAdded,
  removeSite,
  toggleSiteBlocking,
} from "./sites.js";
import { syncBlocking } from "./blocking.js";
import {
  setBlockNotifications,
  addException,
  deleteException,
} from "../shared/settingsRepository.js";

const handlers = {
  GET_STATE: () => getCurrentSession(),
  START_SESSION: ({ title, duration }) => startSession(title, duration),
  PAUSE_SESSION: () => pauseSession(),
  RESUME_SESSION: () => resumeSession(),
  END_SESSION: () => endSession(),
  RECORD_ATTEMPT: ({ domain }) => recordAttempt(domain),

  SITE_PENDING: ({ domain }) => markSitePending(domain),
  SITE_CANCEL: ({ domain }) => cancelPendingSite(domain),
  SITE_CONFIRM: ({ domain }) => confirmSite(domain),
  REMOVE_SITE: ({ domain }) => removeSite(domain),
  TOGGLE_SITE: ({ domain }) => toggleSiteBlocking(domain),
  SYNC_BLOCKING: () => syncBlocking(),

  SET_NOTIFICATION_BLOCKING: async ({ enabled }) => {
    await setBlockNotifications(enabled);
    await syncBlocking();
  },
  ADD_EXCEPTION: async ({ domain }) => {
    const added = await addException(domain);
    await syncBlocking();
    return added;
  },
  REMOVE_EXCEPTION: async ({ domain }) => {
    await deleteException(domain);
    await syncBlocking();
  },
};

api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = handlers[message?.type];
  if (!handler) return false;

  Promise.resolve()
    .then(() => handler(message, sender))
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));

  return true;
});

api.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "session-end") completeIfTimeIsOver();
  if (alarm.name === "session-heartbeat") markAlive();
});

api.windows.onRemoved.addListener(async () => {
  const windows = await api.windows.getAll();
  if (windows.length === 0) pauseForBrowserClose();
});

api.runtime.onStartup.addListener(() => recoverAfterRestart());
api.runtime.onInstalled.addListener(() => reapplySession());

api.permissions.onAdded.addListener(handlePermissionsAdded);
api.permissions.onRemoved.addListener(() => syncBlocking());
