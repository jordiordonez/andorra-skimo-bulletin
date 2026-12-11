// Analytics consent. Nothing from Google is requested until the visitor accepts.
export const ANALYTICS_ID = "G-7848EW2LVN";
const KEY = "skimo-consent";

export function readConsent(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage.getItem(KEY) || "null");
    return value?.analytics === true || value?.analytics === false
      ? value.analytics
      : null;
  } catch {
    return null;
  }
}

export function saveConsent(analytics, storage = globalThis.localStorage) {
  try {
    storage.setItem(
      KEY,
      JSON.stringify({ analytics, date: new Date().toISOString() }),
    );
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

let loaded = false;
export function startAnalytics(doc = globalThis.document) {
  if (loaded) return;
  loaded = true;
  globalThis[`ga-disable-${ANALYTICS_ID}`] = false;
  globalThis.dataLayer = globalThis.dataLayer || [];
  globalThis.gtag = function gtag() {
    globalThis.dataLayer.push(arguments);
  };
  globalThis.gtag("js", new Date());
  globalThis.gtag("config", ANALYTICS_ID);
  const script = doc.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ANALYTICS_ID}`;
  doc.head.append(script);
}

// Withdrawing consent: stop measuring and remove the cookies Google set.
export function stopAnalytics(doc = globalThis.document) {
  globalThis[`ga-disable-${ANALYTICS_ID}`] = true;
  const host = globalThis.location?.hostname || "";
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const cookie of doc.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of domains)
      doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ""}`;
  }
}
