import { playable, chapterOk } from './content.js';
import { isDue } from './srs.js';
import { shuffle } from './ui.js';
import { solvable } from './solitaire.js';

const NCAT = 6;
const PER = 3;
const OPEN_AT_START = 3;

export function genLevel(C, p) {
  const all = C.categories.filter((c) => playable(c) && chapterOk(p, c) && (C.cardsByCat.get(c.id) || []).length >= 2);
  const dueIds = Object.entries(p.cards)
    .filter(([id, e]) => isDue(e) && C.cardById.has(id)).map(([id]) => id);
  let last = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const chosen = [];
    const add = (id) => {
      const c = C.catById.get(id);
      if (c && playable(c) && all.includes(c) && !chosen.includes(id) && chosen.length < NCAT) chosen.push(id);
    };
    for (const id of shuffle(dueIds)) {
      if (chosen.length >= 3) break;
      C.cardById.get(id).categoryIds.forEach((cid) => { if (chosen.length < 3) add(cid); });
    }
    for (const id of [...chosen]) (C.catById.get(id).confusableWith || []).forEach(add);
    const sec = chosen.length ? C.catById.get(chosen[0]).sectionId : shuffle(all)[0].sectionId;
    for (const c of shuffle(all).sort((a, b) => (b.sectionId === sec) - (a.sectionId === sec))) add(c.id);
    if (chosen.length < 4) break;
    const set = new Set(chosen);

    const cards = {};
    const order = [];
    let ok = true;
    for (const cat of chosen) {
      const cands = (C.cardsByCat.get(cat) || [])
        .filter((cd) => cd.categoryIds.filter((x) => set.has(x)).length === 1)
        .map((cd) => {
          const e = p.cards[cd.id];
          const due = !!e && isDue(e);
          return { cd, due, score: (due ? 0 : 10) + (e ? e.box + 1 : 0) + Math.random() };
        })
        .sort((a, b) => a.score - b.score)
        .slice(0, PER);
      if (cands.length < 2) { ok = false; break; }
      for (const { cd, due } of cands) {
        cards[cd.id] = { id: cd.id, cat, debt: due };
        order.push(cd.id);
      }
    }
    if (!ok) continue;

    const need = {};
    for (const id of order) need[cards[id].cat] = (need[cards[id].cat] || 0) + 1;
    const stacks = [[], [], [], []];
    shuffle(order).forEach((id, i) => stacks[i % 4].push(id));
    const s = {
      slots: [...chosen.slice(0, OPEN_AT_START), null],
      deck: chosen.slice(OPEN_AT_START),
      stacks, placed: {}
    };
    const L = {
      id: Date.now(), cards, need, s, steps: order.length + 5, stepsMax: order.length + 5, initial: JSON.stringify(s),
      hist: [], errors: [], hints: 0, moves: 0, wrongRun: null, inertia: false, status: 'play'
    };
    last = L;
    if (solvable(L)) return L;
  }
  return last;
}
