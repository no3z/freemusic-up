// Writes the shared <head> links, header and icon into every page.
// Run with node tools/sync-nav.cjs after adding a page or changing the menu.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const I = {
  today: '<rect x="5" y="3" width="14" height="18" rx="3"/><circle cx="12" cy="8.5" r="2"/><path d="M9 16h6"/>',
  learn: '<path d="M4 5c3-1 6-.6 8 1.2C14 4.4 17 4 20 5v13c-3-1-6-.6-8 1.2C10 17.4 7 17 4 18zM12 6.2v13"/>',
  tricks: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  bridge: '<path d="M3 8v11M21 8v11M3 15h18M3 9c4 5 14 5 18 0M9 12.5V15M15 12.5V15"/>',
  melodies: '<path d="M9 17.5V5l11-2v12.5"/><circle cx="6.5" cy="17.5" r="2.6"/><circle cx="17.5" cy="15.5" r="2.6"/>',
  jam: '<path d="M4 12h2l2-6 4 13 3-9 2 4h3"/>',
  games: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
  tools: '<path d="M8 21l3-17h2l3 17zM9.5 14l8-8"/>',
  library: '<path d="M5 4v16M10 4v16M14.5 4.5l4.5 15"/>'
};
const MENU = [['index.html', 'Today', I.today], ['learn.html', 'Learn', I.learn], ['tricks.html', 'Tricks', I.tricks], ['melodies.html', 'Melodies', I.melodies], ['bridge.html', 'Bridge<span class="long"> lab</span>', I.bridge], ['jam.html', 'Jam', I.jam], ['games.html', 'Games', I.games], ['tools.html', 'Tools', I.tools], ['library.html', 'Library', I.library]];
const SHELF = [['courses.html', 'Courses'], ['theory.html', 'Theory'], ['guitar.html', 'Guitar'], ['songwriting.html', 'Songwriting'], ['reggae.html', 'Reggae &amp; Dub']];
const LOGO = '<svg viewBox="0 0 28 34" aria-hidden="true"><rect width="28" height="34" rx="6" fill="#ffc629"/><circle cx="14" cy="10.5" r="5.5" fill="#1a1c22"/><path d="M14 10.5l2.6-3.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="25" r="4.5" fill="#1a1c22"/></svg>';
for (const page of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
  const file = path.join(root, page);
  let html = fs.readFileSync(file, 'utf8');
  const shelf = page === 'library.html' || SHELF.some(([p]) => p === page);
  const parent = page === 'practice.html' ? 'index.html' : page === 'bends.html' ? 'tricks.html' : shelf ? 'library.html' : page;
  const cur = (a, b) => (a === b ? ' aria-current="page"' : '');
  const header = `<header class="top"><a class="skip-link" href="#main">Skip to content</a><div class="nav"><a class="brand" href="index.html">${LOGO}Music Library</a><nav class="nav-links" aria-label="Main">${MENU.map(([p, t, i]) => `<a href="${p}"${cur(p, parent)}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg><span>${t}</span></a>`).join('')}</nav><div class="inst-switch" role="group" aria-label="I play"><button type="button" value="guitar">Guitar</button><button type="button" value="bass">Bass</button></div><a class="find" href="library.html#find" aria-label="Search everything" title="Search everything ( / )"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg></a><button type="button" class="look-toggle" aria-expanded="false" aria-controls="looks" aria-label="Style and size" title="Style and size">Aa</button></div>${shelf ? `<nav class="shelf" aria-label="Library"><div>${SHELF.map(([p, t]) => `<a href="${p}"${cur(p, page)}>${t}</a>`).join('')}</div></nav>` : ''}</header>`;
  html = html.replace(/<header(?: class="top")?>[\s\S]*?<\/header>/, header);
  html = html.replace(/<meta name="theme-color"[^>]*>/, '<meta name="theme-color" content="#ffc629">');
  // The shell comes last so that it wins over the older page styles.
  html = html.replace(/\s*<link rel="stylesheet" href="shell\.css">/g, '').replace(/\s*<link rel="stylesheet" href="looks\.css">/g, '').replace(/\s*<\/head>/, '\n<link rel="stylesheet" href="shell.css">\n<link rel="stylesheet" href="looks.css">\n</head>');
  if (!html.includes('id="main"')) html = html.replace(/<main(?![^>]*\bid=)/, '<main id="main"').replace(/<main id="inicio"/, '<main id="main"');
  fs.writeFileSync(file, html);
}
console.log('header written');
