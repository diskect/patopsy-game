import { h, mount, shuffle } from '../ui.js';
import { debts, readiness, daysToExam, dayPlan, recap } from '../srs.js';
import { today } from '../storage.js';

export function homeScreen(ctx) {
  const { content: C, progress: p } = ctx;
  const days = daysToExam(p);
  const chapter = p.settings.chapter || 'all';
  const setChapter = (id) => { p.settings.chapter = id; ctx.save(); homeScreen(ctx); };

  const hasLevel = p.level && p.level.state && Object.keys(p.level.state.cards).every((id) => C.cardById.has(id));
  const dueNow = debts(p);
  const day = dayPlan(C, p);
  ctx.save();

  const chapters = C.sections.map((s) => {
    const ready = C.categories.some((c) => c.sectionId === s.id) && C.cards.some((cd) => C.catById.get(cd.categoryIds[0])?.sectionId === s.id);
    return h('button', {
      class: 'chip' + (chapter === s.id ? ' on' : ''), disabled: !ready,
      onclick: () => setChapter(s.id)
    }, s.number + '. ' + s.title + (ready ? '' : ' (скоро)'));
  });

  const exam = h('input', { class: 'date', type: 'date', value: p.examDate || '', min: today(),
    'aria-label': 'Дата экзамена',
    onchange: (e) => {
      if (e.target.value && e.target.value >= today()) { p.examDate = e.target.value; recap(p); const d = p.days[today()]; if (d) d.plan = null; ctx.save(); }
      homeScreen(ctx);
    } });

  mount(h('div', { class: 'screen' },
    h('h1', {}, 'Патопсихология'),
    h('p', { class: 'muted' }, 'Тренажёр к экзамену по патопсихологии.'),
    h('div', { class: 'plan' },
      days == null ? 'Укажи дату экзамена' : 'До экзамена ' + days + ' ' + plural(days, 'день', 'дня', 'дней') + '. ',
      h('b', {}, 'План на сегодня: ' + day.plan + ' ' + plural(day.plan, 'карта', 'карты', 'карт') + ', сделано ' + Math.min(day.done, day.plan))),
    h('div', { class: 'stats' },
      stat(readiness(C, p) + '%', 'готовность'),
      stat(dueNow, 'долгов'),
      stat(p.streak.current, 'дней подряд')),

    h('button', { class: 'tile rec', onclick: () => { if (!hasLevel || confirm('Начатый уровень пропадёт. Начать новый?')) ctx.go.level(false); } },
      h('b', {}, 'А. Пасьянс-классификация', h('span', { class: 'badge' }, 'рекомендуем')),
      h('span', {}, 'Разложи признаки по категориям: тап на карту, тап на категорию.')),
    hasLevel ? h('button', { class: 'btn block small', style: 'margin:-4px 0 10px', onclick: () => ctx.go.level(true) }, 'Продолжить начатый уровень') : null,
    h('button', { class: 'tile', onclick: () => ctx.go.cards() },
      h('b', {}, 'Б. Карточки'),
      h('span', {}, 'Вспомни ответ, проверь себя. Долги повторяются здесь же.')),
    h('button', { class: 'tile', onclick: () => ctx.go.cas() },
      h('b', {}, 'В. Клинический случай', (C.cases || []).length ? null : h('span', { class: 'badge' }, 'скоро')),
      h('span', {}, 'Улики по одной: синдром, вариант, обоснование, дифференциальный диагноз, протокол с цитатами.')),

    h('h2', {}, 'Главы'),
    h('div', { class: 'chips' },
      h('button', { class: 'chip' + (chapter === 'all' ? ' on' : ''), onclick: () => setChapter('all') }, 'Все готовые'),
      chapters),

    h('h2', {}, 'Настройки'),
    h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Дата экзамена'), exam),
    h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { class: 'btn small grow', onclick: () => exportProgress(p) }, 'Скопировать прогресс'),
      h('button', { class: 'btn small grow', onclick: () => {
        if (confirm('Стереть весь прогресс?')) { localStorage.removeItem('patopsy.progress.v1'); location.reload(); }
      } }, 'Сбросить')),
    h('p', { class: 'muted' }, 'Версия контента: ' + C.contentVersion + '. Карты без пометки «проверено» сверены с конспектом не полностью.')
  ));
}

const stat = (v, l) => h('div', { class: 'stat' }, h('b', {}, String(v)), h('span', {}, l));

export function plural(n, a, b, c) {
  const m = n % 100, d = n % 10;
  if (m > 10 && m < 15) return c;
  if (d === 1) return a;
  if (d > 1 && d < 5) return b;
  return c;
}

async function exportProgress(p) {
  const s = JSON.stringify(p);
  try { await navigator.clipboard.writeText(s); alert('Прогресс скопирован'); }
  catch (e) { prompt('Скопируй текст', s); }
}
