// The learning path: 24 short lessons for someone who already plays a little.
// steps: three stages of one exercise; each configures the player.
// see: what to draw. videos: URLs that also appear in data.js.
(root => {
'use strict';
const yt = id => 'https://www.youtube.com/watch?v=' + id;
const UNITS = [
  { id: 'time', name: 'Steady hands', color: 'sun', goal: 'Play in time without thinking about your strumming hand.' },
  { id: 'neck', name: 'The neck', color: 'blue', goal: 'Find any chord in two or three places.' },
  { id: 'harmony', name: 'Why chords work', color: 'teal', goal: 'Hear where a progression is going, and choose where yours goes.' },
  { id: 'lead', name: 'Say something', color: 'pink', goal: 'Play short solos that sound like phrases.' },
  { id: 'groove', name: 'Groove', color: 'coral', goal: 'Lock in with bass and drums: reggae, funk and heavy riffs.' },
  { id: 'write', name: 'Finish songs', color: 'violet', goal: 'Take an idea all the way to verse, chorus and bridge.' }
];
const LESSONS = [
  // ---------- Steady hands ----------
  { id: 'motor', unit: 'time', title: 'The hand that never stops', min: 8,
    why: 'Most rhythm problems come from a strumming hand that stops and restarts.',
    idea: 'Your hand swings down on every beat and up on every “&”, always. A strumming pattern is only a choice of <b>which swings touch the strings</b>. When you skip a stroke, the hand still moves: it just misses.',
    see: { pattern: 'D.DU.UDU' },
    steps: [
      { do: 'Mute the strings with your left hand. Swing down-up non-stop and hit only the arrows. Say “one, two and, and four and” out loud.', style: 'click', bars: '', bpm: 66, sub: 2 },
      { do: 'Now hold G. Same hand, real chord. Four rounds without stopping.', style: 'pop', bars: 'G G', bpm: 70, parts: { chords: false, bass: false } },
      { do: 'Change to C every bar. If the change is late, keep strumming the open strings: the hand never waits.', style: 'pop', bars: 'G C', bpm: 72, parts: { chords: false } }
    ], target: 100,
    check: { q: 'You miss a chord change. What should the strumming hand do?', options: ['Stop until the chord is ready', 'Keep swinging and catch the chord on the next beat', 'Play the change slower'], answer: 1, why: 'The listener forgives a wrong chord for half a beat. A hole in the rhythm is what they notice.' },
    use: 'Take a song you already play and try it with only this pattern.', videos: [yt('hCLp1g8KilA')] },
  { id: 'changes', unit: 'time', title: 'Changes that land on time', min: 8,
    why: 'Fast changes come from moving less, not from moving faster.',
    idea: 'Many chord pairs share a finger. Hold Em with index and middle finger. From <b>Em to C</b>, the middle finger on the 4th string, fret 2 stays down. From <b>C to Am</b>, two fingers stay and only one moves. Find the finger that stays before you play: that finger is your anchor.',
    see: { chords: ['Em', 'C', 'Am', 'G'] },
    steps: [
      { do: 'No strumming. Change Em → C on every click, watching the anchor finger. Lift the others only a few millimetres.', style: 'click', bars: '', bpm: 60 },
      { do: 'One strum per chord, on beat 1. Leave the chord early, on beat 4, so that you arrive on time.', style: 'half', bars: 'Em C', bpm: 66, parts: { chords: false } },
      { do: 'All four chords with the band. Strum any pattern you like.', style: 'pop', bars: 'Em C Am G', bpm: 72, parts: { chords: false } }
    ], target: 104,
    check: { q: 'Going from C to Am, how many fingers have to move?', options: ['One', 'Two', 'All three'], answer: 0, why: 'C and Am share the notes C and E. Only the ring finger moves, from the 5th string (fret 3) to the 3rd string (fret 2).' },
    use: 'Pick the slowest change in a song of yours. Find its anchor finger, or the shortest route if there is none.', videos: [yt('jqs-M67fw7I'), yt('xSFHgeJUuIs')] },
  { id: 'backbeat', unit: 'time', title: 'Make the click do less', min: 7,
    why: 'If the metronome gives you every beat, it is keeping time for you.',
    idea: 'Move the click to <b>beats 2 and 4</b>, where the snare lives. Now you have to supply 1 and 3 yourself. It feels wobbly for a minute, then your timing starts to come from inside.',
    see: { pattern: '....X.......X...' , patternLabel: 'Where the click sounds' },
    steps: [
      { do: 'Count “1 2 3 4” out loud and clap on the click. It must fall on 2 and 4.', style: 'click', bars: '', bpm: 70, clickOn: [1, 3] },
      { do: 'Strum Am in quarter notes. The click should disappear behind strokes 2 and 4 when you are exactly together.', style: 'click', bars: '', bpm: 76, clickOn: [1, 3] },
      { do: 'The click now drops out for one bar in every four. Keep going and check where you land.', style: 'click', bars: '', bpm: 80, clickOn: [1, 3], gap: [3, 1] }
    ], target: 110,
    check: { q: 'After the silent bar the click comes back before your stroke. What happened?', options: ['You sped up', 'You slowed down', 'Nothing, that is normal'], answer: 1, why: 'The click arrived first, so you were late: you slowed down in the gap. Knowing which way you drift is half the cure.' },
    use: 'Play the verse of one of your songs with the click on 2 and 4 only.', videos: [yt('hCLp1g8KilA')] },
  { id: 'ghosts', unit: 'time', title: 'Mutes and ghost strokes', min: 8,
    why: 'The scratch between chords is what makes a rhythm part feel alive.',
    idea: 'Release the pressure of your fretting hand <b>without leaving the strings</b>: the chord turns into a dry “chk”. Mix chords and mutes in a steady 16th-note swing, and the right hand becomes a drummer.',
    see: { pattern: 'D.xUx.xUD.xUx.xU' },
    steps: [
      { do: 'Only mutes: sixteen even “chk” per bar, small wrist movement.', style: 'click', bars: '', bpm: 56, sub: 4 },
      { do: 'Add Em7 on each beat and mute the rest. Squeeze and release.', style: 'half', bars: 'Em7 Em7', bpm: 62, parts: { chords: false } },
      { do: 'The full pattern over two chords. Keep it quiet: the band has the volume.', style: 'funk', bars: 'Em7 A7', bpm: 74, parts: { chords: false } }
    ], target: 96,
    check: { q: 'A mute rings instead of going “chk”. What is the usual cause?', options: ['Picking too softly', 'Only one finger is touching the strings', 'The amp'], answer: 1, why: 'One finger alone can ring as a harmonic. Lay the other fingers across the strings as well.' },
    use: 'Add two mutes to a strum you already use and record both versions.', videos: [yt('Bt8GqIUJf1k'), yt('uOvXjhtJArk')] },

  // ---------- The neck ----------
  { id: 'roots', unit: 'neck', title: 'Two strings, every root', min: 7,
    why: 'Learn the notes on the 5th and 6th strings and every barre chord has a name.',
    idea: 'You don’t need the whole neck yet. The two thickest strings hold the root of almost every chord shape. Start with the natural notes. Remember the two places with no gap: <b>E–F</b> and <b>B–C</b> are one fret apart; the rest are two.',
    see: { neck: { marks: 'naturals', strings: [0, 1], from: 0, to: 12 } },
    steps: [
      { do: 'Say each note as you play it up the 6th string: E F G A B C D E. Then back down.', style: 'click', bars: '', bpm: 50 },
      { do: 'The band plays C, F, G, A minor. Play just the root on the 6th or 5th string, one per bar.', style: 'ballad', bars: 'C F G Am', bpm: 60 },
      { do: 'Same roots, but find each one on the other string. Two positions per chord.', style: 'pop', bars: 'C F G Am', bpm: 70 }
    ], target: 90,
    check: { q: 'Which note is at fret 7 of the 5th string?', options: ['D', 'E', 'F'], answer: 1, why: 'Open A, B at 2, C at 3, D at 5, E at 7. It is the same pitch as fret 12 of the low E string.' },
    use: 'Name the root of every chord in one song, on the 5th or 6th string.', videos: [], link: ['games.html#neck', 'Play the fretboard game'] },
  { id: 'barres', unit: 'neck', title: 'Two shapes, every chord', min: 9,
    why: 'An open E and an open A, slid up the neck, give you all twelve keys.',
    idea: 'A barre chord is an open chord with your index finger acting as the nut. With the root on the 6th string at fret X, <b>IV is at the same fret on the 5th string</b> and <b>V is two frets above that</b>. One hand position, a whole song.',
    see: { chords: ['A', 'D', 'E'], near: 5 },
    steps: [
      { do: 'Index finger only: barre fret 5 and pick each string. Roll the finger slightly onto its side until all six sound.', style: 'click', bars: '', bpm: 50 },
      { do: 'Two bars on A (E shape), two on D (A shape), both at fret 5. Relax the hand between strums.', style: 'half', bars: 'A A D D', bpm: 66, parts: { chords: false } },
      { do: 'I–IV–V in A: frets 5, 5 and 7. Then move everything up two frets: you are in B.', style: 'pop', bars: 'A D E D', bpm: 76, parts: { chords: false } }
    ], target: 104,
    check: { q: 'You play G with the E shape at fret 3. Where is D, its V chord?', options: ['A shape, fret 3', 'A shape, fret 5', 'E shape, fret 5'], answer: 1, why: 'IV (C) is the A shape at the same fret, 3. V (D) is two frets higher, fret 5.' },
    use: 'Play a song you know with open chords using only these two shapes.', videos: [yt('qPJKtFi2PmQ'), yt('EMerE4R8gW8')] },
  { id: 'triads', unit: 'neck', title: 'Small chords, big sound', min: 8,
    why: 'Three notes on the thin strings cut through a mix better than six.',
    idea: 'A major or minor chord is only three notes: root, third and fifth. Play them on <b>strings 1 to 3</b> and leave the low end to the bass. This is the sound of reggae, funk, soul and most layered guitar parts.',
    see: { triads: ['C', 'F', 'G', 'Am'], near: 5 },
    steps: [
      { do: 'Pick each triad one note at a time. The light dot is the root: say its name.', style: 'click', bars: '', bpm: 56 },
      { do: 'Change every bar, one soft strum. Watch how few frets you travel.', style: 'ballad', bars: 'C F G C', bpm: 66, parts: { chords: false } },
      { do: 'Short strums on 2 and 4 over the full band.', style: 'pop', bars: 'C Am F G', bpm: 84, parts: { chords: false } }
    ], target: 110,
    check: { q: 'Which note turns C major into C minor?', options: ['The root', 'The third', 'The fifth'], answer: 1, why: 'E drops to E♭. The third decides whether a chord sounds major or minor.' },
    use: 'Record a strummed part, then add triads on top as a second guitar.', videos: [yt('Bnztu5DFaQY'), yt('c5-rukDUHA8')] },
  { id: 'inversions', unit: 'neck', title: 'One chord, three places', min: 8,
    why: 'Knowing three positions of each triad means the next chord is always close by.',
    idea: 'C–E–G can have any of its notes at the bottom. That gives <b>three grips along the neck</b> for one chord. When a progression changes, don’t jump: use the grip nearest to where your hand already is.',
    see: { triadPositions: 'C', nears: [1, 5, 9] },
    steps: [
      { do: 'Climb C through its three grips, then come back down. Two beats each.', style: 'click', bars: '', bpm: 60 },
      { do: 'C for two bars, F for two bars. Visit two grips of each.', style: 'half', bars: 'C C F F', bpm: 70, parts: { chords: false } },
      { do: 'Whole loop. Rule: never move more than two frets between chords.', style: 'pop', bars: 'C F Am G', bpm: 78, parts: { chords: false } }
    ], target: 100,
    check: { q: 'A C chord with E as its lowest note is written…', options: ['E/C', 'C/E', 'Em'], answer: 1, why: 'Chord first, bass note after the slash.' },
    use: 'Play the chorus of a song once low and once high. Use the high one the second time around.', videos: [yt('Bnztu5DFaQY')], link: ['theory.html#inversions', 'More on inversions'] },

  // ---------- Harmony ----------
  { id: 'numbers', unit: 'harmony', title: 'Numbers, not names', min: 8,
    why: 'C–G–Am–F and G–D–Em–C are the same song in two keys. Numbers show it.',
    idea: 'Number the seven notes of the key and build a chord on each. In any major key <b>I, IV and V are major</b>, <b>ii, iii and vi are minor</b>. Learn progressions as numbers and you can play them in every key.',
    see: { key: { tonic: 'G', mode: 'major' } },
    steps: [
      { do: 'I–V–vi–IV in G. Say the number, not the name, on each change.', style: 'pop', bars: 'G D Em C', bpm: 80, parts: { chords: false } },
      { do: 'Same numbers in C. Say them again.', style: 'pop', bars: 'C G Am F', bpm: 80, parts: { chords: false } },
      { do: 'Now in A, without looking it up: A, E, F♯m, D.', style: 'pop', bars: 'A E F#m D', bpm: 80, parts: { chords: false } }
    ], target: 104,
    check: { q: 'What is the vi chord in the key of D?', options: ['Bm', 'B', 'Gm'], answer: 0, why: 'D E F♯ G A B: the sixth note is B, and vi is always minor in a major key.' },
    use: 'Write the numbers of one of your songs. Then play it two frets higher.', videos: [], link: ['guitar.html#keys', 'See all twelve keys'] },
  { id: 'jobs', unit: 'harmony', title: 'Home, away, pull', min: 8,
    why: 'Chords have jobs. Once you hear the jobs, choosing the next chord gets easy.',
    idea: '<b>Home</b> (I) rests. <b>Away</b> (IV, ii) opens the door. <b>Pull</b> (V) wants to go back. Most progressions are a walk: leave, travel, build tension, return. The colours in this site always mean the same three jobs.',
    see: { jobs: ['C', 'F', 'G7', 'C'], key: { tonic: 'C', mode: 'major' } },
    steps: [
      { do: 'Listen first. Then play along and feel where it relaxes: the C.', style: 'ballad', bars: 'C F G7 C', bpm: 70 },
      { do: 'This one never goes home: it ends on G. Notice how it wants to restart.', style: 'pop', bars: 'C Am F G', bpm: 80, parts: { chords: false } },
      { do: 'Swap the F for Dm. Same job, softer colour.', style: 'pop', bars: 'C Am Dm G', bpm: 80, parts: { chords: false } }
    ], target: 100,
    check: { q: 'You want a verse to feel unfinished so the chorus feels like an arrival. End it on…', options: ['I', 'V', 'vi'], answer: 1, why: 'V leaves the question open. The chorus answers it by starting on I.' },
    use: 'Find the chord where your song breathes out. That is home. Mark it.', videos: [], link: ['games.html#ear', 'Train your ear for I, IV, V and vi'] },
  { id: 'minor', unit: 'harmony', title: 'Minor keys and the borrowed B7', min: 9,
    why: 'One changed note gives a minor song a real way home.',
    idea: 'In E minor the natural fifth chord is <b>Bm</b>, and it barely pulls. Raise one note, D to <b>D♯</b>, and it becomes <b>B7</b>. That D♯ sits one fret below E and leans hard into it.',
    see: { chords: ['Em', 'Am', 'Bm', 'B7'] },
    steps: [
      { do: 'With Bm: play it and listen to how gentle the return is.', style: 'ballad', bars: 'Em Am Bm Em', bpm: 72, parts: { chords: false } },
      { do: 'With B7: same loop, one note different. Hear the pull.', style: 'ballad', bars: 'Em Am B7 Em', bpm: 72, parts: { chords: false } },
      { do: 'With the band. Find the D♯ inside your B7 (4th string, fret 1) and make it speak.', style: 'half', bars: 'Em C Am B7', bpm: 78, parts: { chords: false } }
    ], target: 96,
    check: { q: 'Your song is in A minor. Which chord pulls hardest back to Am?', options: ['Em', 'E7', 'G'], answer: 1, why: 'E7 contains G♯, one fret below A.' },
    use: 'In a minor song of yours, change the last chord before the chorus to the dominant 7th.', videos: [], link: ['theory.html#minor', 'Writing in minor'] },
  { id: 'borrowed', unit: 'harmony', title: 'One chord from outside', min: 8,
    why: 'A single unexpected chord can be the moment people remember.',
    idea: 'You can borrow chords from the minor version of your key. In C major the favourites are <b>Fm</b> (tender), <b>B♭</b> (rock swagger) and <b>A♭</b> (cinematic). Use one, once, and return to normal: the surprise needs normal around it.',
    see: { chords: ['Fm', 'Bb', 'Ab'] },
    steps: [
      { do: 'F to Fm: hear A slide to A♭ and on to G in the C chord.', style: 'ballad', bars: 'C F Fm C', bpm: 70, parts: { chords: false } },
      { do: 'B♭ for swagger.', style: 'bigbeat', bars: 'C Bb F C', bpm: 96, parts: { chords: false } },
      { do: 'A♭ and B♭ climbing home: the “victory” ending.', style: 'half', bars: 'C F Ab Bb', bpm: 84, parts: { chords: false } }
    ], target: 104,
    check: { q: 'Which note makes Fm sound foreign in C major?', options: ['F', 'A♭', 'C'], answer: 1, why: 'F and C belong to the key. A♭ comes from C minor.' },
    use: 'Put one borrowed chord in the last line of a chorus, only the final time.', videos: [], link: ['bridge.html', 'Hear borrowed chords in a bridge'] },

  // ---------- Lead ----------
  { id: 'question', unit: 'lead', title: 'Question and answer', min: 8,
    why: 'Solos sound random when they have no sentences.',
    idea: 'Play a short phrase and <b>stop</b>. Then answer it: same rhythm, different ending. Two bars of question, two of answer. The silence between them is part of the solo.',
    see: { neck: { scale: 'minorPent', tonic: 'A', range: [5, 8], from: 4, to: 9 } },
    steps: [
      { do: 'Learn the box: up and down, one note per click.', style: 'click', bars: '', bpm: 66 },
      { do: 'Use only the three highest strings. One bar playing, one bar silent.', style: 'half', bars: 'Am Am F G', bpm: 72 },
      { do: 'Question (bars 1–2), answer (bars 3–4). End the answer on A.', style: 'pop', bars: 'Am F C G', bpm: 80 }
    ], target: 100,
    check: { q: 'What makes an answer sound like it belongs to the question?', options: ['It is faster', 'It repeats the rhythm', 'It uses more notes'], answer: 1, why: 'Rhythm is what the ear recognises first. Keep it and you can change the notes freely.' },
    use: 'Hum an answer to the last line of your verse. Then find it on the guitar.', videos: [yt('zeX69zklfGI'), yt('X9rYOhX77mA')] },
  { id: 'three', unit: 'lead', title: 'Three notes and a bend', min: 8,
    why: 'Limits force you to use rhythm, touch and space.',
    idea: 'Stay on three notes: <b>A, C and D</b>. Vary when you play them, how hard and how long. Then add one bend: D at fret 7 of the 3rd string, pushed up a whole step until it matches <b>E</b>, the 2nd string at fret 5.',
    see: { neck: { notes: [[3, 7, 'D'], [3, 5, 'C'], [2, 7, 'A'], [4, 5, 'E']], tonic: 'A', from: 4, to: 9 } },
    steps: [
      { do: 'Play the E (2nd string, fret 5). Then bend the D up to meet it. Check it again and again.', style: 'click', bars: '', bpm: 60 },
      { do: 'Three notes, no bend. Make four bars interesting with rhythm alone.', style: 'half', bars: 'Am Am Dm Am', bpm: 72 },
      { do: 'Add the bend once every four bars. Not more.', style: 'half', bars: 'Am Dm F E7', bpm: 76 }
    ], target: 92,
    check: { q: 'How do you know a bend is in tune?', options: ['By how far the string moves', 'By comparing it with the target note', 'By vibrato'], answer: 1, why: 'Play the target first, hold it in your head, and bend until you match it.' },
    use: 'Write a three-note hook for the gap after your vocal line.', videos: [yt('ldpt85xthq4')] },
  { id: 'targets', unit: 'lead', title: 'Land on the chord', min: 9,
    why: 'The same lick sounds wise or lost depending on its last note.',
    idea: 'When the chord changes, land on a note that is <b>inside the new chord</b>. The third is the most expressive: C over Am, A over F, E over C, B over G. Everything between landings can be loose.',
    see: { neck: { live: true, scale: 'minor', tonic: 'A', range: [4, 8], from: 4, to: 9 } },
    steps: [
      { do: 'One note per bar: the third of each chord. The neck lights up the chord tones as the band moves.', style: 'ballad', bars: 'Am F C G', bpm: 66 },
      { do: 'Two notes per bar: walk into the third from a step above or below.', style: 'half', bars: 'Am F C G', bpm: 72 },
      { do: 'Improvise, but be on a chord tone every time the chord changes.', style: 'pop', bars: 'Am F C G', bpm: 80 }
    ], target: 100,
    check: { q: 'The band moves to G. Which note says “G major” most clearly?', options: ['D', 'B', 'A'], answer: 1, why: 'B is the third. D also belongs to the chord but could be D or Dm too; A is a passing colour.' },
    use: 'Open the Jam room with the chords of your song and only play thirds for one minute.', videos: [yt('0-fh2zSu1NA'), yt('wXZGcgYysNs')], link: ['jam.html', 'Open the Jam room'] },
  { id: 'escape', unit: 'lead', title: 'Out of the box', min: 8,
    why: 'Connecting two positions doubles your range and breaks finger habits.',
    idea: 'Position 2 starts where position 1 ends. The easiest door is the 3rd string: slide from <b>fret 7 to fret 9</b> (D to E) and you are in the new box. Learn one door well before you look for others.',
    see: { neck: { scale: 'minorPent', tonic: 'A', range: [5, 10], from: 4, to: 11 } },
    steps: [
      { do: 'Slide 7 → 9 and back on the 3rd string, in time. Keep the pressure on.', style: 'click', bars: '', bpm: 60 },
      { do: 'Start each phrase low in box 1 and finish it in box 2.', style: 'half', bars: 'Am G F G', bpm: 74 },
      { do: 'Now the other way: start high, slide down, land on A.', style: 'bigbeat', bars: 'Am C D F', bpm: 92 }
    ], target: 110,
    check: { q: 'The minor pentatonic of A has the same notes as the major pentatonic of…', options: ['C', 'E', 'D'], answer: 0, why: 'A minor and C major are relatives. Same shapes, different home.' },
    use: 'Take a lick you always play and finish it in the next position.', videos: [yt('p67aKcImo18'), yt('W_1f9bk9XuM')] },

  // ---------- Groove ----------
  { id: 'skank', unit: 'groove', title: 'The skank', min: 8,
    why: 'Reggae guitar is about when the chord stops.',
    idea: 'Play a short chord on every <b>“&”</b> and nothing on the beat. Strum the three or four thin strings and release at once. The low strings stay silent: that space belongs to the bass.',
    see: { triads: ['Am', 'Dm', 'Em'], near: 6, pattern: '..S...S...S...S.' },
    steps: [
      { do: 'Tap your foot on the click and say “&” between clicks. Mute the strings and strum only on “&”.', style: 'click', bars: '', bpm: 66 },
      { do: 'Am with the band. Listen to the bass, not to yourself.', style: 'onedrop', bars: 'Am Am', bpm: 72, parts: { chords: false } },
      { do: 'Two chords. Keep every stab the same length.', style: 'onedrop', bars: 'Am Dm Am Em', bpm: 76, parts: { chords: false } }
    ], target: 84,
    check: { q: 'Your skank sounds heavy and blurry. First fix?', options: ['More treble on the amp', 'Release the pressure sooner', 'Strum harder'], answer: 1, why: 'Length is the main ingredient. Tone comes after.' },
    use: 'Play a song of yours as reggae: same chords, only offbeats.', videos: [], link: ['reggae.html#atlas', 'Twelve riddims to try'] },
  { id: 'onedrop', unit: 'groove', title: 'Drop the one', min: 8,
    why: 'Three drum patterns turn the same two chords into three different songs.',
    idea: 'In a <b>one drop</b>, beat 1 is empty and kick and rim land together on 3. <b>Rockers</b> adds a kick on 1. <b>Steppers</b> puts it on all four. Your part barely changes; what changes is where you feel the floor.',
    see: { triads: ['Am', 'G'], near: 6 },
    steps: [
      { do: 'One drop. Sing “three” with the kick while you skank.', style: 'onedrop', bars: 'Am Am G G', bpm: 74, parts: { chords: false } },
      { do: 'Rockers. Same part. Feel the push on 1.', style: 'rockers', bars: 'Am Am G G', bpm: 80, parts: { chords: false } },
      { do: 'Steppers. Play fewer stabs: only the “&” of 2 and of 4.', style: 'steppers', bars: 'Am Am G G', bpm: 120, parts: { chords: false } }
    ], target: 84,
    check: { q: 'What happens on beat 1 of a one drop?', options: ['Kick', 'Snare', 'Almost nothing'], answer: 2, why: 'That missing hit is the “drop”. The weight arrives on 3.' },
    use: 'Try one of your loops over each of the three. Keep the one that surprises you.', videos: [], link: ['reggae.html#dub', 'Turn it into a dub'] },
  { id: 'funk', unit: 'groove', title: 'Funk: less chord, more clock', min: 9,
    why: 'Funk guitar is a hi-hat with harmony.',
    idea: 'The hand plays constant 16ths, very small. Most are mutes. Only two or three per bar open into a chord. <b>E9</b> at fret 7 is the classic grip: fretted on five strings, but strum only the thin ones.',
    see: { chords: ['E9', 'A9'], near: 6, pattern: 'S.x...S.xxS.x...' },
    steps: [
      { do: 'Mutes only, 16ths, for two minutes. Stay loose.', style: 'click', bars: '', bpm: 64, sub: 4 },
      { do: 'Open the chord on beat 1 only. Everything else stays muted.', style: 'funk', bars: 'E9 E9', bpm: 80, parts: { chords: false } },
      { do: 'Add a second stab wherever the snare is not. Then leave it there.', style: 'funk', bars: 'E9 E9 A9 E9', bpm: 90, parts: { chords: false } }
    ], target: 108,
    check: { q: 'The groove feels rushed. What do you change first?', options: ['Play fewer open chords', 'Turn up', 'Grip the pick harder'], answer: 0, why: 'Fewer events make it easier to place each one. Tension in the hand makes rushing worse.' },
    use: 'Replace the strumming of a verse with two stabs per bar.', videos: [yt('jTo1B7ceIWo'), yt('Bt8GqIUJf1k')] },
  { id: 'riffs', unit: 'groove', title: 'Riffs with holes in them', min: 8,
    why: 'Heavy music hits harder when it stops.',
    idea: 'Use <b>power chords</b> (root and fifth) with the side of your picking hand resting near the bridge: palm muting. Write a two-bar riff, then delete two notes. The drums will fill the holes and the riff gets bigger.',
    see: { chords: ['E5', 'G5', 'A5'], pattern: 'D..D..D...D.....' },
    steps: [
      { do: 'Palm-muted low E in eighth notes. Even and tight.', style: 'click', bars: '', bpm: 84, sub: 2 },
      { do: 'The pattern above on E5, with real silence in the holes.', style: 'bigbeat', bars: 'E5 E5', bpm: 100, parts: { chords: false, bass: false } },
      { do: 'Move the shape: E5, G5, A5. Invent the last bar.', style: 'bigbeat', bars: 'E5 G5 A5 E5', bpm: 108, parts: { chords: false } }
    ], target: 126,
    check: { q: 'Why does a power chord fit over both major and minor?', options: ['It has no third', 'It is louder', 'It has a seventh'], answer: 0, why: 'Root and fifth only. The third, which decides major or minor, is missing.' },
    use: 'Write a riff with at most five hits in two bars.', videos: [yt('ZBYoI7e3v5Y'), yt('Jwb0IifUZLQ')] },

  // ---------- Write ----------
  { id: 'eight', unit: 'write', title: 'Eight bars worth repeating', min: 10,
    why: 'A song grows from one loop you want to hear again.',
    idea: 'Choose a feeling first, then a key and four chords. Then give the loop <b>one odd detail</b>: a silence, a held note, a chord that arrives half a bar early. That detail is what people will recognise.',
    see: { jobs: ['Em', 'C', 'G', 'D'], key: { tonic: 'E', mode: 'minor' } },
    steps: [
      { do: 'Play this loop and hum. Don’t judge. Record two minutes on your phone.', style: 'half', bars: 'Em C G D', bpm: 84 },
      { do: 'The third chord now arrives early. Hear how the loop leans forward.', style: 'half', bars: 'Em:4 C:3 G:5 D:4', bpm: 84 },
      { do: 'Turn off the chords and play your own four over the drums.', style: 'bigbeat', bars: 'Em C G D', bpm: 96, parts: { chords: false, bass: false } }
    ], target: null,
    check: { q: 'After an hour your loop still feels flat. Best next move?', options: ['Add another synth', 'Remove something and change one detail', 'Look for a better snare'], answer: 1, why: 'A loop that only works with ten layers usually has no centre.' },
    use: 'Save your loop in the Bridge lab. You will need it in two lessons.', videos: [yt('FBknUU6YCPM')], link: ['jam.html', 'Try loops in the Jam room'] },
  { id: 'hook', unit: 'write', title: 'A hook you can hum', min: 9,
    why: 'If you can’t remember it tomorrow, nobody else will.',
    idea: 'A strong hook has a <b>short rhythm that repeats</b>, one leap and a clear ending. Write it with your voice, away from the guitar. Then find the notes. Your fingers have habits; your voice has ideas.',
    see: { neck: { live: true, scale: 'minorPent', tonic: 'E', range: [0, 3], from: 0, to: 5 } },
    steps: [
      { do: 'Clap a rhythm of five or six hits. Repeat it for a minute until it feels obvious.', style: 'half', bars: 'Em C G D', bpm: 84, parts: { chords: false } },
      { do: 'Sing that rhythm on two notes. Add one leap.', style: 'half', bars: 'Em C G D', bpm: 84 },
      { do: 'Find it on the neck. Repeat it four times and change only the last ending.', style: 'pop', bars: 'Em C G D', bpm: 90 }
    ], target: null,
    check: { q: 'What should stay the same when you vary a hook?', options: ['The rhythm', 'The volume', 'The key'], answer: 0, why: 'Same rhythm with new notes still sounds like the same idea.' },
    use: 'Record the hook. Listen tomorrow before you change anything.', videos: [], link: ['melodies.html#lab', 'Vary it in the Motif lab'] },
  { id: 'bridge', unit: 'write', title: 'Build a bridge', min: 10,
    why: 'After two choruses the ear knows everything. A bridge gives it something new.',
    idea: 'Work backwards. <b>1)</b> Which chord does your chorus start on? <b>2)</b> Put its dominant right before it. <b>3)</b> Start the bridge on a chord your chorus doesn’t open with. <b>4)</b> Fill the middle. Then change the drums as well.',
    see: { jobs: ['C', 'D', 'Am', 'B7'], key: { tonic: 'E', mode: 'minor' }, after: 'Em' },
    steps: [
      { do: 'Here is the chorus. Play it until you are slightly bored: that is when a bridge should arrive.', style: 'pop', bars: 'Em C G D', bpm: 88, parts: { chords: false } },
      { do: 'The bridge: C D Am B7. Hear B7 ask for Em.', style: 'ballad', bars: 'C D Am B7', bpm: 88 },
      { do: 'Chorus into bridge and back. Strum softer when the bridge starts, then build.', style: 'half', bars: 'Em C G D C D Am B7', bpm: 88, parts: { chords: false } }
    ], target: null,
    check: { q: 'Your chorus starts on Am. Which chord should end the bridge for the strongest return?', options: ['G', 'E7', 'Dm'], answer: 1, why: 'E7 is the dominant of Am: a fifth above, major, with a 7th.' },
    use: 'Put your own chorus into the Bridge lab and save the version you like.', videos: [], link: ['bridge.html', 'Open the Bridge lab'] },
  { id: 'finish', unit: 'write', title: 'Finish it today', min: 12,
    why: 'Finishing is a skill, and you only train it by finishing.',
    idea: 'Lay out <b>verse, chorus, verse, chorus, bridge, chorus</b>. Copy your best eight bars into every section, then <b>take things away</b>: no drums in the intro, no chords in verse one. Contrast comes from removing.',
    see: { text: ['Intro 4', 'Verse 8', 'Chorus 8', 'Verse 8', 'Chorus 8', 'Bridge 8', 'Chorus 8', 'Outro 4'] },
    steps: [
      { do: 'Play the whole map with one guitar. Quiet verses, open choruses. Don’t stop for mistakes.', style: 'pop', bars: 'Em C G D', bpm: 88, parts: { chords: false } },
      { do: 'Verse again with drums and bass only. Leave more silence than feels comfortable.', style: 'half', bars: 'Em C G D', bpm: 88, parts: { chords: false } },
      { do: 'Record one full take on your phone, name it and date it. That is version 1.', style: 'click', bars: '', bpm: 88 }
    ], target: null,
    check: { q: 'The last chorus feels no bigger than the first. What helps most?', options: ['Make everything louder', 'Make what comes before it smaller', 'Add a guitar solo'], answer: 1, why: 'Size is a comparison. A thinner bridge makes the same chorus feel huge.' },
    use: 'Write three things to fix in version 2. Only three.', videos: [yt('cNBn5miA8EA')], link: ['songwriting.html#structure', 'See the energy map of a song'] }
];

const WARMUPS = [
  { id: 'w-spider', title: 'Spider walk', steps: ['Frets 5-6-7-8, one finger per fret, one note per click.', 'Climb from the 6th string to the 1st and return.', 'Keep idle fingers close to the strings.'], style: 'click', bars: '', bpm: 60 },
  { id: 'w-picking', title: 'Alternate picking', steps: ['Open strings only. Strict down-up.', 'Four notes per string, low to high and back.', 'Both strokes should sound equally loud.'], style: 'click', bars: '', bpm: 66, sub: 2 },
  { id: 'w-minute', title: 'One-minute changes', steps: ['Pick two chords that still trip you up.', 'Change as many times as you can in one minute, one strum each.', 'Tap the counter with your foot or elbow, or count out loud.'], counter: true },
  { id: 'w-sixteen', title: 'Loose sixteenths', steps: ['Mute all strings.', 'Constant 16ths from the wrist, very small.', 'Accent beat 1, then move the accent to 2, 3 and 4.'], style: 'click', bars: '', bpm: 60, sub: 4 },
  { id: 'w-spread', title: 'Slow chord check', steps: ['Hold a barre chord and pick it string by string.', 'Fix the string that buzzes with the smallest movement you can.', 'Release completely between chords.'], style: 'ballad', bars: 'F Bm F Bm', bpm: 56 }
];
const CREATE = [
  { id: 'c-two', title: 'Two chords, one minute', text: 'Loop two chords that you never put together. Hum over them and record it.', page: 'jam' },
  { id: 'c-bridge', title: 'Rescue an old song', text: 'Type the chorus of an unfinished song in the Bridge lab. Save one bridge you would really use.', page: 'bridge' },
  { id: 'c-reggae', title: 'Change its clothes', text: 'Play a song of yours over the one drop groove. Keep the chords, change only the rhythm.', page: 'jam' },
  { id: 'c-dark', title: 'The dark version', text: 'Set the Bridge lab to Dark and find the borrowed chord you like most. Build four bars around it.', page: 'bridge' },
  { id: 'c-thirds', title: 'Only thirds', text: 'Jam for three minutes. Each time the chord changes, land on its third.', page: 'jam' },
  { id: 'c-hook', title: 'Five-note hook', text: 'Five notes, one leap, one ending. Repeat it until you can sing it without the guitar.', page: 'jam' },
  { id: 'c-soul', title: 'Add sevenths', text: 'Play a plain progression, then turn every chord into its 7th version. Which one changes the most?', page: 'jam' }
];
root.Lessons = { UNITS, LESSONS, WARMUPS, CREATE, byId: id => LESSONS.find(l => l.id === id) };
})(typeof window === 'undefined' ? globalThis : window);
