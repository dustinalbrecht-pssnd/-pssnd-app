import { serverGet } from './app.js';

export const MODE_LABELS = {
  wz: 'Warzone', mp: 'Multiplayer', resurgence: 'Resurgence', dmz: 'DMZ', ranked: 'Ranked',
};
const PREFERENCE = 'eupdate_preferred_mode';
const cache = new Map();

export function preferredMode(fallback = 'wz') {
  try {
    const value = localStorage.getItem(PREFERENCE);
    if (Object.hasOwn(MODE_LABELS, value)) return value;
  } catch {}
  return Object.hasOwn(MODE_LABELS, fallback) ? fallback : 'wz';
}

export function storeMode(mode) {
  if (!Object.hasOwn(MODE_LABELS, mode)) return;
  try { localStorage.setItem(PREFERENCE, mode); } catch {}
}

export function playMode(mode) {
  return mode === 'resurgence' ? 'wz' : mode;
}

export function loadIntel(mode, params = {}, fresh = false) {
  const query = '?' + new URLSearchParams({ mode, ...params });
  const cached = cache.get(query);
  if (!fresh && cached && Date.now() - cached.started < 120_000) return cached.request;
  if (cache.size >= 24) cache.delete(cache.keys().next().value);
  const started = Date.now();
  const request = serverGet('/api/update' + query).catch(() => {
    if (cache.get(query)?.request === request) cache.delete(query);
    return null;
  });
  cache.set(query, { started, request });
  return request;
}

export function loadWeaponGuide(mode, weapon) {
  return serverGet('/api/update/weapon?' + new URLSearchParams({ mode, weapon })).catch(() => null);
}
