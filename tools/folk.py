"""Build the separate, offline folk catalogue. Run from the site root with
python3 tools/folk.py tune_abc_files.zip (Zenodo 10.5281/zenodo.14692025).
Only the simple monophonic subset of ABC is accepted. Skip pickups and
reject ambiguous rhythms, key changes, polyphony and incomplete measures.
"""
import hashlib
import json
import re
import sys
import unicodedata
import zipfile
from fractions import Fraction
from pathlib import Path

SOURCE = "https://doi.org/10.5281/zenodo.14692025"
NOTICE = f"""// Adapted from British Folk Database by Adam Deedman and Mathieu Barthet.
// {SOURCE} · CC BY-NC 4.0 · https://creativecommons.org/licenses/by-nc/4.0/
// Four-bar excerpts, ornaments removed, octave adjusted, standard guitar tuning.
// Fields: title, year, style, meter, tab, source filename, transcription credit.
"""
STRINGS = dict(zip("EADGBe", (40, 45, 50, 55, 59, 64)))
PITCH = dict(zip("CDEFGAB", (60, 62, 64, 65, 67, 69, 71)))
METERS = {"4/4", "2/4", "3/4", "6/8", "9/8", "3/8", "12/8", "6/4", "3/2", "2/2"}
TOKEN = re.compile(r"([=_^]?)([a-gA-Gzx])([,']*)(\d*)(/?)(\d*)([<>]?)")


def signature(key):
    m = re.fullmatch(r"([A-G])([#b]?) *(maj(?:or)?|m(?:in(?:or)?)?|dor(?:ian)?|mix(?:olydian)?)?", key)
    if not m:
        raise ValueError
    letter, accidental, mode = m.groups()
    count = "FCGDAEB".index(letter) - 1 + {"#": 7, "b": -7, "": 0}[accidental]
    count -= {"dor": 2, "mix": 1, "maj": 0, "min": 3, "m": 3, "": 0}[(mode or "")[:3]]
    if abs(count) > 7:
        raise ValueError
    return {n: 1 if count > 0 else -1 for n in ("FCGDAEB" if count > 0 else "BEADGCF")[:abs(count)]}


def measure(bar, key, unit):
    bar = re.sub(r'["“”][^"“”]*["“”]|![^!]*!|\{[^}]*\}', '', bar)
    bar = re.sub(r"[\s.()~\\$]", "", bar)
    events = []
    offset = 0
    adjust = {}
    weight = 1
    while offset < len(bar):
        m = TOKEN.match(bar, offset)
        if not m:
            raise ValueError
        acc, letter, octaves, num, slash, den, broken = m.groups()
        offset = m.end()
        if acc:
            adjust[letter, octaves] = {"_": -1, "=": 0, "^": 1}[acc]
        length = unit * int(num or 1) / int(den or (2 if slash else 1))
        value = length * weight
        if broken:
            value *= Fraction(3 if broken == ">" else 1, 2)
        weight = Fraction(1 if broken == ">" else 3, 2) if broken else 1
        note = None
        if letter not in "zx":
            upper = letter.upper()
            note = PITCH[upper] + adjust.get((letter, octaves), key.get(upper, 0))
            note += 12 * (int(letter.islower()) + octaves.count("'") - octaves.count(","))
        if value.denominator != 1 or value < 1:
            raise ValueError
        events.extend([note] + [None if note is None else "." for _ in range(int(value)-1)])
    if weight != 1:
        raise ValueError
    return events


def fingering(notes):
    # Minimise position changes across the entire phrase, including open strings.
    paths = {(0, 0): (0, [])}
    for note in notes:
        choices = {}
        for i, (name, pitch) in enumerate(STRINGS.items()):
            fret = note - pitch
            if 0 <= fret <= 12:
                def movement(previous):
                    distance = abs(fret-previous) if fret and previous else 0
                    return distance + max(0, distance-3)*2

                cost, seq = min((score + abs(i-j)*1.25 + movement(previous), seq)
                                for (j, previous), (score, seq) in paths.items())
                choices[i, fret] = (cost + .19*fret + max(0, fret-5)*.8, seq+[name+str(fret)])
        paths = choices
    return iter(min(paths.values())[1])


