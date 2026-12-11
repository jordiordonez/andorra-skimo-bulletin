"""Word scales shown to visitors: safety, snow cover, snow quality and stars.

Agreed on 2026-12-11 to replace the 0-5 index, which never reached 5 and was
confused with the 1-5 avalanche danger scale. Mirrored in src/utils/scales.js
for the methodology section: change both together.
"""

NORMAL, EXTRA, NOT_RECOMMENDED = 'normal', 'extra', 'no'

# Terrain (ATES) x bulletin danger level, after Avalanche Canada's Avaluator.
SAFETY = {
    'SIMPLE': {1: NORMAL, 2: NORMAL, 3: NORMAL, 4: EXTRA, 5: NOT_RECOMMENDED},
    'EXIGENT': {1: NORMAL, 2: NORMAL, 3: EXTRA, 4: NOT_RECOMMENDED, 5: NOT_RECOMMENDED},
    'COMPLEX': {1: NORMAL, 2: EXTRA, 3: NOT_RECOMMENDED, 4: NOT_RECOMMENDED, 5: NOT_RECOMMENDED},
}
# A route with slopes facing the orientations flagged by the bulletin is read
# one danger level higher. Last season this applied to 91% of route-days with
# snow, so it shapes the result far more than the name suggests.
EXPOSED_LEVELS = 1

SNOW = {0: 'sense', 1: 'justa', 2: 'justa', 3: 'suficient', 4: 'suficient', 5: 'ben_nevada'}
SNOW_POINTS = {'justa': 0, 'suficient': 1, 'ben_nevada': 2}
SAFETY_POINTS = {NORMAL: 2, EXTRA: 1}
QUALITY_POINTS = {'bona': 1, 'dolenta': -1}
# Good snow must never rank an "extra caution" route above a safer one.
EXTRA_STAR_CAP = 3


def safety_level(terrain, danger, exposed):
    """Word level for a route, or None when the bulletin gives no danger level."""
    if danger is None:
        return None
    table = SAFETY.get(str(terrain).upper(), SAFETY['COMPLEX'])
    return table[min(5, danger + (EXPOSED_LEVELS if exposed else 0))]


def snow_level(index):
    return SNOW[max(0, min(5, int(index)))]


def stars(safety, snow, quality):
    """0 = not recommended or no snow; 5 = normal caution, deep cover, good snow."""
    if safety is None:
        return None
    if safety == NOT_RECOMMENDED or snow == 'sense':
        return 0
    points = SAFETY_POINTS[safety] + SNOW_POINTS[snow] + QUALITY_POINTS.get(quality, 0)
    return max(1, min(EXTRA_STAR_CAP if safety == EXTRA else 5, points))
