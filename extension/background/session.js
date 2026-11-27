import { api } from "../utils/browser-api.js";
import {
  addSession,
  modifySession,
  addAttempt,
} from "../shared/sessionRepository.js";
import { syncBlocking } from "./blocking.js";

const MIN_DURATION = 5;
const MAX_DURATION = 180;
const MAX_TITLE_LENGTH = 50;

const END_ALARM = "session-end";
const HEARTBEAT_ALARM = "session-heartbeat";
const MAX_HEARTBEAT_GAP = 2.5 * 60 * 1000;

export async function getCurrentSession() {
  const result = await api.storage.local.get("currentSession");
  return result.currentSession ?? null;
}

export function isRunning(session) {
  return session?.status === "active" || session?.status === "paused";
}

function getProgressPercent(session) {
  const plannedMs = session.duration * 60 * 1000;
  return 100 - (session.remainingMs / plannedMs) * 100;
}

// Save (or clear), then update alarms and blocking
async function applySession(session) {
  if (session) {
    await api.storage.local.set({ currentSession: session });
  } else {
    await api.storage.local.remove("currentSession");
  }

  await api.alarms.clear(END_ALARM);
  await api.alarms.clear(HEARTBEAT_ALARM);

  if (session?.status === "active") {
    api.alarms.create(END_ALARM, { when: session.endTime });
    api.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
  }

  await syncBlocking();
}

function validateInput(title, duration) {
  if (!title || title.length > MAX_TITLE_LENGTH) {
    throw new Error(
      `Session title must be 1 to ${MAX_TITLE_LENGTH} characters.`,
    );
  }

  if (
    !Number.isInteger(duration) ||
    duration < MIN_DURATION ||
    duration > MAX_DURATION
  ) {
    throw new Error(
      `Duration must be a whole number between ${MIN_DURATION} and ${MAX_DURATION} minutes.`,
    );
  }
}

export async function startSession(title, duration) {
  if (isRunning(await getCurrentSession())) {
    throw new Error("A session is already running.");
  }

  const cleanTitle = String(title ?? "").trim();
  validateInput(cleanTitle, duration);

  const now = Date.now();
  const plannedMs = duration * 60 * 1000;

  const session = {
    title: cleanTitle,
    duration,
    start: now,
    end: null,
    status: "active",
    endTime: now + plannedMs,
    remainingMs: plannedMs,
    progressPercent: 0,
    pauseCount: 0,
    attempts: 0,
    lastSeenAt: now,
  };

  session.id = await addSession(session);
  await applySession(session);
  await api.storage.local.remove("proposedDuration");

  return session;
}

// Ends it instead if no time is left
async function pauseAt(session, time = Date.now()) {
  const leftAtTime = Math.max(0, session.endTime - time);
  session.remainingMs = Math.min(session.remainingMs, leftAtTime);

  if (session.remainingMs === 0) {
    return finishSession(session, time);
  }

  session.status = "paused";
  session.pauseCount++;
  session.progressPercent = getProgressPercent(session);

  await modifySession(session);
  await applySession(session);

  return session;
}

export async function pauseSession() {
  const session = await getCurrentSession();

  if (session?.status !== "active") {
    throw new Error("There is no active session.");
  }

  if (session.endTime <= Date.now()) {
    throw new Error("This session has already ended.");
  }

  return pauseAt(session);
}

export async function resumeSession() {
  const session = await getCurrentSession();

  if (session?.status !== "paused") {
    throw new Error("There is no paused session.");
  }

  const now = Date.now();
  session.endTime = now + session.remainingMs;
  session.lastSeenAt = now;
  session.status = "active";

  await modifySession(session);
  await applySession(session);

  return session;
}

// Real end is endTime if the time ran out earlier
async function finishSession(session, time = Date.now()) {
  if (session.status === "active") {
    session.remainingMs = Math.max(0, session.endTime - time);
    session.end = Math.min(time, session.endTime);
  } else {
    session.end = time;
  }

  session.status = session.remainingMs === 0 ? "Completed" : "Ended early";
  session.progressPercent = getProgressPercent(session);
  delete session.lastSeenAt;

  await modifySession(session);
  await applySession(null);

  return session;
}

export async function endSession() {
  const session = await getCurrentSession();

  if (!isRunning(session)) {
    throw new Error("There is no session to end.");
  }

  return finishSession(session);
}

export async function completeIfTimeIsOver() {
  const session = await getCurrentSession();

  if (session?.status === "active" && session.endTime <= Date.now()) {
    await finishSession(session);
  }
}

// Remembers when the browser was last open
export async function markAlive() {
  const session = await getCurrentSession();

  if (session?.status === "active") {
    session.lastSeenAt = Date.now();
    await api.storage.local.set({ currentSession: session });
  }
}

export async function pauseForBrowserClose() {
  const session = await getCurrentSession();

  if (session?.status === "active") {
    await pauseAt(session);
  }
}

// If the browser was closed meanwhile, pause at the last time it was open
async function reconcileSession(browserRestarted) {
  const session = await getCurrentSession();

  if (session?.status === "active") {
    const lastSeen = session.lastSeenAt ?? session.start;
    const wasClosed =
      browserRestarted || Date.now() - lastSeen > MAX_HEARTBEAT_GAP;

    if (wasClosed) return pauseAt(session, lastSeen);
    if (session.endTime <= Date.now()) return finishSession(session);
  }

  await applySession(session);
}

export function recoverAfterRestart() {
  return reconcileSession(true);
}

// After install, update or reload
export function reapplySession() {
  return reconcileSession(false);
}

export async function recordAttempt(domain) {
  const session = await getCurrentSession();

  if (session?.status !== "active") return session;

  await addAttempt({ sessionId: session.id, domain, time: Date.now() });

  session.attempts++;
  await modifySession(session);
  await api.storage.local.set({ currentSession: session });

  return session;
}
