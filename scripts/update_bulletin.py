"""Validate, enrich and publish a coherent static bulletin snapshot."""
import argparse
import io
import json
import os
from datetime import datetime
from pathlib import Path

import pandas as pd

from generate_butlleti_csv import generate_records
from scrapper_meteo_allaus import MeteoAllausScraper
from snow_quality import analyze_snow
from snow_rules import read_signals

ROOT = Path(__file__).resolve().parent.parent


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(content, encoding='utf-8')
    tmp.replace(path)


def update(root=ROOT, html=None, offline=False):
    scraper = MeteoAllausScraper()
    data = scraper.parse_html(html) if html is not None else scraper.scrape_butlleti()
    previous = None
    try:
        previous = json.loads((root / 'data/butlleti_allaus.json').read_text()).get('snow_quality')
    except (FileNotFoundError, ValueError):
        pass
    # Saved HTML checks must never spend API tokens accidentally.
    data['snow_quality'] = ({'status': 'disabled'} if offline else analyze_snow(data, previous))
    # Rule-based reading of the same text; shown next to each route's snow quality.
    data['snow_signals'] = read_signals(data.get('qualitat_neu_text'))
    routes = pd.read_csv(root / 'public/data/routes.csv', sep=';', keep_default_na=False)
    records = generate_records(data, routes)
    date = datetime.strptime(data['metadata']['data_elaboracio'], '%d/%m/%Y %H:%M')
    snapshot = {'schema_version': 2, 'bulletin': data, 'ratings': records,
                'source_date': date.strftime('%d/%m/%Y')}
    # Serialize everything before changing any files; latest.json is one coherent response.
    serialized = json.dumps(snapshot, ensure_ascii=False, indent=2, allow_nan=False)
    bulletin_json = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)
    csv = io.StringIO()
    pd.DataFrame(records).to_csv(csv, index=False)
    for folder in ('data', 'public/data'):
        atomic_write(root / folder / f'butlleti_{date:%Y_%m_%d}.csv', csv.getvalue())
        atomic_write(root / folder / 'butlleti_allaus.json', bulletin_json)
        atomic_write(root / folder / 'latest.json', serialized)
    print(json.dumps({'date': snapshot['source_date'], 'routes': len(records),
                      'validation': data['validation'], 'ai': data['snow_quality']['status'], 'ai_configured': bool(os.getenv('OPENAI_API_KEY'))}, ensure_ascii=False))
    return snapshot


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--html', type=Path, help='Saved HTML (AI disabled)')
    parser.add_argument('--root', type=Path, default=ROOT, help='Output project root')
    args = parser.parse_args()
    update(args.root, args.html.read_bytes() if args.html else None, offline=bool(args.html))
