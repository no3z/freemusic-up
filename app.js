const results = document.querySelector('#results');
const search = document.querySelector('#search');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const clear = document.querySelector('#clear');
const dashboard = document.querySelector('#progress');
const classroom = document.querySelector('#classroom');
const lesson = document.querySelector('#lesson');
const lessonList = document.querySelector('#lesson-list');
const storageKey = 'music-library-progress-v1';
const courseKey = course => JSON.stringify([course.instrument, course.title, course.teacher]);
// Also built by explore.js: keep both the same.
const courseId = course => (course.instrument + ' ' + course.title).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const routeInstrument = document.querySelector('#route-instrument');
const routeLevel = document.querySelector('#route-level');
const routeSteps = document.querySelector('#route-steps');
const catalogByKey = new Map(courses.map(course => [courseKey(course), course]));
let filter = 'All';
let progress = { completed: {}, last: null };
let storageAvailable = true;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved?.completed) progress = saved;
} catch {
  storageAvailable = false;
}

function node(tag, label, className = '') {
  const element = document.createElement(tag);
  element.textContent = label;
  element.className = className;
  return element;
}

function button(label, action, className = 'action') {
  const element = node('button', label, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function linkTo(url, label) {
  const anchor = node('a', label);
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}

function completed(course) {
  return progress.completed[courseKey(course)] || [];
}

function route() {
  return learningRoutes[routeInstrument.value + ' ' + routeLevel.value].map(stage => ({
    course: catalogByKey.get(JSON.stringify(stage.course)),
    practice: stage.practice
  }));
}

function courseDone(course) {
  return course.links.every(link => completed(course).includes(link.url));
}

function renderRoute() {
  const stages = route();
  const next = stages.find(stage => !courseDone(stage.course));
  const list = node('ol', '', 'route-list');
  for (const { course, practice } of stages) {
    const item = node('li', '', 'route-stage');
    const done = courseDone(course);
    item.append(node('strong', course.title), node('p', practice),
      button(done ? 'Review' : course === next?.course ? 'Continue path' : 'Open course',
        () => openCourse(course), course === next?.course ? 'action' : 'secondary'));
    if (done) item.append(node('span', 'Completed', 'route-status'));
    list.append(item);
  }
  routeSteps.replaceChildren(node('p', `${stages.filter(stage => courseDone(stage.course)).length} of ${stages.length} steps completed`), list);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    storageAvailable = false;
  }
  renderDashboard();
  renderRoute();
}

function renderDashboard() {
  const done = courses.filter(course => course.links.every(link => completed(course).includes(link.url))).length;
  dashboard.replaceChildren(node('h2', 'Your learning'), node('p', `${done} of ${courses.length} courses completed`));
  const recent = courses.find(course => courseKey(course) === progress.last?.course);
  if (recent) dashboard.append(button('Resume ' + recent.title, () => openCourse(recent, progress.last.url)));
  else dashboard.append(button('Start your path', () => openCourse((route().find(stage => !courseDone(stage.course)) || route()[0]).course)));
  dashboard.append(node('p', storageAvailable ? 'Progress is saved in this browser.' : 'Progress is available for this visit only.', 'storage-note'));
}

function openCourse(course, url) {
  if (!course) return;
  if (!classroom.open) classroom.showModal();
  const index = course.links.findIndex(link => link.url === url);
  const next = course.links.findIndex(link => !completed(course).includes(link.url));
  showLesson(course, index >= 0 ? index : Math.max(0, next));
}

function showLesson(course, index) {
  const link = course.links[index];
  progress.last = { course: courseKey(course), url: link.url };
  save();
  document.querySelector('#course-title').textContent = course.title;
  const heading = node('h3', link.title);
  heading.tabIndex = -1;
  lesson.replaceChildren(node('p', `Lesson ${index + 1} of ${course.links.length}`, 'tag'), heading);

  const video = new URL(link.url);
  const id = video.hostname === 'www.youtube.com' && video.searchParams.get('v');
  if (id && /^[\w-]{11}$/.test(id)) {
    const player = node('iframe', '', 'player');
    player.title = link.title;
    player.src = 'https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1';
    player.allow = 'encrypted-media; picture-in-picture';
    player.allowFullscreen = true;
    lesson.append(player);
  }
  lesson.append(linkTo(link.url, id ? 'Open on YouTube' : 'Open resource'));
  if (link.note) lesson.append(node('p', 'From the video description: “' + link.note + '”', 'video-note'));
  for (const pdf of link.pdfs || []) lesson.append(linkTo(pdf, 'Get PDF or worksheet'));

  const isDone = completed(course).includes(link.url);
  const actions = node('div', '', 'lesson-actions');
  actions.append(button(isDone ? 'Mark incomplete' : 'Mark complete', () => {
    progress.completed[courseKey(course)] = isDone
      ? completed(course).filter(url => url !== link.url)
      : [...completed(course), link.url];
    showLesson(course, !isDone && index + 1 < course.links.length ? index + 1 : index);
    render();
  }));
  if (index + 1 < course.links.length) actions.append(button('Next lesson', () => showLesson(course, index + 1), 'secondary'));
  const stages = route();
  const stageIndex = stages.findIndex(stage => stage.course === course);
  if (stageIndex >= 0) {
    const practice = node('section', '', 'practice');
    practice.append(node('h4', 'Practice goal'), node('p', stages[stageIndex].practice));
    lesson.append(practice);
    if (courseDone(course)) {
      const next = stages.slice(stageIndex + 1).find(stage => !courseDone(stage.course));
      if (next) actions.append(button('Next course in path', () => openCourse(next.course)));
      else if (stages.every(stage => courseDone(stage.course))) lesson.append(node('p', 'Learning path complete.'));
    }
  }
  lesson.append(actions);

  lessonList.replaceChildren(...course.links.map((resource, position) => {
    const item = node('li', '');
    const done = completed(course).includes(resource.url);
    const select = button((done ? '✓ ' : '') + resource.title, () => showLesson(course, position), 'secondary');
    if (position === index) select.setAttribute('aria-current', 'step');
    item.append(select);
    return item;
  }));
  heading.focus();
  classroom.scrollTop = 0;
}

function render() {
  const terms = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
  clear.hidden = !search.value;
  const matches = courses.filter(course => {
    const text = normalize([course.title, course.level, course.instrument, course.teacher, course.description, ...course.links.map(link => link.title)].join(' '));
    return (filter === 'All' || course.instrument === filter) && terms.every(term => text.includes(term));
  });
  count.textContent = `${matches.length} ${matches.length === 1 ? 'course' : 'courses'}`;
  empty.hidden = matches.length > 0;
  results.replaceChildren();
  for (const level of ['Beginner', 'Intermediate', 'Advanced']) {
    const group = matches.filter(course => course.level === level);
    if (!group.length) continue;
    const grid = node('div', '', 'grid');
    results.append(node('h2', level, 'level-heading'), grid);
    for (const course of group) {
      const card = node('article', '', 'card');
      const done = completed(course).length;
      const total = course.links.length;
      const bar = document.createElement('progress');
      bar.max = total;
      bar.value = done;
      bar.setAttribute('aria-label', course.title + ' progress');
      card.append(node('span', course.instrument, 'tag'), node('h3', course.title),
        node('p', course.teacher, 'teacher'), node('p', course.description, 'description'), bar, node('p', `${done} / ${total} lessons completed`, 'teacher'),
        button(done === total ? 'Review course' : done ? 'Continue course' : 'Start course', () => openCourse(course)));
      grid.append(card);
    }
  }
}

classroom.addEventListener('close', () => lesson.replaceChildren());
clear.addEventListener('click', () => {
  search.value = '';
  search.focus();
  render();
});
search.addEventListener('input', render);
const filters = document.querySelectorAll('[data-filter]');
filters.forEach(button => button.addEventListener('click', () => {
  filter = button.dataset.filter;
  filters.forEach(item => {
    item.classList.toggle('active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  renderDashboard();
  render();
}));
// The catalogue opens with the instrument chosen in the header.
const played = Site.inst === 'bass' ? 'Bass' : 'Guitar';
[...filters].find(button => button.dataset.filter === played).click();

if (progress.path && Object.hasOwn(learningRoutes, progress.path.join(' '))) {
  [routeInstrument.value, routeLevel.value] = progress.path;
}
if (routeInstrument.value !== 'Piano') routeInstrument.value = played;
for (const select of [routeInstrument, routeLevel]) {
  select.addEventListener('change', () => {
    progress.path = [routeInstrument.value, routeLevel.value];
    save();
  });
}
renderRoute();

// courses.html#course=<id> opens that course; #q=<words> searches.
function fromAddress() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has('q')) { search.value = params.get('q'); render(); }
  const course = params.has('course') && courses.find(item => courseId(item) === params.get('course'));
  if (course) openCourse(course);
}
addEventListener('hashchange', fromAddress);
fromAddress();