def parse(raw):
    meta = {}
    lines = []
    for line in raw.splitlines():
        line = line.partition("%")[0].strip()
        if re.match(r"^[A-Za-z]:", line):
            if line[0] in "KMVL" and lines:
                break
            meta.setdefault(line[0], line[2:].strip())
        elif "K" in meta and line:
            lines.append(line)
    key = signature(meta["K"])
    meter = {"C": "4/4", "C|": "2/2"}.get(meta["M"], meta["M"])
    if meter not in METERS:
        raise ValueError
    ticks = int(16 * Fraction(meter))
    unit = 16 * Fraction(meta.get("L", "1/8" if ticks >= 12 else "1/16"))
    data = []
    for bar in re.split(r"\|+", "".join(lines)):
        bar = bar.strip(' :\\$[]')
        if not bar:
            continue
        row = measure(bar, key, unit)
        if not data and len(row) < ticks:
            continue
        if len(row) != ticks:
            raise ValueError
        data.extend(row)
        if len(data) == 4*ticks:
            break
    notes = [v for v in data if isinstance(v, int)]
    if len(data) != 4*ticks or len(notes) < 9 or len(set(notes)) < 4 or max(notes)-min(notes)>21:
        raise ValueError
    if max(abs(x-y) for x,y in zip(notes,notes[1:])) > 12:
        raise ValueError
    shift = min((x for x in [-24,-12,0,12] if min(notes)+x>=40 and max(notes)+x<=76),
                key=lambda x: abs(sum(notes)/len(notes)+x-55))
    fingers = fingering([n+shift for n in notes])
    tab = "".join(next(fingers) if isinstance(n,int) else n or "-" for n in data)
    title = re.split(r'\.\s*[A-Z0-9][A-Za-z0-9./-]*\d|\.\s+[A-Z]{2,}|\s+\[',meta['T'])[0].strip(". ")
    title = re.sub(r'^(.+), *(The|A|An)$', r'\2 \1', title)
    if len(title)<3 or len(title)>62 or re.search(r'untitled|unnamed|unknown|no title|\?\?|^\d+$|[<>]',title,re.I):
        raise ValueError
    text = (meta.get('R','')+' '+title).lower()
    style = next((w.title() for w in ['hornpipe','jig','reel','march','waltz','polka','minuet','air','strathspey','quadrille','quickstep','country dance']
                  if re.search(r'\b'+w+r'\b', text)), 'Folk')
    return title, style, meter, tab, meta.get('Z',''), tuple(n-notes[0] for n in notes)


def main():
    source = Path(sys.argv[1])
    if hashlib.md5(source.read_bytes()).hexdigest() != '7c52382f9fe13d1f7bcf0bd2e7eaf359':
        raise ValueError('Expected the BFDB 14692025 archive')
    titles, shapes, entries = set(), set(), []
    with zipfile.ZipFile(source) as archive:
        for path in sorted(archive.namelist()):
            if not re.match(r'^tune_abc_files/\d{4}_.+\.abc$',path):
                continue
            try:
                title, style, meter, tab, credit, shape = parse(archive.read(path).decode())
            except (ValueError, KeyError, ZeroDivisionError):
                continue
            norm = re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD",title.lower()))
            if not norm or norm in titles or shape in shapes:
                continue
            titles.add(norm)
            shapes.add(shape)
            stem = Path(path).stem
            entries.append([title,int(stem[:4]),style,meter,tab,stem,credit])
    entries.sort(key=lambda t: t[0].casefold())
    print(len(entries), 'tunes')
    rows = ',\n'.join(json.dumps(row,ensure_ascii=False,separators=(',',':')) for row in entries)
    Path('melody-folk.js').write_text(NOTICE+'const folkTunes = [\n'+rows+'\n]\n',encoding='utf-8')


if __name__ == '__main__':
    main()
