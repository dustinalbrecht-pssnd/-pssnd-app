export const WEAPON_DISTANCES = {
  short: 'Kurze Distanz',
  mid: 'Mittlere Distanz',
  long: 'Große Distanz',
  allround: 'Allrounder',
};

const ENGLISH_DISTANCES = { short: 'Short range', mid: 'Medium range', long: 'Long range', allround: 'All-round' };
const SPANISH_DISTANCES = { short: 'Corta distancia', mid: 'Media distancia', long: 'Larga distancia', allround: 'Versátil' };
const RUSSIAN_DISTANCES = { short: 'Ближняя дистанция', mid: 'Средняя дистанция', long: 'Дальняя дистанция', allround: 'Универсальная' };
const distances = { de: WEAPON_DISTANCES, en: ENGLISH_DISTANCES, es: SPANISH_DISTANCES, ru: RUSSIAN_DISTANCES };

export function distanceName(distance, language = 'de') {
  return (distances[language] || WEAPON_DISTANCES)[distance];
}

export const WEAPON_HINT_LENGTH = 100;

export function weaponProfile(loadout, id) {
  const profile = loadout?.weaponProfiles?.[id];
  return {
    distance: Object.hasOwn(WEAPON_DISTANCES, profile?.distance) ? profile.distance : '',
    hint: typeof profile?.hint === 'string' ? profile.hint.trim().slice(0, WEAPON_HINT_LENGTH) : '',
  };
}

export function loadoutWeaponProfiles(loadout) {
  return Object.fromEntries([...new Set([loadout.primary, loadout.secondary].filter(Boolean))]
    .map((id) => [id, weaponProfile(loadout, id)])
    .filter(([, { distance, hint }]) => distance || hint));
}

export function weaponProfileSummary(loadout, id, language = 'de') {
  const { distance, hint } = weaponProfile(loadout, id);
  return [distanceName(distance, language), hint].filter(Boolean).join(' · ');
}

export function distanceOptions(placeholder, selected = '', language = 'de') {
  return '<option value="">' + placeholder + '</option>' + Object.keys(WEAPON_DISTANCES)
    .map((value) => '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + distanceName(value, language) + '</option>')
    .join('');
}
