import { html } from './app.js';
import { ATTACHMENT_BY, CAT, MODE, art } from './katalog.js';
import { attachmentLanguage, attachmentName } from './aufsaetze.js';
import { GEAR_NAMES, gearLabel } from './ausruestung.js';
import { weaponNames } from './katalog-abgleich.js';
import { skinDefinition } from './waffenskin-katalog.js';
import { weaponUnlocks } from './waffenlevel.js';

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

export function loadoutEquipment(loadout) {
  return Object.entries(GEAR_NAMES).flatMap(([key, label]) => {
    const value = loadout.gear?.[key] ?? loadout[key];
    return typeof value === 'string' && value && !['Keine', 'None'].includes(value)
      ? [{ key, label, value, name: gearLabel(key, value, loadout.mode) }]
      : [];
  });
}

export function equipmentStrip(loadout, showEmpty = false) {
  const equipment = loadoutEquipment(loadout);
  if (!equipment.length && !showEmpty) return '';
  return `<section class="collectible-gear"><h3>Ausrüstung und Extras</h3>
    ${equipment.length ? '<dl class="gear-strip">' + equipment.map(({ label, name }) =>
      `<div><dt>${html(label)}</dt><dd>${html(name)}</dd></div>`).join('') + '</dl>' : '<p>Keine angegeben</p>'}
    </section>`;
}

export function collectibleCard({ weapon, slot, skin, parts }, options = {}) {
  const { mode, author, meta, nameId, action, showPartUnlocks = false } = options;
  const role = roleNames[slot];
  const name = weaponNames(weapon)[attachmentLanguage] || 'Waffe wählen';
  const design = skinDefinition(skin);
  const { rows, requirements } = attachmentRows(weapon, parts);
  const unlocks = [requirements?.other, requirements?.pending].filter(Boolean);
  const artwork = art(weapon, skin) || '<span class="collectible-no-weapon">Waffe wählen</span>';
  const picture = action
    ? `<button type="button" class="collectible-picture"${action} aria-label="${html(name)} öffnen">${artwork}</button>`
    : `<div class="collectible-picture">${artwork}</div>`;
  return `<div class="collectible-card" data-card-role="${slot}">
    <div class="collectible-masthead">
      <img class="collectible-logo" src="${html(logoUrl)}" alt="eUpdate" width="44" height="44" decoding="async">
      <div>${mode ? `<strong>${html(MODE[mode] || mode)}</strong>` : ''}<span>${html(role)}</span></div>
      ${meta ? `<small class="collectible-meta">${html(meta)}</small>` : ''}
    </div>
    <h3 class="collectible-name"${nameId ? ` id="${nameId}"` : ''}>${html(name)}</h3>
    <div class="collectible-art" data-skin-foil="${design?.id || ''}" style="--foil-base:${design?.base || '#21222c'};--foil-color:${design?.color || '#525967'}">
      <span class="collectible-skin">${html(design?.name || 'Grunddesign')}</span>
      ${picture}
      ${author ? `<span class="collectible-byline">von ${html(author)}</span>` : ''}
      ${requirements?.ownLevel ? `<div class="collectible-level weapon-unlocks"><strong aria-label="${html(requirements.own)}">
        <span>${requirements.ownLevel}</span><small>${html(requirements.ownLabel)}</small></strong></div>` : ''}
    </div>
    <div class="collectible-details">
      <h4>Aufsätze</h4>
      ${rows.length ? '<dl class="collectible-parts">' + rows.map(({ label, name: partName, part, unlock }) =>
        `<div${showPartUnlocks ? ' class="detail-attachment"' : ''}><dt>${html(label)}</dt><dd>${html(partName)}
          ${showPartUnlocks ? `<small>${part.custom ? 'Eigene Angabe · ' : ''}${html(unlock)}</small>` : ''}
        </dd></div>`).join('') + '</dl>' : '<p>Keine angegeben</p>'}
      ${unlocks.length ? `<div class="collectible-unlocks">${unlocks.map(value => `<div>${html(value)}</div>`).join('')}</div>` : ''}
    </div>
  </div>`;
}
