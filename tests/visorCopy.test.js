// Checks the copy of the AR+I catalogue that the site actually serves
// (public/data/visor, written by scripts/update_visor.py).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseCSV } from "../src/utils/dataLoader.js";
import {
  matchVisorRoute,
  validLine,
  TERRAIN_GRADES,
} from "../src/utils/visorRoutes.js";

const read = (name) =>
  JSON.parse(readFileSync(new URL(`../public/data/visor/${name}`, import.meta.url)));
const catalogue = read("catalogue.json");
// parseCSV returns one object per row, keyed by the header.
const ourRoutes = parseCSV(
  readFileSync(new URL("../public/data/routes.csv", import.meta.url), "utf8"),
  ";",
).map((route) => ({ ...route, route_name: route.name }));

test("every route of our catalogue finds exactly one trail in the copy", () => {
  assert.ok(ourRoutes.length >= 100);
  const unresolved = ourRoutes
    .filter((route) => !matchVisorRoute(route, catalogue.routes).match)
    .map((route) => `${route.route_index_global} ${route.route_name}`);
  assert.deepEqual(unresolved, []);
});

test("each catalogue entry has a route file with drawable trails", () => {
  const files = readdirSync(
    new URL("../public/data/visor/routes/", import.meta.url),
  ).sort();
  assert.deepEqual(
    files,
    catalogue.routes.map((route) => `${route.code}.json`).sort(),
  );
  for (const { code } of catalogue.routes) {
    const route = read(`routes/${code}.json`);
    assert.equal(route.code, code);
    assert.ok(route.trails.length > 0, code);
    assert.ok(route.trails.every((trail) => validLine(trail.geometry)), code);
    assert.ok(Array.isArray(route.waypoints), code);
  }
});

test("terrain copy holds only known ATES grades and closed rings", () => {
  const terrain = read("terrain.json");
  assert.equal(terrain.features.length, catalogue.terrain_polygons);
  for (const feature of terrain.features) {
    assert.ok(TERRAIN_GRADES.includes(feature.properties.grade));
    const polygons =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;
    for (const ring of polygons.flat()) {
      assert.ok(ring.length >= 4);
      assert.deepEqual(ring[0], ring.at(-1));
    }
  }
});
