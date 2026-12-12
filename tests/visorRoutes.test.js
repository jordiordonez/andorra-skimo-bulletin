import { test } from "node:test";
import assert from "node:assert/strict";
import {
  matchVisorRoute,
  validLine,
  loadVisorRoute,
  loadVisorTerrain,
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
const line = {
  type: "LineString",
  coordinates: [
    [1.5, 42.5],
    [1.51, 42.51],
  ],
};
test("route detail is read from the local copy; missing waypoints stay unknown and a wrong route is rejected", async (t) => {
  const asked = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    asked.push(String(url));
    if (String(url).includes("catalogue.json"))
      return Response.json({ retrieved_at: "2026-11-01T05:00:00+00:00", routes: [] });
    if (String(url).includes("routes/MISSING"))
      return new Response("", { status: 404 });
    return Response.json({ code: "TEST", trails: [{ geometry: line }] });
  });
  const detail = await loadVisorRoute("TEST");
  assert.equal(detail.waypoints, null);
  assert.equal(detail.retrievedAt, "2026-11-01T05:00:00+00:00");
  await assert.rejects(() => loadVisorRoute("OTHER"));
  await assert.rejects(() => loadVisorRoute("MISSING"));
  await assert.rejects(() => loadVisorRoute("../invalid"));
  // Everything comes from our own data folder, never from another host.
  assert.ok(asked.length > 0);
  for (const url of asked) assert.match(url, /^\.\/data\/visor\//);
});
test("terrain layer is rejected unless every polygon has a known ATES grade", async (t) => {
  let grade = "EXTREME";
  t.mock.method(globalThis, "fetch", async (url) =>
    String(url).includes("catalogue.json")
      ? Response.json({ retrieved_at: "2026-11-01", routes: [] })
      : Response.json({
          type: "FeatureCollection",
          features: [{ type: "Feature", properties: { grade }, geometry: {} }],
        }),
  );
  await assert.rejects(() => loadVisorTerrain());
  grade = "COMPLEX";
  assert.equal((await loadVisorTerrain()).features.length, 1);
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
