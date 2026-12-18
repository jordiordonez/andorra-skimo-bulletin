// Pure helpers for the sector cards: the bulletin's orientation rose and the
// forecast copy the workflow writes to public/data/weather.json.

export const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const CATALAN = { N: "N", NE: "NE", E: "E", SE: "SE", S: "S", SW: "SO", W: "O", NW: "NO" };

// The scraper stores each rose icon as "N+NE+E", "ALL_DIRECTIONS" or "NONE";
// "Dir-61" means an icon it does not know.
export function readOrientations(values) {
  const marked = new Set();
  let unknown = !Array.isArray(values) || values.length === 0;
  for (const value of Array.isArray(values) ? values : []) {
    if (value === "NONE") continue;
    if (value === "ALL_DIRECTIONS") DIRECTIONS.forEach((d) => marked.add(d));
    else
      for (const part of String(value).split("+"))
        if (DIRECTIONS.includes(part)) marked.add(part);
        else unknown = true;
  }
  return { marked: DIRECTIONS.filter((d) => marked.has(d)), unknown };
}

export function describeOrientations({ marked, unknown }) {
  if (unknown && marked.length === 0) return "Vegeu el butlletí";
  if (marked.length === 8) return "Totes";
  if (marked.length === 0) return "Cap destacada";
  return marked.map((d) => CATALAN[d]).join(" · ");
}

export const catalanDirection = (degrees) =>
  Number.isFinite(degrees)
    ? CATALAN[DIRECTIONS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]]
    : "";

export function skyLabel(code) {
  if (!Number.isFinite(code)) return "—";
  if (code === 0) return "Serè";
  if (code === 1) return "Poc ennuvolat";
  if (code === 2) return "Mig ennuvolat";
  if (code === 3) return "Cobert";
  if (code === 45 || code === 48) return "Boira";
  if (code >= 51 && code <= 57) return "Plugim";
  if (code >= 61 && code <= 67) return "Pluja";
  if (code >= 71 && code <= 77) return "Neu";
  if (code >= 80 && code <= 82) return "Ruixats";
  if (code === 85 || code === 86) return "Ruixats de neu";
  if (code >= 95) return "Tempesta";
  return "—";
}

export const andorraDate = (now = new Date()) =>
  now.toLocaleDateString("sv-SE", { timeZone: "Europe/Andorra" });

const MAX_AGE_MS = 36 * 60 * 60 * 1000;

// Today's and tomorrow's forecast for a sector, or null when the copy is
// missing, older than 36 hours or does not reach today.
export function sectorForecast(weather, zone, now = new Date()) {
  const fetched = Date.parse(weather?.fetched_at);
  const days = weather?.zones?.[zone];
  if (!Number.isFinite(fetched) || !Array.isArray(days)) return null;
  if (now.getTime() - fetched > MAX_AGE_MS) return null;
  const index = days.findIndex((day) => day.date === andorraDate(now));
  if (index < 0) return null;
  return {
    fetchedAt: new Date(fetched),
    days: [
      { label: "Avui", ...days[index] },
      days[index + 1] && { label: "Demà", ...days[index + 1] },
    ].filter(Boolean),
  };
}
