"""Run python3 tools/pop.py rtttl3.zip from the site root.
Input: https://picaxe.com/downloads/rtttl3.zip · Mixed Tunes 3.
These are short practice reductions, not full scores. Quantize onsets to
sixteenths, drop leading rests, fit the guitar, then remove duplicate contours.
"""
import re
import hashlib
import json
import sys
import unicodedata
import zipfile
from pathlib import Path
from fractions import Fraction

STRINGS = dict(zip("EADGBe", (40, 45, 50, 55, 59, 64)))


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


GROUPS = {
    'Electronic': "Daft Punk|Prodigy|The Prodigy|Fatboy Slim|Kraftwerk|Gigi D'Agostino|New Order|Faithless|Eiffel 65|Vengaboys|Barthezz|Darude|Scooter|Ian Van Dahl|Brooklyn Bounce|Sash|Moby|Benny Benassi|Da Rude|Chemical Brothers|The Chemical Brothers|Depeche Mode|Robert Miles|Jean Michel Jarre|Safri Duo|Air|Bomfunk MC's|ATB|Paul Van Dyk|LCD Soundsystem|Gorillaz|Alice Deejay|2 Unlimited",
    'Pop': "NSync|Britney Spears|Robbie Williams|Madonna|Shakira|Jennifer Lopez|Pink|Westlife|Abba|Steps|Backstreet Boys|The Corrs|Blue|Atomic Kitten|Christina Aguilera|Celine Dion|Michael Jackson|Aqua|Kylie Minogue|Janet Jackson|Five|Spice Girls|Anastacia|Sugababes|Tarkan|Avril Lavigne|S Club 7|Ricky Martin|Dido|K3|Frans Bauer|Savage Garden|Shania Twain|Nelly Furtado|Enrique Iglesias|Will Young|Daniel Bedingfield|Whitney Houston|Elton John|Busted|Ronan Keating|George Michael|Wham|Gareth Gates|Cher|Take That|A Ha|Duran Duran|Roxette|Phil Collins|Tears For Fears|Pet Shop Boys|Ace Of Base|The Bangles|Cyndi Lauper|Bryan Adams|Tina Turner",
    'Rock': "U2|Survivor|Fleetwood Mac|The Rolling Stones|Pearl Jam|Cream|Kings of Leon|Lenny Kravitz|Nirvana|Green Day|Garbage|Blink 182|Oasis|Foo Fighters|Red Hot Chili Peppers|Bon Jovi|Muse|HIM|Coldplay|Queen|Elvis Presley|No Doubt|Smashing Pumpkins|Stereophonics|Good Charlotte|Sum 41|Aerosmith|Beach Boys|David Bowie|Live|Nickelback|Manic Street Preachers|Placebo|The Offspring|Offspring|Stone Roses|The Beatles|Rolling Stones|The Rolling Stones|Pink Floyd|Radiohead|Led Zeppelin|Dire Straits|Blur|ACDC|Guns N Roses|Deep Purple|The Cure|The Police|Santana|Eagles|Eric Clapton|Jimi Hendrix|White Stripes|The White Stripes|The Doors|ZZ Top|REM|The Cranberries|The Who|Van Halen|The Clash|Rage Against The Machine|Rasmus|The Rasmus",
    'Metal': 'Metallica|Limp Bizkit|Linkin Park|Papa Roach|Korn|Iron Maiden|Rammstein|Within Temptation|Children of Bodom|Evanescence|Slipknot|System Of A Down|Black Sabbath|Ozzy Osbourne|Megadeth|Pantera|Slayer|Nightwish',
    'Hip-hop': '50 Cent|Eminem|Jay Z|Outkast|Black Eyed Peas|The Black Eyed Peas|DMX|Nelly|D12|Brainpower|Busta Rhymes|Missy Elliott|Missy Elliot|2Pac|So Solid Crew|Will Smith|Dr Dre|Snoop Dogg|Coolio|Run DMC|Wu Tang Clan|Nas|Ice Cube|Beastie Boys',
    'Soul & funk': "Usher|Craig David|Destiny's Child|Joss Stone|Alicia Keys|James Brown|Mary J Blige|Stevie Wonder|Ray Charles|Prince|Jamiroquai|R Kelly|Village People|Mariah Carey|Ashanti|Sisqo|Boyz II Men|Kool And The Gang|Bee Gees|Marvin Gaye",
    'Reggae': "Bob Marley|UB40|Shaggy|Sean Paul|Ziggy Marley|Inner Circle",
    'Classical': 'Bach|Mozart|Beethoven|Chopin|Strauss|Vivaldi|Tchaikovsky|Handel|Brahms|Grieg|Verdi|Puccini|Classical|Chopin|Rossini|Schubert|Debussy|Wagner|Ravel|Bizet|Pachelbel',
    'Screen': 'Films And TV|Theme|Bollywood|Musicals|Movie|James Bond|Rocky|Disney|TV|Television|Cartoons|Movies|TV Themes|Film|Star Wars|The Simpsons|Titanic|John Williams|Ennio Morricone|Star Trek',
    'Games': 'Computer Games|Nintendo|Super Mario|Final Fantasy|Zelda|Sonic|Tetris|Super Mario Bros|Pokemon|Pacman',
    'Latin': 'Santana|Gloria Estefan|Ricky Martin|Juanes|Manu Chao|Marc Anthony|Carlos Santana|Enrique Iglesias|Las Ketchup|Shakira|Gipsy Kings|Buena Vista Social Club|Daddy Yankee|Celia Cruz|Ritchie Valens|Los Lobos|Julio Iglesias|Los Del Rio|La Bomba|Chayanne|Thalia|Selena|Luis Miguel',
    'Jazz': 'Louis Armstrong|Dave Brubeck|Miles Davis|John Coltrane|Frank Sinatra|Scott Joplin|Ella Fitzgerald|Nat King Cole|Glenn Miller|Duke Ellington|Benny Goodman|Herbie Hancock|Nina Simone',
    'Seasonal': 'Christmas|Christmas Carols|Sinterklaas',
    'Traditional': 'Traditional|National Anthem|Anthem|Irish|Scottish|Folk',
}


