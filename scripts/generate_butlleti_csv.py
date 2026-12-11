import json
import math
from datetime import datetime
from pathlib import Path

import pandas as pd

from route_scales import safety_level, snow_level, stars
from snow_rules import read_signals, route_quality


def _parse_cm(value: str) -> float:
    return float(value.replace("cm", "").replace(",", ".").strip())


def _parse_altitude(value: str) -> float:
    """Parse altitude string like '1400 m' to float 1400.0"""
    return float(value.replace("m", "").replace(",", ".").strip())


def _round_to_5(value: float) -> int:
    return int(round(value / 5.0) * 5)


def _orientation_key(orientation: str) -> str:
    return "S" if "S" in orientation.upper() else "N"


def _split_orientations(value: str):
    return [part.strip().upper() for part in value.split("+") if part.strip()]


def _interpolate_snow(gruixos: dict, zone_key: str, orient_key: str, altitude: float, altitud_mantell_str: str) -> int:
    zone_data = gruixos[zone_key][orient_key]
    mantell_altitude = _parse_altitude(altitud_mantell_str)

    values = {
        1500: _parse_cm(zone_data.get("gruix_1500m", "0 cm")),
        2000: _parse_cm(zone_data.get("gruix_2000m", "0 cm")),
        2500: _parse_cm(zone_data.get("gruix_2500m", "0 cm")),
    }

    # New logic: Check mantell threshold first
    if altitude < mantell_altitude:
        raw = 0
    elif altitude <= 1500:
        # Interpolate between mantell (0cm) and 1500m (actual snow)
        if mantell_altitude >= 1500:
            # Edge case: mantell is at or above 1500m
            raw = 0
        else:
            factor = (altitude - mantell_altitude) / (1500 - mantell_altitude)
            raw = 0 + factor * values[1500]  # Linear interpolation from 0 to values[1500]
    elif altitude >= 2500:
        raw = values[2500]
    elif altitude <= 2000:
        factor = (altitude - 1500) / 500
        raw = values[1500] + factor * (values[2000] - values[1500])
    else:
        factor = (altitude - 2000) / 500
        raw = values[2000] + factor * (values[2500] - values[2000])

    return _round_to_5(raw)


def _rating_vent(zone_data: dict, route_orientation: str) -> str:
    route_dirs = _split_orientations(str(route_orientation))
    matched = []

    for orient_str in zone_data.get("orientacions", []):
        # Handle ALL_DIRECTIONS case
        if orient_str == "ALL_DIRECTIONS":
            # All route orientations are dangerous
            return route_orientation

        zone_dirs = _split_orientations(orient_str)
        for dir_code in route_dirs:
            if dir_code in zone_dirs and dir_code not in matched:
                matched.append(dir_code)

    return "+".join(matched)


def _rating_neu(gruixos: dict, zona_meteo: str, orientation: str, start_alt: float, end_alt: float) -> int:
    zone_key = zona_meteo.replace("zona_", "")
    orient_key = _orientation_key(orientation)

    # Check if route starts below mantell level
    altitud_mantell_str = gruixos[zone_key][orient_key]["altitud_mantell"]
    mantell_altitude = _parse_altitude(altitud_mantell_str)

    if start_alt < mantell_altitude:
        return 0  # No snow below mantell level

    start_snow = _interpolate_snow(gruixos, zone_key, orient_key, start_alt, altitud_mantell_str)
    end_snow = _interpolate_snow(gruixos, zone_key, orient_key, end_alt, altitud_mantell_str)

    if start_snow == 0 or end_snow == 0:
        return 0

    return min(5, math.ceil(start_snow / 5))


def _perill_level(zone_data: dict, end_alt: float):
    if "nivells_perill" in zone_data:
        levels = zone_data["nivells_perill"]
        high, low = levels.get("alt_altitud"), levels.get("baix_altitud")
        if any(type(level) is not int or not 1 <= level <= 5 for level in (high, low)):
            return None
        try:
            altitude = float(str(levels["altitud_critica"]).replace("m", "").strip())
        except (KeyError, TypeError, ValueError):
            return max(high, low)
        return high if end_alt >= altitude else low
    level = zone_data.get("nivell_perill")
    return level if type(level) is int and 1 <= level <= 5 else None


