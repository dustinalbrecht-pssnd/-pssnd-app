import { BY, WM, CAT, ATTACHMENT_BY } from './katalog.js';
import { knownAttachmentIds, planAttachmentChange } from './aufsaetze.js';
import { attachmentNames, weaponNames } from './katalog-abgleich.js';
import { availableInMode } from './mw4-ausruestung.js';

const nameKey = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}]/gu, '');
const slotAliases = { reargrip: 'grip', ammunition: 'ammo', silencer: 'muzzle', scope: 'optic',
  optical: 'optic', mag: 'magazine', apexattachment: 'apex', triggeraction: 'trigger' };
export const metaAttachmentSlot = value => slotAliases[nameKey(value)] || nameKey(value);
const slotNames = {
  optic: ['Mira', 'Прицел'], muzzle: ['Bocacha', 'Дульная насадка'], barrel: ['Cañón', 'Ствол'],
  underbarrel: ['Acople', 'Подствольный модуль'], magazine: ['Cargador', 'Магазин'],
  grip: ['Empuñadura trasera', 'Задняя рукоятка'], stock: ['Culata', 'Приклад'],
  laser: ['Láser', 'Лазер'], ammo: ['Munición', 'Боеприпасы'], bolt: ['Cerrojo', 'Затвор'],
  comb: ['Carrillera', 'Гребень приклада'], trigger: ['Gatillo', 'Спусковой крючок'],
  guard: ['Guardamanos', 'Цевьё'], cylinder: ['Tambor', 'Барабан'], apex: ['Accesorio Apex', 'Модуль Apex'],
};

function localizedModel(name, language) {
  if (language !== 'es' && language !== 'ru') return name;
  const spanish = language === 'es';
  const magazine = name.match(/^(\d+)\s*[- ]?\s*round\s+(?:(extended)\s+)?(drum|box mag(?:azine)?|mag(?:azine)?)$/i);
  if (magazine) {
    const type = magazine[3].toLowerCase();
    const kind = type === 'drum' ? ['Tambor', 'Барабан'] : type.startsWith('box') ?
      ['Cargador de caja', 'Коробчатый магазин'] : magazine[2] ? ['Cargador ampliado', 'Увеличенный магазин'] : ['Cargador', 'Магазин'];
    return spanish ? kind[0] + ' de ' + magazine[1] + ' cartuchos' : kind[1] + ' на ' + magazine[1] + ' патронов';
  }
  const named = name.match(/^(.+?)\s+(stock|barrel|suppressor|compensator|rear grip|foregrip|grip|laser|optic|scope|canted)$/i);
  if (!named) return name;
  const suffix = named[2].toLowerCase();
  if (suffix === 'canted') return spanish ? named[1] + ' inclinado' : named[1] + ' под углом';
  const translated = {
    stock: slotNames.stock, barrel: slotNames.barrel, suppressor: ['Silenciador','Глушитель'],
    compensator: ['Compensador','Компенсатор'], 'rear grip': slotNames.grip, foregrip: ['Empuñadura delantera','Передняя рукоятка'],
    grip: ['Empuñadura','Рукоятка'], laser: slotNames.laser, optic: slotNames.optic, scope: slotNames.optic,
  }[suffix];
  return translated[spanish ? 0 : 1] + ' ' + named[1];
}

export function metaCatalogWeapon(build, index = 0) {
  if (!build?.weapons) return BY[index === 0 ? build?.weaponId : build?.secondary];
  const key = nameKey(build.weapons[index]?.name).replace(/^(?:jack|jak)12(?:shotgun)?$/, 'jak12').replace(/^zlrtalonhawk(?:melee)?$/, 'zlrtalonhawk');
  if (!key) return;
  const matches = WM.filter(weapon => [weapon.name, weapon.en, weapon.de, ...Object.values(weaponNames(weapon))].some(name => nameKey(name) === key));
  if (matches.length === 1) return matches[0];
}

export function metaPartForCheck(part, allowed) {
  if (part?.id && allowed.has(part.id)) return ATTACHMENT_BY[part.id];
  const key = nameKey(part?.name);
  if (!key) return;
  const releaseApex = { jakbarrage: 'jak-barrage', jakbarrageapexattachment: 'jak-barrage',
    m16burst: 'm16-burst', m16burstapexattachment: 'm16-burst', m16apexattachment: 'm16-burst' }[key];
  if (releaseApex && allowed.has(releaseApex)) return ATTACHMENT_BY[releaseApex];
  const slot = metaAttachmentSlot(part.slot);
  const matches = [...allowed].map(id => ATTACHMENT_BY[id]).filter(entry => entry && (!slot || entry.slot === slot) &&
    [entry.name, entry.de, entry.en, ...Object.values(attachmentNames(entry))].some(name => nameKey(name) === key));
  if (matches.length === 1) return matches[0];
}

export function metaPartText(part, weapon, mode, language) {
  const allowed = weapon && knownAttachmentIds(weapon, mode);
  const entry = allowed?.size && metaPartForCheck(part, allowed) || metaPartForCheck(part, new Set(Object.keys(ATTACHMENT_BY)));
  const key = entry?.slot || metaAttachmentSlot(part.slot);
  const slot = CAT.find(item => item[0] === key);
  const names = entry ? attachmentNames(entry) : { de: part.name, en: part.name };
  const localizedSlot = slotNames[key]?.[language === 'es' ? 0 : 1];
  const label = language === 'es' || language === 'ru' ? localizedSlot || slot?.[2] : slot?.[language === 'en' ? 2 : 1];
  return { label: label || '', name: names[language] || localizedModel(names.en || '', language) };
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
