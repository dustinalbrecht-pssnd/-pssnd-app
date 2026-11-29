import { currentParam, currentView } from './navigation.js';
import { API, communityLoaded, el, html } from './app.js';
import { BY } from './katalog.js';
import { avatar, badge, findRankLoadout, rankPlace } from './ranking.js';
import { streamerLinks } from './creator.js';
import { attachmentLanguage, languageButtons } from './aufsaetze.js';
import { loadoutDisplayTitle, loadoutWeapons } from './loadout-gestaltung.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { equipmentStrip, loadoutWeaponCards } from './sammelkarten.js';

function renderCurrentDetail() {
  if (currentView() !== 'detail') return;
  const id = Number(currentParam('id'));
  const content = el('detailContent');
  const streamer = currentParam('kind') === 'creators',
    kind = streamer ? 'creators' : 'sets',
    x = findRankLoadout(id, kind);
  const back = el('view-detail').querySelector('.back-link[data-view="feed"]');
  if (back) {
    const audience = el('feedAudience');
    const onlyStreamers = audience ? audience.checked : streamer;
    back.dataset.streamerView = onlyStreamers ? '1' : '';
    back.setAttribute('href', 'ranking/' + (onlyStreamers ? '?streamer=1' : ''));
  }
  if (!x) {
    content.innerHTML =
      '<p class="empty">' +
      (communityLoaded || !id ? 'Dieses Loadout ist gerade nicht verfügbar.' : 'Loadout wird geladen …') +
      '</p>';
    return;
  }
  const primary = BY[x.primary];
  const secondary = BY[x.secondary];
  const full = Boolean(primary && secondary);
  const requested = currentParam('weapon');
  const selected = full ? (requested === x.primary || requested === x.secondary ? BY[requested] : undefined) : primary || secondary;
  const title = loadoutDisplayTitle(x, selected?.id, attachmentLanguage);
  const place = rankPlace(x.id, kind, selected?.id);
  const weapons = loadoutWeapons(x, selected?.id);
  const cards = loadoutWeaponCards(x, weapons, {
    kind, weaponId: selected?.id, copyLabel: 'Im Baukasten öffnen →', showPartUnlocks: true,
  });
  const fullButton = ' data-detail="' + x.id + '" data-detail-kind="' + kind + '"';
  content.innerHTML =
    '<div class="detail-language"><span>Sprache / Language</span>' +
    languageButtons() +
    '</div><div class="detail-top"><div><span class="eyebrow">' +
    badge(x) +
    '</span><h1>' +
    html(title) +
    '</h1><p class="rank-author">' +
    avatar(x) +
    '<span>von <strong>' +
    html(x.name || 'Community') +
    '</strong></span></p>' + (streamer ? streamerLinks(x) : '') + '</div><div class="detail-place"><b>' +
    (place ? '#' + place : '—') +
    '</b><small>PLATZIERUNG</small></div></div>' +
    (selected && full ? '<div class="detail-actions"><button class="ghost-btn"' + fullButton +
      '>Ganzes Loadout anzeigen →</button></div>' : '') +
    cards +
    (selected ? '' : equipmentStrip(x, true)) +
    (!selected && (x.note || x.description) ? '<p class="creator-note">' + html(x.note || x.description) + '</p>' : '') +
    (API && !x.local
      ? '<div class="detail-report"><button class="text-action" data-report="' + kind + ':' + x.id + '">Loadout melden</button></div>'
      : '') +
    (x.local ? '<p class="fine-print">Dieser Beitrag ist nur auf diesem Gerät gespeichert.</p>' : '');
  renderWeaponSkins(content);
}

export { renderCurrentDetail };
