"""Snow quality for skiing, read from the bulletin text with fixed rules.

The bulletin is written with a closed catalogue of sentences, so each one can
be recognised without a language model: the result is free, repeatable and
can be corrected sentence by sentence. Checked against the 164 bulletins of
the 2025-26 season. It only orders routes; it never changes the safety level.
"""
import re
import unicodedata

GOOD, IRREGULAR, BAD = 'bona', 'irregular', 'dolenta'

# (quality, reason shown to visitors, pattern on lower-case text without accents)
RULES = [
    (BAD, 'crosta dura o gel', r'crosta dura|crosta de gel|superficie dura'),
    (BAD, 'pluja', r'(?<!una mica de )\bpluja\b'),
    (BAD, 'mantell humit', r'humit de manera generalitzada'),
    (BAD, 'sense regel nocturn', r'refredament nocturn sera[^.]*molt limitat'),
    (IRREGULAR, 'neu treballada pel vent',
     r'varien molt[^.]*per la influencia del vent|neu ventada|plaques de vent|transportara la neu'),
    (IRREGULAR, 'mantell molt variable', r'extremadament variable|molt variable a escala local'),
    (IRREGULAR, 'humidificació', r'humidificacio'),
    (IRREGULAR, 'una mica de pluja', r'una mica de pluja'),
    (IRREGULAR, 'regel feble', r'refredament nocturn sera[^.]*reduit'),
    (IRREGULAR, 'neu recent sobre crosta', r"neu recent reposa a sobre d'una crosta"),
    (GOOD, 'mantell tou', r'mantell de neu es tou'),
    (GOOD, 'neu primavera, millor d’hora',
     r"condicions son primaverals|crosta portant i s'estovara|refredament nocturn sera bo"),
]
FRESH = re.compile(r'\bha(n)? caigut\b[^.]*?(\d+) cm de neu')
FRESH_MIN_CM = 15
FORECAST_SNOW = re.compile(r'\bcaura(n)?\b[^.]*cm de neu')
# A condition counts for a route when it covers at least half of its climb.
MIN_SHARE = 0.5


def _plain(text):
    text = unicodedata.normalize('NFD', text.lower().replace('’', "'"))
    return ''.join(char for char in text if unicodedata.category(char) != 'Mn')


def _scope(sentence):
    scope = {}
    above = re.search(r'per sobre dels (\d{4}) m', sentence)
    below = re.search(r'per sota dels (\d{4}) m', sentence)
    if above:
        scope['min'] = int(above.group(1))
    if below:
        scope['max'] = int(below.group(1))
    upto = re.search(r'fins a cotes (baixes|mitges|altes)', sentence)
    if upto:
        # "Pluja fins a cotes altes" reaches from the valley up to that band.
        ceiling = {'baixes': 2000, 'mitges': 2400}.get(upto.group(1))
        if ceiling:
            scope['max'] = ceiling
    elif not above and not below:
        if re.search(r'prop de les carenes|prop dels cims', sentence):
            scope['min'] = 2600
        elif re.search(r'cotes baixes i mitges|cotes mitges', sentence):
            scope['max'] = 2400
        elif 'cotes baixes' in sentence:
            scope['max'] = 2000
        elif re.search(r'cotes altes|alta muntanya|en altitud', sentence):
            scope['min'] = 2300
    if re.search(r'vessants assolellats|solan', sentence):
        scope['aspect'] = 'S'
    elif re.search(r'vessants obacs|obag', sentence):
        scope['aspect'] = 'N'
    # "vent del nord-oest" is a wind direction, not a sector.
    if re.search(r'\bal nord\b(?!-)', sentence):
        scope['zone'] = 'nord'
    elif re.search(r'\bal sud\b(?!-)', sentence):
        scope['zone'] = 'sud'
    return scope


def read_signals(text):
    """Conditions found in the text: dicts with quality, reason, scope and the literal sentence."""
    signals, previous = [], []
    for sentence in re.split(r'(?<=[.!?])\s+', ' '.join((text or '').split())):
        plain = _plain(sentence)
        if not plain:
            continue
        if plain.startswith('aixo es dona'):
            # "Això es dona per sobre dels 1800 m" narrows the sentence before it.
            for signal in previous:
                signal['scope'].update(_scope(plain))
            continue
        found = []
        fresh = FRESH.search(plain)
        if fresh and int(fresh.group(2)) >= FRESH_MIN_CM:
            found.append((GOOD, 'neu recent'))
        if not FORECAST_SNOW.search(plain):
            found += [(quality, reason) for quality, reason, pattern in RULES if re.search(pattern, plain)]
        previous = [{'quality': quality, 'reason': reason, 'scope': _scope(plain), 'evidence': sentence}
                    for quality, reason in found]
        signals += previous
    return signals


def route_quality(signals, low, high, aspect, zone):
    """(quality or None, reasons) for a climb from `low` to `high` metres."""
    span = max(1.0, high - low)
    share = {GOOD: 0.0, IRREGULAR: 0.0, BAD: 0.0}
    reasons = {GOOD: [], IRREGULAR: [], BAD: []}
    for signal in signals:
        scope = signal['scope']
        if scope.get('aspect', aspect) != aspect or scope.get('zone', zone) != zone:
            continue
        covered = min(high, scope.get('max', 9999)) - max(low, scope.get('min', 0))
        fraction = max(0.0, covered) / span
        share[signal['quality']] = max(share[signal['quality']], fraction)
        if fraction >= MIN_SHARE and signal['reason'] not in reasons[signal['quality']]:
            reasons[signal['quality']].append(signal['reason'])
    if share[BAD] >= MIN_SHARE:
        return BAD, reasons[BAD]
    if share[IRREGULAR] >= MIN_SHARE:
        return IRREGULAR, reasons[IRREGULAR]
    if share[GOOD] >= MIN_SHARE:
        return GOOD, reasons[GOOD]
    return None, []
