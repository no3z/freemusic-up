const pdfPages = {
  cNBn5miA8EA: 'https://www.andreastolpe.com/becoming-a-songwriter',
  Xy0iWnI9qlg: 'https://ebassguitar.com/yt072-how-to-rock-out-and-play-alternate-fingering-on-the-bass-guitar/'
};

function addLink(container, url, label) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.textContent = label;
  container.append(anchor);
}

const results = document.querySelector('#results');
const search = document.querySelector('#search');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const clear = document.querySelector('#clear');
let filter = 'All';
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function render() {
  const terms = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
  clear.hidden = !search.value;
  const matches = courses.filter(course => (filter === 'All' || course.instrument === filter) && terms.every(term => normalize([course.title, course.instrument, course.teacher, course.description, ...course.links.map(link => link.title)].join(' ')).includes(term)));
  results.replaceChildren();
  count.textContent = `${matches.length} ${matches.length === 1 ? 'course' : 'courses'}`;
  empty.hidden = matches.length > 0;
  matches.forEach(course => {
    const card = document.createElement('article');
    card.className = 'card';
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = course.instrument + " · " + course.level;
    const title = document.createElement('h3'); title.textContent = course.title;
    const teacher = document.createElement('p'); teacher.className = 'teacher'; teacher.textContent = course.teacher;
    const desc = document.createElement('p'); desc.className = 'description'; desc.textContent = "What you’ll learn: " + course.description;
    const details = document.createElement('details');
    const summary = document.createElement('summary'); summary.textContent = `View ${course.links.length} resources`;
    const list = document.createElement('ul');
    course.links.forEach(link => {
      const item = document.createElement('li');
      const heading = document.createElement('strong');
      heading.textContent = link.title;
      item.append(heading);
      const url = new URL(link.url);
      const id = url.hostname === 'www.youtube.com' && url.searchParams.get('v');
      if (id && /^[\w-]{11}$/.test(id)) {
        const play = document.createElement('button');
        play.type = 'button';
        play.className = 'play';
        play.textContent = 'Play here';
        play.addEventListener('click', () => {
          const player = document.createElement('iframe');
          player.title = link.title;
          player.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1';
          player.allow = 'autoplay; encrypted-media; picture-in-picture';
          player.allowFullscreen = true;
          player.referrerPolicy = 'strict-origin-when-cross-origin';
          play.replaceWith(player);
          player.focus();
        });
        item.append(play);
      }
      addLink(item, link.url, id ? 'Open on YouTube' : 'Open resource');
      const pdf = pdfPages[id];
      if (pdf) addLink(item, pdf, 'Get the companion PDF');
      list.append(item);
    });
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
