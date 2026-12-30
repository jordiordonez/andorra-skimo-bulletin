import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  buildProfile,
  defaultTrailIndex,
  isDescent,
  joinTrails,
  orderTrails,
  departureAltitude,
  gradeLengths,
  gradeRuns,
  metresBetween,
  nearestSample,
  niceTicks,
} from "../src/utils/profile.js";
import { gradeAt, terrainIndex } from "../src/utils/terrain.js";
import { buildGpx } from "../src/utils/gpx.js";

const square = (grade, west, east) => ({
  type: "Feature",
  properties: { grade },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [west, 42.49],
        [east, 42.49],
        [east, 42.51],
        [west, 42.51],
        [west, 42.49],
      ],
    ],
  },
});
// Simple terrain to the west, complex to the east, overlapping in the middle.
const index = terrainIndex({
  features: [square("SIMPLE", 1.5, 1.512), square("COMPLEX", 1.51, 1.521)],
});

test("terrain lookup returns the grade, the most severe where polygons overlap, and null outside", () => {
  assert.equal(gradeAt(index, 1.505, 42.5), "SIMPLE");
  assert.equal(gradeAt(index, 1.511, 42.5), "COMPLEX");
  assert.equal(gradeAt(index, 1.515, 42.5), "COMPLEX");
  assert.equal(gradeAt(index, 1.53, 42.5), null);
  assert.equal(gradeAt(index, 1.505, 42.6), null);
});

test("terrain lookup respects holes", () => {
  const holed = terrainIndex({
    features: [
      {
        properties: { grade: "SIMPLE" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [[1.5, 42.5], [1.6, 42.5], [1.6, 42.6], [1.5, 42.6], [1.5, 42.5]],
            [[1.54, 42.54], [1.56, 42.54], [1.56, 42.56], [1.54, 42.56], [1.54, 42.54]],
          ],
        },
      },
    ],
  });
  assert.equal(gradeAt(holed, 1.52, 42.52), "SIMPLE");
  assert.equal(gradeAt(holed, 1.55, 42.55), null);
});

test("profile measures distance, keeps altitudes and colours each stretch by terrain", () => {
  const line = [
    [1.5, 42.5, 2000],
    [1.51, 42.5, 2300],
    [1.52, 42.5, 2600],
  ];
  const profile = buildProfile(line, index);
  const length = metresBetween(line[0], line[1]) + metresBetween(line[1], line[2]);
  assert.ok(Math.abs(length - 1640) < 10); // 0.02° of longitude at 42.5° N
  assert.ok(Math.abs(profile.length - length) < 1e-6);
  assert.equal(profile.low, 2000);
  assert.equal(profile.high, 2600);
  assert.equal(profile.estimated, 0);
  assert.equal(profile.samples[0].altitude, 2000);
  assert.equal(profile.samples.at(-1).altitude, 2600);
  for (let i = 1; i < profile.samples.length; i++)
    assert.ok(profile.samples[i].distance > profile.samples[i - 1].distance);
  assert.deepEqual(
    gradeRuns(profile.samples).map((run) => run.grade),
    ["SIMPLE", "COMPLEX"],
  );
  const lengths = gradeLengths(profile.samples);
  // The boundary is at 1.51: half the trail on each side, within one sample.
  assert.ok(Math.abs(lengths.get("SIMPLE") - length / 2) < 20);
  assert.ok(Math.abs(lengths.get("SIMPLE") + lengths.get("COMPLEX") - length) < 1e-6);
});

test("a position on the map finds its place on the profile, unless it is far from the trail", () => {
  const { samples } = buildProfile([
    [1.5, 42.5, 2000],
    [1.52, 42.5, 2600],
  ]);
  const found = nearestSample(samples, 1.51, 42.5002, 50);
  assert.ok(Math.abs(samples[found].lon - 1.51) < 0.0002);
  assert.equal(nearestSample(samples, 1.51, 42.51, 50), null);
  assert.equal(nearestSample(samples, 1.4, 42.5), 0);
});

test("a missing altitude (stored as 0) is estimated between neighbours and counted", () => {
  const profile = buildProfile([
    [1.5, 42.5, 2000],
    [1.505, 42.5, 2100],
    [1.51, 42.5, 0],
    [1.515, 42.5, 2300],
    [1.52, 42.5, 2400],
  ]);
  assert.equal(profile.estimated, 1);
  assert.equal(profile.low, 2000);
  const middle = profile.samples.find((sample) => Math.abs(sample.lon - 1.51) < 1e-9);
  assert.ok(Math.abs(middle.altitude - 2200) < 1);
  assert.ok(profile.samples.every((sample) => sample.grade === null));
});

