import { text as t } from './app-sprache.js';
import { MODE_LABELS } from './eupdate-2-daten.js';

const HERO = new URL('./bilder/eupdate-2/character.webp', import.meta.url).href;

const ICONS = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  weaponCheck: '<circle cx="12" cy="12" r="8"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M8 12l3 3 5-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/>',
  headset: '<path d="M4 13v-2a8 8 0 0 1 16 0v5a4 4 0 0 1-4 4h-3M4 12h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2v-2a1 1 0 0 1 1-1zm16 0h-2a2 2 0 0 0-2 2v2a1 1 0 0 0 1 1h2a2 2 0 0 0 2-2v-2a1 1 0 0 0-1-1z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8Zm-8 12a2 2 0 0 0 4 0"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
  back: '<path d="M19 12H6m5 5-5-5 5-5"/>',
  crown: '<path d="m2 6 5 5 5-8 5 8 5-5-3 13H5Z"/><path d="M5 22h14"/>',
  multiplayer: '<path d="m3 3 6 1 12 12-5 5L4 9 3 3Zm18 0-6 1-3 3m-5 5-4 4 5 5 4-4M7 17l-4 4m14-4 4 4"/>',
  skull: '<path d="M21 11a9 9 0 1 0-15 6v3h12v-3a8 8 0 0 0 3-6Z"/><path d="M10 15h.1m3.9 0h.1m-4.1 3v2m4-2v2"/><circle cx="8" cy="11" r="1.5"/><circle cx="16" cy="11" r="1.5"/>',
  rank: '<path d="m12 2 8 4v5c0 4-2 7-8 11-6-4-8-7-8-11V6Z"/><path d="m8 12 4-3 4 3m-8 4 4-3 4 3"/>',
  screen: '<path d="M3 4h18v12h-8l-5 4v-4H3Z"/><path d="m10 8 5 2-5 3Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  play: '<path d="m8 4 13 8L8 20Z" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  chart: '<path d="M5 20v-6m7 6V9m7 11V4" stroke-width="4"/>',
  twitch: '<path d="M3 3h18v13l-6 4h-4l-3 3v-3H3z"/><path d="M10 7v5m5-5v5"/>',
  youtube: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>',
  tiktok: '<path d="M14 4v12a4 4 0 1 1-4-4m4-8c1 4 3 6 6 6" stroke-width="2.8"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  settings: '<path d="m9 3-.8 2.4-2 .9-2.4-.7-1.6 2.8 1.8 1.7v2.6l-1.8 1.7 1.6 2.8 2.4-.7 2 .9L9 21h3.3l.8-2.6 2-.9 2.4.7 1.6-2.8-1.8-1.7v-2.6l1.8-1.7-1.6-2.8-2.4.7-2-.9L12.3 3Z" transform="translate(1 0)"/><circle cx="11.7" cy="12" r="3"/>',
  feedback: '<path d="M4 5h16v12H9l-5 3V5Z"/><path d="M8 9h8M8 13h5"/>',
};
export const ico = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
export const arrow = () => `<span class="bubble-arrow">${ico('chevron')}</span>`;
export const sprite = name => `<span class="v2-object object-${name}" aria-hidden="true"></span>`;

const MODE_ICONS = { wz: 'target', mp: 'multiplayer', dmz: 'skull', resurgence: 'target', ranked: 'rank' };
const FEATURED_MODES = ['wz', 'mp', 'dmz'];

export function modeChooser(mode, modes = Object.keys(MODE_LABELS), { allVisible = false } = {}) {
  const available = id => id === mode || modes.includes(id);
  const featured = FEATURED_MODES.filter(available);
  const other = Object.keys(MODE_LABELS).filter(id => !FEATURED_MODES.includes(id) && available(id));
  const button = (id, css = '') => `<button type="button" class="${css}" data-preferred-mode="${id}"
    aria-pressed="${id === mode}">${ico(MODE_ICONS[id])}<span>${MODE_LABELS[id]}</span></button>`;
  return `<fieldset class="v2-modes${allVisible ? ' v2-modes-all' : ''}" aria-label="${t('Spielmodus wählen', 'Choose game mode', 'Elegir modo de juego', 'Выбрать режим игры')}">
    <legend class="v2-sr">${t('Spielmodus', 'Game mode', 'Modo de juego', 'Режим игры')}</legend>
    ${featured.map(id => button(id)).join('')}
    ${other.map(id => button(id, allVisible ? '' : 'mode-wide')).join('')}
    ${!allVisible && other.length ? `<details class="v2-more-modes"><summary aria-label="${t('Weitere Spielmodi','More game modes','Más modos','Другие режимы')}">${ico('more')}</summary>
      <div>${other.map(id => button(id)).join('')}</div></details>` : ''}
  </fieldset>`;
}

export const operator = () => `<img class="v2-character" src="${HERO}?v=2.1.0" width="800" height="731" alt="" fetchpriority="high">`;
export const graffiti = () => `<span class="v2-graffiti" aria-hidden="true">${ico('crown')}</span>`;

export function pageHero(title, tone, { description = '', welcome = '', character = false } = {}) {
  return `<header class="v2-page-hero tone-${tone}${character ? ' has-character' : ''}">
    ${graffiti()}${character ? operator() : ''}
    <div class="v2-page-hero-copy"><h1>${title}</h1><span class="v2-brush" aria-hidden="true"></span>
      ${welcome ? `<strong>${welcome}</strong>` : ''}${description ? `<p>${description}</p>` : ''}</div>
  </header>`;
}
