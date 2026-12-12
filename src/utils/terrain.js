// ATES terrain classes of AR+I, with the colours of the official Visor.
// Shared by the map layer and the elevation profile, ordered by severity.
export const TERRAIN = [
  { grade: "SIMPLE", label: "Simple", colour: "#c7df8b" },
  { grade: "CHALLENGING", label: "Exigent", colour: "#3681b6" },
  { grade: "COMPLEX", label: "Complex", colour: "#434343" },
];
// Stretches of a trail that lie outside every classified polygon.
export const UNCLASSIFIED = {
  grade: null,
  label: "Sense classificar",
  colour: "#d3d8cf",
};
export const terrainStyle = (grade) =>
  TERRAIN.find((item) => item.grade === grade) || UNCLASSIFIED;
const severity = (grade) => TERRAIN.findIndex((item) => item.grade === grade);

const inRing = (lon, lat, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
};
// First ring is the outline, the others are holes.
const inPolygon = (lon, lat, rings) =>
  inRing(lon, lat, rings[0]) &&
  !rings.slice(1).some((hole) => inRing(lon, lat, hole));

// Prepares the terrain collection for repeated point lookups.
export function terrainIndex(collection) {
  const entries = [];
  for (const feature of collection?.features || []) {
    const polygons =
      feature.geometry?.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry?.type === "MultiPolygon"
          ? feature.geometry.coordinates
          : [];
    for (const rings of polygons) {
      if (!rings?.[0]?.length) continue;
      let west = Infinity,
        south = Infinity,
        east = -Infinity,
        north = -Infinity;
      for (const [lon, lat] of rings[0]) {
        west = Math.min(west, lon);
        east = Math.max(east, lon);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
      }
      entries.push({
        grade: feature.properties?.grade,
        rings,
        west,
        south,
        east,
        north,
      });
    }
  }
  return entries;
}

// Grade at a position, or null outside the classified terrain. Where polygons
// overlap, the most severe grade is kept.
export function gradeAt(index, lon, lat) {
  let found = null;
  for (const entry of index) {
    if (
      lon < entry.west ||
      lon > entry.east ||
      lat < entry.south ||
      lat > entry.north ||
      severity(entry.grade) <= severity(found) ||
      !inPolygon(lon, lat, entry.rings)
    )
      continue;
    found = entry.grade;
  }
  return found;
}
