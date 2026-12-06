import { h, mount, stars } from '../ui.js';
import { debts, readiness } from '../srs.js';

const quote = (src) => (src && src.quote
  ? h('details', { class: 'quote' },
      h('summary', {}, 'Цитата из конспекта' + (src.section ? ', раздел ' + src.section : '')),
      h('p', {}, '«' + src.quote + '»'))
  : null);

function protocol(pr) {
  return h('div', { class: 'protocol' },
    h('h2', {}, 'Протокол'),
    pr.conclusion ? h('div', { class: 'err' }, h('b', {}, 'Заключение'), pr.conclusion.text, quote(pr.conclusion.src)) : null,
    pr.answerSrc ? h('div', { class: 'err' }, h('b', {}, 'Чем подтверждён ответ'), quote(pr.answerSrc)) : null,
    pr.preserved.length ? h('div', { class: 'err' }, h('b', {}, 'Сохранные стороны'),
      pr.preserved.map((x) => h('div', { class: 'pv' }, '• ' + x.text, quote(x.src)))) : null,
    h('h2', {}, 'Улики'),
    pr.clues.map((c) => h('div', { class: 'err' + (c.key ? ' keyed' : '') }, c.key ? h('span', { class: 'src' }, '★ решающая') : null, c.text, quote(c.src))),
    pr.wrong.length ? h('h2', {}, 'Почему не подходят другие') : null,
    pr.wrong.map((w) => h('div', { class: 'err' }, h('b', {}, w.title), w.why, quote(w.src))),
    pr.differential.length ? h('h2', {}, 'Дифференциальный диагноз') : null,
    pr.differential.map((d) => h('div', { class: 'err' }, h('b', {}, 'Не ' + d.title), d.why, quote(d.src))));
}

export function summaryScreen(ctx, r) {
  const { content: C, progress: p } = ctx;
  const after = readiness(C, p);
  mount(h('div', { class: 'screen' },
    h('h1', {}, r.title),
    h('div', { class: 'stars' }, stars(r.stars)),
    r.facts.map(([k, v]) => h('div', { class: 'kv' }, h('span', {}, k), h('b', {}, String(v)))),
    h('div', { class: 'kv' }, h('span', {}, 'Готовность'), h('b', {}, r.before + '% → ' + after + '%')),
    h('div', { class: 'kv' }, h('span', {}, 'Долгов сегодня / завтра'), h('b', {}, debts(p) + ' / ' + debts(p, 1))),
    r.stepStars ? h('div', {}, r.stepStars.map(([n, v]) => h('div', { class: 'kv' }, h('span', {}, n), h('b', { class: 'ministars' }, stars(v))))) : null,
    r.debtNote ? h('div', { class: 'note' }, r.debtNote) : null,
    r.protocol ? protocol(r.protocol) : null,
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
