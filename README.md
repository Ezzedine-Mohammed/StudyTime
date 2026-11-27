# StudyTime

Browser extension that helps students stay focused during study sessions.

## Features

- Study sessions (5–180 minutes) with pause, resume and early end
- Sessions keep running when the popup is closed and end on time by themselves
- Closing the browser pauses the session; it is restored as paused on the next start
- Website blocking (sites and their subdomains) during active sessions, with a page explaining the block
- Blocked access attempts recorded per session
- Website notification blocking with exceptions (Chromium-based browsers only)
- Session history and a summary for every finished session
- Statistics for today, the last 7 days or the last 30 days
- A shorter-session suggestion after several long sessions ended early
- All data stays on the device

## Supported browsers

- Chrome, Edge, Brave, Opera: all features
- Firefox: all features except notification blocking (Firefox does not let extensions change notification settings)

## Install from GitHub

1. On this repository's page, choose **Code → Download ZIP** and extract it (or clone it with `git clone`).
2. Load the `extension` folder in your browser:
   - **Chrome, Edge, Brave, Opera:** open `chrome://extensions` (`edge://extensions` in Edge), turn on **Developer mode**, choose **Load unpacked** and select the `extension` folder.
   - **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `extension/manifest.json`. Temporary add-ons are removed when Firefox closes.
3. Pin StudyTime to the toolbar so its icon is always visible.

## How to use

1. **Choose the websites to block.** Open the **Site** tab, type a website (for example `youtube.com`) and select **Add**, then allow access when the browser asks. Use the switch next to a website to include or skip it, and the trash icon to remove it.
2. **Optional: block website notifications.** Select the gear icon, turn on **Block website notifications**, and add any websites that should keep their notifications.
3. **Start a session.** In the **Session** tab, enter a title and a duration from 5 to 180 minutes, then select **Start session**.
4. **Study.** Opening a blocked website shows a page with the remaining time instead. You can close the popup; the session keeps running and ends on time.
5. **Pause, resume or end early** from the Session tab. Blocking stops while the session is paused.
6. **Review your progress.** When a session ends, its summary opens. The **History** tab lists finished sessions, and **Statistics** shows totals for today, the last 7 days or the last 30 days.

## Project structure

- `extension/background/` — session logic, alarms, website and notification blocking
- `extension/popup/` — popup interface and the blocked-site page
- `extension/shared/` — IndexedDB access and permission helpers used by both
- `extension/utils/` — browser API and messaging helpers

## License

Licensed under the [MIT License](LICENSE).
