// 125 -> "2:05" ("02:05" with padMinutes)
export function formatClock(totalSeconds, padMinutes = false) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  const minutesText = padMinutes
    ? String(minutes).padStart(2, "0")
    : String(minutes);

  return `${minutesText}:${String(seconds).padStart(2, "0")}`;
}
