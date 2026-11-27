import { api } from "../../utils/browser-api.js";
import { notification } from "./notification-banner.js";
import { onScreenShow } from "./navigation.js";
import { sendToBackground } from "../../utils/messaging.js";
import { validateAndExtractDomain } from "../../shared/permission.js";
import {
  getSettings,
  getExceptions,
} from "../../shared/settingsRepository.js";

const toggleBtn = document.getElementById("notification-toggle");
const statusText = document.getElementById("notification-status");
const exceptionForm = document.getElementById("exception-form");
const exceptionInput = document.getElementById("allowed-website");
const exceptionSubmit = document.getElementById("exception-submit");
const exceptionList = document.getElementById("exception-list");
const unsupportedNote = document.getElementById("notifications-unsupported");

const isSupported = Boolean(api.contentSettings?.notifications);

function renderToggle(enabled) {
  toggleBtn.setAttribute("aria-checked", String(enabled));
  statusText.textContent = enabled
    ? "Notification blocking is on"
    : "Notification blocking is off";
  statusText.classList.toggle("is-on", enabled);
}

function createExceptionItem({ domain }) {
  const li = document.createElement("li");
  li.className = "allowed-item";

  li.innerHTML = `
    <div class="allowed-item-info">
      <span class="allowed-item-icon mask-icon icon-globe" aria-hidden="true"></span>
      <p></p>
    </div>
    <button type="button" class="remove-exception">
      <i class="fa-solid fa-trash" aria-hidden="true"></i>
    </button>
  `;

  li.querySelector("p").textContent = domain;

  const removeBtn = li.querySelector(".remove-exception");
  removeBtn.dataset.domain = domain;
  removeBtn.setAttribute("aria-label", `Remove ${domain}`);

  return li;
}

async function displayExceptions() {
  const exceptions = await getExceptions();
  exceptionList.replaceChildren(...exceptions.map(createExceptionItem));
}

export async function loadSettings() {
  unsupportedNote.hidden = isSupported;
  toggleBtn.disabled = !isSupported;
  exceptionInput.disabled = !isSupported;
  exceptionSubmit.disabled = !isSupported;

  if (!isSupported) {
    toggleBtn.setAttribute("aria-checked", "false");
    statusText.textContent = "Not available in this browser";
    statusText.classList.remove("is-on");
  } else {
    renderToggle((await getSettings()).blockNotifications);
  }

  await displayExceptions();
}

export async function toggleNotificationBlocking() {
  if (!isSupported) return;

  const enabled = toggleBtn.getAttribute("aria-checked") !== "true";

  try {
    await sendToBackground("SET_NOTIFICATION_BLOCKING", { enabled });
    renderToggle(enabled);
  } catch (error) {
    notification("Could not change the notification setting.");
    console.error("Could not change notification blocking:", error);
  }
}

export async function removeException(button) {
  try {
    await sendToBackground("REMOVE_EXCEPTION", {
      domain: button.dataset.domain,
    });
  } catch (error) {
    notification("Could not remove this website.");
    console.error("Could not remove the exception:", error);
  }

  await displayExceptions();
}

exceptionForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const domain = validateAndExtractDomain(exceptionInput.value);

  if (!domain) {
    notification("Please enter a valid website, for example mail.google.com.");
    return;
  }

  try {
    const added = await sendToBackground("ADD_EXCEPTION", { domain });
    if (!added) notification("This website is already allowed.");

    exceptionForm.reset();
    await displayExceptions();
  } catch (error) {
    notification("Could not add the website.");
    console.error("Could not add the exception:", error);
  }
});

onScreenShow("settings", loadSettings);
