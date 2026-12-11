import { fetchAllWeather } from "./weatherService.js";
import { bulletinStatus, hasRating } from "./bulletinStatus.js";

const dataUrl = (name) => `${import.meta.env?.BASE_URL || "./"}data/${name}`;
const fetchData = async (name, json = true) => {
  const response = await fetch(`${dataUrl(name)}?_=${Date.now()}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${name}`);
  return json ? response.json() : response.text();
};

// Supports quoted delimiters, escaped quotes, CRLF and embedded line breaks.
export function parseCSV(text, separator = ",") {
  const rows = [];
  let row = [],
    value = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (char === separator || char === "\n")) {
      row.push(value.replace(/\r$/, ""));
      value = "";
      if (char === "\n") {
        rows.push(row);
        row = [];
      }
    } else value += char;
  }
  if (quoted) throw new Error("Malformed CSV: unterminated quote");
  if (value || row.length) {
    row.push(value.replace(/\r$/, ""));
    rows.push(row);
  }
  const headers = (rows.shift() || []).map((h) =>
    h.replace(/^\uFEFF/, "").trim(),
  );
  return rows
    .filter((r) => r.some(Boolean))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}

export const loadButlletiData = () =>
  fetchData("butlleti_allaus.json").catch(() => null);
export const loadRoutesCSV = () =>
  fetchData("routes.csv", false)
    .then((text) => parseCSV(text, ";"))
    .catch(() => null);

export async function loadRatingsCSV(bulletin) {
  // Only load the CSV belonging to this bulletin, never guess 30 URLs or mix dates.
  const date = bulletin?.metadata?.data_elaboracio?.match(
    /^(\d{2})\/(\d{2})\/(\d{4}) /,
  );
  if (!date) return null;
  const [, day, month, year] = date;
  try {
    const rows = parseCSV(
      await fetchData(`butlleti_${year}_${month}_${day}.csv`, false),
    );
    // Older CSV files only carry the retired 0-5 index.
    if (!rows.length || !Object.hasOwn(rows[0], "estrelles")) return null;
    return { data: rows, sourceDate: `${day}/${month}/${year}` };
  } catch {
    return null;
  }
}

async function loadBulletinSnapshot() {
  try {
    const snapshot = await fetchData("latest.json");
    if (
      snapshot.schema_version !== 2 ||
      !snapshot.bulletin ||
      !Array.isArray(snapshot.ratings)
    )
      throw new Error("Invalid snapshot");
    return {
      butlleti: snapshot.bulletin,
      ratings: snapshot.ratings,
      ratingSourceDate: snapshot.source_date,
    };
  } catch {
    const butlleti = await loadButlletiData();
    const result = await loadRatingsCSV(butlleti);
    return {
      butlleti,
      ratings: result?.data,
      ratingSourceDate: result?.sourceDate,
    };
  }
}

export async function getAllData({ includeWeather = true } = {}) {
  const [snapshot, routes, weatherData] = await Promise.all([
    loadBulletinSnapshot(),
    loadRoutesCSV(),
    includeWeather ? fetchAllWeather() : Promise.resolve(null),
  ]);
  const status = bulletinStatus(snapshot.butlleti);
  const ratings = new Map(
    (snapshot.ratings || []).map((r) => [String(r.route_index_global), r]),
  );
  const mergedRoutes =
    routes?.map((route) => {
      const rating = ratings.get(String(route.route_index_global));
      const zone = snapshot.butlleti?.zones?.[route.zona_meteo];
      const level = zone?.nivell_perill;
      const ratingsAvailable =
        status.current &&
        Number.isInteger(level) &&
        level >= 1 &&
        level <= 5 &&
        hasRating(rating?.estrelles) &&
        Boolean(rating?.seguretat);
      return {
        ...route,
        ...rating,
        estrelles: hasRating(rating?.estrelles)
          ? Number(rating.estrelles)
          : null,
        route_name: route.name,
        zona_meteo: route.zona_meteo || route.zone,
        location: route.zone,
        ratings_available: ratingsAvailable,
        ...(ratingsAvailable
          ? {}
          : {
              rating_final: null,
              rating_perill: null,
              rating_neu: null,
              rating_vent: null,
              perill_grau: null,
              seguretat: null,
              neu: null,
              qualitat: null,
              qualitat_motius: null,
              estrelles: null,
            }),
      };
    }) ?? null;
  return {
    butlleti: snapshot.butlleti,
    routes: mergedRoutes,
    weatherData,
    ratingSourceDate: snapshot.ratingSourceDate,
    bulletinStatus: status,
  };
}
