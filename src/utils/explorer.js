import { compareByStars } from "./scales.js";

export const SECTORS = [
  { id: "zona_nord", name: "Nord", number: "01" },
  { id: "zona_centre", name: "Centre", number: "02" },
  { id: "zona_sud", name: "Sud", number: "03" },
];
export const sectorName = (id) =>
  SECTORS.find((zone) => zone.id === id)?.name || "Andorra";
export const terrainName = (value) =>
  ({ SIMPLE: "Simple", EXIGENT: "Exigent", COMPLEX: "Complex" })[value] ||
  "No classificat";
export const routeId = (route) =>
  String(route.route_index_global ?? route.route_name);
export const normalizeSearch = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("ca")
    .trim();
export const isRecommended = (route) =>
  route.ratings_available === true && Number(route.estrelles) > 0;

export function selectRoutes(routes, filters, view, saved) {
  const query = normalizeSearch(filters.search);
  return routes.filter((route) => {
    if (
      query &&
      !normalizeSearch(`${route.route_name} ${route.zone}`).includes(query)
    )
      return false;
    if (filters.sector && route.zona_meteo !== filters.sector) return false;
    if (filters.area && route.zone !== filters.area) return false;
    if (filters.terrain && route.terreny !== filters.terrain) return false;
    if (
      filters.minSnow &&
      (!route.ratings_available ||
        Number(route.rating_neu) < Number(filters.minSnow))
    )
      return false;
    if (view === "saved" && !saved.includes(routeId(route))) return false;
    if (view === "recommended" && !isRecommended(route)) return false;
    return true;
  });
}

export function sortExplorerRoutes(routes, sort) {
  return [...routes].sort((a, b) => {
    if (sort === "name") return a.route_name.localeCompare(b.route_name, "ca");
    if (sort === "distance")
      return (
        (parseFloat(a.distance) || Infinity) -
        (parseFloat(b.distance) || Infinity)
      );
    if (sort === "elevation")
      return (
        (parseFloat(a.elevation_gain) || Infinity) -
        (parseFloat(b.elevation_gain) || Infinity)
      );
    const byName = a.route_name.localeCompare(b.route_name, "ca");
    if (a.ratings_available !== b.ratings_available)
      return a.ratings_available ? -1 : 1;
    if (!a.ratings_available) return byName;
    if (sort === "snow")
      return Number(b.rating_neu) - Number(a.rating_neu) || byName;
    return compareByStars(a, b) || byName;
  });
}

export function readSavedRoutes(storage) {
  try {
    const value = JSON.parse(storage.getItem("skimo-saved-routes") || "[]");
    return Array.isArray(value)
      ? [...new Set(value.filter((id) => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}
