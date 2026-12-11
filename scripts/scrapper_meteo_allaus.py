#!/usr/bin/env python3
"""
Scraper pel Butlletí d'Allaus d'Andorra (meteo.ad)
Extreu informació sobre perill d'allaus, gruixos de neu, i condicions
"""

import requests
from bs4 import BeautifulSoup, Comment, NavigableString, Tag
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import json
import re


class MeteoAllausScraper:
    def __init__(self):
        self.base_url = "https://www.meteo.ad"
        self.url_estatneu = f"{self.base_url}/estatneu"
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
        })
        self.session.mount('https://', HTTPAdapter(max_retries=Retry(
            total=2, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504],
            allowed_methods=['GET'], respect_retry_after_header=False,
        )))
    
    def scrape_butlleti(self):
        """Extreu tota la informació del butlletí d'allaus"""
        response = self.session.get(self.url_estatneu, timeout=(10, 30))
        response.raise_for_status()
        return self.parse_html(response.content)

    def parse_html(self, html):
        """Parse saved or live HTML, rejecting changed/incomplete core structure."""
        soup = BeautifulSoup(html, 'html.parser')
        
        data = {
            'timestamp_scraping': datetime.now(timezone.utc).isoformat(),
            'url': self.url_estatneu,
            'metadata': self._extract_metadata(soup),
            'zones': self._extract_zones_info(soup),
            'gruixos_mantell': self._extract_gruixos_mantell(soup),
            'neu_nova': self._extract_neu_nova(soup),
            'espais_protegits': self._extract_espais_protegits(soup),
            'estabilitat_text': self._extract_estabilitat_text(soup),
            'qualitat_neu_text': self._extract_qualitat_neu_text(soup)
        }
        
        data['validation'] = self.validate(data)
        return data

    @staticmethod
    def validate(data):
        metadata = data.get('metadata', {})
        for key, fmt in [('data_elaboracio', '%d/%m/%Y %H:%M'), ('valid_fins', '%d/%m/%Y')]:
            try:
                datetime.strptime(metadata[key], fmt)
            except (KeyError, ValueError, TypeError) as exc:
                raise ValueError(f'Metadada absent o invàlida: {key}') from exc
        warnings = []
        for zone in ('nord', 'centre', 'sud'):
            for aspect in ('N', 'S'):
                row = data.get('gruixos_mantell', {}).get(zone, {}).get(aspect, {})
                for key in ('altitud_mantell', 'gruix_1500m', 'gruix_2000m', 'gruix_2500m'):
                    if not re.fullmatch(r'\d+(?:[.,]\d+)?\s*(?:cm|m)', row.get(key, '')):
                        raise ValueError(f'Gruix o cota absent/invàlid: {zone}/{aspect}/{key}')
            level = data.get('zones', {}).get(f'zona_{zone}', {}).get('nivell_perill')
            if type(level) is not int or not 1 <= level <= 5:
                warnings.append(f'Nivell de perill no disponible: {zone}')
        if not data.get('qualitat_neu_text'):
            warnings.append('El butlletí no conté text de qualitat de la neu.')
        return {'status': 'partial' if warnings else 'ok', 'warnings': warnings}
    
    def _extract_metadata(self, soup):
        """Extreu les metadades del butlletí"""
        metadata = {}
        
        # Dates may be split across inline elements or paragraphs.
        h1 = soup.find('h1')
        if h1:
            text_complet = ' '.join(soup.get_text(' ', strip=True).split())
            if text_complet:
                # Exemple: "Elaborat el 17/12/2025 16:00, vàlid fins el 18/12/2025"
                match = re.search(r'Elaborat el (\d{2}/\d{2}/\d{4} \d{2}:\d{2}).*vàlid fins el (\d{2}/\d{2}/\d{4})', str(text_complet))
                if match:
                    metadata['data_elaboracio'] = match.group(1)
                    metadata['valid_fins'] = match.group(2)
                
                # Propera actualització
                match_update = re.search(r'Propera actualització (\d{2}/\d{2}/\d{4}) a les (\d{2}:\d{2})', str(text_complet))
                if match_update:
                    metadata['propera_actualitzacio'] = f"{match_update.group(1)} {match_update.group(2)}"
        
        # Link al PDF
        pdf_link = soup.find('a', href=re.compile(r'estatNeu.*\.pdf'))
        if pdf_link:
            metadata['pdf_url'] = urljoin(self.base_url, pdf_link['href'])
        
        # Mapa general
        mapa = soup.find('img', alt=re.compile('Mapa', re.IGNORECASE))
        if mapa and mapa.get('src'):
            metadata['mapa_url'] = urljoin(self.base_url, mapa['src'])
        
        return metadata
    
    def _extract_zones_info(self, soup):
        """Extreu informació de les tres zones (nord, centre, sud)"""
        zones = {}

        # Map iconos divs to zones (iconos1=nord, iconos2=centre, iconos3=sud)
        zone_mapping = {
            'iconos1': 'zona_nord',
            'iconos2': 'zona_centre',
            'iconos3': 'zona_sud'
        }

        for iconos_class, zona_key in zone_mapping.items():
            iconos_div = soup.find('div', class_=iconos_class)

            if iconos_div:
                zona_data = {}
                imgs = iconos_div.find_all('img')

                # Initialize lists
                zona_data['problemes'] = []
                zona_data['orientacions'] = []
                zona_data['mides_allaus'] = []
                zona_data['tipus_sobrecarga'] = []
                altitude_specific_found = False

                for img in imgs:
                    src = img.get('src', '')

                    # Nivell de perill with altitude-specific information
                    # Process ico-risque first to check for altitude-specific patterns
                    if 'ico-risque' in src:
                        filename = src.split('/')[-1]
                        damunt_match = re.search(r'(\d+)damunt(\d+)', filename)
                        if damunt_match:
                            nivel_alt = int(damunt_match.group(1))   # Level above altitude
                            nivel_baix = int(damunt_match.group(2))  # Level below altitude

                            # Look for the altitude value in nearby span elements
                            altitud_critica = None
                            altitude_spans = iconos_div.find_all('span', string=re.compile(r'\d{4}'))
                            if altitude_spans:
                                altitud_critica = re.search(r'\d{4}', altitude_spans[0].get_text()).group() + 'm'

                            # Only create nivells_perill if there's actually a difference
                            if nivel_alt != nivel_baix:
                                zona_data['nivells_perill'] = {
                                    'alt_altitud': nivel_alt,
                                    'baix_altitud': nivel_baix
                                }
                                if altitud_critica:
                                    zona_data['nivells_perill']['altitud_critica'] = altitud_critica

                                # Set main danger level to the higher one for backward compatibility
                                zona_data['nivell_perill'] = max(nivel_alt, nivel_baix)
                            else:
                                # No altitude difference, just use the single danger level
                                zona_data['nivell_perill'] = nivel_alt
                            altitude_specific_found = True
                        else:
                            # Generic risque image, extract basic danger level
                            match = re.search(r'(\d+)', filename)
                            if match and 'nivell_perill' not in zona_data:
                                zona_data['nivell_perill'] = int(match.group(1))
                    elif 'ico_perill' in src and not altitude_specific_found:
                        # Only use ico_perill if no altitude-specific data was found
                        # This represents a uniform danger level across all altitudes
                        nivel_baix = self._extract_number_from_img(src)
                        zona_data['nivell_perill'] = nivel_baix

                    # Problemes típics
                    if any(problem in src for problem in ['capes_febles', 'neu_humida', 'neu_ventada', 'neu_recent']):
                        problema = self._extract_problem_name(src)
                        if problema not in zona_data['problemes']:
                            zona_data['problemes'].append(problema)

                    # Orientacions
                    if 'ico-vent' in src:
                        orientacio = self._extract_orientacio(src)
                        if orientacio and orientacio not in zona_data['orientacions']:
                            zona_data['orientacions'].append(orientacio)

                    # Mides d'allaus
                    if 'Mida_' in src:
                        mida = self._extract_number_from_img(src)
                        if mida and mida not in zona_data['mides_allaus']:
                            zona_data['mides_allaus'].append(mida)

                    # Tipus de sobrecàrrega
                    if any(trigger in src for trigger in ['Feble', 'Fort', 'Espontani']):
                        trigger = src.split('/')[-1].replace('.png', '')
                        if trigger not in zona_data['tipus_sobrecarga']:
                            zona_data['tipus_sobrecarga'].append(trigger)

                    # Tendència
                    if '24_' in src:
                        zona_data['tendencia'] = src.split('/')[-1].replace('24_', '').replace('.png', '')

                if zona_data.get('nivell_perill') not in range(1, 6):
                    zona_data['nivell_perill'] = None
                zones[zona_key] = zona_data

        return zones
    
    def _extract_gruixos_mantell(self, soup):
        """Extreu les taules de gruixos del mantell nival"""
        gruixos = {}

        # Find tables that contain snow depth data
        tables = soup.find_all('table')

        for table in tables:
            rows = table.find_all('tr')
            if len(rows) > 0:
                # Check if first row contains a zone name
                first_row_cells = rows[0].find_all(['th', 'td'])
                if first_row_cells:
                    first_cell_text = first_row_cells[0].get_text(strip=True)

                    # Look for zone pattern in the first cell
                    zona_match = re.search(r'Zona (nord|centre|sud)', first_cell_text, re.IGNORECASE)
                    if zona_match:
                        zona = zona_match.group(1).lower()
                        zona_data = self._parse_gruix_table(table)
                        if zona_data:
                            gruixos[zona] = zona_data

        return gruixos
    
    def _parse_gruix_table(self, table):
        """Parseja una taula de gruixos de neu"""
        data = {}
        rows = table.find_all('tr')
        
        for row in rows[1:]:  # Saltar header
            cols = row.find_all('td')
            if len(cols) >= 5:
                orientacio = cols[0].get_text(strip=True)
                if orientacio in ['N', 'S']:
                    data[orientacio] = {
                        'altitud_mantell': cols[1].get_text(strip=True),
                        'gruix_1500m': cols[2].get_text(strip=True),
                        'gruix_2000m': cols[3].get_text(strip=True),
                        'gruix_2500m': cols[4].get_text(strip=True)
                    }
        
        return data
    
    def _extract_neu_nova(self, soup):
        """Extreu la taula de gruixos de neu nova"""
        neu_nova = {}

        # Find the table with station names (look for FEDA pattern)
        tables = soup.find_all('table')
        for table in tables:
            rows = table.find_all('tr')
            if len(rows) > 1:
                # Check if this table has station names by looking for FEDA or similar
                first_data_row = rows[1] if len(rows) > 1 else None
                if first_data_row:
                    first_cell = first_data_row.find(['th', 'td'])
                    if first_cell and ('FEDA' in first_cell.get_text() or 'Grau Roig' in first_cell.get_text()):
                        # This is the snow stations table
                        headers = [th.get_text(strip=True) for th in rows[0].find_all(['th', 'td'])]

                        for row in rows[1:]:
                            cols = row.find_all(['th', 'td'])
                            if cols and len(cols) >= 2:
                                estacio = cols[0].get_text(strip=True)
                                valors = [col.get_text(strip=True) for col in cols[1:]]

                                # Only add if we have a valid station name and data
                                if estacio and not estacio.endswith('cm') and valors:
                                    neu_nova[estacio] = {
                                        headers[i+1]: valors[i] for i in range(min(len(valors), len(headers)-1))
                                    }
                        break

        return neu_nova
    
    def _extract_espais_protegits(self, soup):
        """Extreu informació dels espais naturals protegits"""
        espais = {}

        espais_noms = ['Sorteny', 'Comapedrosa', 'Madriu-Perafita-Claror']

        for nom in espais_noms:
            header = next((h for h in soup.find_all(re.compile(r'^h[1-6]$'))
                           if nom.lower() in h.get_text(' ', strip=True).lower()), None)
            if header:
                descripcio = self._section_text(soup, header.get_text(' ', strip=True))

                # Look for map
                mapa_url = None
                mapa_img = soup.find('img', src=re.compile(f'mapa_{nom.lower().replace("-", "_")}', re.IGNORECASE))
                if mapa_img and mapa_img.get('src'):
                    mapa_url = urljoin(self.base_url, mapa_img['src'])

                espais[nom] = {
                    'descripcio': descripcio,
                    'mapa_url': mapa_url
                }

        return espais
    
    @staticmethod
    def _section_text(soup, title):
        """Read only this heading's section, never the next section or legend."""
        header = next((h for h in soup.find_all(re.compile(r'^h[1-6]$'))
                       if h.get_text(' ', strip=True).casefold() == title.casefold()), None)
        if header is None:
            return None
        parts = []
        for node in header.next_elements:
            if isinstance(node, Tag) and (re.fullmatch(r'h[1-6]', node.name) or node.name in ('hr', 'table', 'footer', 'nav')):
                break
            if isinstance(node, NavigableString) and not isinstance(node, Comment) and header not in node.parents:
                if node.parent.name not in ('script', 'style'):
                    parts.append(str(node))
        return ' '.join(' '.join(parts).split()) or None

    def _extract_estabilitat_text(self, soup):
        return self._section_text(soup, 'Estabilitat del mantell nival')

    def _extract_qualitat_neu_text(self, soup):
        return self._section_text(soup, 'Qualitat de la neu')

    def _extract_number_from_img(self, src):
        """Extreu números d'un path d'imatge"""
        match = re.search(r'(\d+)', src.split('/')[-1])
        return int(match.group(1)) if match else None
    
    def _extract_problem_name(self, src):
        """Extreu el nom del problema des del path"""
        filename = src.split('/')[-1].replace('.jpg', '').replace('_', ' ')
        return filename
    
    def _extract_orientacio(self, src):
        """Converteix el número d'orientació a graus o text"""
        num = self._extract_number_from_img(src)
        if num:
            # Complete mapping based on actual compass rose icons from meteo.ad (all 60 icons)
            orientacions = {
                # Single directions (1-8)
                1: 'N', 2: 'NE', 3: 'E', 4: 'SE',
                5: 'S', 6: 'SW', 7: 'W', 8: 'NW',

                # Multi-sector patterns (9-32)
                9: 'N+NE', 10: 'N+NE+E', 11: 'E+NE', 12: 'NE+E+SE',
                13: 'E+SE', 14: 'E+SE+S', 15: 'S+SE', 16: 'SE+S+SW',
                17: 'S+SW', 18: 'S+SW+W', 19: 'SW+W', 20: 'SW+W+NW',
                21: 'W+NW', 22: 'W+NW+N', 23: 'N+NE+E+SE+S', 24: 'E+SE+S+SW+W',
                25: 'S+SW+W+NW+N', 26: 'W+NW+N+NE+E', 27: 'NW+N+NE+E+SE',
                28: 'NE+E+SE+S+SW', 29: 'SE+S+SW+W+NW', 30: 'SW+W+NW+N+NE',
                31: 'NW+N+NE+SE+S+SW', 32: 'NW+NE+E+SE+SW+W',

                # Extended complex patterns (33-60)
                33: 'W+NW+N+NE+E+SE+S', 34: 'E+SE+S+SW+W+NW+N', 35: 'SE+S+SW+W+NW+N+NE',
                36: 'S+SW+W+NW+N+NE+E', 37: 'SW+W+NW+N+NE+E+SE', 38: 'W+NW+N+NE+E+SE+S',
                39: 'NW+N+NE+E+SE+S+SW', 40: 'N+NE+E+SE+S+SW+W', 41: 'E+SE+S+SW+W+NW',
                42: 'SE+S+SW+W+NW+N', 43: 'S+SW+W+NW+N+NE', 44: 'SW+W+NW+N+NE+E',
                45: 'W+NW+N+NE+E+SE', 46: 'NW+N+NE+E+SE+S', 47: 'N+NE+E+SE+S+SW',
                48: 'NE+E+SE+S+SW+W', 49: 'NONE', 50: 'ALL_DIRECTIONS',
                51: 'NW+N+NE', 52: 'ALL_DIRECTIONS', 53: 'N+NE+E+SE', 54: 'NE+E+SE+S',
                55: 'E+SE+S+SW', 56: 'SE+S+SW+W', 57: 'S+SW+W+NW', 58: 'SW+W+NW+N',
                59: 'W+NW+N+NE', 60: 'NW+N+NE+E'
            }
            return orientacions.get(num, f'Dir-{num}')
        return None
    
    def save_to_json(self, data, filename='butlleti_allaus.json'):
        """Guarda les dades en format JSON"""
        target = Path(filename)
        temporary = target.with_suffix('.tmp')
        temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
        temporary.replace(target)


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--html', type=Path, help='Validate saved HTML without network access')
    parser.add_argument('--output', default='butlleti_allaus.json')
    args = parser.parse_args()
    scraper = MeteoAllausScraper()
    data = scraper.parse_html(args.html.read_bytes()) if args.html else scraper.scrape_butlleti()
    scraper.save_to_json(data, args.output)
    print(json.dumps({'metadata': data['metadata'], 'validation': data['validation']}, ensure_ascii=False))


if __name__ == "__main__":
    main()
