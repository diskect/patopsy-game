import { h, mount, shuffle } from '../ui.js';
import { chapterOk } from '../content.js';
import { isDue, record, touchDay, readiness } from '../srs.js';

let lastCaseId = null;

export const casesAvailable = (C) => (C.cases || []).length > 0;

const starsFor = (score) => (score >= 0.85 ? 3 : score >= 0.55 ? 2 : 1);

/* Случай в старом формате (только clueCardIds) превращаем в новый, чтобы режим не ломался на неполном контенте */
function normalize(C, cs) {
  const clues = cs.clues && cs.clues.length ? cs.clues : (cs.clueCardIds || []).map((id) => {
    const cd = C.cardById.get(id);
    return { id, text: cd.full || cd.text };
  });
  const wrong = cs.wrongOptions && cs.wrongOptions.length
    ? cs.wrongOptions
    : cs.optionCategoryIds.filter((id) => id !== cs.answerCategoryId).map((categoryId) => ({ categoryId }));
  return { ...cs, clues, wrongOptions: wrong, keyClueIds: cs.keyClueIds || [], differential: cs.differential || [] };
}

function pickCase(C, p) {
  const all = (C.cases || []).filter((c) => {
    const a = C.catById.get(c.answerCategoryId);
    return a && chapterOk(p, a);
  });
  if (!all.length) return null;
  const key = (c) => 'case:' + c.id;
  const pool = all.length > 1 ? all.filter((c) => c.id !== lastCaseId) : all;
  const due = pool.filter((c) => p.recall[key(c)] && isDue(p.recall[key(c)]));
  const fresh = pool.filter((c) => !p.recall[key(c)]);
  return shuffle(due)[0] || shuffle(fresh)[0] || shuffle(pool)[0];
}

function debtCards(C, p, catIds) {
  const seen = new Set();
  for (const cid of catIds) {
    const list = (C.cardsByCat.get(cid) || []).filter((c) => c.categoryIds.length === 1);
    const first = list.filter((c) => c.distinctive);
    for (const c of [...first, ...list].slice(0, 3)) if (!seen.has(c.id)) { seen.add(c.id); record(p, 'cards', c.id, 'wrong'); }
  }
}

