// The visitor's instrument, style, text size and light. Loaded in <head>, so the page never flashes.
// Everything lands as data-* on <html>: shell.css, looks.css and the pages read it from there.
(() => {
  const root = document.documentElement;
  const THEME = 'music-library-theme', LOOK = 'music-library-look', SIZE = 'music-library-size', PRACTICE = 'music-library-practice-v1';
  const LOOKS = [['pedalboard', 'Pedalboard', 'Stompboxes and colour'], ['chart', 'Sheet music', 'Black ink on white'], ['studio', 'Studio', 'Rack gear and meters'], ['dub', 'Dub', 'Red, gold and green'], ['bluenote', 'Blue note', 'Late night, deep blue']];
  const SIZES = [['compact', 'Compact'], ['normal', 'Normal'], ['large', 'Large']];
  const query = matchMedia('(prefers-color-scheme: dark)');
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* keep for this visit */ } };
  // These two are stored as JSON, like the rest of the backup.
  const choice = (key, list) => { let v; try { v = JSON.parse(read(key)); } catch { /* default */ } return list.some(([id]) => id === v) ? v : null; };
  const practice = () => { try { return JSON.parse(read(PRACTICE)) || {}; } catch { return {}; } };

  // ---------- light, style and size ----------
  let theme = read(THEME);
  if (theme !== 'light' && theme !== 'dark') theme = null;
  const light = () => { root.dataset.theme = theme || (query.matches ? 'dark' : 'light'); };
  root.dataset.look = choice(LOOK, LOOKS) || 'pedalboard';
  root.dataset.size = choice(SIZE, SIZES) || 'normal';
  light();
  query.addEventListener('change', light);

  // ---------- guitar or bass ----------
  const saved = practice().prefs || {};
  root.dataset.inst = saved.path || (saved.inst === 'bass' ? 'bass' : 'guitar');
  function keep(inst) {
    root.dataset.inst = inst;
    if (window.Store) { Object.assign(window.Store.data.prefs, { inst, path: inst }); window.Store.save(); return; }
    const data = practice();
    write(PRACTICE, JSON.stringify({ ...data, prefs: { length: 20, ...data.prefs, inst, path: inst } }));
  }
  const page = location.pathname.split('/').pop() || 'index.html';
  // A link such as jam.html#inst=bass brings its instrument along.
  const asked = page === 'jam.html' && new URLSearchParams(location.hash.slice(1)).get('inst');
  if ((asked === 'guitar' || asked === 'bass') && asked !== root.dataset.inst) keep(asked);
  // Every page is built for one instrument, so a change starts it again.
  function play(inst) {
    if (inst === root.dataset.inst) return;
    keep(inst);
    if (page === 'practice.html') { location.href = 'index.html'; return; }
    const hash = new URLSearchParams(location.hash.slice(1));
    hash.delete('inst');
    // One lesson or one trick belongs to one instrument: go back to the list.
    const own = (page === 'learn.html' || page === 'tricks.html') && !location.hash.includes('=');
    const rest = own ? '' : location.hash.includes('=') ? String(hash) : location.hash.slice(1);
    history.replaceState(null, '', location.pathname + (rest ? '#' + rest : ''));
    location.reload();
  }
  window.Site = { get inst() { return root.dataset.inst; }, play };

  // ---------- the panel behind "Aa" ----------
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  function panel() {
    const groups = [];
    const mark = () => groups.forEach(([box, now]) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === now()))));
    const group = (name, cls, items, now, pick) => {
      const box = el('div', { className: cls }, ...items.map(([value, title, note]) => {
        const b = el('button', { type: 'button', value, onclick: () => { pick(value); mark(); } });
        if (note) { b.dataset.look = value; b.append(el('i', {}, el('i'), el('i'), el('i')), el('span', {}, el('b', { textContent: title }), el('small', { textContent: note }))); } else b.textContent = title;
        return b;
      }));
      box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
      groups.push([box, now]);
      return el('div', {}, el('p', { textContent: name }), box);
    };
    const node = el('div', { className: 'looks', id: 'looks', hidden: true },
      group('Style', 'look-list', LOOKS, () => root.dataset.look, v => { root.dataset.look = v; write(LOOK, JSON.stringify(v)); }),
      group('Size', 'look-seg', SIZES, () => root.dataset.size, v => { root.dataset.size = v; write(SIZE, JSON.stringify(v)); }),
      group('Light', 'look-seg', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], () => theme || 'auto', v => { theme = v === 'auto' ? null : v; if (theme) write(THEME, theme); else try { localStorage.removeItem(THEME); } catch { /* nothing kept */ } light(); }));
    node.setAttribute('role', 'dialog'); node.setAttribute('aria-label', 'Style and size');
    mark();
    return node;
  }
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.look-toggle');
    if (!button) return;
    const node = panel();
    button.after(node);
    const show = on => { node.hidden = !on; button.setAttribute('aria-expanded', String(on)); };
    button.addEventListener('click', () => show(node.hidden));
    document.addEventListener('click', e => { if (!node.hidden && !e.target.closest('.looks, .look-toggle')) show(false); });
    node.addEventListener('keydown', e => e.stopPropagation());
    document.querySelector('.top').addEventListener('keydown', e => { if (e.key === 'Escape' && !node.hidden) { show(false); button.focus(); } }, true);
    document.querySelectorAll('.inst-switch button').forEach(b => { b.setAttribute('aria-pressed', String(b.value === root.dataset.inst)); b.addEventListener('click', () => play(b.value)); });
  });
  // "/" opens the search from any page.
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea,dialog')) return;
    const box = document.getElementById('find') || document.getElementById('search');
    e.preventDefault();
    if (box) box.focus(); else location.href = 'library.html#find';
  });
})();
