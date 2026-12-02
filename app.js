const results = document.querySelector('#results');
const search = document.querySelector('#search');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const clear = document.querySelector('#clear');
let filter = 'Todos';
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function render() {
  const terms = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
  clear.hidden = !search.value;
  const matches = courses.filter(course => (filter === 'Todos' || course.instrument === filter) && terms.every(term => normalize([course.title, course.instrument, course.teacher, course.description, ...course.links.map(link => link.title)].join(' ')).includes(term)));
  results.replaceChildren();
  count.textContent = `${matches.length} ${matches.length === 1 ? 'curso' : 'cursos'}`;
  empty.hidden = matches.length > 0;
  matches.forEach(course => {
    const card = document.createElement('article');
    card.className = 'card';
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = course.instrument;
    const title = document.createElement('h3'); title.textContent = course.title;
    const teacher = document.createElement('p'); teacher.className = 'teacher'; teacher.textContent = course.teacher;
    const desc = document.createElement('p'); desc.className = 'description'; desc.textContent = course.description;
    const details = document.createElement('details');
    const summary = document.createElement('summary'); summary.textContent = `Ver ${course.links.length} recursos`;
    const list = document.createElement('ul');
    course.links.forEach(link => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = link.title; li.append(a); list.append(li); });
    details.append(summary, list); card.append(tag, title, teacher, desc, details); results.append(card);
  });
}
clear.addEventListener('click', () => {
  search.value = '';
  search.focus();
  render();
});
search.addEventListener('input', render);
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; document.querySelectorAll('[data-filter]').forEach(item => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); }); render(); }));
render();
