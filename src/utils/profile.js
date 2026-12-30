// Elevation profile of a trail, from the AR+I geometry [lon, lat, altitude].
import { gradeAt } from "./terrain.js";

const EARTH = 6371000;
const rad = (degrees) => (degrees * Math.PI) / 180;
export function metresBetween([lon1, lat1], [lon2, lat2]) {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.sqrt(a));
}

// AR+I stores 0 where it has no altitude for a point.
export const hasAltitude = (value) => Number.isFinite(value) && value > 0;

// A profile is drawn only when most of the trail has a published altitude.
export const MAX_MISSING_SHARE = 0.25;
const STEP = 15; // metres between samples; trail points are about 60 m apart

// Returns null when the trail cannot give an honest profile. Otherwise
// { samples: [{ distance, altitude, lon, lat, grade }], length, low, high,
//   estimated }, where `estimated` counts trail points whose altitude was
// interpolated between their neighbours. `index` comes from terrainIndex();
// without it every grade is null.
export function buildProfile(coordinates, index = []) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  let distance = 0;
  const points = coordinates.map((point, i) => {
    if (i) distance += metresBetween(coordinates[i - 1], point);
    return { distance, lon: point[0], lat: point[1], altitude: point[2] };
  });
  const known = points.filter((point) => hasAltitude(point.altitude));
  const estimated = points.length - known.length;
  if (
    distance <= 0 ||
    known.length < 2 ||
    estimated / points.length > MAX_MISSING_SHARE
  )
    return null;
  // Fill gaps by distance between the nearest known neighbours; at either end
  // the nearest known altitude is carried.
  for (const [i, point] of points.entries()) {
    if (hasAltitude(point.altitude)) continue;
    const before = points.slice(0, i).reverse().find((p) => hasAltitude(p.altitude) && !p.filled);
    const after = points.slice(i + 1).find((p) => hasAltitude(p.altitude) && !p.filled);
    point.filled = true;
    point.altitude =
      before && after
        ? before.altitude +
          ((after.altitude - before.altitude) * (point.distance - before.distance)) /
            (after.distance - before.distance || 1)
        : (before || after).altitude;
  }
  const samples = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const pieces = Math.max(1, Math.ceil((to.distance - from.distance) / STEP));
    for (let step = i === 1 ? 0 : 1; step <= pieces; step++) {
      const t = step / pieces;
      const lon = from.lon + (to.lon - from.lon) * t;
      const lat = from.lat + (to.lat - from.lat) * t;
      samples.push({
        distance: from.distance + (to.distance - from.distance) * t,
        altitude: from.altitude + (to.altitude - from.altitude) * t,
        lon,
        lat,
        grade: gradeAt(index, lon, lat),
      });
    }
  }
  const altitudes = points.map((point) => point.altitude);
  return {
    samples,
    length: distance,
    low: Math.min(...altitudes),
    high: Math.max(...altitudes),
    estimated,
  };
}

// Consecutive samples of the same grade, as [{ grade, from, to }] sample
// indexes; neighbouring runs share their boundary sample.
export function gradeRuns(samples) {
  const runs = [];
  for (let i = 1; i < samples.length; i++) {
    // A step takes the grade of the sample it leads to.
    const grade = samples[i].grade;
    const last = runs.at(-1);
    if (last && last.grade === grade) last.to = i;
    else runs.push({ grade, from: i - 1, to: i });
  }
  return runs;
}

// Metres of trail per grade (null = unclassified), as a Map.
export function gradeLengths(samples) {
  const lengths = new Map();
  for (const run of gradeRuns(samples))
    lengths.set(
      run.grade,
      (lengths.get(run.grade) || 0) +
        samples[run.to].distance -
        samples[run.from].distance,
    );
  return lengths;
}

// Index of the sample closest to a position, or null when the trail is
// farther than `tolerance` metres from it.
export function nearestSample(samples, lon, lat, tolerance = Infinity) {
  let best = null,
    bestDistance = tolerance;
  for (const [i, sample] of samples.entries()) {
    const distance = metresBetween([lon, lat], [sample.lon, sample.lat]);
    if (distance <= bestDistance) {
      best = i;
      bestDistance = distance;
    }
  }
  return best;
}

// Round axis ticks inside [low, high], about `count` of them.
export function niceTicks(low, high, count = 4) {
  const span = high - low;
  if (!(span > 0)) return [low];
  const rough = span / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough);
  const ticks = [];
  for (let value = Math.ceil(low / step) * step; value <= high + 1e-9; value += step)
    ticks.push(Math.round(value * 1000) / 1000);
  return ticks;
}

// Whether a trail is a descent. AR+I marks a few trails that clearly go down
// as ascents (ENV02, GRC08, VDR05): when the altitudes of both ends differ by
// more than this, they decide; otherwise (loops, missing altitudes) AR+I does.
export const DIRECTION_THRESHOLD = 50;
// Two trails meet when one ends this close (metres) to where the other starts.
export const JOINT_TOLERANCE = 30;
export function isDescent(trail) {
  const altitudes = (trail.geometry?.coordinates || [])
    .map((point) => point[2])
    .filter(hasAltitude);
  if (altitudes.length >= 2) {
    const net = altitudes[altitudes.length - 1] - altitudes[0];
    if (Math.abs(net) > DIRECTION_THRESHOLD) return net < 0;
  }
  return Boolean(trail.down);
}

