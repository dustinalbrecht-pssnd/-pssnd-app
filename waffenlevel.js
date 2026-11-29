import { ATTACHMENT_BY, WM } from './katalog.js';
import { knownAttachmentIds } from './aufsaetze.js';
import { attachmentNames, currentAttachmentId, weaponNames } from './katalog-abgleich.js';

const labels = {
  de: { weapon: 'Waffenlevel', minimum: 'Mind. Waffenlevel', level: 'Stufe', other: 'Weitere Freischaltungen',
    onlyOther: 'Freischalten über', player: 'Spielerstufe', unknown: 'Freischaltung offen',
    partial: (count) => `${count} ${count === 1 ? 'Aufsatz ohne Freischaltangabe' : 'Aufsätze ohne Freischaltangabe'}` },
  en: { weapon: 'Weapon level', minimum: 'Min. weapon level', level: 'Level', other: 'Additional unlocks',
    onlyOther: 'Unlock via', player: 'Player level', unknown: 'Unlock level unknown',
    partial: (count) => `${count} ${count === 1 ? 'attachment without unlock data' : 'attachments without unlock data'}` },
};

function key(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function weaponMatches(weapon, name) {
  return [weapon.name, weapon.de, weapon.en, ...Object.values(weaponNames(weapon))]
    .some((alias) => key(alias) === name);
}

function unlockWeapon(target, unlock) {
  if (!unlock) return null;
  const name = key(unlock);
  if (!name) return null;
  if (weaponMatches(target, name)) return target;
  const matches = WM.filter((weapon) => weapon.game === target.game && weaponMatches(weapon, name));
  return matches.length === 1 ? matches[0] : null;
}

function catalogEntry(weapon, part, assigned) {
  if (!part || part.custom) return null;
  const id = currentAttachmentId(weapon.id, part.id, assigned);
  if (Object.hasOwn(ATTACHMENT_BY, id)) {
    const entry = ATTACHMENT_BY[id];
    if (!part.slot || part.slot === entry.slot) return entry;
  }
  const name = key(part.name);
  if (!name) return null;
  const matches = [...assigned].map((id) => ATTACHMENT_BY[id]).filter((entry) => entry &&
    (!part.slot || part.slot === entry.slot) &&
    [entry.name, entry.de, entry.en, ...Object.values(attachmentNames(entry))].some((alias) => key(alias) === name));
  return matches.length === 1 ? matches[0] : null;
}

export function weaponUnlocks(weapon, parts, language = 'de') {
  if (!weapon || !Array.isArray(parts) || !parts.length) return null;
  const copy = labels[language] || labels.de;
  const assigned = knownAttachmentIds(weapon, null);
  const levels = new Map();
  const byPart = new Map();
  let unknown = 0;
  for (const part of parts) {
    const entry = catalogEntry(weapon, part, assigned);
    const value = String(entry?.level ?? '').trim();
    const level = /^\d+$/.test(value) ? Number(value) : 0;
    const from = unlockWeapon(weapon, entry?.unlock);
    const player = ['playerrank', 'playerlevel', 'spielerstufe'].includes(key(entry?.unlock));
    if (!Number.isSafeInteger(level) || level < 1 || (!from && !player)) {
      unknown++;
      byPart.set(part, copy.unknown);
      continue;
    }
    const label = from ? weaponNames(from)[language] || from.name : copy.player;
    const id = from?.id || 'player';
    const description = player ? `${label} ${level}` : `${label} · ${copy.level} ${level}`;
    byPart.set(part, description);
    if (level > (levels.get(id)?.level || 0)) levels.set(id, { level, description });
  }
  const ownLevel = levels.get(weapon.id)?.level;
  levels.delete(weapon.id);
  const own = ownLevel ? `${unknown ? copy.minimum : copy.weapon} ${ownLevel}` : '';
  const other = levels.size ? `${own ? copy.other + ' ·' : copy.onlyOther} ` +
    [...levels.values()].map(({ description }) => description).join(' · ') : '';
  const pending = unknown ? copy.partial(unknown) : '';
  return { own, other, pending, byPart };
}

export function weaponUnlockMarkup(requirements, escape) {
  if (!requirements) return '';
  const { own, other, pending } = requirements;
  return '<div class="weapon-unlocks">' +
    (own ? `<strong>${escape(own)}</strong>` : '') +
    (other ? `<span>${escape(other)}</span>` : '') +
    (pending ? `<span class="weapon-unlocks-pending">${escape(pending)}</span>` : '') +
    '</div>';
}
