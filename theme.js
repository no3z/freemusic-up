// Light/dark theme: follows the system until the visitor picks one, then
// remembers the choice. Loaded in <head> so the page never flashes.
(() => {
  const KEY = 'music-library-theme';
  const root = document.documentElement;
  const query = matchMedia('(prefers-color-scheme: dark)');
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  const apply = theme => { root.dataset.theme = theme; };
  const update = () => {
    const button = document.querySelector('.theme-toggle');
    if (!button) return;
    const dark = root.dataset.theme === 'dark';
    button.textContent = dark ? '☀' : '☾';
    button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    button.title = button.getAttribute('aria-label');
  };
  apply(saved || (query.matches ? 'dark' : 'light'));
  query.addEventListener('change', () => { if (!saved) { apply(query.matches ? 'dark' : 'light'); update(); } });
  document.addEventListener('DOMContentLoaded', () => {
    const brand = document.querySelector('.nav .brand');
    if (!brand) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.addEventListener('click', () => {
      saved = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, saved); } catch { /* keep for this visit */ }
      apply(saved);
      update();
    });
    brand.after(button);
    update();
  });
})();
