"""Copy the Open-Meteo forecast at 2,000 m for each sector into public/data/weather.json.

Runs in the workflow, so visitors' browsers never contact Open-Meteo on page
load. The file is not committed: each run writes it before the build. If a
sector cannot be fetched, nothing is written and the cards show no forecast.
Only the standard library is used.
"""
import argparse
import json
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Same reference points as src/utils/weatherService.js (route details).
POINTS = {
    'zona_nord': (42.49, 1.53),
    'zona_centre': (42.42, 1.50),
    'zona_sud': (42.35, 1.39),
}
DAILY = ['weather_code', 'temperature_2m_max', 'temperature_2m_min',
         'snowfall_sum', 'wind_speed_10m_max', 'wind_direction_10m_dominant']


def url(lat, lon):
    return 'https://api.open-meteo.com/v1/forecast?' + urllib.parse.urlencode({
        'latitude': lat, 'longitude': lon, 'elevation': 2000,
        'daily': ','.join(DAILY), 'forecast_days': 3, 'timezone': 'Europe/Andorra',
    })


def days(payload):
    """One entry per forecast day; values Open-Meteo leaves out stay None."""
    daily = payload['daily']
    out = []
    for i, date in enumerate(daily['time']):
        value = lambda key: daily.get(key, [None] * (i + 1))[i]
        out.append({'date': date, 'code': value('weather_code'),
                    't_max': value('temperature_2m_max'), 't_min': value('temperature_2m_min'),
                    'snow_cm': value('snowfall_sum'), 'wind_max': value('wind_speed_10m_max'),
                    'wind_dir': value('wind_direction_10m_dominant')})
    if not out:
        raise ValueError('no forecast days')
    return out


def fetch(lat, lon):
    request = urllib.request.Request(url(lat, lon), headers={'User-Agent': 'skimo-bulletin'})
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def update(root=ROOT, get=fetch):
    zones = {zone: days(get(lat, lon)) for zone, (lat, lon) in POINTS.items()}
    snapshot = {'fetched_at': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                'elevation_m': 2000, 'source': 'Open-Meteo', 'zones': zones}
    path = root / 'public/data/weather.json'
    tmp = path.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=1), encoding='utf-8')
    tmp.replace(path)
    return snapshot


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    try:
        result = update(parser.parse_args().root)
    except Exception as error:  # network or format: leave no file behind
        print(f'Forecast not updated: {error}', file=sys.stderr)
        sys.exit(1)
    print(json.dumps({z: d[0] for z, d in result['zones'].items()}, ensure_ascii=False))
