// The demo on the first screen, the pictures, the download button, and the taskbar. Nothing here touches the visitor's PC.
const $ = (id) => document.getElementById(id);
const stage = $('stage'), hand = $('hand'), note = $('note'), canvas = $('canvas'), pen = canvas.getContext('2d');
const windows = [...document.querySelectorAll('.win')], photos = [...document.querySelectorAll('[data-photo]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (time) => new Promise((done) => setTimeout(done, time));

class Stopped extends Error {}
let run = null;
let spot = { x: 0, y: 0 };

function show(text, doing = '') {
  $('approve').hidden = true;
  $('reply').hidden = !text && !doing;
  $('reply-text').textContent = text;
  $('doing').textContent = doing;
}

// Every wait goes through here, so a pause or a stop takes effect in the middle of any step.
async function wait(task, time) {
  for (let left = calm ? 0 : time; ;) {
    if (task !== run) throw new Stopped();
    if (task.paused) { await sleep(60); continue; }
    if (left <= 0) return;
    const part = Math.min(left, 16);
    const began = performance.now();
    await sleep(part);
    left -= performance.now() - began;
  }
}

// One screen refresh. It answers with the time that passed, so motion keeps its speed on any screen.
async function frame(task) {
  const began = performance.now();
  await new Promise(requestAnimationFrame);
  const spent = Math.min(50, performance.now() - began);
  await wait(task, 0);
  return calm ? Infinity : spent;
}

// The short trail behind the cursor. It redraws only until the last of it has faded.
const trail = $('trail'), ink = trail.getContext('2d'), TRAIL = 220;
let path = [], fading = 0;
function drawTrail() {
  const now = performance.now();
  path = path.filter(({ time }) => now - time < TRAIL);
  ink.clearRect(0, 0, trail.width, trail.height);
  for (let index = 1; index < path.length; index++) {
    const from = path[index - 1], to = path[index], fresh = 1 - (now - to.time) / TRAIL;
    ink.strokeStyle = `rgb(255 42 31 / ${fresh * 0.5})`;
    ink.lineWidth = 1 + fresh * 6;
    ink.beginPath(); ink.moveTo(from.x, from.y); ink.lineTo(to.x, to.y); ink.stroke();
  }
  fading = path.length ? requestAnimationFrame(drawTrail) : 0;
}
function clearTrail() {
  path = [];
  if (trail.width !== stage.clientWidth || trail.height !== stage.clientHeight) Object.assign(trail, { width: stage.clientWidth, height: stage.clientHeight });
  ink.clearRect(0, 0, trail.width, trail.height);
}

function place(x, y) {
  spot = { x, y };
  if (!calm) {
    path.push({ x: x + 2, y: y + 2, time: performance.now() });
    fading ||= requestAnimationFrame(drawTrail);
  }
  hand.style.transform = `translate(${x}px, ${y}px)`;
  const area = stage.getBoundingClientRect();
  look(area.left + x, area.top + y);
}

// Where something is now, because the visitor may have moved its window.
function pointIn(element, across = 0.5, down = 0.5) {
  const area = element.getBoundingClientRect(), base = stage.getBoundingClientRect();
  return { x: area.left - base.left + area.width * across, y: area.top - base.top + area.height * down };
}

async function move(task, goal, time = 520, carry) {
  const from = { ...spot };
  for (let spent = calm ? time : 0; ; spent += await frame(task)) {
    const part = Math.min(1, spent / time), eased = part * part * (3 - 2 * part), to = goal();
    place(from.x + (to.x - from.x) * eased, from.y + (to.y - from.y) * eased);
    carry?.(spot);
    if (part === 1) return;
  }
}

function begin(id) {
  for (const window of windows) { window.hidden = window.id !== id; window.style.translate = ''; }
  hand.removeAttribute('hidden');
  const start = pointIn(stage, 0.5, 0.42);
  clearTrail();
  place(start.x, start.y);
}

function clearPaper() {
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  Object.assign(pen, { lineWidth: 9, lineCap: 'round', lineJoin: 'round' });
}

const circle = (x, y, size) => Array.from({ length: 33 }, (_, index) => [x + size * Math.cos(index * Math.PI / 16), y + size * Math.sin(index * Math.PI / 16)]);
const HOUSE = [
  ['#22252c', [[340, 250], [340, 490], [680, 490], [680, 250]]],
  ['#c4322b', [[290, 268], [510, 92], [730, 268], [290, 268]]],
  ['#22252c', [[470, 490], [470, 356], [556, 356], [556, 490]]],
  ['#2f67b1', [[384, 320], [440, 320], [440, 376], [384, 376], [384, 320]]],
  ['#2f67b1', [[588, 320], [644, 320], [644, 376], [588, 376], [588, 320]]],
  ['#e2a227', circle(886, 122, 50)],
  ['#35834a', [[70, 490], [250, 490]]], ['#35834a', [[770, 490], [970, 490]]],
];

const demos = {
  async paint(task) {
    show('I’ll draw it in Paint.', 'Opening Paint');
    begin('paint');
    clearPaper();
    await wait(task, 700);
    task.doing = 'Drawing a house';
    show('I’ll draw it in Paint.', task.doing);
    const at = ([x, y]) => () => pointIn(canvas, x / canvas.width, y / canvas.height);
    for (const [color, points] of HOUSE) {
      await move(task, at(points[0]), 260);
      for (let index = 1; index < points.length; index++) {
        const [x, y] = points[index - 1], [toX, toY] = points[index], length = Math.hypot(toX - x, toY - y);
        for (let drawn = 0; drawn < length;) {
          drawn = Math.min(length, drawn + await frame(task));
          const now = [x + (toX - x) * drawn / length, y + (toY - y) * drawn / length];
          pen.strokeStyle = color;
          pen.beginPath(); pen.moveTo(x, y); pen.lineTo(...now); pen.stroke();
          const { x: left, y: top } = at(now)();
          place(left, top);
        }
      }
    }
    return 'Done. I drew a house with a red roof and some sun.';
  },
  async notepad(task) {
    show('I’ll write it in Notepad.', 'Opening Notepad');
    begin('notepad');
    const title = $('notepad').querySelector('.win-name');
    title.textContent = 'Untitled - Notepad';
    note.textContent = '';
    await wait(task, 600);
    await move(task, () => pointIn(note, 0.3, 0.3));
    note.classList.add('typing');
    task.doing = 'Typing the list';
    show('I’ll write it in Notepad.', task.doing);
    for (const letter of 'Taco night\n\nCorn tortillas\nGround beef\nWhite onion\nCilantro\nLimes\nHot sauce') { note.textContent += letter; await wait(task, 34); }
    note.classList.remove('typing');
    task.doing = 'Saving it';
    show('I’ll write it in Notepad.', task.doing);
    await move(task, () => pointIn($('menu-file')));
    await wait(task, 350);
    title.textContent = 'taco list.txt - Notepad';
    return 'Done. I wrote the list and saved it on your desktop as “taco list”.';
  },
  async files(task) {
    show('I’ll move all three.', 'Opening Downloads');
    for (const photo of photos) { photo.classList.remove('in'); photo.style.translate = ''; }
    $('folder').querySelector('span').textContent = 'Photos';
    begin('files');
    await wait(task, 600);
    for (const [index, photo] of photos.entries()) {
      task.doing = 'Moving ' + photo.textContent;
      show('I’ll move all three.', task.doing);
      await move(task, () => pointIn(photo, 0.5, 0.4), 420);
      const from = { ...spot };
      await move(task, () => pointIn($('folder'), 0.5, 0.4), 620, ({ x, y }) => { photo.style.translate = `${x - from.x}px ${y - from.y}px`; });
      photo.classList.add('in');
      $('folder').querySelector('span').textContent = 'Photos (' + (index + 1) + ')';
      await wait(task, 160);
    }
    return 'Done. All three photos are in the Photos folder.';
  },
};

demos.chat = async (task) => {
  show('I’ll write to Sam.', 'Opening Messages');
  $('sent').hidden = true;
  $('chat-text').textContent = '';
  begin('chat');
  await wait(task, 700);
  await move(task, () => pointIn($('chat-text'), 0.2));
  task.doing = 'Typing';
  show('I’ll write to Sam.', task.doing);
  for (const letter of 'Running 10 minutes late, sorry!') { $('chat-text').textContent += letter; await wait(task, 34); }
  await move(task, () => pointIn($('chat-send')));
  if (!await approved(task, 'This will press “Send”, which may send or publish. Allow it?')) return 'Stopped, because you declined that step.';
  await wait(task, 300);
  $('chat-text').textContent = '';
  $('sent').hidden = false;
  return 'Done. I told Sam you’re running 10 minutes late.';
};

// The bar asks, and nothing goes on until the visitor answers. As in the app, no answer counts as no.
async function approved(task, question) {
  show(question);
  $('approve').hidden = false;
  let answer = null;
  $('allow').onclick = () => { answer = true; };
  $('decline').onclick = () => { answer = false; };
  for (const until = Date.now() + 55_000; answer === null && Date.now() < until; await sleep(60)) if (task !== run) throw new Stopped();
  const focused = $('approve').contains(document.activeElement);
  show('', 'Working on it');
  if (focused) $('stop').focus({ preventScroll: true });
  return !!answer;
}

async function start(name, text) {
  const task = run = { paused: false, doing: '' };
  $('ask').value = '';
  $('ask').placeholder = text;
  $('bar').classList.add('live');
  $('top').classList.add('seen');
  $('stop').hidden = false;
  hand.classList.remove('wait');
  for (const button of document.querySelectorAll('.tries button')) button.setAttribute('aria-pressed', understand(button.dataset.try) === name);
  try { show(await demos[name](task)); }
  catch (error) { if (!(error instanceof Stopped)) throw error; if (run) return; show('Stopped.'); }
  finish();
}

function finish() {
  run = null;
  note.classList.remove('typing');
  clearTrail();
  hand.setAttribute('hidden', '');
  $('bar').classList.remove('live');
  $('top').classList.remove('seen');
  $('yours').hidden = true;
  // Hiding the focused button would send keyboard users back to the top of the page.
  if (document.activeElement === $('stop')) $('send').focus({ preventScroll: true });
  $('stop').hidden = true;
  $('ask').placeholder = 'Ask WormDive…';
  for (const button of document.querySelectorAll('.tries button')) button.setAttribute('aria-pressed', false);
}

function understand(text) {
  if (/paint|draw|house|sketch|picture of/i.test(text)) return 'paint';
  if (/photo|file|folder|sort|move|tidy|drag/i.test(text)) return 'files';
  if (/\bsam\b|message|text|late\b|tell/i.test(text)) return 'chat';
  if (/note|list|write|type|taco|shopping/i.test(text)) return 'notepad';
  return null;
}

let resume;
function pause(reason, held = false) {
  if (!run || !$('approve').hidden) return;
  clearTimeout(resume);
  Object.assign(run, { paused: true, held });
  clearTrail();
  hand.classList.add('wait');
  show('', reason);
}
function carryOn() {
  clearTimeout(resume);
  if (!run?.paused) return;
  Object.assign(run, { paused: false, held: false });
  hand.classList.remove('wait');
  $('yours').hidden = true;
  show('', run.doing || 'Continuing');
}

$('bar').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('ask').value.trim();
  if (!text) return;
  if (run && /^(?:hold on|wait|pause)/i.test(text)) { $('ask').value = ''; pause('Paused. Say “go ahead” when ready', true); return; }
  if (run && /^(?:go ahead|go on|continue|resume)/i.test(text)) { $('ask').value = ''; carryOn(); return; }
  if (/^stop/i.test(text)) { $('ask').value = ''; run = null; return; }
  const name = understand(text);
  if (name) start(name, text);
  else if (!run) show('This page only has four demos: draw a house, write a list, sort photos, or message Sam. The app can do the rest.');
});
$('stop').addEventListener('click', () => { run = null; });
for (const button of document.querySelectorAll('[data-try]')) button.addEventListener('click', () => {
  if (!button.closest('.desk')) { $('top').scrollIntoView(); $('ask').focus({ preventScroll: true }); }
  start(understand(button.dataset.try), button.dataset.try);
});

