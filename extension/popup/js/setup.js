import { api } from "../../utils/browser-api.js";
import { getSites } from "../../shared/siteRepository.js";
import { getSettings } from "../../shared/settingsRepository.js";
import { getProposedDuration } from "./suggestion.js";

const websiteCount = document.getElementById("website-count");
const websiteWord = document.getElementById("website-word");
const notificationState = document.getElementById("notification-state");
const durationInput = document.getElementById("session-setup-duration");
const durationHelp = document.getElementById("session-duration-help");
const blockingActiveText = document.getElementById("blocking-active-text");

const DEFAULT_DURATION_HELP = "5–180 minutes • Whole numbers only";

// Real site count, notification state and suggested duration
export async function refreshSetupDetails() {
  try {
    await fillSetupDetails();
  } catch (error) {
    console.error("Could not load the setup details:", error);
  }
}

async function fillSetupDetails() {
  const [sites, settings, proposedDuration] = await Promise.all([
    getSites(),
    getSettings(),
    getProposedDuration(),
  ]);

  const selectedCount = sites.filter((site) => site.isSelected).length;
  websiteCount.textContent = selectedCount;
  websiteWord.textContent = selectedCount === 1 ? "website" : "websites";

  const blocksNotifications =
    Boolean(api.contentSettings?.notifications) && settings.blockNotifications;

  if (!api.contentSettings?.notifications) {
    notificationState.textContent = "not available in this browser";
  } else {
    notificationState.textContent = blocksNotifications ? "on" : "off";
  }

  blockingActiveText.textContent = blocksNotifications
    ? "Website and notification blocking is active."
    : "Website blocking is active.";

  if (proposedDuration && !durationInput.value) {
    durationInput.value = proposedDuration;
    durationHelp.textContent = `Suggested: ${proposedDuration} minutes • ${DEFAULT_DURATION_HELP}`;
  } else if (!proposedDuration) {
    durationHelp.textContent = DEFAULT_DURATION_HELP;
  }
}
