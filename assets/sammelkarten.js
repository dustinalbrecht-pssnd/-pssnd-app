import { html, likeBusy, likedIds, streamerLikes } from './app.js';
import { ATTACHMENT_BY, CAT, MODE, art } from './katalog.js';
import { attachmentLanguage, attachmentName } from './aufsaetze.js';
import { GEAR_NAMES, gearLabel } from './ausruestung.js';
import { weaponNames } from './katalog-abgleich.js';
import { skinDefinition } from './waffenskin-katalog.js';
import { weaponUnlocks } from './waffenlevel.js';
import { seasonLabel, weaponSeason } from './season.js';
import { weaponProfileSummary } from './waffenprofil.js';
import { appLanguage, label, locale, text } from './app-sprache.js';

const logoUrl = new URL('./bilder/eupdate-profil.webp', import.meta.url).href;
const roleNames = { primary: 'Primärwaffe', secondary: 'Sekundärwaffe' };

export function attachmentRows(weapon, parts) {
  const requirements = weaponUnlocks(weapon, parts, attachmentLanguage);
  const rows = parts.flatMap(part => {
    if (!part) return [];
    const name = attachmentName(part) || part.name;
    if (!name) return [];
    const slot = part.slot || ATTACHMENT_BY[part.id]?.slot;
    const category = CAT.find(([key]) => key === slot);
    const english = attachmentLanguage === 'en';
    const label = category?.[english ? 2 : 1] ||
      (slot === 'mod' ? (english ? 'Modification' : 'Modifikation') : (english ? 'Attachment' : 'Aufsatz'));
    return [{ label, name, part, unlock: requirements?.byPart.get(part) }];
  });
  return { rows, requirements };
}

export function loadoutParts(loadout, id) {
  const parts = loadout.attachments?.[id] ?? loadout.parts?.[id];
  return Array.isArray(parts) ? parts : [];
}

export function loadoutEquipment(loadout, language) {
  const english = { tactical: 'Tactical', lethal: 'Lethal', perk1: 'Perk 1', perk2: 'Perk 2', perk3: 'Perk 3',
    field: 'Field upgrade', wildcard: 'Wildcard' };
  const spanish = { tactical: 'Táctico', lethal: 'Letal', perk1: 'Ventaja 1', perk2: 'Ventaja 2', perk3: 'Ventaja 3',
    field: 'Mejora de campo', wildcard: 'Comodín' };
  const russian = { tactical: 'Тактическое', lethal: 'Убойное', perk1: 'Перк 1', perk2: 'Перк 2', perk3: 'Перк 3',
    field: 'Полевой модуль', wildcard: 'Особая карта' };
  const labels = { en: english, es: spanish, ru: russian }[language];
  return Object.entries(GEAR_NAMES).flatMap(([key, name]) => {
    const value = loadout.gear?.[key] ?? loadout[key];
    return typeof value === 'string' && value && !['Keine', 'None'].includes(value)
      ? [{ key, label: language === 'de' ? name : labels?.[key] || label(name), value,
        name: gearLabel(key, value, loadout.mode, language) || gearLabel(key, value, loadout.mode, 'en') || value }]
      : [];
  });
}

export function equipmentStrip(loadout, showEmpty = false) {
  const equipment = loadoutEquipment(loadout);
  if (!equipment.length && !showEmpty) return '';
  return `<section class="collectible-gear"><h3>${label('Ausrüstung und Extras')}</h3>
    ${equipment.length ? '<dl class="gear-strip">' + equipment.map(({ label, name }) =>
      `<div><dt>${html(label)}</dt><dd>${html(name)}</dd></div>`).join('') + '</dl>' : `<p>${text('Keine angegeben', 'None specified')}</p>`}
    </section>`;
}

function loadoutCardActions(loadout, { kind, weaponId, paired, copyLabel }) {
  const streamer = kind === 'creators';
  const id = html(loadout.id);
  const liked = Boolean((streamer ? streamerLikes : likedIds)[loadout.id]);
  const likes = Number(loadout.likes || 0).toLocaleString(locale);
  const pending = likeBusy.has(kind + ':' + loadout.id);
  const weaponAttr = weaponId ? ` data-loadout-weapon="${html(weaponId)}"` : '';
  return `<div class="collectible-actions" role="group" aria-label="${text('Loadout-Aktionen', 'Loadout actions')}">
    <button type="button" class="collectible-vote vote-button" ${streamer ? 'data-like-creator' : 'data-like'}="${id}"
      aria-pressed="${liked}"${pending ? ' aria-busy="true" aria-disabled="true"' : ''}>
      <span class="vote-symbol" aria-hidden="true">${liked ? '♥' : '♡'}</span>
      <span class="collectible-vote-label">${text('Loadout liken', 'Like loadout')}</span>
      <span class="collectible-like-count"><strong class="vote-count">${likes}</strong><small>Likes</small></span>
    </button>
    <button type="button" class="collectible-save" data-download="${id}" data-download-kind="${kind}"${weaponAttr}>
      <span class="collectible-download-icon" aria-hidden="true">↓</span><span>${paired ? text('Bilder speichern', 'Save images') : label('Bild speichern')}</span>
    </button>
    ${copyLabel ? `<button type="button" class="collectible-copy" ${streamer ? 'data-copy-creator' : 'data-copy'}="${id}"${weaponAttr}>
      ${html(copyLabel)}</button>` : ''}
  </div>`;
}

