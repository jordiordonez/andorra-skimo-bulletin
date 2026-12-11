import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGpx, gpxFileName } from "../src/utils/gpx.js";

const line = (coordinates) => ({ type: "LineString", coordinates });
const detail = {
  code: "SOR02",
  name: "Pic de l’Estanyó <nord> & cresta",
  retrievedAt: "2026-12-11T10:00:00.000Z",
  trails: [
    {
      down: true,
      main: false,
      geometry: line([
        [1.52, 42.52, 2900],
        [1.5, 42.5, 1800],
      ]),
    },
    {
      down: false,
      main: true,
      geometry: line([
        [1.5, 42.5, 1800.44],
        [1.5123456789, 42.5123456789, 2400],
        [1.52, 42.52, 2900],
      ]),
    },
  ],
  waypoints: [
    {
      id: 1,
      kind: "ALERT",
      name: "",
      description: 'Pas "exposat" > 35°',
      geometry: { type: "Point", coordinates: [1.51, 42.51] },
    },
    { id: 2, kind: "DECISION", name: "Coll", geometry: null },
  ],
};

test("GPX keeps latitude, longitude and elevation in the right places", () => {
  const gpx = buildGpx(detail);
  assert.match(gpx, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<gpx version="1\.1"/);
  assert.match(
    gpx,
    /<trkpt lat="42\.512346" lon="1\.512346">\s*<ele>2400\.0<\/ele>\s*<\/trkpt>/,
  );
  assert.equal(gpx.match(/<trkpt /g).length, 5);
  assert.equal(gpx.match(/<trk>/g).length, 2);
});

test("GPX puts the main ascent first and labels each track", () => {
  const gpx = buildGpx(detail);
  assert.ok(gpx.indexOf("pujada 1") < gpx.indexOf("baixada 2"));
  assert.ok(gpx.indexOf("pujada 1") > 0);
});

test("GPX escapes text and skips waypoints without a position", () => {
  const gpx = buildGpx(detail);
  assert.ok(gpx.includes("Pic de l’Estanyó &lt;nord&gt; &amp; cresta"));
  assert.ok(gpx.includes("Pas &quot;exposat&quot; &gt; 35°"));
  assert.ok(!gpx.includes("<nord>"));
  assert.equal(gpx.match(/<wpt /g).length, 1);
  assert.ok(gpx.includes("<name>1. Punt d’atenció</name>"));
  assert.ok(gpx.includes("Andorra Recerca + Innovació"));
});

test("GPX works without elevation or waypoints and refuses an empty route", () => {
  const gpx = buildGpx({
    name: "Ruta",
    waypoints: null,
    trails: [
      {
        geometry: line([
          [1.5, 42.5],
          [1.51, 42.51],
        ]),
      },
    ],
  });
  assert.ok(!gpx.includes("<ele>"));
  assert.ok(!gpx.includes("<wpt"));
  assert.ok(gpx.includes('<trkpt lat="42.500000" lon="1.500000"></trkpt>'));
  assert.ok(gpx.includes("<name>Ruta</name>"));
  assert.throws(() => buildGpx({ name: "Buida", trails: [] }));
});

test("GPX file name is safe for any file system", () => {
  assert.equal(gpxFileName(detail), "SOR02-pic-de-l-estanyo-nord-cresta.gpx");
  assert.equal(gpxFileName({ name: "../..", code: "../x" }), "x.gpx");
  assert.equal(gpxFileName({}), "ruta.gpx");
});
