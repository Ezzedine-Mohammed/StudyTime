import { navigate, goBack, onScreenShow } from "./navigation.js";
import { startSession } from "./sessionService.js";
import {
  showActiveScreen,
  restoreSession,
  pauseTimer,
  resumeTimer,
  openEndDialog,
  closeEndDialog,
  confirmEnd,
} from "./timer.js";
import {
  goToNewSession,
  viewHistory,
  openSummary,
  answerSuggestion,
} from "./history.js";
import { toggleSite, removeSite, grantSiteAccess } from "./site.js";
import { toggleNotificationBlocking, removeException } from "./settings.js";
import { refreshSetupDetails } from "./setup.js";
import { selectPeriod } from "./statistics.js";
import { notification } from "./notification-banner.js";

const MAX_TITLE_LENGTH = 50;

const setupForm = document.getElementById("setup-form");
const inputTitle = document.getElementById("session-setup-title");
const startBtn = document.getElementById("start-session-btn");

let isStartingSession = false;

inputTitle.addEventListener("input", () => {
  const title = inputTitle.value;

  if (title === "") {
    inputTitle.setCustomValidity("Session title cannot be empty.");
  } else if (title.trim() === "") {
    inputTitle.setCustomValidity("Session title cannot contain only spaces.");
  } else if (title.length > MAX_TITLE_LENGTH) {
    inputTitle.setCustomValidity(
      `Session title max length is ${MAX_TITLE_LENGTH}.`,
    );
  } else {
    inputTitle.setCustomValidity("");
    return;
  }

  inputTitle.reportValidity();
});

setupForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isStartingSession) return;
  isStartingSession = true;
  startBtn.disabled = true;

  try {
    const title = setupForm.elements["session-setup-title"].value.trim();
    const duration = setupForm.elements["session-setup-duration"].valueAsNumber;

    showActiveScreen(await startSession(title, duration));
  } catch (error) {
    notification(error.message);
    console.error("Could not start the session:", error);
  } finally {
    isStartingSession = false;
    startBtn.disabled = false;
  }
});

// [selector, action(clickedElement)]
const clickActions = [
  [".tab", navigate],
  [".back-btn", goBack],

  ["#pause-btn", pauseTimer],
  ["#resume-btn", resumeTimer],
  ["#end-btn", openEndDialog],
  ["#cancel-btn", closeEndDialog],
  ["#confirm-btn", confirmEnd],

  ["#summary-new-session", goToNewSession],
  ["#empty-history-btn", goToNewSession],
  ["#summary-view-history", viewHistory],
  [".summary-btn", openSummary],
  [".suggestion-btn", answerSuggestion],

  [".site-toggle-btn", toggleSite],
  [".remove-domain", removeSite],
  [".grant-access-btn", grantSiteAccess],

  [".period-btn", selectPeriod],

  ["#notification-toggle", toggleNotificationBlocking],
  [".remove-exception", removeException],
];

document.addEventListener("click", (event) => {
  for (const [selector, action] of clickActions) {
    const element = event.target.closest(selector);

    if (element) {
      action(element);
      return;
    }
  }
});

// Arrow keys between tabs
const tabList = document.querySelector('[role="tablist"]');
const navTabs = [...tabList.querySelectorAll('[role="tab"]')];

tabList.addEventListener("keydown", (event) => {
  const index = navTabs.indexOf(event.target);
  if (index === -1) return;

  const targets = {
    ArrowRight: index + 1,
    ArrowLeft: index - 1,
    Home: 0,
    End: navTabs.length - 1,
  };

  if (!(event.key in targets)) return;
  event.preventDefault();

  const nextTab = navTabs[(targets[event.key] + navTabs.length) % navTabs.length];
  nextTab.focus();
  navigate(nextTab);
});

onScreenShow("session", refreshSetupDetails);

refreshSetupDetails();
restoreSession();
