// Word scales shown on the site. Mirrors scripts/route_scales.py, which
// computes the published values: change both together.

export const SAFETY_LABEL = {
  normal: "Precaució normal",
  extra: "Precaució extra",
  no: "No recomanada",
};
export const SNOW_LABEL = {
  sense: "Sense neu",
  justa: "Neu justa",
  suficient: "Neu suficient",
  ben_nevada: "Ben nevada",
};
export const QUALITY_LABEL = {
  bona: "Qualitat bona",
  irregular: "Qualitat irregular",
  dolenta: "Qualitat dolenta",
};
export const DANGER_LABEL = {
  1: "Feble",
  2: "Moderat",
  3: "Marcat",
  4: "Fort",
  5: "Molt fort",
};
export const TERRAINS = [
  ["SIMPLE", "Simple"],
  ["EXIGENT", "Exigent"],
  ["COMPLEX", "Complex"],
];
const SAFETY_TABLE = {
  SIMPLE: ["normal", "normal", "normal", "extra", "no"],
  EXIGENT: ["normal", "normal", "extra", "no", "no"],
  COMPLEX: ["normal", "extra", "no", "no", "no"],
};

// A route with exposed slopes is read one danger level higher.
export const safetyLevel = (terrain, danger, exposed) =>
  SAFETY_TABLE[terrain][Math.min(5, danger + (exposed ? 1 : 0)) - 1];

export const isExposed = (route) => Boolean(route.rating_vent);

const SAFETY_ORDER = { normal: 0, extra: 1, no: 2 };
const QUALITY_ORDER = { bona: 0, irregular: 2, dolenta: 3 };
const order = (table, key, fallback) => table[key] ?? fallback;

// Best first: stars, then the safer level, then no exposed slopes, then
// better snow quality (unknown sits between good and irregular), then depth.
export function compareByStars(a, b) {
  return (
    Number(b.estrelles) - Number(a.estrelles) ||
    order(SAFETY_ORDER, a.seguretat, 3) - order(SAFETY_ORDER, b.seguretat, 3) ||
    Number(isExposed(a)) - Number(isExposed(b)) ||
    order(QUALITY_ORDER, a.qualitat, 1) - order(QUALITY_ORDER, b.qualitat, 1) ||
    Number(b.rating_neu) - Number(a.rating_neu)
  );
}
