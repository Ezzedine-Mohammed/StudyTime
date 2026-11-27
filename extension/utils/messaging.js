import { api } from "./browser-api.js";

// Returns the reply data, or throws the reply error
export async function sendToBackground(type, payload = {}) {
  const response = await api.runtime.sendMessage({ type, ...payload });

  if (!response?.ok) {
    throw new Error(response?.error ?? "No response from background");
  }

  return response.data;
}
