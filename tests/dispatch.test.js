import test from "node:test";
import assert from "node:assert/strict";
import {
  andorraDate,
  needsUpdate,
  officialElaboration,
} from "../src/utils/dispatch.js";

test("Andorra date follows Europe/Andorra, not UTC", () => {
  // 23:30 UTC on 21 December is already 22 December in Andorra (UTC+1).
  assert.equal(andorraDate(new Date("2026-12-21T23:30:00Z")), "22/12/2026");
  assert.equal(andorraDate(new Date("2026-12-21T15:30:00Z")), "21/12/2026");
});

test("reads the elaboration time from the meteo.ad page", () => {
  const html =
    '<p class="x">Elaborat el 21/12/2026 16:00, vàlid fins el 22/12/2026</p>';
  assert.equal(officialElaboration(html), "21/12/2026 16:00");
  assert.equal(officialElaboration("<html>maintenance</html>"), "");
  assert.equal(officialElaboration(undefined), "");
});

test("update needed whenever meteo.ad and the site disagree", () => {
  const now = new Date("2026-12-21T15:30:00Z");
  assert.equal(needsUpdate("21/12/2026 16:00", "20/12/2026 16:00", now), true);
  assert.equal(needsUpdate("21/12/2026 16:00", "21/12/2026 16:00", now), false);
  // Morning bulletin already published, then the afternoon one comes out.
  assert.equal(needsUpdate("16/12/2026 16:00", "16/12/2026 08:58", now), true);
  assert.equal(needsUpdate("21/12/2026 16:00", "", now), true);
});

test("without meteo.ad, update only if the site has nothing from today", () => {
  const now = new Date("2026-12-21T15:30:00Z");
  assert.equal(needsUpdate("", "20/12/2026 16:00", now), true);
  assert.equal(needsUpdate("", "21/12/2026 09:00", now), false);
  assert.equal(needsUpdate("", "", now), true);
});
