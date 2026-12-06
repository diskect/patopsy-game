const KEY = 'patopsy.progress.v1';

import { today, addDays } from './date.js';

export { today };

function fresh() {
  return {
    schema: 1, examDate: addDays(today(), 7), contentVersionSeen: null,
    cards: {}, recall: {}, days: {},
    streak: { current: 0, best: 0, last: null },
    level: null, flags: {}, settings: { jokes: true }
  };
}

export function load() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    if (p && p.schema === 1) return { ...fresh(), ...p };
  } catch (e) { /* повреждённые данные: начинаем заново */ }
  return fresh();
}

export function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* переполнение или приватный режим */ }
}
