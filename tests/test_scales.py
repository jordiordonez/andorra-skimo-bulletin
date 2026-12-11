import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from generate_butlleti_csv import generate_records
from route_scales import safety_level, snow_level, stars
from snow_rules import read_signals, route_quality

DEPTHS = {'altitud_mantell': '1400 m', 'gruix_1500m': '30 cm', 'gruix_2000m': '60 cm', 'gruix_2500m': '90 cm'}


def bulletin(level=2, orientations=('NONE',), text=None, depths=DEPTHS):
    zone = {'nivell_perill': level, 'orientacions': list(orientations)}
    return {
        'zones': {'zona_nord': zone},
        'gruixos_mantell': {'nord': {'N': depths, 'S': depths}},
        'qualitat_neu_text': text,
    }


def routes(terrain='SIMPLE', orientation='N', start=1600, end=2600):
    return pd.DataFrame([{'route_index_global': 7, 'zona_meteo': 'zona_nord', 'orientation': orientation,
                          'start_altitude': start, 'end_altitude': end, 'terreny': terrain}])


class SafetyTests(unittest.TestCase):
    def test_agreed_table_without_exposed_slopes(self):
        expected = {
            'SIMPLE': ['normal', 'normal', 'normal', 'extra', 'no'],
            'EXIGENT': ['normal', 'normal', 'extra', 'no', 'no'],
            'COMPLEX': ['normal', 'extra', 'no', 'no', 'no'],
        }
        for terrain, row in expected.items():
            self.assertEqual([safety_level(terrain, level, False) for level in range(1, 6)], row, terrain)

    def test_exposed_slopes_read_one_danger_level_higher(self):
        expected = {
            'SIMPLE': ['normal', 'normal', 'extra', 'no', 'no'],
            'EXIGENT': ['normal', 'extra', 'no', 'no', 'no'],
            'COMPLEX': ['extra', 'no', 'no', 'no', 'no'],
        }
        for terrain, row in expected.items():
            self.assertEqual([safety_level(terrain, level, True) for level in range(1, 6)], row, terrain)

    def test_unknown_danger_is_not_a_level(self):
        self.assertIsNone(safety_level('SIMPLE', None, False))
        self.assertIsNone(stars(None, 'ben_nevada', 'bona'))


class StarTests(unittest.TestCase):
    def test_snow_words(self):
        self.assertEqual([snow_level(i) for i in range(6)],
                         ['sense', 'justa', 'justa', 'suficient', 'suficient', 'ben_nevada'])

    def test_zero_and_five_are_reachable_and_mean_what_was_agreed(self):
        self.assertEqual(stars('no', 'ben_nevada', 'bona'), 0)
        self.assertEqual(stars('normal', 'sense', 'bona'), 0)
        self.assertEqual(stars('normal', 'ben_nevada', 'bona'), 5)
        self.assertEqual(stars('normal', 'ben_nevada', None), 4)
        self.assertEqual(stars('normal', 'ben_nevada', 'dolenta'), 3)
        self.assertEqual(stars('normal', 'justa', 'dolenta'), 1)

    def test_good_snow_never_lifts_extra_caution_above_three(self):
        self.assertEqual(stars('extra', 'ben_nevada', 'bona'), 3)
        self.assertEqual(stars('extra', 'ben_nevada', None), 3)
        self.assertEqual(stars('extra', 'suficient', None), 2)
        self.assertEqual(stars('extra', 'justa', 'dolenta'), 1)


