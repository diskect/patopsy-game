export function indexContent(c) {
  const catById = new Map(c.categories.map((x) => [x.id, x]));
  const cardById = new Map(c.cards.map((x) => [x.id, x]));
  const sectionById = new Map(c.sections.map((x) => [x.id, x]));
  const cardsByCat = new Map();
  for (const card of c.cards) {
    for (const id of card.categoryIds) {
      if (!cardsByCat.has(id)) cardsByCat.set(id, []);
      cardsByCat.get(id).push(card);
    }
  }
  return { ...c, catById, cardById, sectionById, cardsByCat };
}

export const playable = (cat) => !cat.isGroup && (cat.kind === 'classification' || cat.kind === 'syndrome');
export const chapterOk = (p, cat) => !p.settings.chapter || p.settings.chapter === 'all' || cat.sectionId === p.settings.chapter;
export const catLabel = (cat) => cat.short || cat.title;