// The trail the profile and the GPX open with: the main ascent that leaves the
// starting point. AR+I lists a descent first in several routes and, in a few,
// a later ascent before the first one. An ascent that starts where another
// trail ends comes later in the route; among the rest the lowest start is the
// car park. In a loop every ascent follows something (ILL04): there the one
// that starts nearest the altitude written in `departure` ("…, a 2.488 m").
const startAltitude = (trail) => {
  const start = trail.geometry?.coordinates?.find((point) => hasAltitude(point[2]));
  return start ? start[2] : Infinity;
};
export function departureAltitude(text) {
  const found = /(\d)[.\s]?(\d{3})\s*m\b/.exec(String(text ?? ""));
  return found ? Number(found[1] + found[2]) : null;
}
export function defaultTrailIndex(trails = [], departure) {
  const indexes = trails.map((_, index) => index);
  let candidates = indexes.filter((i) => trails[i].main && !isDescent(trails[i]));
  if (!candidates.length) candidates = indexes.filter((i) => !isDescent(trails[i]));
  if (!candidates.length) return 0;
  const follows = (index) => {
    const start = trails[index].geometry?.coordinates?.[0];
    return trails.some((other, i) => {
      const end = other.geometry?.coordinates?.at(-1);
      return i !== index && start && end && metresBetween(end, start) < JOINT_TOLERANCE;
    });
  };
  const heads = candidates.filter((index) => !follows(index));
  const best = (list, score) =>
    list.reduce((chosen, index) => (score(index) < score(chosen) ? index : chosen), list[0]);
  if (heads.length) return best(heads, (index) => startAltitude(trails[index]));
  const altitude = departureAltitude(departure);
  if (altitude === null) return candidates[0];
  return best(candidates, (index) => Math.abs(startAltitude(trails[index]) - altitude));
}

// AR+I sometimes cuts one way up in pieces (MON01: car park to the first
// summit, then the ridge to the second) or repeats a trail. For the visitor
// that is a single ascent: drop exact repeats and join a trail to the one that
// continues it, when both are the same kind and nothing else of that kind
// starts or ends at the joint (a fork stays as separate variants).
export function joinTrails(trails = []) {
  const line = (trail) => trail.geometry.coordinates;
  const kind = (trail) => `${isDescent(trail)}|${Boolean(trail.main)}`;
  const close = (a, b) => metresBetween(a, b) < JOINT_TOLERANCE;
  let list = trails.filter(
    (trail, index) =>
      !trails.some(
        (other, earlier) =>
          earlier < index &&
          kind(other) === kind(trail) &&
          JSON.stringify(line(other)) === JSON.stringify(line(trail)),
      ),
  );
  for (;;) {
    let pair = null;
    for (const first of list) {
      const end = line(first).at(-1);
      const same = list.filter((trail) => kind(trail) === kind(first));
      const next = same.filter(
        (trail) => trail !== first && close(end, line(trail)[0]),
      );
      if (next.length !== 1) continue;
      const start = line(next[0])[0];
      const before = same.filter(
        (trail) => trail !== next[0] && close(line(trail).at(-1), start),
      );
      // A loop back to its own start is not a continuation.
      if (before.length !== 1 || close(line(first)[0], line(next[0]).at(-1)))
        continue;
      pair = [first, next[0]];
      break;
    }
    if (!pair) return list;
    const [first, second] = pair;
    const joint = close(line(first).at(-1), line(second)[0]) ? 1 : 0;
    const joined = {
      ...first,
      geometry: {
        ...first.geometry,
        coordinates: [...line(first), ...line(second).slice(joint)],
      },
    };
    list = list
      .filter((trail) => trail !== second)
      .map((trail) => (trail === first ? joined : trail));
  }
}

// Trails in the order they are travelled, so that "Pujada 1, Baixada 1,
// Pujada 2…" reads like the route: the starting ascent, then whatever starts
// where the last one ended (variants that leave from the same point together),
// and what is left over in AR+I's order.
export function orderTrails(trails = [], departure) {
  if (trails.length < 2) return trails;
  const line = (trail) => trail.geometry.coordinates;
  let left = [...trails];
  const ordered = [];
  const take = (group) => {
    ordered.push(...group);
    left = left.filter((trail) => !group.includes(trail));
  };
  take([trails[defaultTrailIndex(trails, departure)]]);
  let ends = [line(ordered[0]).at(-1)];
  while (left.length) {
    const next = left.filter((trail) =>
      ends.some((end) => metresBetween(end, line(trail)[0]) < JOINT_TOLERANCE),
    );
    const group = next.length ? next : [left[0]];
    take(group);
    ends = group.map((trail) => line(trail).at(-1));
  }
  return ordered;
}
