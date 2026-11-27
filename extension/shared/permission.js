import { api } from "../utils/browser-api.js";

// Site + its subdomains
export function formatOriginPattern(domain) {
  return `*://*.${domain}/*`;
}

export function hasSitePermission(domain) {
  return api.permissions.contains({ origins: [formatOriginPattern(domain)] });
}

// Call directly in a click/submit handler, with no await before it
export function requestSitePermission(domain) {
  return api.permissions.request({ origins: [formatOriginPattern(domain)] });
}

export async function removeSitePermission(domain) {
  if (await hasSitePermission(domain)) {
    await api.permissions.remove({ origins: [formatOriginPattern(domain)] });
  }
}

// "https://www.YouTube.com/x" -> "youtube.com", invalid -> null
export function validateAndExtractDomain(input) {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;

  try {
    const urlString = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
    const hostname = new URL(urlString).hostname.replace(/^www\./, "");
    const domainRegex = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

    return domainRegex.test(hostname) ? hostname : null;
  } catch {
    return null;
  }
}