def _rating_perill(zone_data: dict, end_alt: float, terreny: str) -> int:
    nivell = _perill_level(zone_data, end_alt)

    if nivell is None:
        return None

    if terreny == "SIMPLE":
        rating = 5 - nivell
    elif terreny == "EXIGENT":
        rating = 5 - 1.5 * nivell
    else:  # COMPLEX
        rating = 5 - 2 * nivell

    return max(0, int(math.floor(rating)))


def _resolve_path(rel_path: str) -> Path:
    """Resolve path from CWD or repo root."""
    direct = Path(rel_path)
    if direct.exists():
        return direct

    base = Path(__file__).resolve().parent.parent
    candidate = base / rel_path
    if candidate.exists():
        return candidate

    raise FileNotFoundError(f"No s'ha trobat {rel_path} ni {candidate}")


def generate_records(data, routes):
    gruixos = data["gruixos_mantell"]
    signals = read_signals(data.get("qualitat_neu_text"))
    records = []
    for _, row in routes.iterrows():
        zona_meteo = row["zona_meteo"]
        zone_data = data["zones"].get(zona_meteo, {})
        rating_neu = _rating_neu(
            gruixos,
            zona_meteo,
            row["orientation"],
            float(row["start_altitude"]),
            float(row["end_altitude"]),
        )
        rating_perill = _rating_perill(zone_data, float(row["end_altitude"]), row["terreny"])
        rating_vent = _rating_vent(zone_data, row["orientation"])
        base_final = min(rating_neu, rating_perill) if rating_perill is not None else None
        # If route has dangerous orientations, reduce rating by 0.5
        if rating_vent and base_final is not None:
            base_final = base_final - 0.5
        rating_final = max(0, min(5, base_final)) if base_final is not None else None

        # Word scales shown on the site (route_scales.py). The numeric columns
        # above are kept so the daily CSV history stays comparable.
        end_altitude = float(row["end_altitude"])
        danger = _perill_level(zone_data, end_altitude)
        seguretat = safety_level(row["terreny"], danger, bool(rating_vent))
        neu = snow_level(rating_neu)
        qualitat, motius = route_quality(
            signals,
            float(row["start_altitude"]),
            end_altitude,
            _orientation_key(row["orientation"]),
            zona_meteo.replace("zona_", ""),
        )

        records.append(
            {
                "route_index_global": int(row["route_index_global"]),
                "rating_neu": rating_neu,
                "rating_perill": rating_perill,
                "rating_vent": rating_vent if rating_perill is not None else None,
                "rating_final": rating_final,
                "perill_grau": danger,
                "seguretat": seguretat,
                "neu": neu if seguretat is not None else None,
                "qualitat": qualitat if seguretat is not None else None,
                "qualitat_motius": " · ".join(motius) if seguretat is not None else None,
                "estrelles": stars(seguretat, neu, qualitat),
            }
        )

    return records


def main():
    # Handle both local execution and GitHub Actions
    script_dir = Path(__file__).resolve().parent
    repo_root = script_dir.parent

    # Try multiple possible locations for the files
    butlleti_candidates = [
        script_dir / "butlleti_allaus.json",
        repo_root / "data" / "butlleti_allaus.json",
        Path("data/butlleti_allaus.json"),
        Path("../data/butlleti_allaus.json")
    ]

    routes_candidates = [
        repo_root / "data" / "routes_corretgides.xlsx",
        Path("data/routes_corretgides.xlsx"),
        Path("../data/routes_corretgides.xlsx")
    ]

    butlleti_path = None
    for path in butlleti_candidates:
        if path.exists():
            butlleti_path = path
            break

    routes_path = None
    for path in routes_candidates:
        if path.exists():
            routes_path = path
            break

    if not butlleti_path:
        raise FileNotFoundError("No s'ha trobat butlleti_allaus.json")
    if not routes_path:
        raise FileNotFoundError("No s'ha trobat routes_corretgides.xlsx")

    data = json.loads(butlleti_path.read_text())
    data_elaboracio = data["metadata"]["data_elaboracio"]
    dt = datetime.strptime(data_elaboracio, "%d/%m/%Y %H:%M")
    date_tag = dt.strftime("%Y_%m_%d")

    routes = pd.read_excel(routes_path)

    records = generate_records(data, routes)

    output_dir = routes_path.parent if routes_path.parent.name == "data" else Path(__file__).resolve().parent.parent / "data"
    output_path = output_dir / f"butlleti_{date_tag}.csv"
    pd.DataFrame(records).to_csv(output_path, index=False)


if __name__ == "__main__":
    main()
