import { currentParam, currentView } from './navigation.js';
import { API, communityLoaded, el, html } from './app.js';
import { BY, CLASS, WM, art } from './katalog.js';
import { GEAR_NAMES, gearLabel } from './ausruestung.js';
import { avatar, badge, findRankLoadout, postLikeButton, rankPlace } from './ranking.js';
import { streamerLinks } from './creator.js';
import { attachmentLanguage, attachmentName, languageButtons } from './aufsaetze.js';
import { weaponNames } from './katalog-abgleich.js';
import { seasonLabel, weaponSeason } from './season.js';
import { weaponProfileSummary } from './waffenprofil.js';
import { loadoutDisplayTitle } from './loadout-gestaltung.js';
import { skinDefinition, weaponSkin } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { weaponUnlockMarkup, weaponUnlocks } from './waffenlevel.js';

function weaponDetail(loadout, weapon, slot) {
  const label = slot === 'primary' ? 'Primärwaffe' : 'Sekundärwaffe';
  const name = weaponNames(weapon)[attachmentLanguage];
  const season = weaponSeason(loadout, weapon.id);
  const profile = weaponProfileSummary(loadout, weapon.id);
  const parts = (loadout.parts || loadout.attachments || {})[weapon.id] || [];
  const requirements = weaponUnlocks(weapon, parts, attachmentLanguage);
  const skin = weaponSkin(loadout, slot);
  return (
    '<section class="detail-section"><div class="detail-stage weapon-stage"><span class="stage-label">' +
    html(label + ' · ' + CLASS[weapon.cls]) +
    (season === undefined ? '' : ' · ' + seasonLabel(season)) +
    '</span>' + art(weapon, skin) + '<strong>' + html(name) + '</strong>' +
    (skin ? '<span class="detail-skin-name">' + html(skinDefinition(skin).name) + '</span>' : '') +
    (profile ? '<p class="detail-weapon-profile">' + html(profile) + '</p>' : '') +
    '</div><div class="detail-section"><h2 class="eyebrow">Aufsätze</h2>' +
    weaponUnlockMarkup(requirements, html) + '<div class="detail-chips">' +
    (parts.length
      ? parts.map((part) => '<span class="detail-attachment">' + html(attachmentName(part)) +
          '<small>' + (part.custom ? 'Eigene Angabe · ' : '') + html(requirements.byPart.get(part)) + '</small></span>').join('')
      : '<span>Keine angegeben</span>') +
    '</div></div></section>'
  );
}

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
  const gear = selected ? [] : Object.entries(x.gear || {})
    .filter(([key, value]) => value && GEAR_NAMES[key])
    .map(([key, value]) => GEAR_NAMES[key] + ': ' + gearLabel(key, value, x.mode));
  const weapons = selected
    ? weaponDetail(x, selected, selected.id === x.primary ? 'primary' : 'secondary')
    : weaponDetail(x, primary || WM[0], 'primary') +
      (secondary ? weaponDetail(x, secondary, 'secondary') : '');
  const fullButton = ' data-detail="' + x.id + '" data-detail-kind="' + kind + '"';
  const weaponAttr = selected ? ' data-loadout-weapon="' + html(selected.id) + '"' : '';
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
    weapons +
    (selected ? '' : '<div class="detail-section"><span class="eyebrow">AUSRÜSTUNG</span><p>' +
      html(gear.join(' · ') || 'Keine angegeben') + '</p></div>') +
    (!selected && (x.note || x.description) ? '<p class="creator-note">' + html(x.note || x.description) + '</p>' : '') +
    '<div class="detail-actions">' + postLikeButton(x, kind) + '<button class="primary-btn" data-download="' +
    x.id +
    '" data-download-kind="' + kind + '"' + weaponAttr + '>' +
    (selected ? 'Waffenbild herunterladen' : 'Als Bild herunterladen') + ' ↓</button>' +
    '<button class="ghost-btn" ' + (streamer ? 'data-copy-creator' : 'data-copy') + '="' +
    x.id + '"' + weaponAttr + '>Im Baukasten öffnen →</button></div>' +
    (API && !x.local
      ? '<div class="detail-report"><button class="text-action" data-report="' + kind + ':' + x.id + '">Loadout melden</button></div>'
      : '') +
    (x.local ? '<p class="fine-print">Dieser Beitrag ist nur auf diesem Gerät gespeichert.</p>' : '');
  renderWeaponSkins(content);
}

export { renderCurrentDetail };
