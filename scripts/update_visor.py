#!/usr/bin/env python3
"""Copy the public route catalogue of visor.allaus.ad (AR+I) into public/data/visor.

The site used to ask the Visor's database from every visitor's browser. It now
serves this copy, refreshed once a year by .github/workflows/update-visor.yml
(or by hand: `python3 scripts/update_visor.py`).

What is copied: the routes with their trails, the waypoints of each route and
the ATES terrain polygons. Only anonymous GET requests are made, to the same
public endpoints the Visor itself reads. Standard library only.

Nothing is written unless the whole download is valid: a failed or partial run
leaves the previous copy untouched.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import fill_altitudes

# Public anonymous read credential embedded by visor.allaus.ad (not a private
# account key). Source inspected 2026-12-11: /assets/index-bdd1ac6e.js.
VISOR_API = "https://fqtehorsnyympjzzlrxr.supabase.co/rest/v1/"
VISOR_PUBLIC_KEY = (
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJvbGUiOiJhbm9uIiwi"
    "aWF0IjoxNjQyNzU2NDMyLCJleHAiOjE5NTgzMzI0MzJ9.Ik-FGxuctGw7fi6UPGthVButNLEnihGhW-DdCu3inPg"
)

OUTPUT = Path(__file__).resolve().parent.parent / "public" / "data" / "visor"
SCHEMA_VERSION = 1
GRADES = ("SIMPLE", "CHALLENGING", "COMPLEX")
CODE = re.compile(r"^[\w-]{1,100}$")
# Andorra with a margin; the same box the map uses to reject swapped coordinates.
LON = (1.0, 2.2)
LAT = (42.0, 43.0)
# A refresh that loses more than this share of the previous copy is refused.
MAX_LOSS = 0.1
MIN_ROUTES = 100
MIN_TERRAIN = 200


class VisorError(Exception):
    """The download cannot be trusted; the previous copy must stay."""


def read_public(table: str, query: dict[str, str], retries: int = 3) -> list:
    url = VISOR_API + table + "?" + urllib.parse.urlencode(query)
    request = urllib.request.Request(
        url, headers={"apikey": VISOR_PUBLIC_KEY, "User-Agent": "visor-copy/1"}
    )
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                data = json.load(response)
            if not isinstance(data, list):
                raise VisorError(f"{table}: the answer is not a list")
            return data
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            if attempt == retries - 1:
                raise VisorError(f"{table}: {error}") from error
            time.sleep(2 * (attempt + 1))
    raise VisorError(f"{table}: no answer")


def in_andorra(point) -> bool:
    return (
        isinstance(point, list)
        and len(point) >= 2
        and all(isinstance(value, (int, float)) for value in point[:3])
        and LON[0] <= point[0] <= LON[1]
        and LAT[0] <= point[1] <= LAT[1]
    )


def round_point(point: list, places: int) -> list:
    rounded = [round(point[0], places), round(point[1], places)]
    if len(point) > 2:
        rounded.append(round(point[2], 1))
    return rounded


def round_path(points: list, places: int) -> list:
    """Round and drop the consecutive duplicates that rounding creates."""
    path: list = []
    for point in points:
        rounded = round_point(point, places)
        if not path or rounded[:2] != path[-1][:2]:
            path.append(rounded)
    return path


def build_line(geometry) -> dict | None:
    if not isinstance(geometry, dict) or geometry.get("type") != "LineString":
        return None
    points = geometry.get("coordinates")
    if not isinstance(points, list) or not all(in_andorra(point) for point in points):
        return None
    path = round_path(points, 6)
    return {"type": "LineString", "coordinates": path} if len(path) >= 2 else None


def build_point(geometry) -> dict | None:
    if (
        isinstance(geometry, dict)
        and geometry.get("type") == "Point"
        and in_andorra(geometry.get("coordinates"))
    ):
        return {"type": "Point", "coordinates": round_point(geometry["coordinates"], 6)}
    return None


def build_route(raw: dict, raw_waypoints: list) -> dict:
    """One route file. Raises VisorError when the trail cannot be drawn."""
    code = raw.get("code")
    if not isinstance(code, str) or not CODE.match(code):
        raise VisorError(f"invalid route code {code!r}")
    trails = []
    for trail in raw.get("trails") or []:
        line = build_line(trail.get("geometry"))
        if line is None:
            raise VisorError(f"{code}: a trail has no valid geometry")
        trails.append(
            {"main": bool(trail.get("main")), "down": bool(trail.get("down")), "geometry": line}
        )
    if not trails:
        raise VisorError(f"{code}: no trails")
    for field in ("distance", "elevation", "duration"):
        if not isinstance(raw.get(field), (int, float)):
            raise VisorError(f"{code}: {field} is not a number")
    if not raw.get("name_ca") or not raw.get("zone"):
        raise VisorError(f"{code}: name or valley missing")
    waypoints = [
        {
            "id": point.get("id"),
            "kind": point.get("kind"),
            "name": point.get("name_ca"),
            "description": point.get("description_ca"),
            # A waypoint without a usable position stays in the list, unlocated.
            "geometry": build_point(point.get("geometry")),
        }
        for point in raw_waypoints
    ]
    return {
        "code": code,
        "name": raw["name_ca"],
        "description": raw.get("description_ca"),
        "departure": raw.get("departure_ca"),
        "arrival": raw.get("arrival_ca"),
        "zone": raw["zone"],
        "grade": raw.get("grade"),
        "duration": raw["duration"],
        "distance": raw["distance"],
        "elevation": raw["elevation"],
        "orientation": raw.get("orientation"),
        "circular": bool(raw.get("circular")),
        "updated_at": raw.get("updated_at"),
        "trails": trails,
        "waypoints": waypoints,
    }


def build_terrain(raw: list) -> dict:
    """The ATES polygons as one GeoJSON collection, about a metre of precision."""
    features = []
    for item in raw:
        geometry = item.get("geometry") or {}
        grade = item.get("grade")
        if grade not in GRADES:
            raise VisorError(f"terrain: unknown grade {grade!r}")
        if geometry.get("type") == "Polygon":
            polygons = [geometry.get("coordinates")]
        elif geometry.get("type") == "MultiPolygon":
            polygons = geometry.get("coordinates")
        else:
            raise VisorError(f"terrain: unexpected geometry {geometry.get('type')!r}")
        built = []
        for polygon in polygons or []:
            rings = []
            for ring in polygon or []:
                if not all(in_andorra(point) for point in ring):
                    raise VisorError("terrain: a polygon lies outside Andorra")
                path = [point[:2] for point in round_path(ring, 5)]
                if len(path) >= 3 and path[0] != path[-1]:
                    path.append(path[0])
                if len(path) >= 4:
                    rings.append(path)
            if rings:
                built.append(rings)
        if not built:
            raise VisorError("terrain: an empty polygon")
        features.append(
            {
                "type": "Feature",
                "properties": {"grade": grade},
                "geometry": {"type": "Polygon", "coordinates": built[0]}
                if len(built) == 1
                else {"type": "MultiPolygon", "coordinates": built},
            }
        )
    return {"type": "FeatureCollection", "features": features}


def check_against_previous(routes: list, terrain: dict, previous: dict | None) -> None:
    if len(routes) < MIN_ROUTES:
        raise VisorError(f"only {len(routes)} routes; expected at least {MIN_ROUTES}")
    if len(terrain["features"]) < MIN_TERRAIN:
        raise VisorError(
            f"only {len(terrain['features'])} terrain polygons; expected at least {MIN_TERRAIN}"
        )
    if previous:
        for label, now, before in (
            ("routes", len(routes), len(previous.get("routes", []))),
            ("terrain polygons", len(terrain["features"]), previous.get("terrain_polygons", 0)),
        ):
            if now < before * (1 - MAX_LOSS):
                raise VisorError(f"{label}: {now} now, {before} in the previous copy")


def download(pause: float = 0.2) -> tuple[list, dict, list]:
    raw_routes = read_public("routes_testing", {"select": "*", "order": "code.asc"})
    terrain = build_terrain(read_public("terrains", {"select": "geometry,grade"}))
    routes, skipped = [], []
    for raw in raw_routes:
        code = raw.get("code")
        try:
            if not isinstance(code, str) or not CODE.match(code):
                raise VisorError(f"invalid route code {code!r}")
            # The whole waypoint table times out on the server; one route at a time works.
            waypoints = read_public(
                "waypoints_testing",
                {
                    "select": "id,kind,name_ca,description_ca,geometry",
                    "route_code": f"eq.{code}",
                    "order": "order.asc",
                },
            )
            routes.append(build_route(raw, waypoints))
        except VisorError as error:
            skipped.append(str(error))
        time.sleep(pause)
    if len(skipped) > len(raw_routes) * 0.05:
        raise VisorError(f"{len(skipped)} routes could not be read: {skipped[:5]}")
    return routes, terrain, skipped


def write_copy(routes: list, terrain: dict, output: Path, retrieved_at: str) -> None:
    staging = output.with_name(output.name + ".new")
    shutil.rmtree(staging, ignore_errors=True)
    (staging / "routes").mkdir(parents=True)

    def dump(path: Path, data) -> None:
        path.write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )

    for route in routes:
        dump(staging / "routes" / f"{route['code']}.json", {**route, "retrievedAt": retrieved_at})
    dump(staging / "terrain.json", terrain)
    dump(
        staging / "catalogue.json",
        {
            "schema_version": SCHEMA_VERSION,
            "source": "https://visor.allaus.ad",
            "retrieved_at": retrieved_at,
            "terrain_polygons": len(terrain["features"]),
            "routes": [
                {
                    key: route[key]
                    for key in ("code", "name", "zone", "distance", "elevation", "grade")
                }
                for route in routes
            ],
        },
    )
    retired = output.with_name(output.name + ".old")
    shutil.rmtree(retired, ignore_errors=True)
    if output.exists():
        output.rename(retired)
    staging.rename(output)
    shutil.rmtree(retired, ignore_errors=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    previous = None
    catalogue = args.output / "catalogue.json"
    if catalogue.exists():
        previous = json.loads(catalogue.read_text(encoding="utf-8"))
    try:
        routes, terrain, skipped = download()
        check_against_previous(routes, terrain, previous)
    except VisorError as error:
        print(f"ERROR: {error}. The previous copy is kept.", file=sys.stderr)
        return 1
    # Altitudes AR+I does not publish, from the elevation model (no network
    # here: fill_altitudes.py fetches the ones that are not known yet).
    known = fill_altitudes.load_cache()
    for route in routes:
        fill_altitudes.apply_cache(route, known)
    retrieved_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    write_copy(routes, terrain, args.output, retrieved_at)
    for message in skipped:
        print(f"WARNING: skipped: {message}")
    print(
        f"Copied {len(routes)} routes and {len(terrain['features'])} terrain polygons "
        f"to {args.output} ({retrieved_at})."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
