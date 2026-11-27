import { notification } from "./notification-banner.js";
import { showFinishedSession } from "./history.js";
import { refreshSetupDetails } from "./setup.js";
import { formatClock } from "./format.js";
import { getSession } from "../../shared/sessionRepository.js";
import {
  getCurrentSession,
  loadSession,
  pauseSession,
  resumeSession,
  endSession,
  onSessionChange,
} from "./sessionService.js";

const setupScreen = document.getElementById("session-setup");
const activeScreen = document.getElementById("session-active");
const setupForm = document.getElementById("setup-form");

const endEarlyDialog = document.getElementById("end-early");
const cancelEndBtn = document.getElementById("cancel-btn");

const titleEle = document.getElementById("session-title-data");
const plannedTimeEle = document.getElementById("session-duration-data");
const remainingTimeEle = document.getElementById("remaining-time-data");
const studyTimeEle = document.getElementById("study-time");
const pauseCountEle = document.getElementById("pause-count");
const attemptsCountEle = document.getElementById("attempts-count");
const statusEle = document.getElementById("status");
const timerCircle = document.getElementById("timer");

const pauseBtn = document.getElementById("pause-btn");
const resumeBtn = document.getElementById("resume-btn");
const blockingActive = document.getElementById("blocking-active");
const blockingPaused = document.getElementById("blocking-paused");

const STATUS_LABELS = {
  active: "Active",
  paused: "Paused",
};

let displayLoop = null;
let isEnding = false;

function getRemainingMs(session) {
  if (session.status === "active") {
    return Math.max(0, session.endTime - Date.now());
  }

  return session.remainingMs;
}

function renderSession(session) {
  const plannedSeconds = session.duration * 60;
  const remainingSeconds = Math.ceil(getRemainingMs(session) / 1000);
  const studiedSeconds = plannedSeconds - remainingSeconds;
  const progressPercent = (studiedSeconds / plannedSeconds) * 100;
  const isPaused = session.status === "paused";

  titleEle.textContent = session.title;
  plannedTimeEle.textContent = formatClock(plannedSeconds);
  remainingTimeEle.textContent = formatClock(remainingSeconds);
  studyTimeEle.textContent = formatClock(studiedSeconds);
  pauseCountEle.textContent = session.pauseCount;
  attemptsCountEle.textContent = session.attempts;

  statusEle.textContent = STATUS_LABELS[session.status] ?? session.status;
  statusEle.classList.toggle("is-paused", isPaused);

  pauseBtn.hidden = isPaused;
  resumeBtn.hidden = !isPaused;
  blockingActive.hidden = isPaused;
  blockingPaused.hidden = !isPaused;

  timerCircle.style.setProperty("--progress", `${progressPercent}%`);
  timerCircle.classList.toggle("is-paused", isPaused);
}

function tick() {
  const session = getCurrentSession();

  if (!session) {
    stopDisplayLoop();
    return;
  }

  renderSession(session);

  if (session.status === "active" && getRemainingMs(session) === 0) {
    finishSession();
  }
}

function startDisplayLoop() {
  stopDisplayLoop();
  displayLoop = setInterval(tick, 250);
}

function stopDisplayLoop() {
  clearInterval(displayLoop);
  displayLoop = null;
}

function showSetupScreen() {
  stopDisplayLoop();
  setupForm.reset();
  refreshSetupDetails();

  setupScreen.hidden = false;
  activeScreen.hidden = true;

  if (endEarlyDialog.open) endEarlyDialog.close();
}

export function showActiveScreen(session) {
  renderSession(session);

  setupScreen.hidden = true;
  activeScreen.hidden = false;

  if (session.status === "active") {
    startDisplayLoop();
  } else {
    stopDisplayLoop();
  }
}

async function showEndedSession(endedSession) {
  showSetupScreen();

  if (endedSession) {
    await showFinishedSession(endedSession);
  }
}

export async function restoreSession() {
  try {
    const session = await loadSession();
    if (session) showActiveScreen(session);
  } catch (error) {
    notification("Could not load the current session.");
    console.error("Could not load the current session:", error);
  }
}

export async function pauseTimer() {
  if (getCurrentSession()?.status !== "active") return;

  try {
    showActiveScreen(await pauseSession());
  } catch (error) {
    notification(error.message);
    console.error("Could not pause the session:", error);
  }
}

export async function resumeTimer() {
  if (getCurrentSession()?.status !== "paused") return;

  try {
    showActiveScreen(await resumeSession());
  } catch (error) {
    notification(error.message);
    console.error("Could not resume the session:", error);
  }
}

async function finishSession() {
  const session = getCurrentSession();
  if (isEnding || !session) return;

  isEnding = true;
  stopDisplayLoop();

  try {
    await showEndedSession(await endSession());
  } catch (error) {
    if (!getCurrentSession()) {
      // Already ended by the end alarm
      await showEndedSession(await getSession(session.id));
    } else {
      notification(error.message);
      console.error("Could not end the session:", error);

      const current = getCurrentSession();
      if (getRemainingMs(current) > 0) showActiveScreen(current);
    }
  } finally {
    isEnding = false;
  }
}

export function openEndDialog() {
  endEarlyDialog.showModal();
  cancelEndBtn.focus();
}

export function closeEndDialog() {
  endEarlyDialog.close();
}

export async function confirmEnd() {
  endEarlyDialog.close();
  await finishSession();
}

onSessionChange(async (session, previous) => {
  if (isEnding || activeScreen.hidden) return;

  if (session) {
    showActiveScreen(session);
  } else if (previous) {
    stopDisplayLoop();
    await showEndedSession(await getSession(previous.id));
  }
});
