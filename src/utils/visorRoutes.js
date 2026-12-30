import { normalizeSearch } from "./explorer.js";
import { joinTrails, orderTrails } from "./profile.js";

// The catalogue, trails, waypoints and ATES terrain of visor.allaus.ad (AR+I)
// are served from our own copy in public/data/visor, written by
// scripts/update_visor.py once a year. The browser no longer contacts the Visor.
const routeKey = (value) => normalizeSearch(value).replace(/[^a-z0-9]/g, "");
const visorUrl = (name) =>
  `${import.meta.env?.BASE_URL || "./"}data/visor/${name}`;
let cataloguePromise;
let terrainPromise;
const routeCache = new Map();

async function readCopy(name, version) {
  const response = await fetch(
    visorUrl(name) + (version ? `?v=${encodeURIComponent(version)}` : ""),
    { signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw new Error("No es pot llegir el catàleg de rutes.");
  return response.json();
}

// Resolves to { retrievedAt, routes }: when the copy was taken and its index.
function loadVisorCopy() {
  if (!cataloguePromise)
    cataloguePromise = readCopy("catalogue.json")
      .then((data) => {
        if (!Array.isArray(data?.routes))
          throw new Error("El catàleg de rutes no té un format vàlid.");
        return { retrievedAt: data.retrieved_at, routes: data.routes };
      })
      .catch((error) => {
        cataloguePromise = null;
        throw error;
      });
  return cataloguePromise;
}

export const loadVisorCatalogue = () =>
  loadVisorCopy().then((copy) => copy.routes);

// Names may repeat across valleys. Never silently choose an ambiguous variant.
export function matchVisorRoute(route, catalogue) {
  // Legacy row 40 is truncated. Verified against AR+I SOR02, valley Sorteny,
  // departure at the Sorteny car park and elevation 913 m (2026-12-11).
  const name =
    route.route_name === "Pic de Banyell per" &&
    routeKey(route.zone) === "sorteny"
      ? "Pic de Banyell per Sorteny"
      : route.route_name;
  const nameMatches = catalogue.filter(
    (item) => routeKey(item.name) === routeKey(name),
  );
  const valleyMatches = nameMatches.filter(
    (item) => routeKey(item.zone) === routeKey(route.zone),
  );
  if (valleyMatches.length === 1)
    return { match: valleyMatches[0], candidates: [] };
  const distance = parseFloat(route.distance) * 1000;
  const elevation = parseFloat(route.elevation_gain);
  const exact = nameMatches.filter(
    (item) =>
      Math.abs(item.distance - distance) <= 110 &&
      Math.abs(item.elevation - elevation) <= 25,
  );
  if (exact.length === 1) return { match: exact[0], candidates: [] };
  if (exact.length > 1) return { match: null, candidates: exact };
  // A unique name with the same valley is an acceptable identity; current distances may differ.
  if (
    nameMatches.length === 1 &&
    routeKey(nameMatches[0].zone) === routeKey(route.zone)
  )
    return { match: nameMatches[0], candidates: [] };
  return { match: null, candidates: nameMatches };
}

export function validLine(geometry) {
  return (
    geometry?.type === "LineString" &&
    geometry.coordinates?.length >= 2 &&
    geometry.coordinates.every(
      (point) =>
        Array.isArray(point) &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1]) &&
        point[0] >= 1 &&
        point[0] <= 2.2 &&
        point[1] >= 42 &&
        point[1] <= 43,
    )
  );
}

export async function loadVisorRoute(code) {
  if (!/^[\w-]{1,100}$/.test(code))
    throw new Error("Identificador de ruta no vàlid.");
  if (routeCache.has(code)) return routeCache.get(code);
  const { retrievedAt } = await loadVisorCopy();
  const route = await readCopy(`routes/${code}.json`, retrievedAt);
  if (
    route?.code !== code ||
    !Array.isArray(route.trails) ||
    !route.trails.length ||
    !route.trails.every((trail) => validLine(trail.geometry))
  )
    throw new Error("El traçat no està disponible o no té un format vàlid.");
  const detail = {
    ...route,
    trails: orderTrails(joinTrails(route.trails), route.departure),
    // null means "unknown", never "this route has no waypoints".
    waypoints: Array.isArray(route.waypoints) ? route.waypoints : null,
    retrievedAt: route.retrievedAt || retrievedAt,
  };
  routeCache.set(code, detail);
  return detail;
}

export const TERRAIN_GRADES = ["SIMPLE", "CHALLENGING", "COMPLEX"];

// ATES class of a route in our catalogue (routes.csv, column terreny) for the
// class AR+I gives it. CHALLENGING is "Exigent" in the official Visor; until
// 2026-12-13 the column had Exigent and Complex swapped (101 routes).
export const TERRENY_FROM_GRADE = {
  SIMPLE: "SIMPLE",
  CHALLENGING: "EXIGENT",
  COMPLEX: "COMPLEX",
};

// ATES terrain polygons of the whole country (about 250 kB compressed), read
// the first time a map is opened and kept for the rest of the visit.
export function loadVisorTerrain() {
  if (!terrainPromise)
    terrainPromise = loadVisorCopy()
      .then(({ retrievedAt }) => readCopy("terrain.json", retrievedAt))
      .then((data) => {
        if (
          data?.type !== "FeatureCollection" ||
          !Array.isArray(data.features) ||
          !data.features.length ||
          !data.features.every((feature) =>
            TERRAIN_GRADES.includes(feature?.properties?.grade),
          )
        )
          throw new Error("La capa de terreny no té un format vàlid.");
        return data;
      })
      .catch((error) => {
        terrainPromise = null;
        throw error;
      });
  return terrainPromise;
}
