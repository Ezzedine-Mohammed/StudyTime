import { api } from "../../utils/browser-api.js";
import { getAllSessions } from "../../shared/sessionRepository.js";

const SUGGESTED_DURATION = 25;
const LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
const SAMPLE_SIZE = 3;

function isStruggling(session) {
  const plannedMs = session.duration * 60 * 1000;
  const studiedMs = plannedMs - session.remainingMs;

  return (
    session.duration >= 40 &&
    session.status === "Ended early" &&
    studiedMs < plannedMs * 0.8
  );
}

// FR-32 check; null if none or already answered
export async function findSuggestion() {
  const since = Date.now() - LOOKBACK_MS;
  const recent = (await getAllSessions())
    .filter((session) => session.end >= since)
    .slice(0, SAMPLE_SIZE);

  if (recent.length < SAMPLE_SIZE || !recent.every(isStruggling)) return null;

  const key = recent.map((session) => session.id).join("-");
  const { answeredSuggestion } = await api.storage.local.get(
    "answeredSuggestion",
  );

  if (answeredSuggestion === key) return null;

  return { key, duration: SUGGESTED_DURATION };
}

export async function applySuggestion(suggestion) {
  await api.storage.local.set({
    proposedDuration: suggestion.duration,
    answeredSuggestion: suggestion.key,
  });
}

export async function dismissSuggestion(suggestion) {
  await api.storage.local.set({ answeredSuggestion: suggestion.key });
}

export async function getProposedDuration() {
  const { proposedDuration } = await api.storage.local.get("proposedDuration");
  return proposedDuration ?? null;
}
