import { runRequest } from "./db.js";

const FINISHED_STATUSES = ["Completed", "Ended early"];

// Returns the new ID
export function addSession(session) {
  return runRequest("sessions", "readwrite", (store) => store.add(session));
}

export function getSession(id) {
  return runRequest("sessions", "readonly", (store) => store.get(id));
}

export function modifySession(session) {
  return runRequest("sessions", "readwrite", (store) => store.put(session));
}

// Finished only, newest first
export async function getAllSessions() {
  const sessions = await runRequest("sessions", "readonly", (store) =>
    store.getAll(),
  );

  return sessions
    .filter((session) => FINISHED_STATUSES.includes(session.status))
    .sort((a, b) => b.end - a.end);
}

export function addAttempt(attempt) {
  return runRequest("blockedAttempts", "readwrite", (store) =>
    store.add(attempt),
  );
}

export async function getAttemptsForSessions(sessionIds) {
  const ids = new Set(sessionIds);
  const attempts = await runRequest("blockedAttempts", "readonly", (store) =>
    store.getAll(),
  );

  return attempts.filter((attempt) => ids.has(attempt.sessionId));
}
