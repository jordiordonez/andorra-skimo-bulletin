import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from scrapper_meteo_allaus import MeteoAllausScraper
from generate_butlleti_csv import _perill_level, _rating_perill
from snow_quality import analyze_snow, validate_analysis
from update_bulletin import update


def fixture(quality='Neu dura al matí a les obagues, amb crosta als vessants assolellats.', icons=True):
    # Synthetic structural regression fixture; not a downloaded official bulletin.
    html = '<h1>Butlletí</h1><p>Elaborat el <b>10/12/2026 16:32</b>, vàlid fins el 12/12/2026</p><p>Propera actualització 12/12/2026 a les 16:00</p>'
    html += '<a href="https://meteo.ad/uploads/neu/estatNeu1.pdf">PDF</a>'
    for i, zone in enumerate(('nord', 'centre', 'sud'), 1):
        if icons:
            html += f'<div class="iconos{i}"><img src="/ico-risque/3damunt2.png"><span>2200 m</span><img src="/ico_perill2.png"></div>'
        html += f'<table><tr><th>Zona {zone}</th></tr><tr><td>Mantell Nival</td></tr>'
        for aspect in ('N', 'S'):
            html += f'<tr><td>{aspect}</td><td>1800 m</td><td>0 cm</td><td>25 cm</td><td>50 cm</td></tr>'
        html += '</table>'
    return html + f'<div><h4>Estabilitat del mantell nival</h4><p>Text d’estabilitat separat.</p><hr><h4><b>Qualitat de la neu</b></h4><p>{quality}</p><!-- / col-sm-5 row --><hr></div><h2>Informació detallada per espais naturals protegits</h2><h4>Sorteny</h4><p>Text local que no ha de contaminar la qualitat.</p><h3>Gruixos de neu nova</h3><p>No barrejar.</p>'


class ScraperTests(unittest.TestCase):
    def setUp(self):
        self.scraper = MeteoAllausScraper()

    def test_sections_dates_and_altitude(self):
        data = self.scraper.parse_html(fixture())
        self.assertEqual(data['metadata']['data_elaboracio'], '10/12/2026 16:32')
        self.assertEqual(data['metadata']['pdf_url'], 'https://meteo.ad/uploads/neu/estatNeu1.pdf')
        self.assertNotIn('Text local', data['qualitat_neu_text'])
        self.assertEqual(data['espais_protegits']['Sorteny']['descripcio'], 'Text local que no ha de contaminar la qualitat.')
        self.assertEqual(data['estabilitat_text'], 'Text d’estabilitat separat.')
        self.assertEqual(data['zones']['zona_nord']['nivells_perill']['altitud_critica'], '2200m')
        self.assertEqual(_perill_level(data['zones']['zona_nord'], 2400), 3)
        self.assertEqual(_perill_level(data['zones']['zona_nord'], 2000), 2)

    def test_empty_quality_and_missing_danger_are_not_zero(self):
        data = self.scraper.parse_html(fixture('', icons=False))
        self.assertIsNone(data['qualitat_neu_text'])
        self.assertEqual(data['validation']['status'], 'partial')
        self.assertIsNone(_rating_perill({}, 2500, 'SIMPLE'))
        self.assertIsNone(_rating_perill({'nivell_perill': 0}, 2500, 'SIMPLE'))
        self.assertEqual(_perill_level({'nivells_perill': {'alt_altitud': 2, 'baix_altitud': 3}}, 2500), 3)
        self.assertIsNone(_perill_level({'nivells_perill': {'alt_altitud': 0, 'baix_altitud': 2}}, 2500))

    def test_changed_markup_fails(self):
        for html in ('<html>Maintenance</html>', fixture().replace('25 cm', 'unknown')):
            with self.assertRaises(ValueError):
                self.scraper.parse_html(html)

    def test_request_has_timeout_and_http_errors_propagate(self):
        self.scraper.session = Mock()
        self.scraper.session.get.return_value.content = fixture().encode()
        self.scraper.scrape_butlleti()
        self.assertEqual(self.scraper.session.get.call_args.kwargs['timeout'], (10, 30))
        self.scraper.session.get.return_value.raise_for_status.side_effect = RuntimeError('HTTP error')
        with self.assertRaises(RuntimeError):
            self.scraper.scrape_butlleti()


class AITests(unittest.TestCase):
    def setUp(self):
        self.data = MeteoAllausScraper().parse_html(fixture())
        self.analysis = {'summary': 'Neu dura al matí i crosta segons el vessant.', 'confidence': 'mitjana',
                         'conditions': [{'snow_type': 'dura', 'context': 'Al matí a les obagues',
                                         'evidence': 'Neu dura al matí a les obagues'}]}
        self.session = Mock()
        self.session.post.return_value.json.return_value = {'status': 'completed', 'output': [
            {'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(self.analysis)}]}]}

    def test_disabled_and_empty_never_call_api(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(analyze_snow(self.data, session=self.session)['status'], 'disabled')
        self.data['qualitat_neu_text'] = ''
        with patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}, clear=True):
            self.assertEqual(analyze_snow(self.data, session=self.session)['status'], 'insufficient_text')
        self.session.post.assert_not_called()

    @patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}, clear=True)
    def test_success_cache_and_source_change(self):
        result = analyze_snow(self.data, session=self.session)
        self.assertEqual(result['status'], 'ok')
        self.assertFalse(self.session.post.call_args.kwargs['json']['store'])
        body = self.session.post.call_args.kwargs['json']
        self.assertEqual(body['model'], 'gpt-6-luna')
        self.assertEqual(body['reasoning'], {'effort': 'low'})
        self.assertEqual(analyze_snow(self.data, result, self.session), result)
        self.assertEqual(self.session.post.call_count, 1)
        self.data['metadata']['data_elaboracio'] = '11/12/2026 16:00'
        analyze_snow(self.data, result, self.session)
        self.assertEqual(self.session.post.call_count, 2)

    def test_hallucinated_evidence_rejected(self):
        self.analysis['conditions'][0]['evidence'] = 'Neu pols excel·lent a tot arreu'
        with self.assertRaises(ValueError):
            validate_analysis(self.analysis, self.data['qualitat_neu_text'])

    @patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}, clear=True)
    def test_refusal_incomplete_and_timeout(self):
        for payload in ({'status': 'incomplete'}, {'status': 'completed', 'output': [
            {'type': 'message', 'content': [{'type': 'refusal', 'refusal': 'No'}]}]}):
            self.session.post.return_value.json.return_value = payload
            self.assertEqual(analyze_snow(self.data, session=self.session)['status'], 'unavailable')
        self.session.post.side_effect = TimeoutError()
        self.assertEqual(analyze_snow(self.data, session=self.session)['status'], 'unavailable')


class PipelineTests(unittest.TestCase):
    def test_coherent_snapshot_and_preservation_on_failure(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'public/data').mkdir(parents=True)
            (root / 'public/data/routes.csv').write_bytes((ROOT / 'public/data/routes.csv').read_bytes())
            snapshot = update(root, fixture('', icons=False), offline=True)
            self.assertGreater(len(snapshot['ratings']), 100)
            self.assertTrue(all(r['rating_perill'] is None and r['rating_final'] is None for r in snapshot['ratings']))
            published = root / 'public/data/latest.json'
            before = published.read_bytes()
            self.assertEqual(json.loads(before), snapshot)
            with self.assertRaises(ValueError):
                update(root, '<h1>Maintenance</h1>', offline=True)
            self.assertEqual(before, published.read_bytes())


if __name__ == '__main__':
    unittest.main()
