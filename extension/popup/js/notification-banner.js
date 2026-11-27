const notificationEle = document.getElementById("notification");
const notificationText = document.getElementById("notification-text");

let hideTime = null;

// type: "error" (red) or "success" (green)
export function notification(text, type = "error") {
  clearTimeout(hideTime);
  notificationText.textContent = text;
  notificationEle.classList.toggle("is-success", type === "success");
  notificationEle.hidden = false;

  hideTime = setTimeout(() => {
    notificationEle.hidden = true;
  }, 4000);
}
