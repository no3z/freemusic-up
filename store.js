// Practice log, kept in this browser: days, skills due for review, songs and scores.
(root => {
'use strict';
const KEY = 'music-library-practice-v1';
const blank = () => ({ version: 1, days: {}, skills: {}, start: null, songs: [], games: {}, tricks: {}, prefs: { length: 20 }, session: null });
const read = () => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return blank(); } };
let data = read();
let available = true;
const pad = n => String(n).padStart(2, '0');
const day = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const plus = (n, from = new Date()) => { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + n, 12); return day(d); };
function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { available = false; } }

const GOAL = 4; // practice days per week
const monday = date => { const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
function week(offset = 0, now = new Date()) {
  const start = monday(now); start.setDate(start.getDate() + offset * 7);
  return Array.from({ length: 7 }, (_, i) => { const id = plus(i, start); return { id, minutes: data.days[id] || 0, today: id === day(now), future: id > day(now) }; });
}
const activeDays = days => days.filter(d => d.minutes > 0).length;
function weeksInARow(now = new Date()) {
  let n = activeDays(week(0, now)) >= GOAL ? 1 : 0;
  for (let o = -1; activeDays(week(o, now)) >= GOAL; o--) n++;
  return n;
}
function addMinutes(minutes, now = new Date()) {
  if (minutes < 0.25) return;
  const id = day(now);
  data.days[id] = Math.round(((data.days[id] || 0) + minutes) * 10) / 10;
  save();
}
// rating: 'hard' | 'ok' | 'clean'. Intervals grow only when the take was good.
// Rating again on the same day corrects the first answer: `from` is the box the day started with.
// top: a tempo that a clean take does not push beyond.
const STEPS = [1, 2, 4, 8, 16, 32];
function rate(id, rating, bpm, now = new Date(), top = Infinity) {
  const s = data.skills[id] || { box: 0, log: [], first: day(now) };
  if (s.last !== day(now) || s.from === undefined) s.from = s.box;
  s.box = rating === 'hard' ? 0 : rating === 'ok' ? Math.max(s.from, 1) : Math.min(STEPS.length - 1, s.from + 1);
  s.due = plus(STEPS[s.box], now);
  s.last = day(now);
  if (bpm) {
    s.log = [...s.log, [day(now), bpm, rating]].slice(-60);
    s.bpm = rating === 'hard' ? Math.max(40, Math.round(bpm * 0.93)) : rating === 'clean' ? Math.max(bpm, Math.min(top, bpm + 4)) : bpm;
  }
  data.skills[id] = s;
  save();
  return s;
}
const forget = id => { delete data.skills[id]; save(); };
const learned = id => !!data.skills[id];
const due = (now = new Date()) => Object.entries(data.skills).filter(([, s]) => s.due <= day(now)).sort((a, b) => (a[1].due < b[1].due ? -1 : 1)).map(([id]) => id);
const daysUntil = id => { const [y, m, d] = data.skills[id].due.split('-').map(Number); const n = new Date(); return Math.round((new Date(y, m - 1, d) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };

function saveSong(song) {
  const entry = { ...song, id: song.id || Date.now().toString(36), updated: day() };
  data.songs = [entry, ...data.songs.filter(s => s.id !== entry.id)];
  save();
  return entry;
}
// Tricks: { saved, done } for each one; interests steer the trick of the day.
function markTrick(id, field, on) {
  const t = { ...data.tricks[id], [field]: on ? day() : undefined };
  if (t.saved || t.done) data.tricks[id] = t; else delete data.tricks[id];
  save();
}
const interests = () => data.prefs.topics || [];
function setInterests(list) { data.prefs.topics = list; save(); }
const removeSong = id => { data.songs = data.songs.filter(s => s.id !== id); save(); };
function score(game, value, extra = {}) {
  const g = data.games[game] || { best: null, plays: 0 };
  const better = g.best === null || (extra.lower ? value < g.best : value > g.best);
  data.games[game] = { ...g, plays: g.plays + 1, best: better ? value : g.best, last: value, day: day(), ...('level' in extra ? { level: extra.level } : {}) };
  save();
  return better && g.best !== null;
}
// The backup includes the older pages' progress too.
const OTHER = /^(music-library-|guitar-level-|melodies\.|songwriting|exercise)/;
function backup() {
  const all = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OTHER.test(k)) all[k] = localStorage.getItem(k); }
  return JSON.stringify({ app: 'music-library', saved: day(), data: all }, null, 1);
}
function restore(text) {
  const file = JSON.parse(text);
  if (file.app !== 'music-library' || typeof file.data !== 'object') throw new Error('Not a Music Library backup');
  for (const [k, v] of Object.entries(file.data)) if (OTHER.test(k) && typeof v === 'string') { JSON.parse(k === 'music-library-theme' ? 'null' : v); localStorage.setItem(k, v); }
  data = read();
}
root.Store = { get data() { return data; }, get available() { return available; }, GOAL, day, plus, save, week, activeDays, weeksInARow, addMinutes, rate, forget, learned, due, daysUntil, saveSong, removeSong, markTrick, interests, setInterests, score, backup, restore };
})(typeof window === 'undefined' ? globalThis : window);
