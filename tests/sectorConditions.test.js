import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readOrientations,
  describeOrientations,
  catalanDirection,
  skyLabel,
  sectorForecast,
} from "../src/utils/sectorConditions.js";

test("rose: union of the bulletin's icons, in compass order", () => {
  const rose = readOrientations(["W+NW+N", "N+NE"]);
  assert.deepEqual(rose.marked, ["N", "NE", "W", "NW"]);
  assert.equal(describeOrientations(rose), "N · NE · O · NO");
});

test("rose: none, all, unknown and missing", () => {
  assert.equal(describeOrientations(readOrientations(["NONE"])), "Cap destacada");
  assert.equal(describeOrientations(readOrientations(["ALL_DIRECTIONS"])), "Totes");
  assert.equal(describeOrientations(readOrientations(["Dir-61"])), "Vegeu el butlletí");
  assert.equal(describeOrientations(readOrientations(undefined)), "Vegeu el butlletí");
});

test("wind direction and sky in Catalan", () => {
  assert.equal(catalanDirection(194), "S");
  assert.equal(catalanDirection(-90), "O");
  assert.equal(catalanDirection(null), "");
  assert.equal(skyLabel(73), "Neu");
  assert.equal(skyLabel(undefined), "—");
});

const weather = {
  fetched_at: "2026-12-18T15:17:05+00:00",
  zones: {
    zona_nord: [
      { date: "2026-12-18", code: 3 },
      { date: "2026-12-19", code: 73 },
      { date: "2026-12-20", code: 75 },
    ],
  },
};

test("forecast: today and tomorrow in Andorra time", () => {
  const late = sectorForecast(weather, "zona_nord", new Date("2026-12-18T22:30:00Z"));
  assert.deepEqual(late.days.map((d) => [d.label, d.date]), [
    ["Avui", "2026-12-18"],
    ["Demà", "2026-12-19"],
  ]);
  // 00:30 in Andorra on the 19th: the copy from yesterday still covers it.
  const next = sectorForecast(weather, "zona_nord", new Date("2026-12-18T23:30:00Z"));
  assert.equal(next.days[0].date, "2026-12-19");
});

test("forecast: hidden when stale, missing or not reaching today", () => {
  assert.equal(sectorForecast(weather, "zona_nord", new Date("2026-12-20T06:00:00Z")), null);
  assert.equal(sectorForecast(weather, "zona_sud", new Date("2026-12-18T16:00:00Z")), null);
  assert.equal(sectorForecast(null, "zona_nord"), null);
});
