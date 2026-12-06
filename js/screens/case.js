import { h, mount, shuffle } from '../ui.js';
import { chapterOk } from '../content.js';
import { isDue, record, touchDay, readiness } from '../srs.js';
import { plural } from './home.js';

export function casesAvailable(C) { return (C.cases || []).length > 0; }

export function caseScreen(ctx) {
  const { content: C, progress: p } = ctx;
  const all = (C.cases || []).filter((c) => { const a = C.catById.get(c.answerCategoryId); return a && chapterOk(p, a); });
  if (!all.length) {
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' }, h('button', { class: 'btn', onclick: ctx.go.home, 'aria-label': 'Домой' }, '‹'), h('div', { class: 'title' }, 'Клинический случай')),
      h('div', { class: 'info' }, 'Скоро: клинические случаи ещё готовятся.'),
      h('button', { class: 'btn primary block', onclick: ctx.go.home }, 'Домой')));
    return;
  }
  const key = (c) => 'case:' + c.id;
  const due = all.filter((c) => p.recall[key(c)] && isDue(p.recall[key(c)]));
  const fresh = all.filter((c) => !p.recall[key(c)]);
  const cs = shuffle(due)[0] || shuffle(fresh)[0] || shuffle(all)[0];
  const before = readiness(C, p);
  let shownClues = 1, phase = 'think';
  const wrong = [];
  const options = shuffle(cs.optionCategoryIds);

  function pick(id) {
    if (id === cs.answerCategoryId) return finish();
    wrong.push(id);
    if (shownClues < cs.clueCardIds.length) shownClues++;
    render();
  }

  function render() {
    const clues = cs.clueCardIds.slice(0, shownClues).map((id, i) => {
      const cd = C.cardById.get(id);
      return h('div', { class: 'clue' }, h('small', {}, 'Улика ' + (i + 1)), cd.full || cd.text);
    });
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' },
        h('button', { class: 'btn', onclick: ctx.go.home, 'aria-label': 'Домой' }, '‹'),
        h('div', { class: 'title' }, 'Клинический случай'),
        h('div', { class: 'pill' }, h('small', {}, 'Улик'), shownClues + '/' + cs.clueCardIds.length)),
      h('p', { class: 'muted' }, 'Что за нарушение или синдром? Чем меньше улик понадобилось, тем больше звёзд.'),
      clues,
      phase === 'think'
        ? h('div', { class: 'opts' },
            h('div', { class: 'info' }, 'Сначала назови ответ про себя.'),
            h('button', { class: 'btn primary block', onclick: () => { phase = 'pick'; render(); } }, 'Показать варианты'),
            shownClues < cs.clueCardIds.length
              ? h('button', { class: 'btn block', style: 'margin-top:8px', onclick: () => { shownClues++; render(); } }, 'Ещё улика') : null)
        : h('div', { class: 'opts' },
            options.map((id) => h('button', { class: 'btn opt' + (wrong.includes(id) ? ' bad' : ''), disabled: wrong.includes(id), onclick: () => pick(id) }, C.catById.get(id).title)),
            shownClues < cs.clueCardIds.length
              ? h('button', { class: 'btn block small', style: 'margin-top:8px', onclick: () => { shownClues++; render(); } }, 'Ещё улика (теряю звезду)') : null)));
  }

  function finish() {
    const n = wrong.length;
    const starsN = n === 0 && shownClues <= 1 ? 3 : n === 0 ? 2 : 1;
    record(p, 'recall', key(cs), n === 0 ? 'ok' : 'wrong');
    touchDay(p, { recall: 1, done: 1 });
    ctx.save();
    const right = C.catById.get(cs.answerCategoryId);
    const notes = [cs.explanation];
    if (right.confusableWith?.length) notes.push('Дифференцируется с: ' + right.confusableWith.map((id) => C.catById.get(id)?.title).filter(Boolean).join('; ') + '.');
    ctx.go.summary({
      title: 'Правильно: ' + right.title, mode: 'case', before, stars: starsN,
      facts: [['Улик использовано', shownClues + ' из ' + cs.clueCardIds.length], ['Ошибок', n]],
      errors: wrong.map((id) => ({ card: { text: 'Ответ: ' + C.catById.get(id).title }, right: right.title, put: null })),
      clues: cs.clueCardIds.map((id) => { const cd = C.cardById.get(id); return (cd.full || cd.text) + (cd.why ? ' (' + cd.why + ')' : ''); }),
      notes, again: () => ctx.go.cas()
    });
  }
  render();
}