function glowAt({ clientX, clientY }) {
  const area = stage.getBoundingClientRect();
  $('yours').style.translate = `${clientX - area.left}px ${clientY - area.top}px`;
}
addEventListener('pointermove', (event) => { if (!$('yours').hidden) glowAt(event); }, { passive: true });

// Grabbing a window pauses the task, as using the mouse does in the app. It continues two seconds later, unless the visitor said “hold on”.
for (const window of windows) {
  let grip;
  window.addEventListener('pointerdown', (event) => {
    if (!run?.held) pause('Paused while you use the PC');
    if (run?.paused) { $('yours').hidden = false; glowAt(event); }
    if (!event.target.closest('.win-title')) return;
    const [x = 0, y = 0] = window.style.translate.split(' ').map(parseFloat);
    grip = { x: event.clientX - (x || 0), y: event.clientY - (y || 0) };
    event.target.closest('.win-title').setPointerCapture(event.pointerId);
  });
  window.addEventListener('pointermove', (event) => { if (grip) window.style.translate = `${event.clientX - grip.x}px ${event.clientY - grip.y}px`; });
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => { grip = null; clearTimeout(resume); if (!run?.held) resume = setTimeout(carryOn, 2000); });
}

// The eyes follow WormDive's own cursor while it works, and the visitor's the rest of the time.
const eyes = $('eyes').querySelector('g');
function look(x, y) {
  const area = $('ghost').getBoundingClientRect();
  const dx = x - (area.left + area.width * 0.53), dy = y - (area.top + area.height * 0.48), far = Math.hypot(dx, dy) || 1;
  const reach = Math.min(1, far / 240);
  eyes.style.transform = `translate(${dx / far * 24 * reach}px, ${dy / far * 17 * reach}px)`;
}
addEventListener('pointermove', (event) => { if (!run || run.paused) look(event.clientX, event.clientY); }, { passive: true });
if (!calm) (async () => { for (;;) { await sleep(2600 + Math.random() * 4200); eyes.classList.add('blink'); await sleep(110); eyes.classList.remove('blink'); } })();

