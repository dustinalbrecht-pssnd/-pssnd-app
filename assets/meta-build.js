import { BY, WM, ATTACHMENT_BY } from './katalog.js';
import { knownAttachmentIds, planAttachmentChange } from './aufsaetze.js';
import { availableInMode } from './mw4-ausruestung.js';

const nameKey = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/[‐‑‒–—−]/g, '-').replace(/[“”″]/g, '"').replace(/\s+/g, ' ').trim();

export function metaCatalogWeapon(build, index = 0) {
  if (!build?.weapons) return BY[index === 0 ? build?.weaponId : build?.secondary];
  const key = nameKey(build.weapons[index]?.name);
  if (!key) return;
  const matches = WM.filter(weapon => [weapon.name, weapon.en, weapon.de].some(name => nameKey(name) === key));
  if (matches.length === 1) return matches[0];
}

export function metaPartForCheck(part, allowed) {
  if (part?.id && allowed.has(part.id)) return ATTACHMENT_BY[part.id];
  const key = nameKey(part?.name);
  if (!key) return;
  const matches = [...allowed].map(id => ATTACHMENT_BY[id]).filter(entry => entry &&
    [entry.name, entry.de, entry.en].some(name => nameKey(name) === key));
  if (matches.length === 1) return matches[0];
}

export function metaBuildForCheck(item) {
  const { build, distance } = item;
  if (!build.weapons) return [build.primary, build.secondary].filter(Boolean).every(id => BY[id]) ? build : null;
  const weapon = metaCatalogWeapon(build);
  if (!weapon || !availableInMode(weapon, build.mode)) return null;
  const allowed = knownAttachmentIds(weapon, build.mode);
  let parts = [];
  for (const named of build.weapons[0].parts) {
    const part = metaPartForCheck(named, allowed);
    if (!part || parts.some(entry => entry.slot === part.slot)) return null;
    parts = planAttachmentChange(parts, part, 5).parts;
    if (!parts) return null;
  }
  const setupType = ['pistol', 'launcher', 'melee', 'special'].includes(weapon.cls) ? 'secondary' : 'primary';
  return { mode: build.mode, [setupType]: weapon.id, attachments: { [weapon.id]: parts },
    weaponProfiles: { [weapon.id]: { distance } } };
}
