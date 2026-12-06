export const SEO_PAGES = {
  home: {
    label: 'Start', path: '/',
    title: 'Call of Duty – Meta & Waffencheck | eUpdate Gaming',
    description: 'Entdecke die aktuelle Call-of-Duty-Meta für Warzone und Multiplayer. Prüfe deine Loadouts und sieh, was sich seit deiner Spielpause geändert hat.',
  },
  meta: {
    label: 'Meta', path: '/Meta/',
    title: 'Call of Duty Meta & Loadouts | eUpdate Gaming',
    description: 'Finde aktuelle Meta-Loadouts für deinen Spielmodus. Vergleiche Empfehlungen nach Waffenklasse und Distanz und sieh die empfohlenen Aufsätze.',
  },
  checker: {
    label: 'Waffencheck', path: '/Waffencheck/',
    title: 'Call of Duty Waffencheck | eUpdate Gaming',
    description: 'Wähle deine Waffe, Aufsätze und deinen Spielmodus. Vergleiche dein Loadout mit der aktuellen Meta und übernimm passende Änderungen.',
  },
  comeback: {
    label: 'Comeback', path: '/Comeback/',
    title: 'Call of Duty Comeback | eUpdate Gaming',
    description: 'Wiedereinstieg nach einer Call-of-Duty-Spielpause. Sieh, was sich in deinem Spielmodus geändert hat und welche Loadouts und Events aktuell sind.',
  },
  streamers: {
    label: 'Streamer', path: '/Streamer/',
    title: 'Call of Duty Streamer & Loadouts | eUpdate Gaming',
    description: 'Entdecke Call-of-Duty-Creator, ihre veröffentlichten Loadouts und ihre Kanäle auf Twitch, YouTube, TikTok und Instagram.',
  },
  updates: {
    label: 'Aktuelle Infos', path: '/Aktuell/',
    title: 'Call of Duty – Aktuelle Infos & Serverstatus | eUpdate Gaming',
    description: 'Prüfe den Call-of-Duty-Serverstatus und sieh bekannte Fehler, Patchänderungen und aktuelle Events für deinen Spielmodus.',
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
