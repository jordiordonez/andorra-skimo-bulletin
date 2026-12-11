import { normalizeSearch } from "./explorer.js";
import { VISOR_API, VISOR_PUBLIC_KEY } from "./visorSource.js";

const routeKey = (value) => normalizeSearch(value).replace(/[^a-z0-9]/g, "");
let cataloguePromise;
const routeCache = new Map();

async function readPublicData(table, query) {
  const url = new URL(table, VISOR_API);
  for (const [key, value] of Object.entries(query))
    url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { apikey: VISOR_PUBLIC_KEY },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("No es pot consultar el catàleg oficial.");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Resposta del catàleg no vàlida.");
  return data;
}

export function loadVisorCatalogue() {
  if (!cataloguePromise)
    cataloguePromise = readPublicData("routes_testing", {
      select: "code,name:name_ca,zone,distance,elevation,grade",
      order: "name_ca.asc",
    }).catch((error) => {
      cataloguePromise = null;
      throw error;
    });
  return cataloguePromise;
}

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
  const [routes, points] = await Promise.all([
    readPublicData("routes_testing", {
      select:
        "code,name:name_ca,description:description_ca,departure:departure_ca,arrival:arrival_ca,zone,grade,duration,distance,elevation,orientation,circular,trails,updated_at",
      code: `eq.${code}`,
    }),
    readPublicData("waypoints_testing", {
      select: "id,kind,name:name_ca,description:description_ca,order,geometry",
      route_code: `eq.${code}`,
      order: "order.asc",
    }).catch(() => null),
  ]);
  const route = routes[0];
  if (
    !route ||
    route.code !== code ||
    !Array.isArray(route.trails) ||
    !route.trails.length ||
    !route.trails.every((trail) => validLine(trail.geometry))
  )
    throw new Error("El traçat no està disponible o no té un format vàlid.");
  const detail = {
    ...route,
    waypoints: points,
    retrievedAt: new Date().toISOString(),
  };
  routeCache.set(code, detail);
  return detail;
}