test("no profile when too many altitudes are missing or the trail is degenerate", () => {
  assert.equal(
    buildProfile([
      [1.5, 42.5, 2000],
      [1.505, 42.5, 0],
      [1.51, 42.5, 0],
      [1.52, 42.5, 2400],
    ]),
    null,
  );
  assert.equal(buildProfile([[1.5, 42.5], [1.51, 42.5]]), null);
  assert.equal(buildProfile([[1.5, 42.5, 2000]]), null);
  assert.equal(buildProfile([[1.5, 42.5, 2000], [1.5, 42.5, 2000]]), null);
  assert.equal(buildProfile(null), null);
});

test("axis ticks are round values inside the range", () => {
  assert.deepEqual(niceTicks(1780, 2920, 3), [2000, 2500]);
  assert.deepEqual(niceTicks(0, 6.6, 6), [0, 2, 4, 6]);
  assert.deepEqual(niceTicks(5, 5), [5]);
});

test("GPX leaves out the altitude of points where AR+I stores 0", () => {
  const gpx = buildGpx({
    name: "Prova",
    trails: [
      {
        main: true,
        geometry: { type: "LineString", coordinates: [[1.5, 42.5, 0], [1.51, 42.51, 2400]] },
      },
    ],
    waypoints: [],
  });
  assert.ok(!gpx.includes("<ele>0"));
  assert.ok(gpx.includes("<ele>2400.0</ele>"));
});

test("every copied trail either gives a monotonic profile inside Andorra's altitudes or none", () => {
  const folder = new URL("../public/data/visor/routes/", import.meta.url);
  let drawn = 0,
    refused = 0;
  for (const file of readdirSync(folder)) {
    for (const trail of JSON.parse(readFileSync(new URL(file, folder))).trails) {
      const profile = buildProfile(trail.geometry.coordinates);
      if (!profile) {
        refused++;
        continue;
      }
      drawn++;
      assert.ok(profile.low >= 800 && profile.high <= 3000, file);
      assert.ok(profile.samples.every((sample) => Number.isFinite(sample.altitude)), file);
    }
  }
  assert.ok(drawn > 150);
  console.log(`profiles drawn: ${drawn}, refused: ${refused}`);
});

test("the profile opens on the main ascent, also when AR+I lists a descent first", () => {
  const ascent = { main: true, down: false };
  const descent = { main: true, down: true };
  assert.equal(defaultTrailIndex([descent, ascent]), 1);
  assert.equal(defaultTrailIndex([ascent, descent]), 0);
  assert.equal(defaultTrailIndex([descent, { main: false, down: false }]), 1);
  assert.equal(defaultTrailIndex([descent]), 0);
  const cataperdis = JSON.parse(
    readFileSync("public/data/visor/routes/ARC05.json", "utf8"),
  );
  const first = cataperdis.trails[defaultTrailIndex(cataperdis.trails)];
  const line = first.geometry.coordinates;
  assert.equal(first.down, false);
  assert.ok(line[0][2] < line.at(-1)[2]);
});

test("every route opens on the ascent that leaves its starting point", () => {
  const folder = "public/data/visor/routes";
  const read = (code) => JSON.parse(readFileSync(`${folder}/${code}.json`, "utf8"));
  const opens = (code) => {
    const route = read(code);
    const trails = orderTrails(joinTrails(route.trails), route.departure);
    assert.equal(defaultTrailIndex(trails, route.departure), 0, code);
    return Math.round(trails[0].geometry.coordinates[0][2]);
  };
  assert.equal(departureAltitude("Refugi de l'Illa, a 2.488m"), 2488);
  assert.equal(departureAltitude("Bordes d’Envalira, a 2 010 m"), 2010);
  assert.equal(departureAltitude("Soldeu"), null);
  assert.equal(opens("GRC08"), 2106); // Grau Roig, not the way back
  assert.equal(opens("MON01"), 1919); // Montaup car park, not the summit ridge
  assert.equal(opens("ILL04"), 2485); // the hut, not a later ascent that starts lower
  assert.equal(opens("ILL05"), 2485);
  for (const file of readdirSync(folder)) {
    const route = JSON.parse(readFileSync(`${folder}/${file}`, "utf8"));
    const trails = orderTrails(joinTrails(route.trails), route.departure);
    assert.equal(isDescent(trails[0]), false, route.code);
    assert.equal(trails.length, joinTrails(route.trails).length, route.code);
    // Within 150 m of the altitude AR+I writes for the starting point.
    const written = departureAltitude(route.departure);
    const start = trails[0].geometry.coordinates[0][2];
    if (written !== null && start > 0)
      assert.ok(Math.abs(start - written) < 150, `${route.code}: ${start} / ${written}`);
  }
});

