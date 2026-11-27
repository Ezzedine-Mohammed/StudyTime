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

## Load the extension

**Chromium browsers:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select the `extension` folder.

**Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `extension/manifest.json`.

## Project structure

- `extension/background/` — session logic, alarms, website and notification blocking
- `extension/popup/` — popup interface and the blocked-site page
- `extension/shared/` — IndexedDB access and permission helpers used by both
- `extension/utils/` — browser API and messaging helpers

## License

Licensed under the [MIT License](LICENSE).