export function loadoutWeaponCards(loadout, weapons, { kind, weaponId, action, copyLabel, showPartUnlocks }) {
  const paired = weapons.length === 2;
  const controls = loadoutCardActions(loadout, { kind, weaponId, paired, copyLabel });
  if (!weapons.length) {
    return `<p class="empty">${text('Waffen für dieses Loadout sind gerade nicht verfügbar.',
      'Weapons for this loadout are currently unavailable.')}</p>` + controls;
  }
  const cards = weapons.map((entry, index) => {
    const season = weaponSeason(loadout, entry.id);
    const meta = [season === undefined ? '' : seasonLabel(season), weaponProfileSummary(loadout, entry.id, appLanguage)]
      .filter(Boolean).join(' · ');
    return collectibleCard({ ...entry, parts: loadoutParts(loadout, entry.id) }, {
      mode: loadout.mode, author: loadout.name || 'Community', meta, action, showPartUnlocks,
      controls: index === 0 ? controls : '',
    });
  }).join('');
  return `<div class="collectible-grid${paired ? '' : ' is-single'}">${cards}</div>`;
}

export function collectibleCard({ weapon, slot, skin, parts }, options = {}) {
  const { mode, author, meta, nameId, action, controls = '', showPartUnlocks = false } = options;
  const role = label(roleNames[slot]);
  const name = weaponNames(weapon)[attachmentLanguage] || label('Waffe wählen');
  const design = skinDefinition(skin);
  const { rows, requirements } = attachmentRows(weapon, parts);
  const unlocks = [requirements?.other, requirements?.pending].filter(Boolean);
  const artwork = art(weapon, skin) || `<span class="collectible-no-weapon">${label('Waffe wählen')}</span>`;
  const open = text(`${name} öffnen`, `Open ${name}`);
  const picture = action
    ? `<button type="button" class="collectible-picture"${action} aria-label="${html(open)}">${artwork}</button>`
    : `<div class="collectible-picture">${artwork}</div>`;
  return `<div class="collectible-card" data-card-role="${slot}">
    <div class="collectible-masthead">
      <img class="collectible-logo" src="${html(logoUrl)}" alt="eUpdate" width="44" height="44" decoding="async">
      <div>${mode ? `<strong>${html(MODE[mode] || mode)}</strong>` : ''}<span>${html(role)}</span></div>
      ${meta ? `<small class="collectible-meta">${html(meta)}</small>` : ''}
    </div>
    <h3 class="collectible-name"${nameId ? ` id="${nameId}"` : ''}>${html(name)}</h3>
    <div class="collectible-art" data-skin-foil="${design?.id || ''}" style="--foil-base:${design?.base || '#21222c'};--foil-color:${design?.color || '#525967'}">
      <span class="collectible-skin">${html(design?.name || label('Grunddesign'))}</span>
      ${picture}
      ${author || requirements?.ownLevel ? `<div class="collectible-art-caption">
        ${author ? `<span class="collectible-byline">${text('von', 'by')} ${html(author)}</span>` : ''}
        ${requirements?.ownLevel ? `<div class="collectible-level weapon-unlocks"><strong aria-label="${html(requirements.own)}">
          <span>${requirements.ownLevel}</span><small>${html(requirements.ownLabel)}</small></strong></div>` : ''}</div>` : ''}
    </div>
    ${controls}
    <div class="collectible-details">
      <h4>${label('Aufsätze')}</h4>
      ${rows.length ? '<dl class="collectible-parts">' + rows.map(({ label, name: partName, part, unlock }) =>
        `<div${showPartUnlocks ? ' class="detail-attachment"' : ''}><dt>${html(label)}</dt><dd>${html(partName)}
          ${showPartUnlocks ? `<small>${part.custom ? label('Eigene Angabe') + ' · ' : ''}${html(unlock)}</small>` : ''}
        </dd></div>`).join('') + '</dl>' : `<p>${text('Keine angegeben', 'None specified')}</p>`}
      ${unlocks.length ? `<div class="collectible-unlocks">${unlocks.map(value => `<div>${html(value)}</div>`).join('')}</div>` : ''}
    </div>
  </div>`;
}
