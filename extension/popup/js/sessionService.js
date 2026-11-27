import { api } from "../../utils/browser-api.js";
import { sendToBackground } from "../../utils/messaging.js";

let currentSession = null;
let changeListener = null;

async function send(type, payload) {
  currentSession = await sendToBackground(type, payload);
  return currentSession;
}

export function getCurrentSession() {
  return currentSession;
}

export function hasRunningSession() {
  return (
    currentSession?.status === "active" || currentSession?.status === "paused"
  );
}

// listener(newSession, previousSession) on background-side changes
export function onSessionChange(listener) {
  changeListener = listener;
}

api.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !("currentSession" in changes)) return;

  const previous = currentSession;
  currentSession = changes.currentSession.newValue ?? null;
  changeListener?.(currentSession, previous);
});

export function loadSession() {
  return send("GET_STATE");
}

export function startSession(title, duration) {
  return send("START_SESSION", { title, duration });
}

export function pauseSession() {
  return send("PAUSE_SESSION");
}

export function resumeSession() {
  return send("RESUME_SESSION");
}

export async function endSession() {
  const endedSession = await sendToBackground("END_SESSION");
  currentSession = null;
  return endedSession;
}
