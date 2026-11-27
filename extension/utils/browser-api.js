// Firefox exposes `browser`, Chromium-based browsers expose `chrome`
export const api = globalThis.browser ?? globalThis.chrome;
