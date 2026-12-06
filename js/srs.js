import { today, addDays } from './date.js';

export { addDays };

export const INTERVALS = [0, 1, 2, 4];

/* seen: карта уже повторена сегодня, а срок упёрся в «сегодня» из-за даты экзамена */
const isDue = (e, offset = 0) => (offset === 0 ? e.due <= today() && e.seen !== today() : e.due <= addDays(today(), offset));
export { isDue };

/* outcome: ok | wrong | hint | no  — сбрасывают в ящик 0 (долг, повтор в тот же день);
   forced | partial — ящик не меняют, новая карта получает срок «завтра». */
export function record(p, bucket, key, outcome) {
  const t = today();
  let e = p[bucket][key];
  const isNew = !e;
  if (!e) e = p[bucket][key] = { box: 0, due: t, log: [] };
  if (outcome === 'ok') {
    e.box = Math.min(e.box + 1, INTERVALS.length - 1);
    e.due = addDays(t, INTERVALS[e.box]);
    delete e.seen;
  } else if (outcome === 'wrong' || outcome === 'hint' || outcome === 'no') {
    e.box = 0;
    e.due = t;
    delete e.seen;
  } else if (isNew) {
    e.due = addDays(t, 1);
  } else if (outcome === 'partial') {
    e.due = addDays(t, 1);
  }
  if (p.examDate && e.due > t) {
    const cap = addDays(p.examDate, -1);
    if (e.due > cap) e.due = cap > t ? cap : t;
  }
  if (outcome === 'ok' && e.due <= t) e.seen = t;
  e.log.push([t, outcome]);
  if (e.log.length > 20) e.log.shift();
}

export function debts(p, offset = 0) {
  let n = 0;
  for (const b of ['cards', 'recall']) for (const e of Object.values(p[b])) if (isDue(e, offset)) n++;
  return n;
}

export function daysToExam(p) {
  if (!p.examDate) return null;
  return Math.max(0, Math.round((new Date(p.examDate + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 86400000));
}

export function planToday(C, p) {
  const left = Math.max(1, daysToExam(p) ?? 7);
  const unseen = C.cards.filter((c) => !p.cards[c.id]).length;
  return debts(p) + Math.ceil(unseen / left);
}

export function readiness(C, p) {
  if (!C.cards.length) return 0;
  const ok = C.cards.filter((c) => (p.cards[c.id]?.box || 0) >= 2).length;
  return Math.round((100 * ok) / C.cards.length);
}

export function touchDay(p, delta) {
  const t = today();
  const d = (p.days[t] ||= { levels: 0, moves: 0, firstTryOk: 0, forced: 0, recall: 0, done: 0, plan: null, planDone: false });
  for (const [k, v] of Object.entries(delta)) d[k] = (d[k] || 0) + v;
  if (d.plan != null && d.done >= d.plan) d.planDone = true;
  const s = p.streak;
  if (s.last !== t) {
    s.current = s.last === addDays(t, -1) ? s.current + 1 : 1;
    s.best = Math.max(s.best, s.current);
    s.last = t;
  }
}

export function recap(p) {
  if (!p.examDate) return;
  const cap = addDays(p.examDate, -1);
  const t = today();
  for (const b of ['cards', 'recall']) {
    for (const e of Object.values(p[b])) if (e.due > cap) e.due = cap > t ? cap : t;
  }
}

export function dayPlan(C, p) {
  const d = (p.days[today()] ||= { levels: 0, moves: 0, firstTryOk: 0, forced: 0, recall: 0, done: 0, plan: null, planDone: false });
  if (d.plan == null) d.plan = planToday(C, p);
  return d;
}
