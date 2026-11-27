import { notification } from "./notification-banner.js";
import { onScreenShow } from "./navigation.js";
import { sendToBackground } from "../../utils/messaging.js";
import { getSites } from "../../shared/siteRepository.js";
import {
  hasSitePermission,
  requestSitePermission,
  validateAndExtractDomain,
} from "../../shared/permission.js";

const siteForm = document.getElementById("site-form");
const siteList = document.getElementById("site-list");

let knownDomains = new Set();
let isSubmitting = false;

function createSiteItem(site, hasAccess) {
  const li = document.createElement("li");
  li.className = "domain";

  li.innerHTML = `
    <div class="domain-info">
      <i class="fa-solid fa-globe domain-icon" aria-hidden="true"></i>
      <p class="domain-text"></p>
    </div>
    <div class="domain-actions">
      <button type="button" class="grant-access-btn" hidden>Allow access</button>
      <button type="button" class="switch site-toggle-btn" role="switch">
        <span class="switch-thumb" aria-hidden="true"></span>
      </button>
      <button type="button" class="remove-domain">
        <i class="fa-solid fa-trash" aria-hidden="true"></i>
      </button>
    </div>
  `;

  li.querySelector(".domain-text").textContent = site.domain;

  const grantBtn = li.querySelector(".grant-access-btn");
  grantBtn.hidden = hasAccess;
  grantBtn.dataset.domain = site.domain;
  grantBtn.setAttribute(
    "aria-label",
    `Allow access to ${site.domain} so it can be blocked`,
  );

  const toggleBtn = li.querySelector(".site-toggle-btn");
  toggleBtn.dataset.domain = site.domain;
  toggleBtn.setAttribute("aria-checked", String(site.isSelected));
  toggleBtn.setAttribute("aria-label", `Block ${site.domain} during sessions`);

  const removeBtn = li.querySelector(".remove-domain");
  removeBtn.dataset.domain = site.domain;
  removeBtn.setAttribute("aria-label", `Remove ${site.domain}`);

  return li;
}

export async function displaySiteList() {
  try {
    const sites = await getSites();
    const access = await Promise.all(
      sites.map((site) => hasSitePermission(site.domain)),
    );

    knownDomains = new Set(sites.map((site) => site.domain));
    siteList.replaceChildren(
      ...sites.map((site, index) => createSiteItem(site, access[index])),
    );
  } catch (error) {
    notification("Could not load your blocked websites.");
    console.error("Could not display the domains:", error);
  }
}

export async function toggleSite(button) {
  try {
    const isSelected = await sendToBackground("TOGGLE_SITE", {
      domain: button.dataset.domain,
    });
    button.setAttribute("aria-checked", String(isSelected));
  } catch (error) {
    notification("Could not update this website.");
    console.error("Could not toggle the site:", error);
  }
}

export async function removeSite(button) {
  try {
    await sendToBackground("REMOVE_SITE", { domain: button.dataset.domain });
  } catch (error) {
    notification("Could not remove this website.");
    console.error("Could not remove the site:", error);
  }

  await displaySiteList();
}

// Site saved but permission later removed
export async function grantSiteAccess(button) {
  const granted = await requestSitePermission(button.dataset.domain);

  if (!granted) notification("Access was not granted.");
  await displaySiteList();
}

// Saved only once permission is granted; the popup may close meanwhile
siteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting) return;

  const domain = validateAndExtractDomain(
    siteForm.elements["domain-input"].value,
  );

  if (!domain) {
    notification("Please enter a valid website, for example youtube.com.");
    return;
  }

  if (knownDomains.has(domain)) {
    notification("This website is already in your block list.");
    return;
  }

  isSubmitting = true;

  sendToBackground("SITE_PENDING", { domain }).catch((error) =>
    console.error("Could not mark the site as pending:", error),
  );

  try {
    const granted = await requestSitePermission(domain);

    if (granted) {
      await sendToBackground("SITE_CONFIRM", { domain });
      siteForm.reset();
    } else {
      await sendToBackground("SITE_CANCEL", { domain });
      notification("Permission is required to block this website.");
    }
  } catch (error) {
    notification("Could not add the website.");
    console.error("Could not add the website:", error);
  } finally {
    isSubmitting = false;
    await displaySiteList();
  }
});

onScreenShow("site", displaySiteList);
