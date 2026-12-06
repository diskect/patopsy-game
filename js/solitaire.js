const clone = (o) => JSON.parse(JSON.stringify(o));

export function moves(L) {
  const m = [];
  L.s.stacks.forEach((st, i) => {
    if (!st.length) return;
    const id = st[st.length - 1];
    const slot = L.s.slots.indexOf(L.cards[id].cat);
    if (slot >= 0) m.push({ stack: i, id, slot });
  });
  return m;
}

export const isEmpty = (L) => L.s.stacks.every((st) => !st.length);
export const canOpen = (L) => L.s.deck.length > 0 && L.s.slots.includes(null);

function applyPlace(L, id, slot) {
  const s = L.s;
  const cat = s.slots[slot];
  const si = s.stacks.findIndex((st) => st[st.length - 1] === id);
  s.stacks[si].pop();
  s.placed[cat] = (s.placed[cat] || 0) + 1;
  if (s.placed[cat] >= L.need[cat]) s.slots[slot] = null;
}

function applyOpen(L) {
  if (!canOpen(L)) return false;
  L.s.slots[L.s.slots.indexOf(null)] = L.s.deck.shift();
  return true;
}

/* Жадная раскладка: ставим всё, что можно; открываем колоду, только когда ходов нет.
   Открывать раньше срока не выгоднее, поэтому уровень разрешим тогда и только тогда, когда это проходит. */
export function solvable(L) {
  const c = { ...L, s: clone(L.s) };
  for (let i = 0; i < 1000; i++) {
    const mv = moves(c);
    if (mv.length) applyPlace(c, mv[0].id, mv[0].slot);
    else if (isEmpty(c)) return true;
    else if (!applyOpen(c)) return false;
  }
  return false;
}

function snapshot(L, ok = false, id = null) {
  L.hist.push({ s: JSON.stringify(L.s), ok, id });
  if (L.hist.length > 40) L.hist.shift();
}

export function open(L) {
  if (!canOpen(L)) return false;
  snapshot(L);
  applyOpen(L);
  return true;
}

export function place(L, id, slot) {
  const cat = L.s.slots[slot];
  if (!cat) return { type: 'empty' };
  const card = L.cards[id];
  if (card.cat === cat) {
    snapshot(L, true, id);
    if (L.s.deck.length === 0 && L.s.slots.filter(Boolean).length === 1) card.forced = true;
    applyPlace(L, id, slot);
    L.wrongRun = null;
    L.moves++;
    L.steps--;
    const done = isEmpty(L);
    if (L.steps <= 0 && !done) L.status = 'out';
    return { type: 'ok', done };
  }
  card.wrong = true;
  L.steps--;
  L.moves++;
  L.errors.push({ id, put: cat, right: card.cat });
  const run = L.wrongRun && L.wrongRun.cat === cat ? L.wrongRun.n + 1 : 1;
  L.wrongRun = { cat, n: run };
  if (run >= 3) L.inertia = true;
  if (L.steps <= 0) L.status = 'out';
  return { type: 'wrong', inertia: run === 3 };
}

export function undo(L) {
  if (!L.hist.length) return false;
  const h = L.hist.pop();
  L.s = JSON.parse(h.s);
  if (h.ok) {
    L.steps++;
    if (L.cards[h.id]) L.cards[h.id].forced = false;
    if (L.status === 'out') L.status = 'play';
  }
  return true;
}

export function hint(L) {
  const mv = moves(L);
  if (mv.length) {
    L.cards[mv[0].id].hint = true;
    L.hints++;
    return mv[0];
  }
  return canOpen(L) ? { open: true } : null;
}

export const stuck = (L) => !isEmpty(L) && moves(L).length === 0 && !canOpen(L);

export function restart(L) {
  L.s = JSON.parse(L.initial);
  L.steps = L.stepsMax;
  L.status = 'play';
  L.hist = [];
  L.wrongRun = null;
}
