import { test } from "node:test";
import assert from "node:assert/strict";
import { compareByStars, safetyLevel } from "../src/utils/scales.js";
import { sortExplorerRoutes } from "../src/utils/explorer.js";

const row = (terrain, exposed) =>
  [1, 2, 3, 4, 5].map((danger) => safetyLevel(terrain, danger, exposed));

test("methodology table matches the published calculation", () => {
  // Same expectations as tests/test_scales.py for scripts/route_scales.py.
  assert.deepEqual(row("SIMPLE", false), ["normal", "normal", "normal", "extra", "no"]);
  assert.deepEqual(row("EXIGENT", false), ["normal", "normal", "extra", "no", "no"]);
  assert.deepEqual(row("COMPLEX", false), ["normal", "extra", "no", "no", "no"]);
  assert.deepEqual(row("SIMPLE", true), ["normal", "normal", "extra", "no", "no"]);
  assert.deepEqual(row("EXIGENT", true), ["normal", "extra", "no", "no", "no"]);
  assert.deepEqual(row("COMPLEX", true), ["extra", "no", "no", "no", "no"]);
});

const route = (name, values) => ({
  route_name: name,
  ratings_available: true,
  estrelles: 3,
  seguretat: "normal",
  rating_neu: 5,
  ...values,
});

test("stars order first, then safer level, exposure and snow quality", () => {
  const sorted = [
    route("dolenta", { qualitat: "dolenta" }),
    route("extra", { seguretat: "extra" }),
    route("exposada", { rating_vent: "N" }),
    route("quatre", { estrelles: 4, seguretat: "extra" }),
    route("bona", { qualitat: "bona" }),
    route("sense dades", {}),
  ]
    .sort(compareByStars)
    .map((item) => item.route_name);
  assert.deepEqual(sorted, [
    "quatre",
    "bona",
    "sense dades",
    "dolenta",
    "exposada",
    "extra",
  ]);
});

test("routes without a current rating go last, by name", () => {
  const sorted = sortExplorerRoutes(
    [
      route("Zeta", { ratings_available: false, estrelles: null }),
      route("Alfa", { ratings_available: false, estrelles: null }),
      route("Zero", { estrelles: 0, seguretat: "no" }),
    ],
    "final",
  ).map((item) => item.route_name);
  assert.deepEqual(sorted, ["Zero", "Alfa", "Zeta"]);
});
