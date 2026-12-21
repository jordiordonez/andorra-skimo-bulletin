// Decides whether the Vercel schedule should start the GitHub update.
// GitHub's own cron has started runs hours late or not at all since late
// November 2026, so Vercel compares the bulletin on meteo.ad with the one on
// skimoandorra.com and asks for a run when they differ. Dates are written as
// meteo.ad does: "21/12/2026 16:00".

export function andorraDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Andorra",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("day")}/${get("month")}/${get("year")}`;
}

// Same sentence the scraper reads: "Elaborat el 21/12/2026 16:00, vàlid fins el 22/12/2026".
export function officialElaboration(html) {
  return (
    String(html || "").match(/Elaborat el (\d{2}\/\d{2}\/\d{4} \d{2}:\d{2})/)?.[1] ||
    ""
  );
}

// official: elaboration read from meteo.ad ("" if it could not be read).
// live: metadata.data_elaboracio of the site's latest.json ("" if unreadable).
export function needsUpdate(official, live, now = new Date()) {
  if (official) return official !== live;
  // meteo.ad unreadable: fall back to "the site has no bulletin from today".
  return !String(live || "").startsWith(andorraDate(now));
}
