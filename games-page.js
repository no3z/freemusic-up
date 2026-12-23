// Switches between the three games.
(() => {
'use strict';
const INTRO = {
  ear: 'Hear a chord and name its job. This is how you work out songs without looking them up.',
  neck: 'Tap the note you are asked for. Knowing the neck makes every chord and scale easier to find.',
  pocket: 'Tap along, then keep going when the click stops. It measures how even your beats are.'
};
let began = 0;
const flush = () => { if (began) Store.addMinutes(Math.min(15, (Date.now() - began) / 60000)); began = 0; };
function show() {
  const g = Object.hasOwn(INTRO, location.hash.slice(1)) ? location.hash.slice(1) : 'ear';
  Sound.stop(); flush();
  document.getElementById('intro').textContent = INTRO[g];
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.value === g)));
  // A fresh node, so timers of the previous game notice they are gone.
  const old = document.getElementById('game'), box = Object.assign(document.createElement('div'), { id: 'game', className: 'game' });
  old.replaceWith(box); Games[g](box);
}
document.addEventListener('click', e => { if (e.target.closest('#game') && !began) began = Date.now(); });
document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => { if (location.hash === '#' + b.value) show(); else location.hash = b.value; }; });
addEventListener('hashchange', show); addEventListener('pagehide', flush);
show();
})();
