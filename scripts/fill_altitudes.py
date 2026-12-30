#!/usr/bin/env python3
"""Give an altitude to the trail points AR+I publishes without one.

AR+I stores altitude 0 where it has none (332 points in 10 routes, most of
them around the Refugi de l'Illa, on 2026-12-30). Those points get the altitude
of the ASTER GDEM v3 elevation model (30 m grid, NASA/METI), read from the
public API of opentopodata.org. Checked on 2026-12-30 against 200 points whose
altitude AR+I does publish: median error 3 m, 11 m for 90 % of the points.

The altitudes found are kept in scripts/altitude_fill.json, so the yearly
refresh of the copy (update_visor.py) can put them back without the network.
Each route file says how many of its altitudes come from the model
(`dem_altitudes`); AR+I's own altitudes are never changed.

Only coordinates of public trails are sent. Standard library only.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COPY = ROOT / "public" / "data" / "visor"
CACHE = Path(__file__).resolve().parent / "altitude_fill.json"
API = "https://api.opentopodata.org/v1/aster30m"
SOURCE = "ASTER GDEM v3 (NASA/METI), 30 m"
BATCH = 100  # the public API takes 100 points a request, one request a second
# Andorra lies between 840 and 2,942 m; anything else is not a usable answer.
LOWEST, HIGHEST = 800, 3000


def has_altitude(point: list) -> bool:
    return len(point) > 2 and isinstance(point[2], (int, float)) and point[2] > 0


def key(point: list) -> str:
    return f"{point[0]:.6f},{point[1]:.6f}"


def load_cache(path: Path = CACHE) -> dict:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8")).get("altitudes", {})


def save_cache(altitudes: dict, path: Path = CACHE) -> None:
    data = {"source": SOURCE, "api": API, "altitudes": dict(sorted(altitudes.items()))}
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def missing_points(route: dict) -> list:
    return [
        point
        for trail in route.get("trails", [])
        for point in trail["geometry"]["coordinates"]
        if not has_altitude(point)
    ]


def apply_cache(route: dict, cache: dict) -> int:
    """Fill the route in place; returns how many of its altitudes are the model's."""
    filled = 0
    for trail in route.get("trails", []):
        for point in trail["geometry"]["coordinates"]:
            altitude = cache.get(key(point))
            if altitude is None:
                continue
            if not has_altitude(point):
                del point[2:]
                point.append(altitude)
                filled += 1
            elif point[2] == altitude and route.get("dem_altitudes"):
                # Filled in an earlier run of this script.
                filled += 1
    route.pop("dem_altitudes", None)
    route.pop("dem_source", None)
    if filled:
        route["dem_altitudes"] = filled
        route["dem_source"] = SOURCE
    return filled


def fetch(points: list, pause: float = 1.1) -> dict:
    found = {}
    for start in range(0, len(points), BATCH):
        batch = points[start : start + BATCH]
        locations = "|".join(f"{point[1]},{point[0]}" for point in batch)
        url = f"{API}?{urllib.parse.urlencode({'locations': locations, 'interpolation': 'bilinear'})}"
        request = urllib.request.Request(url, headers={"User-Agent": "altitude-fill/1"})
        with urllib.request.urlopen(request, timeout=60) as response:
            results = json.load(response).get("results", [])
        if len(results) != len(batch):
            raise ValueError("the elevation service answered a different number of points")
        for point, result in zip(batch, results):
            altitude = result.get("elevation")
            if isinstance(altitude, (int, float)) and LOWEST <= altitude <= HIGHEST:
                found[key(point)] = round(altitude, 1)
        if start + BATCH < len(points):
            time.sleep(pause)
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--copy", type=Path, default=COPY)
    parser.add_argument("--offline", action="store_true", help="only use altitude_fill.json")
    args = parser.parse_args()
    files = sorted((args.copy / "routes").glob("*.json"))
    routes = {path: json.loads(path.read_text(encoding="utf-8")) for path in files}
    cache = load_cache()
    wanted = {}
    for route in routes.values():
        for point in missing_points(route):
            if key(point) not in cache:
                wanted[key(point)] = point
    if wanted and not args.offline:
        try:
            cache.update(fetch(list(wanted.values())))
        except (OSError, ValueError, urllib.error.URLError) as error:
            print(f"WARNING: elevation service not available ({error}).", file=sys.stderr)
        save_cache(cache)
    total = left = 0
    for path, route in routes.items():
        before = json.dumps(route, ensure_ascii=False, separators=(",", ":"))
        total += apply_cache(route, cache)
        left += len(missing_points(route))
        after = json.dumps(route, ensure_ascii=False, separators=(",", ":"))
        if after != before:
            path.write_text(after, encoding="utf-8")
    print(f"{total} altitudes from {SOURCE}; {left} points still without altitude.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
