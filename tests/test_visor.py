import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import update_visor as visor

# Synthetic data shaped like the public tables; not a copy of AR+I content.
LINE = {'type': 'LineString', 'crs': {'type': 'name'}, 'coordinates': [[1.5000001234, 42.5, 2000.123], [1.5000001240, 42.5, 2000.2], [1.51, 42.51, 2100]]}


def raw_route(code='TST01', **changes):
    route = {
        'code': code, 'name_ca': 'Pic de prova', 'zone': 'Vall de prova', 'grade': 'SIMPLE',
        'description_ca': 'Text', 'departure_ca': 'A', 'arrival_ca': 'B', 'duration': 120,
        'distance': 5000, 'elevation': 600, 'orientation': ['N'], 'circular': False,
        'updated_at': '2023-01-01', 'name_es': 'no es copia',
        'trails': [{'id': 1, 'main': True, 'down': False, 'geometry': LINE}],
    }
    route.update(changes)
    return route


def square(grade='SIMPLE', lon=1.5):
    ring = [[lon, 42.5], [lon + 0.01, 42.5], [lon + 0.01, 42.51], [lon, 42.51], [lon, 42.5]]
    return {'grade': grade, 'geometry': {'type': 'Polygon', 'coordinates': [ring]}}


class VisorCopyTest(unittest.TestCase):
    def test_route_is_reduced_to_catalan_fields_and_rounded(self):
        waypoints = [
            {'id': 1, 'kind': 'DECISION', 'name_ca': 'Inici', 'description_ca': None,
             'geometry': {'type': 'Point', 'coordinates': [1.5, 42.5]}},
            {'id': 2, 'kind': 'ALERT', 'name_ca': None, 'description_ca': 'Pas', 'geometry': None},
        ]
        route = visor.build_route(raw_route(), waypoints)
        self.assertNotIn('name_es', route)
        self.assertEqual(route['name'], 'Pic de prova')
        # The two first points differ by less than the kept precision: one remains.
        self.assertEqual(route['trails'][0]['geometry']['coordinates'], [[1.5, 42.5, 2000.1], [1.51, 42.51, 2100]])
        self.assertNotIn('crs', route['trails'][0]['geometry'])
        self.assertEqual(route['waypoints'][0]['geometry']['coordinates'], [1.5, 42.5])
        self.assertIsNone(route['waypoints'][1]['geometry'])

    def test_route_without_a_drawable_trail_is_refused(self):
        swapped = {'type': 'LineString', 'coordinates': [[42.5, 1.5], [42.51, 1.51]]}
        for changes in (
            {'trails': []},
            {'trails': [{'geometry': swapped}]},
            {'trails': [{'geometry': {'type': 'Point', 'coordinates': [1.5, 42.5]}}]},
            {'code': '../x'},
            {'distance': None},
            {'name_ca': ''},
        ):
            with self.assertRaises(visor.VisorError):
                visor.build_route(raw_route(**changes), [])

    def test_terrain_keeps_grades_and_refuses_unknown_ones(self):
        terrain = visor.build_terrain([square('SIMPLE'), square('COMPLEX', 1.6)])
        self.assertEqual([f['properties']['grade'] for f in terrain['features']], ['SIMPLE', 'COMPLEX'])
        self.assertEqual(terrain['features'][0]['geometry']['coordinates'][0][0], [1.5, 42.5])
        with self.assertRaises(visor.VisorError):
            visor.build_terrain([square('EXTREME')])
        with self.assertRaises(visor.VisorError):
            visor.build_terrain([square('SIMPLE', 5.0)])

    def test_a_shrunken_download_does_not_replace_the_previous_copy(self):
        routes = [visor.build_route(raw_route(f'T{i:03}'), []) for i in range(120)]
        terrain = visor.build_terrain([square()] * 300)
        previous = {'routes': [{}] * 128, 'terrain_polygons': 306}
        visor.check_against_previous(routes, terrain, previous)
        with self.assertRaises(visor.VisorError):
            visor.check_against_previous(routes[:110], terrain, previous)
        with self.assertRaises(visor.VisorError):
            visor.check_against_previous(routes, visor.build_terrain([square()] * 250), previous)
        with self.assertRaises(visor.VisorError):
            visor.check_against_previous(routes[:50], terrain, None)

    def test_copy_is_written_whole_and_replaces_the_old_one(self):
        routes = [visor.build_route(raw_route('NEW01'), [])]
        terrain = visor.build_terrain([square()])
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / 'visor'
            (output / 'routes').mkdir(parents=True)
            (output / 'routes' / 'OLD01.json').write_text('{}')
            visor.write_copy(routes, terrain, output, '2026-11-01T05:00:00+00:00')
            self.assertEqual([p.name for p in (output / 'routes').iterdir()], ['NEW01.json'])
            self.assertTrue((output / 'catalogue.json').exists())
            self.assertTrue((output / 'terrain.json').exists())
            self.assertEqual([p.name for p in Path(folder).iterdir()], ['visor'])


class AltitudeFillTest(unittest.TestCase):
    def route(self):
        line = {'type': 'LineString', 'coordinates': [[1.5, 42.5, 2000.0], [1.51, 42.51, 0], [1.52, 42.52]]}
        return {'code': 'TST01', 'trails': [{'main': True, 'down': False, 'geometry': line}]}

    def test_only_points_without_altitude_take_the_model_altitude(self):
        import fill_altitudes as fill
        cache = {'1.500000,42.500000': 1111.0, '1.510000,42.510000': 2100.5}
        route = self.route()
        self.assertEqual(fill.apply_cache(route, cache), 1)
        points = route['trails'][0]['geometry']['coordinates']
        self.assertEqual(points[0][2], 2000.0)  # AR+I's altitude is kept
        self.assertEqual(points[1], [1.51, 42.51, 2100.5])
        self.assertEqual(len(points[2]), 2)  # unknown to the model too: left as it was
        self.assertEqual(route['dem_altitudes'], 1)
        self.assertEqual(len(fill.missing_points(route)), 1)
        # A second pass counts the same point and changes nothing.
        self.assertEqual(fill.apply_cache(route, cache), 1)
        self.assertEqual(points[1], [1.51, 42.51, 2100.5])

    def test_a_route_with_nothing_to_fill_is_not_marked(self):
        import fill_altitudes as fill
        route = self.route()
        self.assertEqual(fill.apply_cache(route, {}), 0)
        self.assertNotIn('dem_altitudes', route)


if __name__ == '__main__':
    unittest.main()
