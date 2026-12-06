import { load, save } from './storage.js';
import { indexContent } from './content.js';
import { h, mount } from './ui.js';
import { homeScreen } from './screens/home.js';
import { levelScreen } from './screens/level.js';
import { cardsScreen } from './screens/cards.js';
import { caseScreen } from './screens/case.js';
import { summaryScreen } from './screens/summary.js';

async function boot() {
  let C;
  try {
    const r = await fetch('content/content.json');
    C = indexContent(await r.json());
  } catch (e) {
    mount(h('div', {}, h('h1', {}, 'Не удалось загрузить контент'), h('p', { class: 'muted' }, String(e))));
    return;
  }
  const p = load();
  p.contentVersionSeen = C.contentVersion;
  const ctx = { content: C, progress: p, save: () => save(p) };
  ctx.go = {
    home: () => homeScreen(ctx),
    level: (resume) => levelScreen(ctx, resume),
    cards: () => cardsScreen(ctx),
    cas: () => caseScreen(ctx),
    summary: (r) => summaryScreen(ctx, r)
  };
  save(p);
  ctx.go.home();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

boot();