export function caseScreen(ctx, forceId) {
  const { content: C, progress: p } = ctx;
  const raw = forceId ? C.cases.find((c) => c.id === forceId) : pickCase(C, p);
  if (!raw) {
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' }, h('button', { class: 'btn', onclick: ctx.go.home, 'aria-label': 'Домой' }, '‹'), h('div', { class: 'title' }, 'Клинический случай')),
      h('div', { class: 'info' }, (C.cases || []).length ? 'В выбранных главах случаев нет. Выбери «Все готовые» или главу 4.' : 'Скоро: клинические случаи ещё готовятся.'),
      h('button', { class: 'btn primary block', onclick: ctx.go.home }, 'Домой')));
    return;
  }
  const cs = normalize(C, raw);
  lastCaseId = cs.id;
  const before = readiness(C, p);
  const title = (id) => C.catById.get(id)?.title || id;
  const total = cs.clues.length;

  const variants = cs.variant
    ? [...new Set(C.cases.filter((c) => c.answerCategoryId === cs.answerCategoryId && c.variant).map((c) => c.variant))]
    : [];
  const steps = ['clues', 'syndrome', ...(cs.variant && variants.length > 1 ? ['variant'] : []), 'justify', 'diff'];
  let stepIdx = 0;
  let shown = 1;
  const synOptions = shuffle([cs.answerCategoryId, ...cs.wrongOptions.map((w) => w.categoryId)]);
  const varOptions = shuffle(variants);
  const diffIds = [...new Set([cs.pairWith, ...cs.differential.map((d) => d.syndromeId), ...cs.wrongOptions.map((w) => w.categoryId)].filter((id) => id && id !== cs.answerCategoryId))].slice(0, 4);
  if (cs.pairWith && !diffIds.includes(cs.pairWith)) diffIds[0] = cs.pairWith;
  const diffOptions = shuffle(diffIds);

  const st = {
    synWrong: [], synDone: false, synFeedback: null,
    varWrong: [], varDone: false,
    sel: new Set(), checked: false,
    diffPick: null
  };

  let lastStep = null;
  let scrollTo = null;
  const step = () => steps[stepIdx];
  const next = () => { stepIdx++; render(); };

  const clueNodes = (opts = {}) => cs.clues.slice(0, opts.all ? total : shown).map((c, i) => {
    const key = cs.keyClueIds.includes(c.id);
    const cls = 'clue' + (opts.pick ? ' pick' : '') + (opts.pick && st.sel.has(c.id) ? ' on' : '') +
      (st.checked && opts.pick ? (key ? ' key' : st.sel.has(c.id) ? ' extra' : '') : '');
    const body = [h('small', {}, 'Улика ' + (i + 1) + (st.checked && opts.pick ? (key ? ' · решающая' : st.sel.has(c.id) ? ' · лишняя' : '') : '')), c.text];
    return opts.pick && !st.checked
      ? h('button', { class: cls, 'aria-pressed': st.sel.has(c.id) ? 'true' : 'false', onclick: () => { st.sel.has(c.id) ? st.sel.delete(c.id) : st.sel.add(c.id); render(); } }, body)
      : h('div', { class: cls }, body);
  });

  function render() {
    const s = step();
    const body = [];
    if (s === 'clues') {
      if (cs.intro) body.push(h('div', { class: 'note' }, cs.intro));
      body.push(...clueNodes());
      body.push(h('div', { class: 'row', style: 'margin-top:8px' },
        shown < total ? h('button', { class: 'btn grow', onclick: () => { shown++; scrollTo = '.clue:last-of-type'; render(); } }, 'Ещё улика') : null,
        h('button', { class: 'btn primary grow', onclick: next }, 'Отвечаю')));
    } else if (s === 'syndrome') {
      body.push(h('p', { class: 'muted' }, 'Какой ППС? Ответь про себя, потом выбери.'));
      body.push(...clueNodes());
      body.push(h('div', { class: 'opts' }, synOptions.map((id) => h('button', {
        class: 'btn opt' + (st.synWrong.includes(id) ? ' bad' : '') + (st.synDone && id === cs.answerCategoryId ? ' good' : ''),
        disabled: st.synWrong.includes(id) || st.synDone,
        onclick: () => {
          if (id === cs.answerCategoryId) { st.synDone = true; st.synFeedback = { good: true, text: 'Верно.' }; }
          else {
            st.synWrong.push(id);
            const w = cs.wrongOptions.find((x) => x.categoryId === id);
            st.synFeedback = { good: false, text: 'Не подходит. Посмотри на улики ещё раз; разбор будет в протоколе.' };
          }
          scrollTo = '.info';
          render();
        }
      }, title(id)))));
      if (st.synFeedback) body.push(h('div', { class: 'info ' + (st.synFeedback.good ? 'good' : 'bad'), role: 'status' }, st.synFeedback.text));
      if (!st.synDone && shown < total) body.push(h('button', { class: 'btn block small', onclick: () => { shown++; scrollTo = '.clue:last-of-type'; render(); } }, 'Ещё улика (меньше звёзд)'));
      if (st.synDone) body.push(h('button', { class: 'btn primary block', onclick: next }, 'Дальше'));
    } else if (s === 'variant') {
      body.push(h('p', { class: 'muted' }, 'Какой это вариант?'));
      body.push(h('div', { class: 'opts' }, varOptions.map((v) => h('button', {
        class: 'btn opt' + (st.varWrong.includes(v) ? ' bad' : '') + (st.varDone && v === cs.variant ? ' good' : ''),
        disabled: st.varWrong.includes(v) || st.varDone,
        onclick: () => { if (v === cs.variant) st.varDone = true; else st.varWrong.push(v); scrollTo = '.info'; render(); }
      }, v[0].toUpperCase() + v.slice(1)))));
      if (st.varWrong.length && !st.varDone) body.push(h('div', { class: 'info bad', role: 'status' }, 'Не этот вариант. Посмотри на улики ещё раз.'));
      if (st.varDone) body.push(h('div', { class: 'info good', role: 'status' }, 'Верно: ' + cs.variant + ' вариант.'), h('button', { class: 'btn primary block', onclick: next }, 'Дальше'));
    } else if (s === 'justify') {
      body.push(h('p', { class: 'muted' }, 'Отметь решающие улики (1–' + Math.max(1, cs.keyClueIds.length) + '), на которых держится ответ.'));
      body.push(...clueNodes({ all: true, pick: true }));
      if (!st.checked) body.push(h('button', { class: 'btn primary block', disabled: !st.sel.size, onclick: () => { st.checked = true; scrollTo = '.info'; render(); } }, 'Проверить'));
      else {
        const { hits, extra } = justifyScore();
        body.push(h('div', { class: 'info ' + (hits === cs.keyClueIds.length && !extra ? 'good' : 'bad'), role: 'status' },
          'Решающих найдено: ' + hits + ' из ' + cs.keyClueIds.length + (extra ? '. Лишних отмечено: ' + extra : '') + '.'));
        body.push(h('button', { class: 'btn primary block', onclick: next }, 'Дальше'));
      }
    } else if (s === 'diff') {
      body.push(h('p', { class: 'muted' }, 'С чем легче всего спутать этот случай?'));
      body.push(h('div', { class: 'opts' }, diffOptions.map((id) => h('button', {
        class: 'btn opt' + (st.diffPick === id ? (id === cs.pairWith ? ' good' : ' bad') : ''),
        disabled: !!st.diffPick,
        onclick: () => { st.diffPick = id; scrollTo = '.info'; render(); }
      }, title(id)))));
      if (st.diffPick) {
        body.push(h('div', { class: 'info ' + (st.diffPick === cs.pairWith ? 'good' : 'bad'), role: 'status' },
          st.diffPick === cs.pairWith ? 'Да, это главная пара.' : 'Чаще путают с: ' + title(cs.pairWith) + '.'));
        cs.differential.forEach((d) => body.push(h('div', { class: 'clue' }, h('small', {}, 'Конспект об отличии от: ' + title(d.syndromeId)), d.quote ? '«' + d.quote + '»' : null)));
        body.push(h('button', { class: 'btn primary block', onclick: finish }, 'К протоколу'));
      }
    }
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' },
        h('button', { class: 'btn', onclick: () => { if (stepIdx === 0 || confirm('Выйти? Ход случая не сохранится.')) ctx.go.home(); }, 'aria-label': 'Домой' }, '‹'),
        h('div', { class: 'title' }, 'Клинический случай'),
        h('div', { class: 'pill' }, h('small', {}, 'Шаг'), stepIdx < 2 ? String(stepIdx + 1) : (stepIdx + 1) + '/' + steps.length)),
      h('div', { class: 'progressbar' }, h('i', { style: 'width:' + Math.round(100 * (stepIdx + 1) / steps.length) + '%' })),
      body), s === lastStep);
    lastStep = s;
    if (scrollTo) { document.querySelector(scrollTo)?.scrollIntoView({ block: 'nearest' }); scrollTo = null; }
  }

  function justifyScore() {
    const key = new Set(cs.keyClueIds);
    let hits = 0, extra = 0;
    st.sel.forEach((id) => (key.has(id) ? hits++ : extra++));
    return { hits, extra };
  }

  function finish() {
    const nKey = Math.max(1, cs.keyClueIds.length);
    const synWrong = st.synWrong.length;
    const base = 1 - (0.5 * (shown - 1)) / Math.max(1, total - 1);
    const synScore = synWrong === 0 ? base : synWrong === 1 ? base * 0.4 : 0;
    const hasVar = steps.includes('variant');
    const varScore = st.varWrong.length === 0 ? 1 : st.varWrong.length === 1 ? 0.5 : 0;
    const j = justifyScore();
    const jScore = Math.max(0, Math.min(1, (j.hits - 0.5 * j.extra) / nKey));
    const diffOk = st.diffPick === cs.pairWith;
    const parts = [['Синдром', synScore], ...(hasVar ? [['Вариант', varScore]] : []), ['Обоснование', jScore], ['Дифференциальный диагноз', diffOk ? 1 : 0]];
    const weights = parts.map(([n]) => (n === 'Синдром' ? 2 : 1));
    const avg = parts.reduce((a, [, v], i) => a + v * weights[i], 0) / weights.reduce((a, b) => a + b, 0);

    const clean = synWrong === 0 && st.varWrong.length === 0 && diffOk && j.hits === cs.keyClueIds.length && !j.extra;
    record(p, 'recall', 'case:' + cs.id, clean ? 'ok' : synWrong === 0 && st.varWrong.length === 0 ? 'partial' : 'wrong');
    const confused = new Set();
    if (synWrong) { st.synWrong.forEach((id) => confused.add(id)); confused.add(cs.answerCategoryId); }
    if (!diffOk && st.diffPick) { confused.add(st.diffPick); confused.add(cs.pairWith); }
    if (confused.size) debtCards(C, p, [...confused]);
    touchDay(p, { recall: 1, done: 1 });
    ctx.save();

    const right = C.catById.get(cs.answerCategoryId);
    const q = (o) => o && o.quote ? { quote: o.quote, section: o.section } : null;
    const synName = cs.variant ? right.title.replace(/\s*\(.*\)\s*$/, '') + ', ' + cs.variant + ' вариант' : right.title;
    const keyTexts = cs.clues.filter((c) => cs.keyClueIds.includes(c.id)).map((c) => c.text.replace(/[.\s]+$/, ''));
    const kept = (cs.preserved || []).map((x) => x.quote).filter(Boolean);
    const conclusion = 'Выявлены признаки ' + synName + ': ' + keyTexts.join('; ') + '. Сохранные стороны: ' +
      (kept.length ? kept.map((t) => '«' + t + '»').join('; ') : 'по конспекту не выделяются') + '.';
    ctx.go.summary({
      title: (right.short || right.title) + (cs.variant ? ': ' + cs.variant + ' вариант' : ''), mode: 'case', before, stars: starsFor(avg),
      facts: [['Улик открыто', shown + ' из ' + total], ['Ошибок в синдроме', synWrong], ...(hasVar ? [['Ошибок в варианте', st.varWrong.length]] : [])],
      stepStars: parts.map(([name, v]) => [name, starsFor(v)]),
      errors: [], notes: [],
      debtNote: confused.size ? 'Карточки пары «' + [...confused].map(title).join(' / ') + '» ушли в долги.' : null,
      protocol: {
        conclusion: { text: conclusion, src: cs.conclusion?.quote ? { quote: cs.conclusion.quote, section: 8 } : null },
        answerSrc: q(cs.answer?.source),
        preserved: (cs.preserved || []).filter((x) => x.quote).map((x) => ({ src: { quote: x.quote } })),
        clues: cs.clues.map((c) => ({ text: c.text, key: cs.keyClueIds.includes(c.id), src: q(c.source) })),
        wrong: cs.wrongOptions.filter((w) => w.quote).map((w) => ({ title: title(w.categoryId), src: { quote: w.quote } })),
        differential: cs.differential.filter((d) => d.quote).map((d) => ({ title: title(d.syndromeId), src: { quote: d.quote } }))
      },
      again: () => ctx.go.cas()
    });
  }
  render();
}
