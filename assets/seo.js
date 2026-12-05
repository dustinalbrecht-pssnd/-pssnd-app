export const SEO_PAGES = {
  builder: {
    label: 'Waffencheck', path: '/Bauen/',
    title: 'MW4 Waffencheck – eUpdateGaming',
    description: 'Wähle deine Waffe und Aufsätze für Warzone oder Multiplayer. Der Waffencheck zeigt dir passende Varianten mit Begründung und Quellen.',
  },
  attachments: {
    label: 'Aufsätze', path: '/Aufsaetze/',
    title: 'MW4 Waffenaufsätze auswählen – eUpdateGaming',
    description: 'Wähle passende Aufsätze für deine Modern Warfare 4 Waffe und deinen Spielmodus. Sieh, welche Aufsatzplätze belegt und welche Kombinationen verfügbar sind.',
  },
  events: {
    label: 'News', path: '/News/',
    title: 'Call of Duty News und Events – eUpdateGaming',
    description: 'Lies Aktuelles zu Modern Warfare 4, Warzone und Call of Duty Events. Die Meldungen verlinken ihre Originalquellen.',
  },
};

export function seoForPage(view, config) {
  const page = Object.hasOwn(SEO_PAGES, view) && SEO_PAGES[view];
  if (!page) return null;
  const saved = config?.seoPages?.[view];
  return {
    ...page,
    title: saved?.title || page.title,
    description: saved?.description || page.description,
  };
}

export function applyPageSeo(doc, view, config) {
  const page = seoForPage(view, config);
  if (!page) return;
  doc.title = page.title;
  for (const [attribute, key, value] of [
    ['name', 'description', page.description],
    ['property', 'og:title', page.title],
    ['property', 'og:description', page.description],
  ]) {
    let tag = doc.head.querySelector('meta[' + attribute + '="' + key + '"]');
    if (!tag) {
      tag = doc.createElement('meta');
      tag.setAttribute(attribute, key);
      doc.head.append(tag);
    }
    tag.setAttribute('content', value);
  }
  return true;
}