def norm(s):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize("NFKD", s.lower()))


STYLES = {norm(a): k for k,v in GROUPS.items() for a in v.split('|')}
PITCH = dict(zip("cdefgab", [0,2,4,5,7,9,11]))
SKIP = {'unknown','ring','nokia','wavi','indevelopment','misc','miscellaneous','other','ringtones','sms','sounds','soundeffects','ringtone','di'}
FEATURED = {norm(x) for x in 'Around the World|Careless Whisper|Seven Nation Army|Smoke on the Water|Another One Bites the Dust|Billie Jean|Sweet Dreams|Come As You Are|The Final Countdown|Stand By Me|La Bamba|Day Tripper|Money|Iron Man|Satisfaction|Ode To Joy|Pink Panther|Fur Elise|Tetris|Jaws|Happy Birthday|Sunshine Of Your Love|Under Pressure'.split('|')}


def read(text):
    _, fields, music = text.lower().strip().split(':',2)
    settings = {'d':4,'o':5,'b':100}
    settings.update({s:int(v) for s,v in re.findall(r'([dob])\s*=\s*(\d+)',fields)})
    bpm = settings['b']
    if not 30 <= bpm <= 320:
        raise ValueError
    t = Fraction(0)
    notes, cells = [], []
    for token in music.split(','):
        m = re.fullmatch(r'(\d*)([a-gp])(#?)(\.?)([3-8]?)(\.?)',token.strip())
        if not m:
            raise ValueError
        duration,name,sharp,dot,octave,dot2 = m.groups()
        if name == 'p' and not cells:
            continue
        t += Fraction(24 if dot or dot2 else 16, int(duration or settings['d']))
        end = min(round(t),64)
        length = end-len(cells)
        if length>0:
            if name=='p':
                cells.extend('-'*length)
            else:
                pitch = 12*int(octave or settings['o']) + PITCH[name]+bool(sharp)
                notes.append(pitch)
                cells.extend('N'+'.'*(length-1))
        if end>=64:
            break
    if len(cells)<48 or len(notes)<10 or len(set(notes))<4 or max(notes)-min(notes)>22:
        raise ValueError
    if max(abs(x-y) for x,y in zip(notes,notes[1:]))>12:
        raise ValueError
    shift=min((s for s in range(-60,37,12) if min(notes)+s>=40 and max(notes)+s<=76),
              key=lambda s: abs(sum(notes)/len(notes)+s-55))
    fret = fingering([x+shift for x in notes])
    cells.extend('-' * (64-len(cells)))
    tab = ''.join(next(fret) if x=='N' else x for x in cells)
    if not any(x=='N' for x in cells[-16:]):
        raise ValueError
    return tab,tuple(x-notes[0] for x in notes),min(142,max(65,bpm))


def main():
    source = Path(sys.argv[1])
    if hashlib.md5(source.read_bytes()).hexdigest() != '6cd10274c60815b3b67efc107318044b':
        raise ValueError('Expected PICAXE Mixed Tunes 3')
    tunes,seen,shapes = [],set(),set()
    with zipfile.ZipFile(source) as archive:
        for path in sorted(archive.namelist()):
            if ' - ' not in path or not path.endswith('.txt'):
                continue
            artist,title=Path(path).stem.split(' - ',1)
            artist={'Beatles':'The Beatles','Greenday':'Green Day','2 Pac':'2Pac'}.get(artist,artist)
            title = re.sub(r' (?:v(?:er ?)?[1-9](?:\.0)?|[1-9])$', '', title, flags=re.I).strip()
            title = title.replace('&Amp ', '& ')
            key=norm(artist),norm(title)
            if (key[1] in ('unknown','trad','','clocksbestversion') or len(key[0])<2 or key[0] in SKIP or key[1] in FEATURED or key in seen
                    or (artist == 'Clint Eastwood' and title == 'Gorillaz') or len(title)>62 or re.search('[<>]|xxx|porn|moaning',path,re.I)):
                continue
            try:
                tab,shape,bpm=read(archive.read(path).decode('latin1'))
            except (ValueError,ZeroDivisionError):
                continue
            if shape in shapes:
                continue
            shapes.add(shape)
            seen.add(key)
            style = STYLES.get(key[0], 'Electronic' if artist.lower().startswith('dj ') else 'Mixed')
            tunes.append([title,artist,style,bpm,tab])
    print(len(tunes),'excerpts')
    text = ',\n'.join(json.dumps(t,ensure_ascii=False,separators=(',',':')) for t in tunes)
    Path('melody-pop.js').write_text('// Guitar reductions of short excerpts from PICAXE Mixed Tunes 3.\n'
        '// https://picaxe.com/rtttl-ringtones-for-tune-command/ · see tools/pop.py\n'
        'const popTunes = [\n'+text+'\n]\n',encoding='utf-8')


if __name__ == '__main__':
    main()
