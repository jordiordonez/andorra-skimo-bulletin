// Checks the projected Andorra minimap (src/data/minimap.json, built by scripts/build_minimap.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCSV } from "../src/utils/dataLoader.js";

const map = JSON.parse(readFileSync(new URL("../src/data/minimap.json", import.meta.url)));
const routes = parseCSV(
  readFileSync(new URL("../public/data/routes.csv", import.meta.url), "utf8"),
  ";",
);
const ring = (d) =>
  d.replace(/^M|Z$/g, "").split("L").map((p) => p.split(" ").map(Number));
const inside = ([x, y], poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

// Routes whose point does not fall in the sector routes.csv gives them (checked 2026-12-13).
// On the border, where the simplified outline cuts the trail:
const ON_BORDER = ["Pic d'Envalira i Pic Negre d'Envalira", "Pic del Pla de l’Estany", "Setúria"];
// Where routes.csv and the bulletin's zone map disagree; pending review, see README:
const DISAGREE = [
  "Alt del Cubil", "Estany del Meligar", // Cortals d'Encamp, by the Nord/Centre line
  "Circular refugi de Fontverd - refugi de Perafita", "Pic de la Maiana", "Pic de Monturull",
  "Refugi de Fontverd", // Madriu: Centre in routes.csv, Sud on the map
  "Pic de Roc Mélé i Pic de la Cabaneta", // Sud in routes.csv, Nord on the map
];

test("every route has a point on the map", () => {
  const [, , width, height] = map.viewBox.split(" ").map(Number);
  for (const route of routes) {
    const point = map.points[route.route_index_global];
    assert.ok(point, `route ${route.route_index_global} has no point`);
    assert.ok(point[0] >= 0 && point[0] <= width && point[1] >= 0 && point[1] <= height);
  }
});

test("the three sectors hold their own routes, apart from the known cases", () => {
  const sectors = Object.fromEntries(
    Object.entries(map.sectors).map(([id, d]) => [id, ring(d)]),
  );
  assert.deepEqual(Object.keys(sectors).sort(), ["zona_centre", "zona_nord", "zona_sud"]);
  const misplaced = routes
    .filter((route) => !inside(map.points[route.route_index_global], sectors[route.zona_meteo]))
    .map((route) => route.name);
  assert.deepEqual(misplaced.sort(), [...ON_BORDER, ...DISAGREE].sort());
});
