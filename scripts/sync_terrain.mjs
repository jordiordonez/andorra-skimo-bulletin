// Copies the ATES class that AR+I gives each route into public/data/routes.csv:
// column difficulty keeps AR+I's value (SIMPLE, CHALLENGING, COMPLEX) and
// column terreny its Catalan name (SIMPLE, EXIGENT, COMPLEX), which drives the
// safety level and the card tag. The class of a route is AR+I's decision, not
// the most severe polygon its trail crosses.
// Run with: node scripts/sync_terrain.mjs   (standard library only)
// Only those two fields change: the BOM, the CRLF line ends and every other
// byte of the file stay as they are.
import { readFileSync, writeFileSync } from "node:fs";
import {
  matchVisorRoute,
  TERRENY_FROM_GRADE,
} from "../src/utils/visorRoutes.js";

const here = (path) => new URL(`../${path}`, import.meta.url);
const catalogue = JSON.parse(
  readFileSync(here("public/data/visor/catalogue.json")),
).routes;

const raw = readFileSync(here("public/data/routes.csv"), "utf8");
const bom = raw.startsWith("﻿") ? "﻿" : "";
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const lines = raw.slice(bom.length).split(eol);
const header = lines[0].split(";");
const col = (name) => {
  const index = header.indexOf(name);
  if (index < 0) throw new Error(`routes.csv has no column ${name}`);
  return index;
};
const [iName, iZone, iDistance, iGain, iDifficulty, iTerreny] = [
  "name",
  "zone",
  "distance",
  "elevation_gain",
  "difficulty",
  "terreny",
].map(col);

const changes = [];
const unmatched = [];
const out = lines.map((line, n) => {
  if (n === 0 || !line) return line;
  const fields = line.split(";");
  if (fields.length !== header.length)
    throw new Error(`routes.csv line ${n + 1} has ${fields.length} fields`);
  const { match } = matchVisorRoute(
    {
      route_name: fields[iName],
      zone: fields[iZone],
      distance: fields[iDistance],
      elevation_gain: fields[iGain],
    },
    catalogue,
  );
  if (!match) {
    unmatched.push(fields[iName]);
    return line;
  }
  const terreny = TERRENY_FROM_GRADE[match.grade];
  if (!terreny) throw new Error(`${match.code} has an unknown class ${match.grade}`);
  if (fields[iTerreny] !== terreny || fields[iDifficulty] !== match.grade) {
    changes.push(`${fields[iName]}: ${fields[iTerreny]} → ${terreny} (${match.code})`);
    fields[iDifficulty] = match.grade;
    fields[iTerreny] = terreny;
  }
  return fields.join(";");
});

if (unmatched.length) {
  // Leave the file untouched rather than mix AR+I classes with old ones.
  console.error(`No AR+I route for: ${unmatched.join(", ")}`);
  process.exit(1);
}
writeFileSync(here("public/data/routes.csv"), bom + out.join(eol));
console.log(`${changes.length} routes changed`);
for (const change of changes) console.log(`  ${change}`);