// One look at the finished drawing for people who prefer no motion, and one run for everyone else.
document.fonts.ready.then(() => sleep(900)).then(() => { if (!run && scrollY < innerHeight / 2) start('paint', 'Open Paint and draw a house'); });

const links = [...document.querySelectorAll('.taskbar a')];
const watch = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) if (isIntersecting)
    for (const link of links) { if (link.hash === '#' + target.id) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); }
}, { rootMargin: '-45% 0px -50%' });
for (const section of document.querySelectorAll('main > section')) watch.observe(section);

// The pictures scroll sideways by themselves. These buttons are for a mouse without a sideways wheel.
const strip = $('strip');
const step = () => strip.children[1].offsetLeft - strip.children[0].offsetLeft;
const ends = () => { $('back').setAttribute('aria-disabled', strip.scrollLeft < 8); $('forward').setAttribute('aria-disabled', strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8); };
$('back').addEventListener('click', () => strip.scrollBy({ left: -step(), behavior: calm ? 'auto' : 'smooth' }));
$('forward').addEventListener('click', () => strip.scrollBy({ left: step(), behavior: calm ? 'auto' : 'smooth' }));
strip.addEventListener('scroll', ends, { passive: true });
addEventListener('resize', ends);
ends();
$('menu').addEventListener('click', () => $('menu').hidePopover?.());