test("trails follow the route: each one starts where the last one ended", () => {
  const read = (code) =>
    JSON.parse(readFileSync(`public/data/visor/routes/${code}.json`, "utf8"));
  const sequence = (code) => {
    const route = read(code);
    return orderTrails(joinTrails(route.trails), route.departure).map((trail) => {
      const line = trail.geometry.coordinates;
      return `${isDescent(trail) ? "B" : "P"}${Math.round(line[0][2])}>${Math.round(line.at(-1)[2])}`;
    });
  };
  const chained = (code) => {
    const route = read(code);
    const trails = orderTrails(joinTrails(route.trails), route.departure);
    return trails.slice(1).every(
      (trail, i) =>
        metresBetween(trails[i].geometry.coordinates.at(-1), trail.geometry.coordinates[0]) < 30,
    );
  };
  assert.ok(chained("ILL04"));
  assert.ok(chained("ILL05"));
  assert.deepEqual(sequence("ILL04").map((x) => x[0]).join(""), "PBPBPB");
  assert.deepEqual(sequence("ILL05").map((x) => x[0]).join(""), "PBPB");
  // Pic dels Llacs: up, then the descent from the top down, variants together.
  assert.deepEqual(sequence("PAL06"), [
    "P2076>2688", "B2688>2627", "B2627>2387", "B2627>2387", "B2387>2307",
  ]);
});

test("altitudes are plausible and the ones from the elevation model are counted", () => {
  let fromModel = 0;
  for (const file of readdirSync("public/data/visor/routes")) {
    const route = JSON.parse(readFileSync(`public/data/visor/routes/${file}`, "utf8"));
    for (const trail of route.trails)
      for (const point of trail.geometry.coordinates)
        // 0 is AR+I's "no altitude": allowed if the elevation service was down.
        assert.ok(!point[2] || (point[2] > 800 && point[2] < 3000), route.code);
    fromModel += route.dem_altitudes || 0;
    assert.equal(Boolean(route.dem_altitudes), Boolean(route.dem_source), route.code);
  }
  assert.ok(fromModel > 0);
});

test("a trail that clearly goes down is a descent whatever AR+I marks", () => {
  const trail = (down, ...altitudes) => ({
    down,
    geometry: { coordinates: altitudes.map((altitude) => [1.5, 42.5, altitude]) },
  });
  assert.equal(isDescent(trail(false, 2568, 2000, 1755)), true);
  assert.equal(isDescent(trail(true, 1800, 2400)), false);
  // Loops and trails without altitude keep what AR+I says.
  assert.equal(isDescent(trail(false, 2106, 2677, 2103)), false);
  assert.equal(isDescent(trail(true, 2106, 2677, 2103)), true);
  assert.equal(isDescent(trail(true, 0, 0)), true);
  const route = (code) =>
    JSON.parse(readFileSync(`public/data/visor/routes/${code}.json`, "utf8")).trails;
  assert.deepEqual(route("ENV02").map(isDescent), [false, true]);
  assert.deepEqual(route("GRC08").map(isDescent), [true, false]);
  assert.deepEqual(route("VDR05").map(isDescent), [true, false, true]);
});

test("pieces of one ascent are joined and repeats dropped (MON01), forks are kept", () => {
  const route = (code) =>
    JSON.parse(readFileSync(`public/data/visor/routes/${code}.json`, "utf8")).trails;
  const casamanya = joinTrails(route("MON01"));
  assert.deepEqual(casamanya.map(isDescent), [false, true, true, true]);
  const up = casamanya[defaultTrailIndex(casamanya)].geometry.coordinates;
  assert.equal(Math.round(up[0][2]), 1919);
  assert.equal(Math.round(up.at(-1)[2]), 2746);
  assert.equal(up.length, 59 + 29 - 1);
  // Pic dels Llacs: two ways down between the same points stay apart.
  assert.equal(joinTrails(route("PAL06")).length, 5);
  // Nothing changes where there is nothing to join.
  const cataperdis = route("ARC05");
  assert.deepEqual(joinTrails(cataperdis), cataperdis);
  for (const file of readdirSync("public/data/visor/routes")) {
    const { code } = JSON.parse(
      readFileSync(`public/data/visor/routes/${file}`, "utf8"),
    );
    const before = route(code);
    const after = joinTrails(before);
    if (!["MON01", "ARC04"].includes(code)) assert.equal(after.length, before.length, code);
  }
});
