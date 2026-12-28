// The guides work without this file. It adds the marked page, the list of headings, the links at the end, copy buttons, and the search.
'use strict';
const $ = (id) => document.getElementById(id);
const article = document.querySelector('article');
const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const links = [...document.querySelectorAll('#pages a')];
const plain = (address) => new URL(address, location).pathname.replace(/index\.html$/, '').replace(/\.html$/, '');

// Which page this is, and what comes before and after it.
const here = links.findIndex((link) => plain(link.href) === plain(location));
if (here >= 0) {
  links[here].setAttribute('aria-current', 'page');
  const side = $('side');
  if (links[here].offsetTop > side.clientHeight - 60) side.scrollTop = links[here].offsetTop - side.clientHeight / 2;
  const near = make('nav', { className: 'next', ariaLabel: 'Next guides' });
  for (const [link, word, name] of [[links[here - 1], 'Previous', 'back'], [links[here + 1], 'Next', 'forward']])
    if (link) near.append(make('a', { href: link.href, className: name }, make('span', { textContent: word }), link.textContent));
  article.append(near);
}

// The headings of this page.
const heads = [...article.querySelectorAll('h2[id]')];
if (heads.length > 1) {
  const list = make('ul');
  for (const head of heads) list.append(make('li', {}, make('a', { href: '#' + head.id, textContent: head.textContent })));
  $('contents').append(make('h2', { textContent: 'On this page' }), list);
  const mark = () => {
    const end = innerHeight + scrollY > document.documentElement.scrollHeight - 4;
    const now = end ? heads.at(-1) : heads.findLast((head) => head.getBoundingClientRect().top < innerHeight * 0.3);
    for (const link of list.querySelectorAll('a')) if (now && link.hash === '#' + now.id) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}
for (const head of article.querySelectorAll('h2[id], h3[id]'))
  head.append(make('a', { className: 'anchor', href: '#' + head.id, textContent: '#', ariaLabel: 'Link to “' + head.textContent + '”' }));

for (const code of article.querySelectorAll('.code')) {
  const button = make('button', { type: 'button', className: 'copy', textContent: 'Copy' });
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code.querySelector('pre').textContent.trimEnd()); button.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(code.querySelector('pre')); button.textContent = 'Press Ctrl+C'; }
    setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
  code.classList.add('can-copy');
  code.append(button);
}

// The search reads the guides themselves the first time it is used, so there is no index to keep up to date. Nothing you type leaves the page.
const field = $('find');
const found = $('found');
let sections;
function load() {
  return sections ??= Promise.allSettled([...new Set(links.map((link) => link.href))].map(async (address) => {
    const answer = await fetch(address);
    if (!answer.ok) throw new Error('No answer');
    const page = new DOMParser().parseFromString(await answer.text(), 'text/html').querySelector('article');
    const title = page.querySelector('h1').textContent.trim();
    // Table cells and list items would run together otherwise.
    for (const node of page.querySelectorAll('td, th, li, p, pre')) node.append(' ');
    const parts = [];
    for (const node of page.children) {
      if (/^H[1-3]$/.test(node.tagName)) parts.push({ title, head: node.textContent.trim(), address: address + (node.tagName !== 'H1' && node.id ? '#' + node.id : ''), text: '' });
      else if (parts.length) parts.at(-1).text += ' ' + node.textContent;
    }
    return parts.map((part) => ({ ...part, text: part.text.replace(/\s+/g, ' ').trim() }));
  })).then((pages) => {
    // One guide that cannot be read must not stop the search in the others.
    const read = pages.filter(({ value }) => value).flatMap(({ value }) => value);
    if (!read.length) throw new Error('No guide could be read');
    return read;
  }).catch((error) => { sections = null; throw error; });
}

function snippet(text, words) {
  const at = Math.max(0, Math.min(...words.map((word) => text.toLowerCase().indexOf(word)).filter((index) => index >= 0), Infinity));
  if (at === Infinity) return [text.slice(0, 110)];
  const start = at < 40 ? 0 : text.lastIndexOf(' ', at - 30) + 1;
  const piece = (start ? '…' : '') + text.slice(start, start + 120) + '…';
  const pattern = new RegExp('(' + words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return piece.split(pattern).map((bit, index) => index % 2 ? make('mark', { textContent: bit }) : bit);
}

async function search() {
  const words = field.value.toLowerCase().split(/\s+/).filter(Boolean);
  const note = $('search-note');
  $('pages').hidden = words.length > 0;
  found.hidden = note.hidden = !words.length;
  if (!words.length) return;
  let all;
  try { all = await load(); } catch { found.replaceChildren(); note.textContent = 'The guides could not be read. Search needs the website, so it does not work on a copy opened from a folder.'; return; }
  if (words.join(' ') !== field.value.toLowerCase().split(/\s+/).filter(Boolean).join(' ')) return;
  const score = ({ title, head, text }, every) => {
    let sum = 0;
    for (const word of words) {
      const points = (head.toLowerCase().includes(word) ? 8 : 0) + (title.toLowerCase().includes(word) ? 4 : 0) + Math.min(3, text.toLowerCase().split(word).length - 1);
      if (!points && every) return 0;
      sum += points;
    }
    return sum;
  };
  const best = (every) => all.map((part) => ({ part, points: score(part, every) })).filter(({ points }) => points).sort((one, other) => other.points - one.points).slice(0, 12);
  let hits = best(true);
  // No part has every word, so parts with some of them are better than nothing.
  if (!hits.length) hits = best(false);
  found.replaceChildren(...hits.map(({ part }) => make('li', {}, make('a', { href: part.address },
    make('strong', { textContent: part.head === part.title ? part.title : part.title + ': ' + part.head }), make('span', {}, ...snippet(part.text, words))))));
  note.textContent = hits.length ? hits.length === 12 ? 'The 12 best matches' : hits.length + (hits.length === 1 ? ' match' : ' matches') : 'Nothing found. Try fewer or shorter words.';
}
field.addEventListener('input', search);
field.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && field.value) { event.preventDefault(); field.value = ''; search(); }
  if (event.key === 'Enter' || event.key === 'ArrowDown') { event.preventDefault(); found.querySelector('a')?.focus(); }
});
found.addEventListener('keydown', (event) => {
  const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!move) return;
  event.preventDefault();
  const all = [...found.querySelectorAll('a')];
  (all[all.indexOf(document.activeElement) + move] ?? field).focus();
});
found.addEventListener('click', () => $('side').matches(':popover-open') && $('side').hidePopover());
addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea')) return;
  event.preventDefault();
  if (!field.checkVisibility()) $('side').showPopover();
  field.focus();
});
$('search').hidden = false;