const tick = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
tick();
setInterval(tick, 5000);
$('year').textContent = new Date().getFullYear();

// The release notes take the place of the list in the page. They are Markdown, shown as plain lines.
function news({ tag_name: tag, body, html_url: page }) {
  const lines = String(body ?? '').split(/\r?\n/).filter((line) => /^\s*[-*] /.test(line)).slice(0, 8)
    .map((line) => line.replace(/^\s*[-*] /, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim());
  if (!lines.length) return;
  $('news-title').textContent = 'What’s new in ' + tag.replace(/^v/i, '');
  const more = Object.assign(document.createElement('li'), { className: 'more' });
  more.append(Object.assign(document.createElement('a'), { href: page, textContent: 'Read the release notes' }));
  $('news-list').replaceChildren(...lines.map((text) => Object.assign(document.createElement('li'), { textContent: text })), more);
}

// The button becomes a download as soon as GitHub has a release with a Windows package.
fetch('https://api.github.com/repos/WormDive/WormDive/releases/latest').then((answer) => answer.ok ? answer.json() : null).then((release) => {
  const file = release?.assets?.find(({ name }) => /\.(?:zip|exe)$/i.test(name));
  if (!file) return;
  $('release').href = file.browser_download_url;
  $('release').textContent = 'Download for Windows';
  $('release-note').textContent = 'Version ' + release.tag_name.replace(/^v/i, '') + ', ' + Math.round(file.size / 1e6) + ' MB. If Windows says it protected your PC, choose More info, then Run anyway. WormDive is not code-signed yet.';
  news(release);
}).catch(() => {});