class SnowRuleTests(unittest.TestCase):
    def quality(self, text, low=1600, high=2600, aspect='N', zone='nord'):
        return route_quality(read_signals(text), low, high, aspect, zone)

    def test_catalogue_sentences(self):
        self.assertEqual(self.quality('Les condicions són primaverals. El refredament nocturn serà bo.')[0], 'bona')
        self.assertEqual(self.quality('En alguns sectors han caigut fins a 30 cm de neu.'),
                         ('bona', ['neu recent']))
        self.assertEqual(self.quality('A causa de la crosta dura hi ha el perill de relliscar.')[0], 'dolenta')
        self.assertEqual(self.quality('El mantell de neu és humit de manera generalitzada.')[0], 'dolenta')
        self.assertEqual(self.quality('Els gruixos de neu varien molt per la influència del vent.')[0], 'irregular')
        self.assertEqual(self.quality('Evitar les zones amb esquerdes de lliscament basal.'), (None, []))
        self.assertEqual(self.quality(None), (None, []))

    def test_forecast_and_small_snowfalls_are_not_fresh_snow(self):
        self.assertIsNone(self.quality('El dimecres cauran 30 cm de neu.')[0])
        self.assertIsNone(self.quality('Han caigut 5 cm de neu.')[0])

    def test_light_rain_and_wind_directions(self):
        self.assertEqual(self.quality('Caurà una mica de pluja en una zona àmplia.')[0], 'irregular')
        self.assertEqual(self.quality('Caurà pluja fins a cotes altes.')[0], 'dolenta')
        signal = read_signals('El vent del nord-oest transportarà la neu recent.')[0]
        self.assertNotIn('zone', signal['scope'])

    def test_altitude_scope_needs_half_of_the_climb(self):
        text = 'Els gruixos de neu varien molt per sobre dels 2500 m aproximadament per la influència del vent.'
        self.assertIsNone(self.quality(text, 1600, 2600)[0])
        self.assertEqual(self.quality(text, 2400, 2900)[0], 'irregular')
        ridge = 'Prop de les carenes els gruixos de neu varien molt per la influència del vent.'
        self.assertIsNone(self.quality(ridge, 1600, 2700)[0])

    def test_following_sentence_narrows_the_previous_one(self):
        text = 'El mantell de neu és tou, amb gebre de superfície. Això es dona per sobre dels 1800 m aproximadament.'
        self.assertEqual(self.quality(text, 1900, 2600)[0], 'bona')
        self.assertIsNone(self.quality(text, 1400, 1900)[0])

    def test_aspect_and_sector_scope(self):
        sunny = 'La radiació solar causarà una progressiva humidificació del mantell de neu als vessants assolellats.'
        self.assertEqual(self.quality(sunny, aspect='S')[0], 'irregular')
        self.assertIsNone(self.quality(sunny, aspect='N')[0])
        north = 'Sobretot al nord diumenge han caigut 30 cm de neu.'
        self.assertEqual(self.quality(north, zone='nord')[0], 'bona')
        self.assertIsNone(self.quality(north, zone='sud')[0])

    def test_worst_condition_wins_and_evidence_is_literal(self):
        text = 'Les condicions són primaverals. A causa de la crosta de gel hi ha el perill de relliscar.'
        self.assertEqual(self.quality(text)[0], 'dolenta')
        for signal in read_signals(text):
            self.assertIn(signal['evidence'], text)


class RecordTests(unittest.TestCase):
    def test_record_carries_word_scales(self):
        record = generate_records(bulletin(2, text='Les condicions són primaverals.'), routes())[0]
        self.assertEqual((record['seguretat'], record['neu'], record['qualitat'], record['estrelles']),
                         ('normal', 'ben_nevada', 'bona', 5))
        self.assertEqual(record['perill_grau'], 2)

    def test_exposed_route_changes_level(self):
        plain = generate_records(bulletin(3), routes('SIMPLE', 'N'))[0]
        exposed = generate_records(bulletin(3, ('N+NE',)), routes('SIMPLE', 'N'))[0]
        self.assertEqual((plain['seguretat'], exposed['seguretat']), ('normal', 'extra'))
        self.assertEqual(generate_records(bulletin(2, ('ALL_DIRECTIONS',)), routes('COMPLEX', 'S'))[0]['estrelles'], 0)

    def test_missing_danger_gives_no_words_at_all(self):
        record = generate_records(bulletin(None, text='Les condicions són primaverals.'), routes())[0]
        for field in ('seguretat', 'neu', 'qualitat', 'estrelles', 'perill_grau'):
            self.assertIsNone(record[field], field)

    def test_no_snow_is_zero_stars(self):
        bare = {**DEPTHS, 'altitud_mantell': '2000 m'}
        record = generate_records(bulletin(1, depths=bare), routes(start=1600))[0]
        self.assertEqual((record['neu'], record['estrelles']), ('sense', 0))


if __name__ == '__main__':
    unittest.main()
