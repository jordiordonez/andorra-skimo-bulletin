import { test } from "node:test";
import assert from "node:assert/strict";
import {
  selectRoutes,
  sortExplorerRoutes,
  readSavedRoutes,
  routeId,
} from "../src/utils/explorer.js";
const routes = [
  {
    route_index_global: 0,
    route_name: "Pic de l’Estanyó",
    zone: "Vall de Sorteny",
    zona_meteo: "zona_nord",
    terreny: "EXIGENT",
    distance: "6.6km",
    elevation_gain: "1300m",
    ratings_available: true,
    estrelles: 3,
    seguretat: "extra",
    rating_neu: 4,
  },
  {
    route_index_global: 1,
    route_name: "Alt del Cubil",
    zone: "Cortals d’Encamp",
    zona_meteo: "zona_centre",
    terreny: "SIMPLE",
    distance: "4.3km",
    elevation_gain: "746m",
    ratings_available: false,
    estrelles: 5,
    seguretat: "normal",
    rating_neu: null,
  },
  {
    route_index_global: 2,
    route_name: "Pic de la Serrera",
    zone: "Vall de Sorteny",
    zona_meteo: "zona_nord",
    terreny: "COMPLEX",
    distance: "7km",
    elevation_gain: "1400m",
    ratings_available: true,
    estrelles: 0,
    seguretat: "no",
    rating_neu: 1,
  },
];
test("search ignores accents and matches both route names and valleys", () => {
  assert.deepEqual(
    selectRoutes(routes, { search: " ESTANYO " }, "all", []).map(routeId),
    ["0"],
  );
  assert.equal(
    selectRoutes(routes, { search: "sorteny" }, "all", []).length,
    2,
  );
});
test("sector, valley and ATES filters combine without conflating zones", () => {
  assert.deepEqual(
    selectRoutes(
      routes,
      { sector: "zona_nord", area: "Vall de Sorteny", terrain: "EXIGENT" },
      "all",
      [],
    ).map(routeId),
    ["0"],
  );
  assert.equal(
    selectRoutes(
      routes,
      { sector: "zona_centre", area: "Vall de Sorteny" },
      "all",
      [],
    ).length,
    0,
  );
});
test("recommendations exclude unknown and zero ratings; snow requires current data", () => {
  assert.deepEqual(selectRoutes(routes, {}, "recommended", []).map(routeId), [
    "0",
  ]);
  assert.deepEqual(
    selectRoutes(routes, { minSnow: "3" }, "all", []).map(routeId),
    ["0"],
  );
});
test("saved view handles route zero and combines search", () => {
  assert.deepEqual(selectRoutes(routes, {}, "saved", ["0", "2"]).map(routeId), [
    "0",
    "2",
  ]);
  assert.deepEqual(
    selectRoutes(routes, { search: "serrera" }, "saved", ["0", "2"]).map(
      routeId,
    ),
    ["2"],
  );
});
test("saved storage tolerates corruption, denied access and incompatible data", () => {
  assert.deepEqual(readSavedRoutes({ getItem: () => '["0","0",2,"1"]' }), [
    "0",
    "1",
  ]);
  for (const value of ["{broken", '{"id":0}', "null"])
    assert.deepEqual(readSavedRoutes({ getItem: () => value }), []);
  assert.deepEqual(
    readSavedRoutes({
      getItem: () => {
        throw new Error("denied");
      },
    }),
    [],
  );
});
test("sorting treats units numerically and does not prioritize unavailable scores", () => {
  assert.deepEqual(sortExplorerRoutes(routes, "distance").map(routeId), [
    "1",
    "0",
    "2",
  ]);
  assert.deepEqual(sortExplorerRoutes(routes, "elevation").map(routeId), [
    "1",
    "0",
    "2",
  ]);
  assert.deepEqual(sortExplorerRoutes(routes, "final").map(routeId), [
    "0",
    "2",
    "1",
  ]);
  assert.equal(routes[0].route_index_global, 0);
});
