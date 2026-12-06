import { h, mount, stars } from '../ui.js';
import { catLabel } from '../content.js';
import { genLevel } from '../level-gen.js';
import * as S from '../solitaire.js';
import { record, readiness, touchDay } from '../srs.js';

export function levelScreen(ctx, resume) {
  const { content: C, progress: p } = ctx;
  let L = resume && p.level ? p.level.state : null;
  if (!L) L = genLevel(C, p);
  if (!L) { mount(h('div', {}, h('p', {}, 'Недостаточно карт для уровня.'), h('button', { class: 'btn', onclick: ctx.go.home }, 'Домой'))); return; }
  const before = readiness(C, p);
  let sel = null, hintMove = null, msg = null, msgKind = '', shakeId = null, shakeSlot = null;
  let revealed = L.status === 'out';

  const persist = () => { p.level = { seed: L.id, state: L }; ctx.save(); };
  const say = (t, k = '') => { msg = t; msgKind = k; };

  function finish() {
    const placed = (id) => !L.s.stacks.some((st) => st.includes(id));
    const ids = Object.keys(L.cards);
    let okCount = 0, forced = 0;
    for (const id of ids) {
      const c = L.cards[id];
      let o = 'ok';
      if (!placed(id)) o = 'wrong';
      else if (c.wrong) o = 'wrong';
      else if (c.hint) o = 'hint';
      else if (c.forced) o = 'forced';
      record(p, 'cards', id, o);
      if (o === 'ok') okCount++;
      if (o === 'forced') forced++;
    }
    touchDay(p, { levels: 1, moves: L.moves, firstTryOk: okCount, forced, done: ids.length });
    p.level = null;
    ctx.save();
    const n = L.errors.length;
    const starsN = n === 0 ? 3 : n <= 2 ? 2 : 1;
    const errors = L.errors.map((e) => {
      const card = C.cardById.get(e.id);
      const right = C.catById.get(e.right);
      return {
        card, put: C.catById.get(e.put)?.title, right: right.title,
        section: C.sectionById.get(right.sectionId)?.title
      };
    });
    const skipped = ids.filter((id) => !placed(id)).map((id) => C.cardById.get(id));
    const notes = [];
    if (L.inertia && p.settings.jokes) notes.push('Три раза подряд карты ушли в одну и ту же неверную категорию. Похоже на инертность: трудно переключиться.');
    ctx.go.summary({
      title: L.status === 'out' ? 'Шаги кончились' : 'Уровень пройден',
      stars: starsN, before, mode: 'level',
      facts: [['Освоено с первого раза', okCount + ' из ' + ids.length], ['Ошибок', n], ['Подсказок', L.hints]],
      errors, skipped, notes, again: () => ctx.go.level(false)
    });
  }

  function afterMove(res) {
    if (res.type === 'ok') say(res.done ? 'Все карты разложены!' : '', '');
    if (res.type === 'wrong') {
      shakeId = sel; shakeSlot = res.slot;
      say('Не подходит. Шаг потрачен.' + (res.inertia && p.settings.jokes ? ' Три раза в одну категорию подряд.' : ''), 'bad');
    }
    persist();
    if (S.isEmpty(L) || L.status === 'out') {
      if (L.status === 'out' && !S.isEmpty(L)) { revealed = true; render(); return; }
      finish();
      return;
    }
    render();
  }

  function tapSlot(i) {
    hintMove = null;
    if (!sel) return;
    if (!L.s.slots[i]) { say('Сначала открой категорию кнопкой «Открыть».'); render(); return; }
    const id = sel;
    const res = S.place(L, id, i);
    res.slot = i;
    if (res.type === 'ok') sel = null;
    afterMove(res);
    shakeId = null; shakeSlot = null;
  }

  function tapCard(id, isTop) {
    hintMove = null;
    if (!isTop) return;
    sel = sel === id ? null : id;
    say('');
    render();
  }

  function render() {
    const s = L.s;
    const card = sel ? C.cardById.get(sel) : null;
    const slots = s.slots.map((cat, i) => {
      if (!cat) return h('button', { class: 'slot', 'aria-label': 'Пустой слот', onclick: () => tapSlot(i) });
      const c = C.catById.get(cat);
      return h('button', {
        class: 'slot full' + (sel ? ' target' : '') + (hintMove && hintMove.slot === i ? ' hint' : '') + (shakeSlot === i ? ' shake' : ''),
        onclick: () => tapSlot(i), 'aria-label': c.title
      }, h('div', { class: 'hd' }, h('span', {}, (s.placed[cat] || 0) + '/' + L.need[cat])), h('div', { class: 'bd' }, catLabel(c)));
    });
    const stacks = s.stacks.map((st) => h('div', { class: 'stack' },
      st.map((id, k) => {
        const top = k === st.length - 1;
        if (!top) return h('div', { class: 'down' });
        const cd = C.cardById.get(id);
        return h('button', {
          class: 'pcard' + (sel === id ? ' sel' : '') + (L.cards[id].debt ? ' debt' : '') +
            (hintMove && hintMove.id === id ? ' hint' : '') + (revealed ? ' reveal' : '') + (shakeId === id ? ' shake' : ''),
          onclick: () => tapCard(id, true)
        }, cd.text);
      })));
    const dead = S.stuck(L);
    const info = card
      ? h('div', { class: 'info' }, card.full || card.text)
      : dead
        ? h('div', { class: 'info bad' }, 'Тупик: ходов нет. Нажми «Отмена» или «Сбросить».')
        : h('div', { class: 'info ' + msgKind }, msg || 'Тапни верхнюю карту, потом категорию, куда она подходит.');

    const open = S.canOpen(L);
    mount(h('div', { class: 'screen' },
      h('div', { class: 'topbar' },
        h('button', { class: 'btn', 'aria-label': 'Домой', onclick: ctx.go.home }, '‹'),
        h('div', { class: 'title' }, 'Пасьянс'),
        h('div', { class: 'pill', 'aria-label': 'Шаги' }, h('small', {}, 'Шаги'), String(Math.max(0, L.steps)))),
      h('div', { class: 'row' },
        h('button', { class: 'deck grow' + (hintMove && hintMove.open ? ' hint' : ''), disabled: !open || revealed,
          onclick: () => { hintMove = null; S.open(L); persist(); render(); } },
          'Открыть категорию · ' + s.deck.length),
        h('button', { class: 'btn small', disabled: revealed, onclick: () => { if (!confirm('Сбросить уровень? Ошибки останутся в протоколе.')) return; S.restart(L); sel = null; say('Уровень начат заново.'); persist(); render(); } }, 'Сбросить')),
      h('div', { class: 'board' }, slots),
      h('div', { class: 'board' }, stacks),
      revealed ? revealPanel() : info,
      revealed ? null : h('div', { class: 'tools' },
        h('button', { class: 'btn', onclick: () => {
          const m = S.hint(L);
          hintMove = m;
          sel = null;
          say(m ? (m.open ? 'Подходящих карт нет: открой категорию.' : 'Подсказка: карта считается «не знал» и уйдёт в долги.') : 'Ходов нет.');
          persist(); render();
        } }, 'Подсказка'),
        h('button', { class: 'btn', disabled: !L.hist.length, onclick: () => { S.undo(L); sel = null; say('Ход отменён. Ошибки остаются в протоколе.'); persist(); render(); } }, 'Отмена'),
        h('button', { class: 'btn', disabled: !open, onclick: () => { hintMove = null; S.open(L); persist(); render(); } }, 'Открыть'))
    ));
  }

  function revealPanel() {
    const left = L.s.stacks.flat();
    return h('div', {},
      h('div', { class: 'info bad' }, 'Шаги кончились. Оставшиеся карты: правильный ответ ниже, они уйдут в долги.'),
      h('ul', { class: 'reveal-list' }, left.map((id) => h('li', {}, C.cardById.get(id).text + ' → ' + C.catById.get(L.cards[id].cat).title))),
      h('button', { class: 'btn primary block', onclick: finish }, 'К протоколу'));
  }

  persist();
  render();
}
