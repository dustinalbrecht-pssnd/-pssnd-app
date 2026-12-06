const studioRoot = new URL('./bilder/waffen-studio/', import.meta.url).href;
const studioIds = new Set([
  'mw4-combat-knife', 'mw4-karit-p68', 'mw4-pila', 'mw4-m4',
  'mw4-jokr', 'mw4-pm-40-anvil', 'mw4-rpg-8', 'mw4-axion',
  'mw4-finn-lmg', 'mw4-han-86', 'mw4-hyeon-burst', 'mw4-iso-nightshade',
  'mw4-kastov-762', 'mw4-mojave-357', 'mw4-oris-8-6', 'mw4-patriot-xmr',
  'mw4-ppsh-41', 'mw4-rezi-12', 'mw4-sang-9mm', 'mw4-signal-50',
  'mw4-type-73', 'mw4-wz-55-striga', 'mw4-x-58-nyx', 'mw4-mar-9',
  'mw4-kg-7-vulcan', 'mw4-50-gs', 'mw4-apoc-338', 'mw4-astaroth-57',
  'mw4-cronen-osprey', 'mw4-cronen-squall', 'mw4-csg-35', 'mw4-mosin-nagant',
  'mw4-oden', 'mw4-vel-46', 'mw4-warlord',
]);
const reloadedStudioIds = new Set(['mw4-jak-12', 'mw4-zlr-talonhawk']);

// The fingerprints refer to the catalog artwork used for this edition. A publisher can still replace an image in the catalog.
const catalogFingerprints = {
  'mw4-jokr': '118047-7bbfa7a5',
  'mw4-pm-40-anvil': '76079-84147911',
  'mw4-rpg-8': '50767-5bda2914',
  'mw4-apoc-338': '70699-d8d1a169',
  'mw4-astaroth-57': '53039-793c86bd',
  'mw4-cronen-osprey': '69095-f6ae2e16',
  'mw4-cronen-squall': '62727-731ba030',
  'mw4-csg-35': '83119-614f093b',
  'mw4-mosin-nagant': '40443-c6329573',
  'mw4-oden': '96823-ee7f62c7',
  'mw4-vel-46': '75327-6618c550',
  'mw4-warlord': '72195-a7126236',
};

function sameCatalogImage(id, source) {
  const expected = catalogFingerprints[id];
  if (!expected?.startsWith(source.length + '-')) return false;
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
  return expected === source.length + '-' + (hash >>> 0).toString(16);
}

export function studioWeaponImage(id, source, bundledSource) {
  const isReloadedImage = reloadedStudioIds.has(id);
  if ((!studioIds.has(id) && !isReloadedImage) || (source && source !== bundledSource && !sameCatalogImage(id, source))) return '';
  const version = isReloadedImage ? '2.7.1' : '2.4.0';
  return studioRoot + id + '.webp?v=' + version;
}

export function isStudioWeaponImage(source) {
  return typeof source === 'string' && source.startsWith(studioRoot) && /\.webp(?:\?|$)/.test(source);
}
