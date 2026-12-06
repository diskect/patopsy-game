import { h, mount, stars } from '../ui.js';
import { debts, readiness } from '../srs.js';

export function summaryScreen(ctx, r) {
  const { content: C, progress: p } = ctx;
  const after = readiness(C, p);
  mount(h('div', { class: 'screen' },
    h('h1', {}, r.title),
    h('div', { class: 'stars' }, stars(r.stars)),
    r.facts.map(([k, v]) => h('div', { class: 'kv' }, h('span', {}, k), h('b', {}, String(v)))),
    h('div', { class: 'kv' }, h('span', {}, 'Готовность'), h('b', {}, r.before + '% → ' + after + '%')),
    h('div', { class: 'kv' }, h('span', {}, 'Долгов сегодня / завтра'), h('b', {}, debts(p) + ' / ' + debts(p, 1))),
    (r.notes || []).map((t) => h('div', { class: 'note' }, t)),
    r.clues ? [h('h2', {}, 'Разбор улик'), r.clues.map((t) => h('div', { class: 'err' }, t))] : null,
    r.errors.length ? h('h2', {}, 'Протокол: что разобрать') : h('p', { class: 'muted' }, 'Ошибок нет.'),
    r.errors.map((e) => h('div', { class: 'err' },
      h('b', {}, e.card.text),
      e.card.full ? h('div', {}, e.card.full) : null,
      e.put ? h('div', {}, 'Положил: ' + e.put) : null,
      e.right ? h('div', {}, 'Правильно: ' + e.right) : null,
      e.card.why ? h('div', { class: 'muted' }, e.card.why) : null,
      e.section ? h('div', { class: 'src' }, 'Конспект, раздел: ' + e.section) : null,
      e.card.verified === false ? h('div', { class: 'unv' }, 'Карта не сверена с преподавателем') : null)),
    r.skipped && r.skipped.length ? [h('h2', {}, 'Не успел разложить'), r.skipped.map((c) => h('div', { class: 'err' }, c.text))] : null,
    h('div', { class: 'row', style: 'margin-top:12px' },
      h('button', { class: 'btn primary grow', onclick: r.again }, 'Ещё'),
      h('button', { class: 'btn grow', onclick: ctx.go.home }, 'Домой'))
  ));
}
