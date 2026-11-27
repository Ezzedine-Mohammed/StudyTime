import { api } from "../../utils/browser-api.js";
import { sendToBackground } from "../../utils/messaging.js";
import { formatClock } from "./format.js";

const params = new URLSearchParams(location.search);
const domain = params.get("site");
const wasAlreadyOpen = params.has("open");
const requestedUrl = getRequestedUrl();

const nameEle = document.getElementById("blocked-name");
const domainEle = document.getElementById("blocked-domain");
const sessionBox = document.getElementById("session-box");
const sessionTitle = document.getElementById("session-title");
const remainingTime = document.getElementById("remaining-time");
const backBtn = document.getElementById("back-btn");

let timer = null;

// "www.youtube.com" -> "Youtube", "bbc.co.uk" -> "Bbc"
function getSiteName(hostname) {
  const labels = hostname.split(".");
  const secondLevel = ["co", "com", "org", "net", "gov", "edu", "ac"];

  const hasTwoPartEnding =
    labels.length > 2 &&
    labels.at(-1).length === 2 &&
    secondLevel.includes(labels.at(-2));

  const name = labels.at(hasTwoPartEnding ? -3 : -2) ?? hostname;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// The blocked URL is kept after "#"; only http(s) links are accepted
function getRequestedUrl() {
  const url = location.hash.slice(1);

  if (/^https?:\/\//i.test(url)) return url;
  return domain ? `https://${domain}/` : null;
}

function isReload() {
  return performance.getEntriesByType("navigation")[0]?.type === "reload";
}

// Session paused or ended: open the website that was blocked
function leaveBlockedPage() {
  clearInterval(timer);

  if (requestedUrl) {
    location.replace(requestedUrl);
  }
}

function showSession(session) {
  if (session?.status !== "active") {
    leaveBlockedPage();
    return;
  }

  clearInterval(timer);
  sessionTitle.textContent = session.title;
  sessionBox.hidden = false;

  const update = () => {
    const remainingMs = Math.max(0, session.endTime - Date.now());
    remainingTime.textContent = formatClock(Math.ceil(remainingMs / 1000));
  };

  update();
  timer = setInterval(update, 1000);
}

async function init() {
  if (domain) {
    const name = getSiteName(domain);

    nameEle.textContent = name;
    domainEle.textContent = domain;
    domainEle.hidden = false;
    document.title = `${name} is blocked · StudyTime`;
  }

  try {
    const session =
      domain && !isReload() && !wasAlreadyOpen
        ? await sendToBackground("RECORD_ATTEMPT", { domain })
        : await sendToBackground("GET_STATE");

    showSession(session);
  } catch (error) {
    console.error("Could not load the session:", error);
  }
}

api.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "currentSession" in changes) {
    showSession(changes.currentSession.newValue);
  }
});

backBtn.addEventListener("click", () => {
  if (history.length > 1) {
    history.back();
  } else {
    window.close();
  }
});

init();
