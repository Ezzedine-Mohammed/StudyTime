import { navigate, onScreenShow } from "./navigation.js";
import { hasRunningSession } from "./sessionService.js";
import { getAllSessions, getSession } from "../../shared/sessionRepository.js";
import { notification } from "./notification-banner.js";
import { formatClock } from "./format.js";
import {
  findSuggestion,
  applySuggestion,
  dismissSuggestion,
} from "./suggestion.js";

const sessionTab = document.getElementById("session-tab");
const historyTab = document.getElementById("history-tab");
const historyScreen = document.getElementById("history-screen");
const summaryScreen = document.getElementById("summary-screen");
const historyList = document.getElementById("history-list");

const summaryStatus = document.getElementById("summary-session-status");
const summaryTitle = document.getElementById("summary-session-title");
const summaryDate = document.getElementById("session-date");
const summaryStudyTime = document.getElementById("summary-study-time");
const summaryDuration = document.getElementById("summary-duration");
const summaryAttempts = document.getElementById("summary-attempts");
const summaryPauses = document.getElementById("summary-pauses");
const summaryStart = document.getElementById("start-time");
const summaryEnd = document.getElementById("end-time");
const summaryNote = document.getElementById("summary-note-text");
const suggestionCard = document.getElementById("suggestion");

let currentSuggestion = null;

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatStudyTime(session) {
  const studiedMs = session.duration * 60 * 1000 - session.remainingMs;
  return `${formatClock(Math.floor(studiedMs / 1000), true)} min`;
}

function showHistoryList() {
  historyScreen.hidden = false;
  summaryScreen.hidden = true;
}

export function displaySummaryData(session) {
  summaryStatus.textContent = session.status;
  summaryStatus.classList.toggle("is-early", session.status !== "Completed");
  summaryTitle.textContent = session.title;
  summaryDate.textContent = formatDate(session.end);
  summaryStudyTime.textContent = formatStudyTime(session);
  summaryDuration.textContent = `${session.duration} min`;
  summaryAttempts.textContent = session.attempts;
  summaryPauses.textContent = session.pauseCount;
  summaryStart.textContent = formatTime(session.start);
  summaryEnd.textContent = formatTime(session.end);
  summaryNote.textContent =
    session.status === "Completed"
      ? "You completed your planned session."
      : "You ended this session before the planned time.";

  suggestionCard.hidden = true;
  historyScreen.hidden = true;
  summaryScreen.hidden = false;
}

// Summary + suggestion, right after a session ends
export async function showFinishedSession(session) {
  await navigate(historyTab);
  displaySummaryData(session);

  try {
    currentSuggestion = await findSuggestion();
    suggestionCard.hidden = !currentSuggestion;
  } catch (error) {
    console.error("Could not check for a suggestion:", error);
  }
}

export async function answerSuggestion(button) {
  if (!currentSuggestion) return;

  try {
    if (button.id === "suggestion-apply") {
      await applySuggestion(currentSuggestion);
      notification("Your next session will be set to 25 minutes.", "success");
    } else {
      await dismissSuggestion(currentSuggestion);
    }
  } catch (error) {
    notification("Could not save your answer.");
    console.error("Could not save the suggestion answer:", error);
  }

  currentSuggestion = null;
  suggestionCard.hidden = true;
}

export async function openSummary(button) {
  try {
    const session = await getSession(Number(button.dataset.sessionId));
    if (!session) throw new Error("Session not found.");

    displaySummaryData(session);
  } catch (error) {
    notification("Could not open this session.");
    console.error("Could not open the session summary:", error);
  }
}

export function goToNewSession() {
  navigate(sessionTab);

  if (hasRunningSession()) {
    notification("A session is already running.");
  }
}

export function viewHistory() {
  navigate(historyTab);
}

function createHistoryItem(session) {
  const li = document.createElement("li");
  li.className = "history-item";

  li.innerHTML = `
    <div class="history-item-main">
      <span class="mask-icon icon-calendar" aria-hidden="true"></span>
      <p class="history-item-title" dir="auto"></p>
      <p class="history-date helper-text"></p>
    </div>
    <div class="history-item-side">
      <p class="history-study-time"></p>
      <p class="history-ending-status"></p>
      <button type="button" class="summary-btn">View summary</button>
    </div>
  `;

  li.querySelector(".history-item-title").textContent = session.title;
  li.querySelector(".history-date").textContent = formatDate(session.end);
  li.querySelector(".history-study-time").textContent =
    formatStudyTime(session);

  const status = li.querySelector(".history-ending-status");
  status.textContent = session.status;
  status.classList.toggle("is-completed", session.status === "Completed");

  const summaryBtn = li.querySelector(".summary-btn");
  summaryBtn.dataset.sessionId = session.id;
  summaryBtn.setAttribute("aria-label", `View summary of ${session.title}`);

  return li;
}

export async function displaySessions() {
  const sessions = await getAllSessions();
  historyList.replaceChildren(...sessions.map(createHistoryItem));
}

onScreenShow("history", async () => {
  showHistoryList();
  await displaySessions();
});
