import { h, mount, shuffle } from '../ui.js';
import { playable, chapterOk } from '../content.js';
import { INTERVALS, isDue, record, touchDay, readiness } from '../srs.js';

const SESSION = 8;

function buildItems(C, p) {
  const items = [];
  for (const card of C.cards) {
    const cats = card.categoryIds.map((id) => C.catById.get(id)).filter((c) => c && !c.isGroup);
    if (!cats.length || !chapterOk(p, cats[0])) continue;
    items.push({
      bucket: 'cards', key: card.id, card,
      q: 'К какой категории относится: ' + card.text,
      a: cats.map((c) => c.title).join(' / '),
      full: card.full, why: card.why, section: C.sectionById.get(cats[0].sectionId)?.title
    });
  }
  for (const cat of C.categories) {
    const list = C.cardsByCat.get(cat.id) || [];
    if (!playable(cat) || list.length < 2 || !chapterOk(p, cat)) continue;
    items.push({
      bucket: 'recall', key: 'cat:' + cat.id,
      q: 'Назови признаки и примеры: «' + cat.title + '»',
      list: list.map((c) => c.text), why: cat.definition,
      section: C.sectionById.get(cat.sectionId)?.title
    });
  }
  return items;
}

export function pickSession(C, p) {
  const items = buildItems(C, p);
  const due = items.filter((i) => p[i.bucket][i.key] && isDue(p[i.bucket][i.key]));
  const fresh = items.filter((i) => !p[i.bucket][i.key]);
  return [...shuffle(due), ...shuffle(fresh)].slice(0, SESSION);
}

export function cardsScreen(ctx) {
  const { content: C, progress: p } = ctx;
  const queue = pickSession(C, p);
  if (!queue.length) {
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' }, h('button', { class: 'btn', onclick: ctx.go.home, 'aria-label': 'Домой' }, '‹'), h('div', { class: 'title' }, 'Карточки')),
      h('div', { class: 'info good' }, 'На сегодня всё: долгов нет, новых карточек в выбранных главах нет.'),
      h('button', { class: 'btn primary block', onclick: ctx.go.home }, 'Домой')));
    return;
  }
  const before = readiness(C, p);
  const total = queue.length;
  let done = 0, shown = false;
  const results = { ok: 0, partial: 0, no: 0 };
  const missed = [];
  const graded = new Set();

  function grade(item, g) {
    const key = item.bucket + item.key;
    if (!graded.has(key)) {
      graded.add(key);
      record(p, item.bucket, item.key, g);
      results[g]++;
      done++;
    }
    if (g === 'no') {
      if (!missed.includes(item)) missed.push(item);
      queue.splice(Math.min(3, queue.length), 0, item);
    }
    ctx.save();
    shown = false;
    render();
  }

  function render() {
    const item = queue.shift();
    if (!item) return finish();
    queue.unshift(item);
    const body = [h('div', {}, item.q)];
    if (shown) {
      body.push(h('div', { class: 'ans' },
        item.list ? h('ul', { style: 'margin:0;padding-left:18px' }, item.list.map((t) => h('li', {}, t))) : item.a,
        item.full ? h('span', { class: 'why' }, item.full) : null,
        item.why ? h('span', { class: 'why' }, item.why) : null));
    }
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' },
        h('button', { class: 'btn', onclick: ctx.go.home, 'aria-label': 'Домой' }, '‹'),
        h('div', { class: 'title' }, 'Карточки'),
        h('div', { class: 'pill' }, h('small', {}, 'Готово'), done + '/' + total)),
      h('div', { class: 'progressbar' }, h('i', { style: 'width:' + Math.round(100 * done / total) + '%' })),
      h('div', { class: 'qcard' }, body),
      shown
        ? h('div', { class: 'grades' },
            h('button', { class: 'btn g-no', onclick: () => { queue.shift(); grade(item, 'no'); } }, 'Не знал'),
            h('button', { class: 'btn g-mid', onclick: () => { queue.shift(); grade(item, 'partial'); } }, 'Частично'),
            h('button', { class: 'btn g-ok', onclick: () => { queue.shift(); grade(item, 'ok'); } }, 'Знал'))
        : h('button', { class: 'btn primary block', onclick: () => { shown = true; render(); } }, 'Показать ответ')));
  }

  function finish() {
    touchDay(p, { recall: total, done: total });
    ctx.save();
    ctx.go.summary({
      title: 'Карточки пройдены', mode: 'cards', before,
      stars: results.no === 0 ? 3 : results.no <= 2 ? 2 : 1,
      facts: [['Знал', results.ok], ['Частично', results.partial], ['Не знал', results.no]],
      errors: missed.map((i) => ({ card: { text: i.q, full: i.list ? i.list.join('; ') : i.a, why: i.why }, right: null, section: i.section })),
      notes: [], again: () => ctx.go.cards()
    });
  }

  render();
}
