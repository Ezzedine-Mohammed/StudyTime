import { onScreenShow } from "./navigation.js";
import { notification } from "./notification-banner.js";
import {
  getAllSessions,
  getAttemptsForSessions,
} from "../../shared/sessionRepository.js";

const PERIOD_DAYS = { today: 1, week: 7, month: 30 };

const periodButtons = document.querySelectorAll(".period-btn");
const rangeLabel = document.getElementById("stats-range");
const finishedEle = document.getElementById("stats-finished");
const rateEle = document.getElementById("stats-rate");
const studyTimeEle = document.getElementById("stats-study-time");
const attemptsEle = document.getElementById("stats-attempts");
const detailsEle = document.getElementById("stats-details");
const emptyEle = document.getElementById("stats-empty");
const completedPill = document.getElementById("stats-completed");
const earlyPill = document.getElementById("stats-early");
const chartCard = document.getElementById("stats-chart");
const chartBars = document.getElementById("chart-bars");
const chartTable = document.getElementById("chart-table");
const chartTooltip = document.getElementById("chart-tooltip");
const siteList = document.getElementById("stats-sites");
const noAttemptsEle = document.getElementById("stats-no-attempts");

let currentPeriod = "week";

function startOfDay(date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

function addDays(date, days) {
  const day = new Date(date);
  day.setDate(day.getDate() + days);
  return day;
}

function dayKey(date) {
  const day = new Date(date);
  return `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
}

function shortDate(date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatRange(from, to) {
  const year = to.getFullYear();

  if (dayKey(from) === dayKey(to)) return `${shortDate(to)}, ${year}`;
  if (from.getFullYear() !== year) {
    return `${shortDate(from)}, ${from.getFullYear()} – ${shortDate(to)}, ${year}`;
  }
  return `${shortDate(from)} – ${shortDate(to)}, ${year}`;
}

function studiedMs(session) {
  return session.duration * 60 * 1000 - session.remainingMs;
}

// FR-28 to FR-31: finished sessions grouped by the local day they ended
async function calculateStatistics(period) {
  const dayCount = PERIOD_DAYS[period];
  const today = startOfDay(new Date());
  const from = addDays(today, -(dayCount - 1));

  const sessions = (await getAllSessions()).filter(
    (session) => session.end >= from.getTime(),
  );

  const completed = sessions.filter((s) => s.status === "Completed").length;
  const totalAttempts = sessions.reduce((sum, s) => sum + s.attempts, 0);

  const msPerDay = new Map();
  for (const session of sessions) {
    const key = dayKey(session.end);
    msPerDay.set(key, (msPerDay.get(key) ?? 0) + studiedMs(session));
  }

  const days = Array.from({ length: dayCount }, (_, index) => {
    const date = addDays(from, index);
    return {
      date,
      minutes: Math.round((msPerDay.get(dayKey(date)) ?? 0) / 60000),
    };
  });

  const attempts = await getAttemptsForSessions(sessions.map((s) => s.id));
  const countPerSite = new Map();
  for (const { domain } of attempts) {
    countPerSite.set(domain, (countPerSite.get(domain) ?? 0) + 1);
  }

  const sites = [...countPerSite]
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);

  return {
    from,
    to: today,
    finished: sessions.length,
    completed,
    endedEarly: sessions.length - completed,
    // Sum of the rounded daily values, so the total matches the chart
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    totalAttempts,
    days,
    sites,
  };
}

function showTooltip(column, text) {
  chartTooltip.textContent = text;
  chartTooltip.hidden = false;

  const card = chartCard.getBoundingClientRect();
  const col = column.getBoundingClientRect();
  const left = col.left - card.left + col.width / 2;
  const half = chartTooltip.offsetWidth / 2;

  chartTooltip.style.left = `${Math.min(Math.max(left, half), card.width - half)}px`;
  chartTooltip.style.top = `${col.top - card.top - 8}px`;
}

function hideTooltip() {
  chartTooltip.hidden = true;
}

function renderChart(days) {
  const maxMinutes = Math.max(...days.map((day) => day.minutes), 1);
  const showValues = days.length <= 7;

  chartBars.classList.toggle("is-dense", !showValues);
  chartBars.replaceChildren();
  chartTable.replaceChildren();

  days.forEach((day, index) => {
    const label = shortDate(day.date);
    const text = `${label}: ${day.minutes} min`;
    const isLastInWeek = (days.length - 1 - index) % 7 === 0;

    const column = document.createElement("div");
    column.className = "chart-col";
    column.tabIndex = 0;
    column.setAttribute("aria-label", text);

    column.innerHTML = `
      <span class="chart-value" aria-hidden="true"></span>
      <span class="chart-bar" aria-hidden="true"></span>
      <span class="chart-label" aria-hidden="true"></span>
    `;

    column.querySelector(".chart-value").textContent = showValues
      ? day.minutes
      : "";

    const bar = column.querySelector(".chart-bar");
    bar.style.height = `calc((100% - 20px) * ${day.minutes / maxMinutes})`;
    bar.classList.toggle("is-zero", day.minutes === 0);

    column.querySelector(".chart-label").textContent =
      showValues || isLastInWeek ? label : "";

    column.addEventListener("mouseenter", () => showTooltip(column, text));
    column.addEventListener("focus", () => showTooltip(column, text));
    column.addEventListener("mouseleave", hideTooltip);
    column.addEventListener("blur", hideTooltip);

    chartBars.append(column);

    const row = document.createElement("tr");
    row.innerHTML = "<td></td><td></td>";
    row.cells[0].textContent = label;
    row.cells[1].textContent = `${day.minutes} min`;
    chartTable.append(row);
  });
}

function createSiteRow({ domain, count }, maxCount) {
  const li = document.createElement("li");
  li.className = "stats-site";

  li.innerHTML = `
    <span class="stats-site-icon mask-icon icon-globe" aria-hidden="true"></span>
    <span class="stats-site-name"></span>
    <span class="stats-site-track" aria-hidden="true">
      <span class="stats-site-fill"></span>
    </span>
    <span class="stats-site-count"></span>
  `;

  li.querySelector(".stats-site-name").textContent = domain;
  li.querySelector(".stats-site-fill").style.width =
    `${(count / maxCount) * 100}%`;
  li.querySelector(".stats-site-count").textContent = count;
  li.setAttribute(
    "aria-label",
    `${domain}: ${count} ${count === 1 ? "attempt" : "attempts"}`,
  );

  return li;
}

function renderStatistics(stats) {
  rangeLabel.textContent = formatRange(stats.from, stats.to);

  finishedEle.textContent = stats.finished;
  rateEle.textContent = stats.finished
    ? `${Math.round((stats.completed / stats.finished) * 100)}%`
    : "—";
  studyTimeEle.textContent = `${stats.minutes} min`;
  attemptsEle.textContent = stats.totalAttempts;

  const hasData = stats.finished > 0;
  detailsEle.hidden = !hasData;
  emptyEle.hidden = hasData;
  if (!hasData) return;

  completedPill.textContent = `Completed: ${stats.completed}`;
  earlyPill.textContent = `Ended early: ${stats.endedEarly}`;

  chartCard.hidden = stats.days.length === 1;
  hideTooltip();
  if (!chartCard.hidden) renderChart(stats.days);

  const maxCount = stats.sites[0]?.count ?? 1;
  siteList.replaceChildren(
    ...stats.sites.map((site) => createSiteRow(site, maxCount)),
  );
  noAttemptsEle.hidden = stats.sites.length > 0;
}

async function loadStatistics() {
  periodButtons.forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.period === currentPeriod),
    );
  });

  try {
    renderStatistics(await calculateStatistics(currentPeriod));
  } catch (error) {
    notification("Could not load your statistics.");
    console.error("Could not load the statistics:", error);
  }
}

export function selectPeriod(button) {
  currentPeriod = button.dataset.period;
  loadStatistics();
}

onScreenShow("statistics", loadStatistics);
