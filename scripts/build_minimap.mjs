// Builds src/data/minimap.json: Andorra's outline, the bulletin's three sectors and
// one point per route (the middle of its AR+I main trail), already projected to SVG.
// Run with: node scripts/build_minimap.mjs   (standard library only)
import { readFileSync, writeFileSync } from "node:fs";
import { parseCSV } from "../src/utils/dataLoader.js";
import { matchVisorRoute } from "../src/utils/visorRoutes.js";

const here = (path) => new URL(`../${path}`, import.meta.url);
const source = JSON.parse(readFileSync(here("scripts/minimap_source.json")));

const cross = (a, b, c, d) => {
  // Intersection of segments ab and cd, or null.
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (!den) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1
    ? { t, point: [a[0] + t * r[0], a[1] + t * r[1]] }
    : null;
};

// Splits a ring (no repeated closing point) by a line that crosses it.
export function splitRing(ring, line) {
  const hits = [];
  line.slice(1).forEach((end, i) => {
    ring.forEach((p, e) => {
      const hit = cross(line[i], end, p, ring[(e + 1) % ring.length]);
      if (hit) hits.push({ seg: i, edge: e, at: i + hit.t, point: hit.point });
    });
  });
  if (hits.length < 2) throw new Error("The boundary does not cross the outline");
  hits.sort((x, y) => x.at - y.at);
  const [a, b] = [hits[0], hits[hits.length - 1]];
  const inner = line.slice(a.seg + 1, b.seg + 1);
  const arc = (from, to) => {
    const out = [];
    for (let i = (from + 1) % ring.length; ; i = (i + 1) % ring.length) {
      out.push(ring[i]);
      if (i === to) break;
    }
    return out;
  };
  return [
    [a.point, ...arc(a.edge, b.edge), b.point, ...[...inner].reverse()],
    [b.point, ...arc(b.edge, a.edge), a.point, ...inner],
  ];
}

const ring = source.outline.slice(0, -1);
const maxLat = (poly) => Math.max(...poly.map((p) => p[1]));
const [n1, n2] = splitRing(ring, source.nord_centre);
const [nord, rest] = maxLat(n1) > maxLat(n2) ? [n1, n2] : [n2, n1];
const [c1, c2] = splitRing(rest, source.centre_sud);
const [centre, sud] = maxLat(c1) > maxLat(c2) ? [c1, c2] : [c2, c1];

// Equirectangular projection at Andorra's latitude, 100 units wide.
const lons = ring.map((p) => p[0]);
const lats = ring.map((p) => p[1]);
const [west, east, south, north] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)];
const k = Math.cos((((north + south) / 2) * Math.PI) / 180);
const scale = 100 / ((east - west) * k);
const xy = ([lon, lat]) => [
  Math.round((lon - west) * k * scale * 10) / 10,
  Math.round((north - lat) * scale * 10) / 10,
];
const path = (poly) =>
  "M" + poly.map((p) => xy(p).join(" ")).join("L") + "Z";

const catalogue = JSON.parse(readFileSync(here("public/data/visor/catalogue.json")));
const routes = parseCSV(readFileSync(here("public/data/routes.csv"), "utf8"), ";");
const points = {};
for (const row of routes) {
  const { match } = matchVisorRoute({ ...row, route_name: row.name }, catalogue.routes);
  if (!match) throw new Error(`No AR+I trail for route ${row.route_index_global}`);
  const file = JSON.parse(readFileSync(here(`public/data/visor/routes/${match.code}.json`)));
  // The middle of the main trail stays inside the valley; summits often sit on the border.
  const main = file.trails.find((trail) => trail.main) || file.trails[0];
  const coords = main.geometry.coordinates;
  const mean = (i) => coords.reduce((sum, c) => sum + c[i], 0) / coords.length;
  points[row.route_index_global] = xy([mean(0), mean(1)]);
}

const out = {
  _source: source._font,
  viewBox: `0 0 100 ${Math.ceil((north - south) * scale)}`,
  outline: path(ring),
  sectors: { zona_nord: path(nord), zona_centre: path(centre), zona_sud: path(sud) },
  points,
};
writeFileSync(here("src/data/minimap.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`minimap: ${Object.keys(points).length} routes, viewBox ${out.viewBox}`);
