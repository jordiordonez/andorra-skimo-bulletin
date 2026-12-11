import { test } from "node:test";
import assert from "node:assert/strict";
import {
  matchVisorRoute,
  validLine,
  loadVisorRoute,
} from "../src/utils/visorRoutes.js";
const route = {
  route_name: "Pic de l'Estanyó",
  zone: "Sorteny",
  distance: "8.8km",
  elevation_gain: "1132m",
};
const first = {
  code: "A",
  name: "Pic de l’Estanyó",
  zone: "Sorteny",
  distance: 8800,
  elevation: 1132,
};
const second = {
  code: "B",
  name: "Pic de l’Estanyó",
  zone: "Vall del Riu",
  distance: 11900,
  elevation: 1084,
};
test("route lookup resolves homonymous summits by distance and elevation", () => {
  assert.equal(matchVisorRoute(route, [second, first]).match.code, "A");
});
test("ambiguous or unmatched routes do not select an arbitrary trail", () => {
  assert.equal(
    matchVisorRoute(route, [first, { ...first, code: "C" }]).match,
    null,
  );
  assert.equal(
    matchVisorRoute({ ...route, distance: "4km", zone: "Unknown" }, [first])
      .match,
    null,
  );
  assert.deepEqual(
    matchVisorRoute({ ...route, route_name: "Not in catalogue" }, [first]),
    { match: null, candidates: [] },
  );
});
test("route lookup can follow an updated unique itinerary within its valley", () => {
  assert.equal(
    matchVisorRoute(route, [{ ...first, distance: 9200, elevation: 1200 }])
      .match.code,
    "A",
  );
});
test("map validates line geometry and coordinates before drawing it", () => {
  assert.equal(
    validLine({
      type: "LineString",
      coordinates: [
        [1.5, 42.5],
        [1.51, 42.51],
      ],
    }),
    true,
  );
  for (const geometry of [
    null,
    { type: "Point", coordinates: [1.5, 42.5] },
    {
      type: "LineString",
      coordinates: [
        [42.5, 1.5],
        [42.51, 1.51],
      ],
    },
    {
      type: "LineString",
      coordinates: [
        [1.5, 42.5],
        [NaN, 42.51],
      ],
    },
  ])
    assert.ok(!validLine(geometry));
});
test("public detail fetch preserves missing waypoints as unknown and rejects an incorrect route", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.pathname.includes("waypoints"))
      return new Response("", { status: 503 });
    return Response.json([
      {
        code: "TEST",
        trails: [
          {
            geometry: {
              type: "LineString",
              coordinates: [
                [1.5, 42.5],
                [1.51, 42.51],
              ],
            },
          },
        ],
      },
    ]);
  });
  assert.equal((await loadVisorRoute("TEST")).waypoints, null);
  await assert.rejects(() => loadVisorRoute("OTHER"));
  await assert.rejects(() => loadVisorRoute("../invalid"));
});

test("legacy truncated name resolves to Sorteny, never the Rialb variant", () => {
  const oldRoute = {
    ...route,
    route_name: "Pic de Banyell per",
    zone: "Sorteny",
    distance: "8.9km",
    elevation_gain: "913m",
  };
  const catalogue = [
    {
      code: "RLB05",
      name: "Pic de Banyell per Rialb",
      zone: "Vall de Rialb",
      distance: 12708,
      elevation: 916,
    },
    {
      code: "SOR02",
      name: "Pic de Banyell per Sorteny",
      zone: "Sorteny",
      distance: 12669,
      elevation: 913,
    },
  ];
  assert.equal(matchVisorRoute(oldRoute, catalogue).match.code, "SOR02");
});
test("valley disambiguates a named summit when its published length changes", () => {
  assert.equal(
    matchVisorRoute(route, [{ ...first, distance: 7210 }, second]).match.code,
    "A",
  );
});
