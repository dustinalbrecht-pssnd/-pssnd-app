import {
  html, modal, head, serverGet, state, toast,
} from './app.js';
import { currentParam, currentView, navigate } from './navigation.js';
import { BY, WM, art, skinArtSource } from './katalog.js';
import { weaponNames } from './katalog-abgleich.js';
import { selectQuickCheckMode, useLoadoutForCheck } from './schnellcheck.js';
import { downloadMetaImage } from './bildexport.js';
import { appLanguage, contentLanguage, LANGUAGES, label, locale, text as t } from './app-sprache.js';
import { inBuilderFrame } from './admin-baukasten-kontext.js';
import { MODE_LABELS, loadIntel, playMode, preferredMode, storeMode } from './eupdate-2-daten.js';
import { loadoutEquipment } from './sammelkarten.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { WEAPON_DISTANCES, distanceName } from './waffenprofil.js';
import { metaBuildForCheck, metaCatalogWeapon, metaPartText } from './meta-build.js';
import { renderMetaCard } from './meta-card.js';
import { availableInMode } from './mw4-ausruestung.js';
import { checkLive } from './news.js';

import { arrow, ico, modeChooser, modeTitle, navigationArt, operator, pageHero, sprite } from './bubble-elements.js';
const ACTIVISION_STATUS = 'https://support.activision.com/onlineservices';
const ACTIVISION_ISSUES = {
  wz: 'https://support.activision.com/warzone-2/articles/known-issues-in-warzone-2',
  mw4: 'https://support.activision.com/modern-warfare-4/articles/known-issues-in-modern-warfare-4',
};
const VIEWS = new Set(['home', 'meta', 'updates', 'comeback', 'streamers', 'streamer']);
const META_CLASSES = {
  ar: t('Sturmgewehre', 'Assault rifles', 'Fusiles de asalto', 'Штурмовые винтовки'),
  smg: t('SMG', 'SMGs', 'Subfusiles', 'Пистолеты-пулемёты'),
  dmr: t('DMR', 'Marksman rifles', 'Fusiles tácticos', 'Тактические винтовки'),
  sniper: t('Sniper', 'Sniper rifles', 'Fusiles de precisión', 'Снайперские винтовки'),
  shotgun: t('Schrotflinten', 'Shotguns', 'Escopetas', 'Дробовики'),
  lmg: t('LMG', 'LMGs', 'Ametralladoras ligeras', 'Ручные пулемёты'),
  br: t('Kampfgewehre', 'Battle rifles', 'Fusiles de combate', 'Боевые винтовки'),
  pistol: t('Pistolen', 'Pistols', 'Pistolas', 'Пистолеты'),
  launcher: t('Werfer', 'Launchers', 'Lanzadores', 'Пусковые установки'),
  melee: t('Nahkampf', 'Melee', 'Cuerpo a cuerpo', 'Ближний бой'),
  special: t('Spezialwaffen', 'Special weapons', 'Armas especiales', 'Особое оружие'),
};
const META_LANGUAGES = ['de', 'en', 'ru', 'es'];
const NAV = [
  ['home', './', 'start', 'Start', 'Home', 'Inicio', 'Главная'],
  ['meta', 'Meta/', 'meta', 'Meta', 'Meta', 'Meta', 'Мета'],
  ['checker', 'Waffencheck/', 'waffencheck', 'Waffencheck', 'Weapon check', 'Armas', 'Оружие'],
  ['comeback', 'Comeback/', 'comeback', 'Comeback', 'Comeback', 'Regreso', 'Возврат'],
  ['streamers', 'Streamer/', 'streamer', 'Streamer', 'Streamers', 'Creadores', 'Стримеры'],
  ['updates', 'Aktuell/', 'infos', 'Infos', 'Updates', 'Noticias', 'Новости'],
];
const q = (path, params) => path + '?' + new URLSearchParams(params);
const B = (value) => typeof value === 'string' ? value : value?.[contentLanguage] || value?.de || value?.en || '';
const L = (value) => B(value) || '–';
const num = n => Number(n).toLocaleString(locale);
const jobDate = value => {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin',
  }) : '';
};
const jobTime = value => {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? date.toLocaleString(locale, {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin',
  }) : '';
};

let mode = preferredMode();
let navigationToken = 0;
let snapshotActions = new Map();
let streamData;
let installPrompt;
let analysedModes = Object.keys(MODE_LABELS);
let briefing = { preset: 'week', since: '', platform: 'all' };
let creatorSearch = '';
let metaLanguage = appLanguage;
try {
  const saved = localStorage.getItem('eupdate_meta_language');
  if (META_LANGUAGES.includes(saved)) metaLanguage = saved;
} catch {}

function safeHttps(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

function picture(raw) {
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw || '') ? raw : '';
}

function sourceLink(raw, caption, classes = 'v2-source') {
  const url = safeHttps(raw);
  if (!url) return '';
  const domain = new URL(url).hostname.replace(/^www\./, '');
  return `<a class="${classes}" href="${html(url)}" target="_blank" rel="noopener noreferrer">${html(caption || domain)} <span class="v2-source-arrow">${ico('arrow')}</span></a>`;
}

function localLink(view, route, name, kind = '') {
  return `<a class="v2-action ${kind}" data-view="${view}" href="${route}">${name} ${ico('arrow')}</a>`;
}
const rowActions = (...links) => `<div class="v2-actions">${links.join('')}</div>`;
const statusText = info => {
  if (info?.severity === 'critical') return t('Störung gemeldet', 'Reported outage');
  if (info?.severity === 'warning') return t('Einschränkung gemeldet', 'Reported disruption');
  if (info?.severity === 'normal') return t('Keine Störung gemeldet', 'No outage reported', 'Sin incidencias', 'Сбоев не заявлено');
  return t('Status wird geprüft', 'Status being checked', 'Comprobando estado', 'Проверяем статус');
};
function back(view = 'home', route = './') {
  return `<a class="v2-back" data-view="${view}" href="${route}">${ico('back')} ${t('Zurück', 'Back')}</a>`;
}
function textPanel(title, note, variant = '') {
  return `<div class="v2-panel ${variant}"><h2>${title}</h2><p>${note}</p></div>`;
}
function actualWeapon(id) {
  return BY[id] && BY[id].active !== false ? BY[id] : null;
}
function weaponTitle(id) {
  const weapon = actualWeapon(id);
  return weapon ? weaponNames(weapon)[contentLanguage] || weapon.name : '';
}
function metaTitle(build) {
  const weapon = metaCatalogWeapon(build);
  return (weapon && weaponNames(weapon)[metaLanguage === 'de' ? 'de' : 'en']) || build.weapons?.[0]?.name || weaponTitle(build.weaponId);
}
function metaArt(build, className, priority = false) {
  const weapon = metaCatalogWeapon(build);
  return weapon ? `<div class="${className}" aria-hidden="true">${art(weapon, '', { priority })}</div>` : '';
}
const archiveSeason = () => /^[1-9]\d?$/.test(currentParam('season') || '') ? currentParam('season') : '';
const selectedClass = () => Object.hasOwn(META_CLASSES, currentParam('class')) ? currentParam('class') : '';
const selectedDistance = () => Object.hasOwn(WEAPON_DISTANCES, currentParam('distance')) ? currentParam('distance') : '';
const metaBrowse = () => ({ mode, ...(archiveSeason() && { season: archiveSeason() }),
  ...(selectedClass() && { class: selectedClass() }), ...(selectedDistance() && { distance: selectedDistance() }) });
const metaClass = weapon => weapon.cls === 'marksman' ? 'dmr' : weapon.cls;
const metaCatalogue = () => WM.filter(weapon => availableInMode(weapon, playMode(mode)));
const metaRanges = {
  short: ['Close Range Meta', t('Kurze Gefechte', 'Close-range fights', 'Distancia corta', 'Ближняя дистанция')],
  long: ['Long Range Meta', t('Weite Gefechte', 'Long-range fights', 'Distancia larga', 'Дальняя дистанция')],
};
const distanceLabel = item => Object.hasOwn(WEAPON_DISTANCES, item?.distance) ? distanceName(item.distance, appLanguage) : '';
function recommendedPair(data) {
  if (data?.modeStatus?.state === 'upcoming' || !data?.snapshot) return {};
  return Object.fromEntries(Object.entries(data.snapshot.picks || {}).filter(([, item]) => item && !item.stale));
}
const isUpcoming = data => mode === 'ranked' && data?.modeStatus?.state !== 'active';
const rankedLabel = () => t('Ranked startet mit Season 2', 'Ranked starts with Season 2', 'Ranked empieza en la temporada 2', 'Рейтинговые игры начнутся во втором сезоне');
const metaOrigin = item => {
  if (item.reviewed && item.origin === 'editorial') return t('Redaktionell freigegeben', 'Editorial pick', 'Selección editorial', 'Выбор редакции');
  if (item.origin !== 'editorial') return 'eUpdate AI';
  return t('Veröffentlichtes Setup', 'Published build', 'Configuración publicada', 'Опубликованная сборка');
};
function supportStatus(info) {
  return `<span class="v2-status status-${html(info?.severity || 'unknown')}"><i></i>${statusText(info)}</span>`;
}

function homeMeta(data, pending) {
  const pair = recommendedPair(data);
  const placeholders = isUpcoming(data) ? rankedLabel() : pending ? t('Wird geladen …', 'Loading …') :
    t('Wird noch geprüft', 'Under review', 'En revisión', 'Проверяется');
  return `<section class="v2-tile v2-meta-tile v2-home-meta v2-meta-board tone-gold" aria-busy="${pending}">
    <header class="v2-meta-board-title"><div><h2>eUpdate-Meta</h2><p>${modeTitle(mode)}</p></div>${navigationArt('meta')}</header>
    ${metaLanguageButtons()}
    <div class="v2-meta-board-picks">
      ${Object.keys(metaRanges).map(range => {
        const item = pair[range];
        const weapon = item && setupWeapons(item.build)[0];
        const localized = weapon ? weapon.parts.map(part => metaPartText(part, metaCatalogWeapon(item.build), item.build.mode, metaLanguage)) : [];
        return `<a class="v2-meta-pick v2-meta-pick-${range}" ${item ? `data-intel-weapon="${html(item.build.weaponId)}" href="${html(metaLink(item))}"` :
          `data-view="meta" href="${html(q('Meta/', {mode, distance:range}))}"`}>
          <div class="v2-meta-pick-role"><span>${html(distanceName(range, metaLanguage))}</span>${ico('arrow')}</div>
          <h3>${item ? html(metaTitle(item.build)) : placeholders}</h3>
          ${item ? metaArt(item.build, 'v2-meta-pick-art', true) + `<ul lang="${metaLanguage}">${localized.map(part =>
            `<li>${part.label ? `<small>${html(part.label)}</small>` : ''}${html(part.name)}</li>`).join('')}</ul>` : ''}
          ${item?.checkedAt ? `<time class="v2-meta-pick-stand" datetime="${html(item.checkedAt)}">${html(jobTime(item.checkedAt))}</time>` : ''}
        </a>`;
      }).join('')}
    </div>
  </section>`;
}

function onHome(data, pending) {
  const teaser = data?.current?.find(item => item.kind === 'patch' || item.kind === 'comeback');
  return `<header class="v2-hero">
    <div class="v2-hero-copy"><h1>${t('DEIN', 'YOUR')}<br>${t('COD-UPDATE.', 'COD UPDATE.')}</h1>
      <span class="v2-brush" aria-hidden="true"></span>
      <p>${t('Aktuelle Meta. Trends. Fehler.', 'Current meta. Trends. Issues.')}<br>${t('Alles auf einen Blick.', 'All at a glance.')}</p>
    </div>
    ${operator()}
    <span class="hero-tag hero-tag-1" aria-hidden="true">${ico('crown')}</span>
    <span class="hero-tag hero-tag-2" aria-hidden="true">✦</span>
  </header>
  <div class="v2-home-modes"><h2>${t('Spielmodus', 'Game mode', 'Modo de juego', 'Режим игры')}</h2>${modeChooser(mode)}</div>
  ${data?.status?.severity === 'critical' ? `<a class="v2-alert" data-view="updates" href="Aktuell/">${ico('bell')}${html(B(data.status.title))} ${ico('arrow')}</a>` : ''}
  ${homeMeta(data, pending)}
  <div class="v2-duo">
    <a class="v2-tile v2-square tone-violet" data-view="streamers" href="Streamer/">
      <div class="v2-home-object">${sprite('headset')}<span class="v2-stream-icon" aria-hidden="true">${ico('screen')}</span></div>
      <div class="v2-square-copy"><h2>STREAMER</h2><p>${creatorCaption()}</p></div>
      ${arrow()}
    </a>
    <a class="v2-tile v2-square tone-cyan" data-view="comeback" href="Comeback/">
      <div class="v2-home-object">${sprite('calendar')}</div>
      <div class="v2-square-copy"><h2>COMEBACK</h2><p>${t('Was sich seit deiner letzten Spielsession geändert hat.', 'See what has changed since you last played.', 'Descubre qué cambió desde tu última partida.', 'Узнай, что изменилось с твоей последней игры.')}</p></div>
      ${arrow()}
    </a>
  </div>
  <a class="v2-tile v2-info-tile tone-blue" data-view="updates" href="Aktuell/">
    ${sprite('megaphone')}
    <div><h2>${t('AKTUELLE INFOS', 'LATEST UPDATES')}</h2><p>${teaser ? html(B(teaser.title)) : t('Serverstatus, bekannte Fehler & wichtige Änderungen.', 'Server status, known issues and important changes.')}</p></div>
    ${supportStatus(data?.status)}
    ${arrow()}
  </a>
  ${data?.steam && data.steam.players >= 0 ? `<a class="v2-trend-link" data-view="updates" href="Aktuell/?section=trends">
    ${t('Trends auf Steam', 'Steam trends')} ${ico('arrow')}</a>` : ''}`;
}

function rememberBuild(key, item) {
  snapshotActions.set(key, item);
  return html(key);
}


function metaLink(item) {
  const weapon = item.build.weaponId;
  const filters = currentView() === 'meta' ? metaBrowse() :
    { mode, ...(Object.hasOwn(metaRanges, item.distance) && { distance: item.distance }) };
  return q('Meta/', { ...filters, weapon, variant: item.id || weapon });
}

function topMeta(item, place) {
  const placement = place ? t('Platz ', 'Rank ', 'Puesto ', 'Место ') + place : '';
  return renderMetaCard({ name: metaTitle(item.build), label: META_CLASSES[item.category] || distanceLabel(item), summary: B(item.summary), placement,
    facts: [MODE_LABELS[mode], distanceLabel(item), metaOrigin(item)], date: item.checkedAt, dateLabel: jobTime(item.checkedAt),
    art: metaArt(item.build, 'v2-feature-weapon', true), link: metaLink(item), weapon: item.build.weaponId, arrow: arrow() }, html);
}

function breakdown(title, values) {
  if (!values?.length) return '';
  return `<section class="v2-panel"><h3>${title}</h3><ul class="v2-points">${values.map(value => `<li>${html(L(value))}</li>`).join('')}</ul></section>`;
}

function setupWeapons(build) {
  return build.weapons || [build.primary || build.weaponId, build.secondary].filter(Boolean).map(id => ({
    name: weaponTitle(id) || id, parts: build.attachments?.[id] || [],
  }));
}
function localizedWeapons(build) {
  return setupWeapons(build).map(({ name, parts }, index) => {
    const weapon = metaCatalogWeapon(build, index);
    return { name: weapon && weaponNames(weapon)[metaLanguage === 'de' ? 'de' : 'en'] || name, imageUrl: weapon ? skinArtSource(weapon) : '',
      parts: parts.map(part => metaPartText(part, weapon, build.mode, metaLanguage)) };
  });
}
const metaLanguageButtons = () => `<div class="v2-meta-languages" role="group" aria-label="${t('Sprache der Aufsätze', 'Attachment language')}">
  ${META_LANGUAGES.map(key => `<button type="button" class="v2-action" data-meta-language="${key}" aria-pressed="${key === metaLanguage}"
    lang="${key}" aria-label="${LANGUAGES[key]}" title="${LANGUAGES[key]}"><span class="v2-meta-flag flag-${key}" aria-hidden="true"></span> ${key.toUpperCase()}</button>`).join('')}
</div>`;
const metaPartsLabel = () => ({ de: 'Aufsätze', en: 'Attachments', ru: 'Модули', es: 'Accesorios' })[metaLanguage];

function downloadMeta(items) {
  const cards = items.map(item => ({
    heading: distanceName(item.distance, metaLanguage), weapons: localizedWeapons(item.build),
    gear: loadoutEquipment(item.build, metaLanguage), description: item.summary?.[metaLanguage] || B(item.summary),
    checkedAt: item.checkedAt,
  }));
  const name = items.length > 1 ? mode + '-close-long' : items[0].build.weaponId;
  return downloadMetaImage(cards, { mode: modeTitle(mode), language: metaLanguage, filename: 'eUpdate-Meta-' + name });
}

function metaDetail(item, snapshot) {
  const action = rememberBuild('meta-detail', item);
  const equipment = loadoutEquipment(item.build, metaLanguage);
  const distance = distanceLabel(item);
  const category = META_CLASSES[item.category];
  return `<div class="v2-tile v2-detail-hero v2-weapon-split tone-gold${metaCatalogWeapon(item.build) ? '' : ' v2-sourced-text'}">
    <div class="meta-tile-copy"><span class="v2-tile-label">eUpdate-Meta · ${modeTitle(mode)}${category ? ' · ' + html(category) : ''}${distance ? ' · ' + html(distance) : ''}</span>
    <h1>${html(metaTitle(item.build))}</h1>${B(item.summary) ? `<p>${html(B(item.summary))}</p>` : ''}</div>
    ${metaArt(item.build, 'v2-detail-weapon')}
  </div>
  <p class="v2-evidence-line">${snapshot.archived ? t('Archiv', 'Archive', 'Archivo', 'Архив') + ' · ' : ''}${metaOrigin(item)} · ${t('Stand', 'As of')}
    ${html(jobTime(item.checkedAt || snapshot.researchedAt))}${snapshot.season ? ' · Season ' + html(snapshot.season) : ''}</p>
  ${rowActions(
    !snapshot.archived && metaBuildForCheck(item) ? `<button class="v2-action solid" type="button" data-intel-import="${action}">${t('Im Waffencheck öffnen', 'Open in weapon check')}</button>` : '',
    `<button class="v2-action" type="button" data-intel-download="${action}">${t('Komplettes Loadout als PNG', 'Download full loadout as PNG', 'Descargar configuración completa en PNG', 'Скачать всю сборку в PNG')}</button>`
  )}
  ${metaLanguageButtons()}
  ${localizedWeapons(item.build).filter(weapon => weapon.parts.length).map(({ name, parts }) =>
    `<section class="v2-panel" lang="${metaLanguage}"><h3>${html(name)} · ${metaPartsLabel()}</h3>
      <ul class="v2-parts">${parts.map(part => `<li>${part.label ? `<small>${html(part.label)}</small>` : ''}<b>${html(part.name)}</b></li>`).join('')}</ul></section>`).join('')}
  ${equipment.length ? `<section class="v2-panel"><h3>${label('Ausrüstung und Extras')}</h3><ul class="v2-parts">
    ${equipment.map(item => `<li><small>${html(item.label)}</small><b>${html(item.name)}</b></li>`).join('')}</ul></section>` : ''}
  <div class="v2-summary-grid">
    ${breakdown(t('Stärken', 'Strengths'), item.strengths)}
    ${breakdown(t('Was du abwägst', 'Trade-offs'), item.weaknesses)}
  </div>
  ${item.alternatives?.length ? `<section class="v2-panel"><h3>${t('Alternative Aufsätze', 'Alternative attachments')}</h3>
    <ul class="v2-points">${item.alternatives.map(option => `<li><b>${html(metaPartText(option.part, metaCatalogWeapon(item.build), item.build.mode, metaLanguage).name)}</b>
      · ${html(L(option.reason))}</li>`).join('')}</ul></section>` : ''}`;
}


function metaFilters(data) {
  const availableClasses = new Set([...metaCatalogue().map(metaClass), ...Object.keys(data?.snapshot?.classLists || data?.snapshot?.classPicks || {})]);
  if (selectedClass()) availableClasses.add(selectedClass());
  const classes = Object.entries(META_CLASSES).filter(([key]) => availableClasses.has(key));
  const season = archiveSeason();
  const seasons = [...new Set([...(data?.seasons || []).map(item => String(item.season)), ...(season ? [season] : [])])];
  const choice = (value, caption, selected) => `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(caption)}</option>`;
  return `${modeChooser(mode, analysedModes)}
    <div class="v2-meta-filters v2-panel">
      <label>${t('Season', 'Season', 'Temporada', 'Сезон')}<select id="metaSeasonPicker" data-meta-filter="season">
        ${choice('', t('Aktuelle Meta', 'Current meta', 'Meta actual', 'Текущая мета'), season)}
        ${seasons.map(value => choice(value, t(`Season ${value} Meta`, `Season ${value} Meta`, `Meta de la temporada ${value}`, `Мета сезона ${value}`), season)).join('')}
      </select></label>
      <label>${t('Waffenklasse', 'Weapon class', 'Clase de arma', 'Класс оружия')}<select id="metaClassPicker" data-meta-filter="class">
        ${choice('', t('Alle Waffenklassen', 'All weapon classes', 'Todas las clases', 'Все классы оружия'), selectedClass())}
        ${classes.map(([key, title]) => choice(key, title, selectedClass())).join('')}
      </select></label>
      <label>${t('Gefechtsdistanz', 'Engagement range', 'Distancia de combate', 'Дистанция боя')}<select id="metaDistancePicker" data-meta-filter="distance">
        ${choice('', t('Alle Distanzen', 'All ranges', 'Todas las distancias', 'Все дистанции'), selectedDistance())}
        ${Object.keys(WEAPON_DISTANCES).map(key => choice(key, distanceName(key, appLanguage), selectedDistance())).join('')}
      </select></label>
    </div>`;
}

function catalogueAlternatives(items, category) {
  if (archiveSeason()) return '';
  const shown = new Set(items.map(item => item.category));
  const options = new Map();
  for (const weapon of metaCatalogue()) {
    const key = metaClass(weapon);
    if (shown.has(key) || (category && category !== key) || options.has(key)) continue;
    options.set(key, weapon);
  }
  if (!options.size) return '';
  return `<details class="v2-panel v2-meta-alternatives"${category || !items.length ? ' open' : ''}>
    <summary>${t('Waffenklassen ohne belegtes Setup', 'Weapon classes without a verified build')}</summary>
    <ul>${[...options].map(([key, weapon]) => `<li><div><b>${html(META_CLASSES[key] || key)}</b>
      <span>${html(weaponTitle(weapon.id))} · ${t('Katalogwaffe', 'Catalog weapon')}</span></div>
      <button class="v2-action" type="button" data-intel-catalog="${html(weapon.id)}">${t('Im Waffencheck öffnen', 'Open in weapon check')}</button></li>`).join('')}</ul>
    </details>`;
}

function onMeta(data, pending) {
  const snapshot = data?.snapshot;
  const pair = recommendedPair(data);
  const category = selectedClass();
  const distance = selectedDistance();
  const archive = archiveSeason();
  const classPicks = snapshot?.classPicks || {};
  const classLists = snapshot?.classLists || Object.fromEntries(Object.entries(classPicks).map(([key, item]) => [key, [item]]));
  const byId = new Map((snapshot?.recommendations || []).map(item => [item.id || item.build.weaponId, item]));
  const ordered = ids => ids.map(id => byId.get(id)).filter(item => item && !item.stale);
  let matches = snapshot?.rankings ? ordered(snapshot.rankings.overall) : Object.values(classLists).flat();
  if (distance) {
    matches = snapshot?.rankings ? ordered(snapshot.rankings.distances?.[distance] || []) : [pair[distance]].filter(Boolean);
  } else if (category) {
    matches = classLists[category] || [];
  }
  const items = matches.filter(item => !item.stale && (!category || item.category === category));
  const requested = currentParam('weapon');
  const variant = currentParam('variant');
  const picked = [...items, ...Object.values(pair)].find(entry => entry.build.weaponId === requested &&
    (!variant || variant === (entry.id || entry.build.weaponId)));
  if (picked) return metaFilters(data) + metaDetail(picked, snapshot);
  const pairAction = pair.short && pair.long && !category && !distance ? rememberBuild('meta-pair', [pair.short,pair.long]) : '';
  const heading = archive ? t(`Season ${archive} Meta`, `Season ${archive} Meta`, `Meta de la temporada ${archive}`, `Мета сезона ${archive}`) : 'eUpdate-Meta';
  return `<header class="v2-meta-heading v2-meta-trophy"><div><h1>${heading}</h1><p>${archive ?
    t('Archivierte Loadouts nach Spielmodus, Waffenklasse und Distanz.', 'Archived loadouts by game mode, weapon class and range.') :
    t('Das Ranking aktualisiert sich mit der Recherche. Wähle Modus, Klasse und Distanz.', 'Rankings update with research. Choose a mode, class and range.')}</p></div>${navigationArt('meta')}</header>
    ${metaFilters(data)}
    <section class="v2-meta-results" aria-busy="${pending}">
      ${isUpcoming(data) ? `<section class="v2-panel tone-gold"><h2>${rankedLabel()}</h2>
        <p>${t('Zum Start der Rangliste erscheinen hier Empfehlungen für diesen Modus.', 'Ranked recommendations will appear when the mode launches.')}</p></section>` :
        items.length ? `<div class="v2-meta-pair v2-class-grid">${items.map((item, index) => topMeta(item, items.length > 1 ? index + 1 : 0)).join('')}</div>` :
        textPanel(t('Meta-Loadouts', 'Meta loadouts'), pending ? t('Loadouts werden geladen …', 'Loading loadouts …') :
          t('Für diese Auswahl gibt es noch kein belegtes Loadout.', 'No verified loadout is available for this selection yet.'))}
      ${pending || isUpcoming(data) ? '' : catalogueAlternatives(items, category)}
      ${pairAction ? rowActions(`<button class="v2-action solid gold" type="button" data-intel-download="${pairAction}">${t('Close und Long Range als PNG', 'Close and long range as PNG')}</button>`) : ''}
    </section>
    ${archive ? '' : rowActions(localLink('checker', 'Waffencheck/', t('Eigenes Setup prüfen', 'Check your own setup', 'Analiza tu configuración', 'Проверь свою сборку')))}`;
}

function infoItem(item) {
  const title = html(B(item.title));
  const body = html(B(item.detail) || item.summary || '');
  const scheduled = item.state === 'upcoming' && item.start;
  return `<li><span>${scheduled ? t('Ab', 'From', 'Desde', 'С') + ' ' + html(jobDate(item.start)) : html(jobDate(item.date))}</span>
    <div><h3>${title}</h3><p>${body}</p>${item.kind === 'issue' && B(item.platforms) ?
      `<small class="v2-issue-platform">${html(B(item.platforms))}</small>` : ''}
    ${scheduled ? `<p>${html(jobTime(item.start))}${item.end ? ' – ' + html(jobTime(item.end)) : ''} · ${html(new Intl.DateTimeFormat(locale,
      {timeZone: 'Europe/Berlin', timeZoneName: 'short'}).formatToParts(item.start).find(part => part.type === 'timeZoneName')?.value || '')}</p>` : ''}
    ${item.origin === 'activision-issues' ? '' : sourceLink(item.source, item.origin === 'official' ? t('Offizielle Quelle', 'Official source') : t('Quelle ansehen', 'View source'))}</div></li>`;
}
const listItems = items => `<ul class="v2-info-list">${(items || []).map(infoItem).join('')}</ul>`;
function withNews(entries, news) {
  const sources = new Set(entries.map(item => item.date + '|' + item.source));
  return [...entries, ...news.filter(item => !sources.has(item.date + '|' + item.source))]
    .sort((a, b) => b.date.localeCompare(a.date));
}
const issuesLink = source => sourceLink(source || ACTIVISION_ISSUES[mode === 'wz' || mode === 'resurgence' ? 'wz' : 'mw4'],
  t('Offizielle Liste bekannter Fehler', 'Official known issues', 'Errores conocidos oficiales', 'Официальный список ошибок'));

function steamPanel(steam) {
  if (!steam) return '';
  const delta = steam.previous ? steam.players - steam.previous.players : null;
  const timing = stamp => jobTime(stamp);
  return `<section class="v2-panel">
    <h2>${t('Steam-Spielerzahlen', 'Steam player count')}</h2><strong class="v2-stat">${num(steam.players)}</strong>
    <p>${t('Gleichzeitig im Steam-Titel „Call of Duty®“ aktiv.', 'Concurrent players in the Steam title “Call of Duty®”.')}</p>
    <p>${t('Gemessen', 'Sampled')} ${html(timing(steam.sampledAt))}
    ${delta !== null ? ' · ' + (delta >= 0 ? '+' : '') + num(delta) + ' ' + t('seit', 'since') + html(timing(steam.previous.sampledAt)) : ''}</p>
    ${sourceLink(steam.app, 'Steam · App 1938090')} ${sourceLink(steam.source, t('Messwertquelle', 'Measurement source'))}
  </section>`;
}

function communityPanel(stats) {
  if (!stats || !Number.isSafeInteger(stats.recent) || !Number.isSafeInteger(stats.previous)) return '';
  const name = key => weaponTitle(key) || key.replace(/^(?:mw4|bo7)-/, '').replaceAll('-', ' ').toUpperCase();
  const trends = stats.trends || [];
  const recent = stats.latest || [];
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  return `<section class="v2-panel v2-community-trend"><h2>${t('eUpdate-Community', 'eUpdate community')}</h2>
    <p>${modeTitle(stats.mode)} · ${t('Veröffentlichte Loadouts', 'Published loadouts', 'Configuraciones publicadas', 'Опубликованные сборки')}</p>
    <dl><div><dt>${t('Letzte 7 Tage', 'Last 7 days')}</dt><dd>${num(stats.recent)}</dd></div>
      <div><dt>${t('Vorherige 7 Tage', 'Previous 7 days')}</dt><dd>${num(stats.previous)}</dd></div></dl>
    <h3>${t('Zuletzt in Loadouts veröffentlicht', 'Latest weapons in published loadouts', 'Últimas armas en configuraciones publicadas', 'Последнее оружие в опубликованных сборках')}</h3>
    ${recent.length ? `<ul class="v2-community-weapons">${recent.map(item => `<li><strong>${html(name(item.weapon))}</strong>
      <time datetime="${html(item.publishedAt)}">${html(jobDate(item.publishedAt))}</time></li>`).join('')}</ul>` :
      `<p>${t('Für diesen Modus gibt es noch keine veröffentlichten Loadouts.', 'No loadouts have been published for this mode yet.',
        'Todavía no se han publicado configuraciones para este modo.', 'В этом режиме ещё нет опубликованных сборок.')}</p>`}
    <h3>${t('Erkennbarer Trend', 'Noticeable trend', 'Tendencia visible', 'Заметная тенденция')}</h3>
    ${trends.length ? `<ul class="v2-community-weapons">${trends.map(item => `<li><strong>${html(name(item.weapon))}</strong>
      <span>${item.change > 0 ? '↑' : '↓'} ${percent.format(item.previousShare)} → ${percent.format(item.recentShare)}</span></li>`).join('')}</ul>
      <p>${t('Anteil der eUpdate-Loadouts mit dieser Waffe, vorige Woche → letzte 7 Tage.',
        'Share of eUpdate loadouts with this weapon, previous week → last 7 days.',
        'Proporción de configuraciones de eUpdate con esta arma, semana anterior → últimos 7 días.',
        'Доля сборок eUpdate с этим оружием, предыдущая неделя → последние 7 дней.')}</p>` :
      `<p>${stats.enough ? t('Die Anteile haben sich kaum verändert.', 'No clear change in the shares.', 'No hay cambios destacados en las proporciones.', 'Заметных изменений долей нет.') :
        t('Für einen Trend braucht es mindestens zehn veröffentlichte Loadouts in jedem der beiden Zeiträume.',
          'A trend requires at least ten published loadouts in each period.',
          'Se necesitan al menos diez configuraciones publicadas en cada período.',
          'Для определения тенденции нужно не менее десяти опубликованных сборок в каждом периоде.')}</p>`}
  </section>`;
}

const statusLabel = () => t('Serverstatus', 'Server status', 'Estado de servidores', 'Статус серверов');
const issuesLabel = () => t('Bekannte Fehler', 'Known issues', 'Errores conocidos', 'Известные ошибки');
const changesLabel = () => t('Wichtige Änderungen', 'Important changes', 'Cambios importantes', 'Важные изменения');
const eventsLabel = () => t('Events & Double XP', 'Events & Double XP', 'Eventos y doble XP', 'События и двойной опыт');
const eventsDescription = () => t('Events, Belohnungen und XP-Boosts.', 'Events, rewards and XP boosts.',
  'Eventos, recompensas y bonificaciones de XP.', 'События, награды и бонусы опыта.');
const liveBadge = () => '<span class="v2-live-pill"><i></i>LIVE</span>';
const liveEvents = items => items.some(item => item.start && item.start <= Date.now() && item.end > Date.now());
const itemsOr = (items, fallback) => items.length ? listItems(items) : `<p>${fallback}</p>`;
const noChanges = () => t('Für diese Auswahl sind keine bestätigten Änderungen hinterlegt.',
  'No confirmed changes are recorded for this selection.', 'No hay cambios confirmados para esta selección.', 'Для этого выбора нет подтверждённых изменений.');
const noEvents = () => t('Derzeit ist hier kein aktives Angebot bestätigt.', 'No active offer is currently confirmed here.',
  'No hay ninguna oferta activa confirmada.', 'Активные предложения пока не подтверждены.');
const currentIssues = data => data?.issues?.items || (data?.current || []).filter(item => item.kind === 'issue');
const issuesCaption = (data, issues) => issues.length ? html(L(issues[0].title)) :
  data?.issues?.verified ? t('Derzeit keine offenen Meldungen', 'No open reports right now',
    'No hay avisos abiertos', 'Открытых сообщений пока нет') :
    t('Offizielle Meldungen werden geprüft.', 'Checking official reports.',
      'Se están comprobando los avisos oficiales.', 'Проверяются официальные сообщения.');

function issuesBody(data, issues) {
  const feed = data?.issues;
  const stamp = feed?.checkedAt ? `<p class="v2-evidence-line">${feed.refreshPending ?
    t('Letzter erfolgreicher Abruf', 'Last successful refresh') : t('Zuletzt geprüft', 'Last checked')}
    ${html(jobTime(feed.checkedAt))}</p>` : '';
  return itemsOr(issues, feed?.verified ?
    t('Für deine Auswahl sind derzeit keine bekannten Fehler gelistet.', 'There are no known issues listed for your selection.') :
    t('Die Liste wird aktualisiert. Aktuelle Meldungen findest du auch beim Support.', 'The list is being updated. You can also check the support page.')) +
    stamp + issuesLink(feed?.source);
}

function featureArt(icon, graphic) {
  return `<span class="v2-feature-art">${graphic || sprite(icon)}${icon === 'xp' ? '<span class="v2-xp-mark" aria-hidden="true">XP</span>' : ''}</span>`;
}

function featureCopy(title, description, badge) {
  return `<span class="v2-feature-copy"><strong>${title}</strong>${badge || ''}
    <span class="v2-feature-description">${description}</span></span>`;
}

function foldFeature(id, title, description, icon, tone, body, badge = '', initiallyOpen = false) {
  return `<details class="v2-fold" id="${id}"${initiallyOpen || currentParam('section') === id || (id === 'new-content' && currentParam('briefing') === '1') ? ' open' : ''}>
    <summary class="v2-tile v2-feature-row tone-${tone}">
      ${featureArt(icon)}${featureCopy(title, description, badge)}${arrow()}
    </summary>
    <div class="v2-panel tone-${tone} v2-feature-detail">${body}</div>
  </details>`;
}

function linkedFeature(view, route, title, description, icon, tone, graphic) {
  return `<a class="v2-tile v2-feature-row tone-${tone}" data-view="${view}" href="${html(route)}">
    ${featureArt(icon, graphic)}${featureCopy(title, description)}${arrow()}
  </a>`;
}

function onUpdates(data) {
  const current = data?.current || [];
  const status = data?.status;
  const knownStatus = status?.kind === 'status';
  const changes = withNews(current.filter(item => ['patch', 'comeback'].includes(item.kind)), data?.news || []).slice(0, 6);
  const issues = currentIssues(data);
  const events = current.filter(item => ['event','reward'].includes(item.kind));
  const eventTeaser = events.find(item => item.start && item.end) || events[0];
  const eventHeadline = eventTeaser ? html(L(eventTeaser.title)) + (eventTeaser.state === 'upcoming' && eventTeaser.start ?
    ' · ' + t('ab', 'from', 'desde', 'с') + ' ' + html(jobDate(eventTeaser.start)) : '') : eventsDescription();
  const trends = current.filter(item => item.kind === 'trend');
  return `${pageHero(t('AKTUELLE INFOS', 'LATEST UPDATES', 'ÚLTIMAS NOVEDADES', 'СВЕЖИЕ НОВОСТИ'), 'gold', { character: true,
    description: t('Serverstatus, bekannte Fehler und wichtige Änderungen.', 'Server status, known issues and important changes.',
      'Estado de servidores, errores conocidos y cambios importantes.', 'Статус серверов, известные ошибки и важные изменения.') })}
  ${foldFeature('status', statusLabel(), knownStatus ? html(L(status.title)) :
    t('Status beim offiziellen Support prüfen.', 'Check status at official support.', 'Consulta el estado en el soporte oficial.', 'Проверь статус на сайте поддержки.'),
    'megaphone', 'gold', `${knownStatus ? `<p>${html(B(status.detail) || B(status.title))}</p>
    ${status.platforms?.length ? `<p>${html(status.platforms.join(' · '))}</p>` : ''}
    <p>${t('Aktualisiert am', 'Updated')} ${html(jobTime(status.updatedAt))}${status.origin === 'activision' ? ' · Activision' : ''}</p>` : ''}
    ${sourceLink(status?.source || ACTIVISION_STATUS, t('Offizieller Serverstatus', 'Official server status', 'Estado oficial', 'Официальный статус'))}`, supportStatus(status))}
  ${foldFeature('issues', issuesLabel(), issuesCaption(data, issues), 'bug', 'violet', issuesBody(data, issues), '', issues.length > 0)}
  ${foldFeature('changes', changesLabel(), changes.length ? html(L(changes[0].title)) :
    t('Patchnotes, Balance und News.', 'Patch notes, balance and news.', 'Notas del parche, equilibrio y noticias.', 'Патчноуты, баланс и новости.'),
    'clipboard', 'cyan', itemsOr(changes, t('Aktuelle Meldungen findest du im Newsarchiv.', 'Find recent stories in the news archive.')) +
    rowActions(localLink('events', 'Aktuell/Archiv/', t('Newsarchiv', 'News archive', 'Archivo de noticias', 'Архив новостей'))))}
  ${foldFeature('events', eventsLabel(), eventHeadline, 'xp', 'violet',
    itemsOr(events, noEvents()), liveEvents(events) ? liveBadge() : '')}
  ${foldFeature('trends', t('Community-Trends', 'Community trends', 'Tendencias de la comunidad', 'Тренды сообщества'),
    t('Belegte Entwicklungen und Spielerzahlen auf Steam.', 'Sourced developments and Steam player counts.',
      'Tendencias con fuentes y jugadores en Steam.', 'Подтверждённые тренды и число игроков в Steam.'),
    'trends', 'gold', `${communityPanel(data?.community)}${trends.length ? listItems(trends) : ''}${steamPanel(data?.steam)}${
      trends.length || data?.steam || data?.community ? '' : `<p>${t('Hier sind noch keine aktuellen Messwerte oder belegten Trends verfügbar.',
        'No current measurements or sourced trends are available here.')}</p>`}`)}`;
}

const PRESETS = [
  ['yesterday','Gestern','Yesterday',1], ['week','Vor einer Woche','One week ago',7],
  ['month','Vor einem Monat','One month ago',1,'month'], ['quarter','Vor drei Monaten','Three months ago',3,'month'],
  ['six','Vor sechs Monaten','Six months ago',6,'month'], ['year','Vor einem Jahr','One year ago',12,'month'],
  ['custom','Individuelles Datum','Custom date',0],
];
function today() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Berlin', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
}
function sinceDate(name) {
  const preset = PRESETS.find(item => item[0] === name);
  if (!preset || name === 'custom') return briefing.since;
  const day = new Date(today() + 'T12:00:00Z');
  if (preset[4] === 'month') {
    const lastDay = day.getUTCDate();
    day.setUTCDate(1);
    day.setUTCMonth(day.getUTCMonth() - preset[3]);
    const days = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();
    day.setUTCDate(Math.min(lastDay, days));
  } else day.setUTCDate(day.getUTCDate() - preset[3]);
  return day.toISOString().slice(0, 10);
}

function comebackForm() {
  const quick = [['week', t('1 Woche', '1 week', '1 semana', '1 неделя')],
    ['month', t('1 Monat', '1 month', '1 mes', '1 месяц')], ['quarter', t('3 Monate', '3 months', '3 meses', '3 месяца')]];
  return `<section class="v2-panel v2-time-picker tone-cyan">
    <h2>${ico('calendar')}${t('Zuletzt gespielt', 'Last played', 'Última partida', 'Последняя игра')}</h2>
    <div class="v2-time-presets" role="group" aria-label="${t('Spielpause', 'Time away', 'Tiempo sin jugar', 'Перерыв')}">
      ${quick.map(([id, title]) => `<button type="button" data-comeback-preset="${id}" aria-pressed="${briefing.preset === id}">${title}
        <span aria-hidden="true">${ico('check')}</span></button>`).join('')}
    </div>
    <form id="v2-comeback-form" class="v2-form">
      <details class="v2-time-options"><summary>${t('Datum wählen', 'Choose date', 'Elige fecha', 'Выбрать дату')}</summary>
        <label>${t('Deine Spielpause', 'Time away', 'Tiempo sin jugar', 'Перерыв')}<select name="preset">
        ${PRESETS.map(([id, de, en]) => `<option value="${id}"${id === briefing.preset ? ' selected' : ''}>${t(de,en)}</option>`).join('')}</select></label>
        <label data-v2-custom ${briefing.preset === 'custom' ? '' : 'hidden'}>${t('Letztes Spieldatum', 'Last played date', 'Fecha de última partida', 'Дата последней игры')}
          <input type="date" name="since" max="${today()}" value="${html(briefing.since)}" ${briefing.preset === 'custom' ? 'required' : 'disabled'}></label>
      </details>
      <label>${t('Spielmodus','Game mode','Modo de juego','Режим игры')}<select name="mode">
          ${Object.keys(MODE_LABELS).map(id => `<option value="${id}"${id === mode ? ' selected' : ''}>${modeTitle(id)}</option>`).join('')}</select></label>
      <label>${t('Plattform', 'Platform', 'Plataforma', 'Платформа')}<select name="platform">${[
          ['all',t('Alle Plattformen','All platforms','Todas las plataformas','Все платформы')], ['pc','PC'], ['ps','PlayStation'], ['xbox','Xbox'], ['switch2','Nintendo Switch 2'],
        ].map(([id,name]) => `<option value="${id}"${id === briefing.platform ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
    </form>
  </section>`;
}

function comebackBriefing(data, pending) {
  const pair = recommendedPair(data);
  const rangePicks = [pair.short, pair.long].filter(Boolean);
  const current = data?.current || [];
  const briefingItems = data?.briefing || [];
  const settings = current.filter(item => item.kind === 'settings').slice(0, 3);
  const events = current.filter(item => ['event','reward'].includes(item.kind));
  const issues = currentIssues(data);
  const news = data?.news || [];
  const newContent = withNews(briefingItems.filter(item => item.kind === 'comeback'), news.filter(item => !item.source.includes('/patchnotes/'))).slice(0, 4);
  const changes = withNews(briefingItems.filter(item => item.kind === 'patch'), news.filter(item => item.source.includes('/patchnotes/'))).slice(0, 4);
  const introDescription = t('Die wichtigsten neuen Inhalte seit deiner Spielpause.', 'The newest content since you last played.',
    'Los contenidos más importantes desde tu última partida.', 'Главные новинки с момента твоей последней игры.');
  const changesDescription = t('Balance-, Gameplay- und System-Updates.', 'Balance, gameplay and system updates.',
    'Cambios de equilibrio, jugabilidad y sistema.', 'Изменения баланса, игрового процесса и системы.');
  return `<section class="v2-briefing v2-stack" id="v2-briefing" aria-busy="${pending}" aria-labelledby="briefing-title">
    <div class="v2-briefing-head"><h2 id="briefing-title">${t('Dein Überblick', 'Your briefing', 'Tu resumen', 'Твоя сводка')}</h2>
      <span>${t('Seit', 'Since', 'Desde', 'С')} ${html(jobDate(briefing.since))}</span></div>
    ${pending ? `<p class="v2-sr" role="status">${t('Briefing wird geladen …', 'Loading your briefing …')}</p>` : ''}
    ${foldFeature('new-content', t('Das ist neu', 'What’s new', 'Novedades', 'Что нового'), newContent.length ? html(B(newContent[0].title)) : introDescription,
      'calendar', 'cyan', itemsOr(newContent, noChanges()))}
    ${foldFeature('brief-changes', changesLabel(), changes.length ? html(B(changes[0].title)) : changesDescription, 'changes', 'cyan', itemsOr(changes, noChanges()))}
    ${linkedFeature('meta', q('Meta/', {mode, distance: rangePicks.some(item => item.distance === 'long') ? 'long' : 'short'}),
      t('Aktuelle Meta', 'Current meta', 'Meta actual', 'Текущая мета'), rangePicks.length ?
        rangePicks.map(item => html(metaTitle(item.build)) + ' · ' + html(metaRanges[item.distance][1])).join(' · ') :
        t('Empfehlungen und veröffentlichte Setups für deinen Modus.', 'Recommendations and published builds for your mode.',
          'Recomendaciones y configuraciones publicadas para tu modo.', 'Рекомендации и опубликованные сборки для твоего режима.'),
      'crown', 'gold', navigationArt('waffencheck'))}
    ${foldFeature('brief-events', eventsLabel(), events.length ? html(L(events[0].title)) : eventsDescription(), 'xp', 'violet',
      itemsOr(events, noEvents()), liveEvents(events) ? liveBadge() : '')}
    ${settings.length ? foldFeature('brief-settings', t('Deine Einstellungen','Your settings','Tus ajustes','Твои настройки'),
      t('Tipps für deine Plattform.', 'Tips for your platform.', 'Consejos para tu plataforma.', 'Советы для твоей платформы.'),
      'clipboard', 'cyan', listItems(settings)) : ''}
    ${data?.status?.severity === 'critical' ? linkedFeature('updates', 'Aktuell/?section=status', statusLabel(), html(L(data.status.title)), 'megaphone', 'violet') : ''}
    ${foldFeature('brief-issues', issuesLabel(), issuesCaption(data, issues), 'bug', 'violet', issuesBody(data, issues))}
  </section>`;
}

function onComeback(data, pending) {
  return `${pageHero('COMEBACK', 'cyan', { artwork: 'calendar', dot: true,
    description: t('Wähle deine Spielpause. Unten siehst du, was sich seitdem geändert hat und welches Setup sich jetzt lohnt.',
      'Choose how long you’ve been away. See what has changed and which builds are worth trying now.',
      'Elige cuánto tiempo llevas sin jugar. Descubre qué cambió y qué configuraciones probar.',
      'Выбери длительность перерыва. Узнай, что изменилось и какие сборки стоит попробовать.') })}
    ${comebackForm()}${comebackBriefing(data, pending)}`;
}

const nameInitial = value => String(value || '?').trim().slice(0, 2).toLocaleUpperCase(locale);
const avatar = (name, image) => picture(image)
  ? `<img class="v2-creator-avatar" src="${html(image)}" alt="" loading="lazy">`
  : `<span class="v2-creator-avatar initials" aria-hidden="true">${html(nameInitial(name))}</span>`;


function channelButtons(profile) {
  const links = Object.entries(channels).map(([key,title]) => {
    const url = safeHttps(profile.channels?.[key]);
    return url ? `<a class="v2-channel-${key}" href="${html(url)}" target="_blank" rel="noopener noreferrer" aria-label="${title}" title="${title}">${ico(key)}</a>` : '';
  }).join('');
  return links ? `<div class="v2-social v2-channel-icons">${links}</div>` : '';
}

function profileCard(profile) {
  const banner = picture(profile.banner);
  const title = html(profile.name);
  const details = [profile.handle, ...(profile.modes || []).map(modeTitle)].filter(Boolean).join(' · ');
  const card = `<a class="v2-creator-link" href="${q('Profil/',{ slug:profile.slug })}" data-view="streamer">
    ${avatar(profile.name, profile.photo)}<div class="v2-creator-copy">
      ${profile.live ? liveBadge() : profile.rising ? '<span class="v2-feature-pill">RISING CREATOR</span>' : ''}
      <h2>${title}</h2>${details ? `<p>${html(details)}</p>` : ''}</div>${arrow()}</a>`;
  return `<article class="v2-tile tone-violet v2-creator-card">
    ${banner ? `<img class="v2-profile-banner" src="${html(banner)}" alt="" loading="lazy">` : ''}
    ${card}${channelButtons(profile)}
  </article>`;
}

function ownCreatorCard(post) {
  const author = post.name || post.handle || 'Streamer';
  const primary = post.primary || post.secondary;
  const weapon = actualWeapon(primary);
  if (!weapon) return '';
  return `<article class="v2-panel v2-post-card"><div class="v2-creator-body">${avatar(author, post.photo)}<div>
    <span class="v2-type">${t('Streamer-Loadout', 'Streamer loadout')}</span><h3>${html(author)}</h3></div></div>
    <div class="v2-loadout-art">${art(weapon, weaponSkin(post, post.primary ? 'primary' : 'secondary'))}</div>
    <p>${html(post.title || weaponTitle(primary))}</p>
    <a class="v2-action" data-intel-post="${Number(post.id)}" href="${q('Loadout/', { id: post.id, kind: 'creators' })}">
      ${t('Setup ansehen','View setup')} ${ico('arrow')}</a></article>`;
}

const creatorCaption = () => t('Creator, Kanäle und ihre Loadouts finden.', 'Find creators, their channels and their loadouts.',
  'Encuentra creadores, sus canales y sus configuraciones.', 'Найди авторов, их каналы и сборки.');

function creatorResults(pending) {
  const term = creatorSearch.trim().toLocaleLowerCase(locale);
  const matches = value => String(value || '').toLocaleLowerCase(locale).includes(term);
  const eligible = (streamData?.profiles || []).filter(profile => matches(profile.name) || matches(profile.handle))
    .sort((a,b) => Number(Boolean(b.live)) - Number(Boolean(a.live)));
  return eligible.length ? `<div class="v2-creator-grid">${eligible.map(profileCard).join('')}</div>` :
    textPanel(pending ? t('Profile werden geladen','Loading profiles') : t('Keine passenden Creator','No matching creators','No hay creadores que coincidan','Нет подходящих авторов'),
      pending ? '' : t('Suche nach einem anderen Namen.', 'Search for another name.', 'Prueba con otro nombre.', 'Попробуй другое имя.'), 'tone-violet');
}

function onStreamers(pending) {
  const placeholder = t('Creator suchen …', 'Search creators …', 'Buscar creadores …', 'Поиск авторов …');
  return `${pageHero(t('STREAMER', 'STREAMERS', 'CREADORES', 'СТРИМЕРЫ'), 'violet', { description: creatorCaption(), artwork: 'headset' })}
    <label class="v2-creator-search">${ico('search')}<span class="v2-sr">${placeholder}</span>
      <input type="search" id="v2-creator-search" value="${html(creatorSearch)}" placeholder="${placeholder}" autocomplete="off" maxlength="80"></label>
    <section class="v2-creator-results" id="v2-creator-results" aria-label="${t('Creator-Ergebnisse','Creator results')}" aria-live="polite">
      ${creatorResults(pending)}</section>
    ${linkedFeature('studio', 'Studio/', t('Streamer-Studio','Creator studio','Estudio de creadores','Студия стримера'),
      t('Profil und eigene Loadouts verwalten.', 'Manage your profile and loadouts.',
        'Gestiona tu perfil y tus configuraciones.', 'Управляй профилем и сборками.'), 'headset', 'violet')}`;
}

function refreshCreatorResults(pending = !streamData) {
  const results = document.getElementById('v2-creator-results');
  if (!results) return;
  results.innerHTML = creatorResults(pending);
}

const channels = { twitch: 'Twitch', youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' };
function onStreamer(result, pending) {
  const profile = result?.profile;
  if (!profile) return textPanel(t('Streamerprofil','Streamer profile'), pending ?
    t('Profil wird geladen …','Loading profile …') : t('Dieses Profil ist gerade nicht verfügbar.','This profile is currently unavailable.'));
  const locationUrl = new URL(q('Profil/',{ slug:profile.slug }), document.baseURI).href;
  return `<section class="v2-tile tone-violet v2-profile-head">
    ${picture(profile.banner) ? `<img class="v2-profile-banner" src="${html(profile.banner)}" alt="">` : ''}
    <div class="v2-creator-body">${avatar(profile.name, profile.photo)}<div><span class="v2-tile-label">${t('Creator-Profil','Creator profile')}</span>
    <h1>${html(profile.name)}</h1></div></div><p>${html(profile.bio)}</p>
    ${channelButtons(profile)}
    ${profile.live ? `<p>${sourceLink(profile.live.url, 'LIVE · ' + profile.live.game)} · ${num(profile.live.viewers)}
      ${t('Zuschauer', 'viewers')} · Twitch · ${html(jobTime(profile.live.checkedAt))}</p>` : ''}
  </section>
  ${rowActions(`<button class="v2-action" type="button" data-intel-share="${html(locationUrl)}">${t('Profil-Link teilen','Share profile link')}</button>`,
    localLink('studio','Studio/',t('Eigenes Profil verwalten','Manage my profile','Gestionar mi perfil','Управлять профилем')))}
  ${profile.settings ? `<section class="v2-panel"><h2>${t('Spiel- und Controller-Setup','Game and controller setup','Configuración de juego y mando','Настройки игры и контроллера')}</h2><p class="v2-preserve">${html(profile.settings)}</p></section>` : ''}
  <h2 class="v2-section-title">${t('Veröffentlichte Loadouts','Published loadouts')}</h2>
  ${result.loadouts?.length ? `<div class="v2-summary-grid">${result.loadouts.map(ownCreatorCard).join('')}</div>` :
    textPanel(t('Loadouts','Loadouts'),t('Dieses Profil hat noch keine öffentlichen Loadouts.','This profile has no published loadouts yet.'))}`;
}

function adornLegacy(view) {
  const active = document.getElementById('view-' + view);
  if (view !== 'events' || !active || active.querySelector(':scope > .v2-route-back')) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'v2-route-back';
  wrapper.innerHTML = back('updates','Aktuell/') + `<a class="v2-news-status" data-view="updates" href="Aktuell/?section=status"></a>`;
  active.prepend(wrapper);
}

function updateHeaderBack(view) {
  const target = document.querySelector('.v2-header-back');
  if (!target) return;
  target.innerHTML = view === 'streamer' ? back('streamers','Streamer/') :
    view === 'meta' && currentParam('weapon') ? back('meta', q('Meta/', metaBrowse())) :
    view === 'meta' || view === 'updates' ? back() : '';
}

const updateTarget = () => document.querySelector('.view.active .v2-content');
let intelDeadline;
const stillVisible = (item, stamp) => (!item.end || stamp < item.end) && (!item.reviewBy || stamp < item.reviewBy);

function visibleIntel(data, stamp) {
  if (!data) return data;
  const visible = items => (items || []).filter(item => stillVisible(item, stamp)).map(item =>
    item.state === 'upcoming' && item.start <= stamp ? { ...item, state: 'active' } : item);
  return { ...data, status: data.status && stillVisible(data.status, stamp) ? data.status : null,
    issues: data.issues && { ...data.issues, items: visible(data.issues.items) },
    current: visible(data.current), briefing: visible(data.briefing), news: visible(data.news) };
}

export async function activateExperience(view, options = {}) {
  if (inBuilderFrame) return;
  clearTimeout(intelDeadline);
  document.body.dataset.eupdateView = view;
  adornLegacy(view);
  mode = preferredMode(mode);
  const sharedMode = view === 'meta' && currentParam('mode');
  if (sharedMode && Object.hasOwn(MODE_LABELS, sharedMode)) mode = sharedMode;
  updateHeaderBack(view);
  if (view === 'events') {
    void checkLive();
    const data = await loadIntel(mode, {}, options.fresh);
    if (currentView() === 'events') {
      const target = document.querySelector('#view-events .v2-news-status');
      if (target) target.innerHTML = supportStatus(data?.status);
    }
    return;
  }
  if (!VIEWS.has(view)) { navigationToken++; return; }
  const target = updateTarget();
  if (!target) return;
  if (view === 'comeback' && !briefing.since) briefing.since = sinceDate(briefing.preset);
  const token = ++navigationToken;
  let reuseComebackForm = options.keepForm;
  snapshotActions = new Map();
  const paint = (received, pending, atDeadline = false) => {
    if (token !== navigationToken || currentView() !== view) return;
    const stamp = Date.now();
    const data = visibleIntel(received, stamp);
    if (data && ['home', 'updates', 'comeback'].includes(view)) {
      const deadlines = [data.status, ...data.current, ...data.briefing, ...data.news, ...(data.issues?.items || [])].flatMap(item =>
        [item?.end, item?.reviewBy, item?.start].filter(time => time > stamp));
      if (deadlines.length) intelDeadline = setTimeout(() => paint(received, false, true),
        Math.min(Math.min(...deadlines) - stamp + 20, 2_147_483_647));
    }
    if (view === 'home') {
      const focusedMode = document.activeElement?.dataset.preferredMode;
      target.innerHTML = onHome(data, pending);
      renderWeaponSkins(target, false, 880);
      if (focusedMode) target.querySelector('[data-preferred-mode][aria-pressed="true"]')?.focus({ preventScroll: true });
    }
    if (view === 'meta') {
      const focused = document.activeElement?.dataset;
      const openAlternatives = options.keep && target.querySelector('.v2-meta-alternatives')?.open;
      target.innerHTML = onMeta(data, pending);
      if (openAlternatives && target.querySelector('.v2-meta-alternatives')) target.querySelector('.v2-meta-alternatives').open = true;
      if (focused?.preferredMode) target.querySelector('[data-preferred-mode][aria-pressed="true"]')?.focus({ preventScroll: true });
      if (focused?.metaFilter) target.querySelector(`[data-meta-filter="${focused.metaFilter}"]`)?.focus({ preventScroll: true });
    }
    if (view === 'updates') {
      const open = options.keep || atDeadline ? new Set([...target.querySelectorAll('details[open]')].map(detail => detail.id)) : null;
      const focused = document.activeElement?.closest?.('details')?.id;
      target.innerHTML = onUpdates(data);
      if (open) for (const detail of target.querySelectorAll('details')) {
        detail.open = open.has(detail.id);
        if (detail.id === focused) detail.querySelector('summary')?.focus({ preventScroll: true });
      }
    }
    if (view === 'comeback') {
      const previous = reuseComebackForm && target.querySelector('#v2-briefing');
      if (previous) {
        const open = new Map([...previous.querySelectorAll('details[id]')].map(item => [item.id, item.open]));
        const focused = document.activeElement?.closest?.('details')?.id;
        previous.outerHTML = comebackBriefing(data, pending);
        for (const details of target.querySelectorAll('#v2-briefing details[id]')) {
          if (open.has(details.id)) details.open = open.get(details.id);
          if (details.id === focused) details.querySelector('summary')?.focus({ preventScroll: true });
        }
      } else target.innerHTML = onComeback(data, pending);
      reuseComebackForm = true;
    }
    if (view === 'streamers') {
      if (target.querySelector('#v2-creator-results') && !pending) refreshCreatorResults(false);
      else target.innerHTML = onStreamers(pending);
    }
    if (view === 'streamer') target.innerHTML = onStreamer(data, pending);
    if (view === 'streamer') renderWeaponSkins(target, true, 720);
  };
  if (!options.keep) paint(null, true);
  let result;
  if (view === 'streamer') {
    const slug = currentParam('slug');
    result = /^[a-z0-9-]{1,70}$/.test(slug || '') ? await serverGet('/api/update/streamers/' + slug).catch(() => null) : null;
  } else {
    const season = view === 'meta' && archiveSeason();
    const query = view === 'comeback' ? { since: briefing.since, platform: briefing.platform, issues: '1' } :
      view === 'meta' ? { history: '1', ...(season && { season }) } : view === 'updates' ? { issues: '1' } : {};
    const [data, directory] = await Promise.all([
      loadIntel(mode, query, options.fresh),
      view === 'streamers' ? serverGet('/api/update/streamers').catch(() => null) : null,
    ]);
    if (token !== navigationToken) return;
    if (view === 'streamers') streamData = directory || { profiles: [] };
    if (Array.isArray(data?.availableModes) && data.availableModes.length) {
      analysedModes = data.availableModes.filter(candidate => Object.hasOwn(MODE_LABELS,candidate));
    }
    const notice = document.querySelector('.v2-notice[data-view="updates"]');
    if (notice) notice.classList.toggle('has-alert', data?.status?.severity === 'critical');
    result = data;
  }
  if (token !== navigationToken || currentView() !== view) return;
  paint(result, false);
}

export function refreshExperience(view) {
  if (inBuilderFrame || !['home', 'meta', 'streamer', 'streamers'].includes(view)) return;
  activateExperience(view, { keep: true });
}

function syncButtons() {
  for (const button of document.querySelectorAll('[data-preferred-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.preferredMode === mode));
  }
}

function offerInstall() {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    prompt.prompt().catch(() => offerInstall());
    return;
  }
  modal(head(t('eUpdate installieren', 'Install eUpdate')) + `<div class="v2-panel">
    <p>${t('Auf dem iPhone öffnest du eUpdate in Safari und wählst im Teilen-Menü „Zum Home-Bildschirm“.',
      'On iPhone, open eUpdate in Safari and select Add to Home Screen from the Share menu.')}</p>
    <p>${t('Auf Android oder am Desktop findest du „App installieren“ im Menü eines unterstützten Browsers.',
      'On Android and desktop, select Install app from the menu of a supported browser.')}</p></div>`);
}

function watchAppUpdates() {
  const workers = navigator.serviceWorker;
  if (!workers) return;
  const version = document.querySelector('meta[name="eupdate-version"]')?.content;
  const askVersion = () => workers.controller?.postMessage({ type: 'eupdate:version' });
  workers.addEventListener('controllerchange', askVersion);
  workers.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== workers.controller || data?.type !== 'eupdate:version' || !version ||
        !/^\d+\.\d+\.\d+$/.test(data.version) || data.version.localeCompare(version, 'en', { numeric: true }) <= 0 ||
        document.getElementById('v2-app-update')) return;
    const notice = document.createElement('aside');
    notice.id = 'v2-app-update';
    notice.className = 'v2-app-update';
    notice.innerHTML = `<span role="status">${t('App-Update verfügbar', 'App update available', 'Actualización disponible', 'Доступно обновление')}</span>
      <button class="v2-action solid gold" type="button">${t('Jetzt laden', 'Reload now', 'Cargar ahora', 'Загрузить')}</button>`;
    notice.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(notice);
  });
  const register = async () => {
    const registration = await workers.register(new URL('../service-worker.js', import.meta.url), { updateViaCache: 'none' });
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    askVersion();
  };
  const start = () => register().catch(() => {});
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

function updateComebackForm(form) {
  const { preset, since, mode: selectedMode, platform } = form.elements;
  const custom = preset.value === 'custom';
  since.closest('label').hidden = !custom;
  since.disabled = !custom;
  since.required = custom;
  for (const button of form.closest('.v2-time-picker').querySelectorAll('[data-comeback-preset]')) {
    button.setAttribute('aria-pressed', String(button.dataset.comebackPreset === preset.value));
  }
  const date = custom ? since.value : sinceDate(preset.value);
  if (!date || date > today()) return;
  briefing = { preset: preset.value, since: date, platform: platform.value };
  if (!custom) since.value = date;
  storeMode(selectedMode.value);
  activateExperience('comeback', { keepForm: true });
}

function click(event) {
  const control = event.target.closest('button,a');
  if (!control) return;
  const { preferredMode: selected, metaLanguage: language, comebackPreset, intelWeapon, intelPost,
    intelShare, intelImport, intelDownload, intelCatalog, v2Utility } = control.dataset;
  if (selected && Object.hasOwn(MODE_LABELS, selected)) {
    if (currentView() === 'checker') {
      mode = selected;
      selectQuickCheckMode(selected);
      return;
    }
    mode = selected;
    storeMode(mode);
    syncButtons();
    if (currentView() === 'meta') {
      navigate('meta', { params: metaBrowse(), replace: true });
      return;
    }
    activateExperience(currentView());
  }
  if (META_LANGUAGES.includes(language) && ['home', 'meta'].includes(currentView())) {
    metaLanguage = language;
    try { localStorage.setItem('eupdate_meta_language', language); } catch {}
    activateExperience(currentView(), { keep: true }).then(() => document.querySelector(`[data-meta-language="${language}"]`)?.focus({ preventScroll: true }));
    return;
  }
  if (comebackPreset && currentView() === 'comeback') {
    const form = document.getElementById('v2-comeback-form');
    form.elements.preset.value = comebackPreset;
    updateComebackForm(form);
  }
  if (control.tagName === 'A' && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
  if (intelWeapon || intelPost) {
    event.preventDefault();
    if (intelWeapon) navigate('meta', { params: new URL(control.href).searchParams });
    if (intelPost) navigate('detail', { params: { id: intelPost, kind: 'creators' } });
  }
  if (intelCatalog && BY[intelCatalog]) {
    const weapon = BY[intelCatalog];
    const role = ['pistol','launcher','melee','special'].includes(weapon.cls) ? 'secondary' : 'primary';
    useLoadoutForCheck({ [role]: weapon.id, mode: playMode(mode), attachments: { [weapon.id]: [] } });
  }
  if (intelImport || intelDownload) {
    const item = snapshotActions.get(intelImport || intelDownload);
    if (!item) return;
    if (intelImport) {
      const build = metaBuildForCheck(item);
      if (!build) return;
      mode = build.mode === 'wz' && mode === 'resurgence' ? mode : build.mode;
      storeMode(mode);
      useLoadoutForCheck(build);
    } else if (!control.disabled) {
      control.disabled = true;
      downloadMeta(Array.isArray(item) ? item : [item]).catch(() =>
        toast(t('Das Bild konnte gerade nicht gespeichert werden.', 'The image could not be saved right now.'))).finally(() => { control.disabled = false; });
    }
  }
  if (v2Utility === 'install') offerInstall();
  if (intelShare) {
    const job = navigator.share ? navigator.share({ title: 'eUpdate', url: intelShare }) : navigator.clipboard.writeText(intelShare);
    job.then(() => toast(t('Profil-Link bereit','Profile link ready'))).catch(err => {
      if (err.name !== 'AbortError') modal(head(t('Profil-Link','Profile link')) + `<input class="field" readonly value="${html(intelShare)}">`);
    });
  }
}

export function mountExperience() {
  if (inBuilderFrame) return;
  const nav = document.querySelector('.topbar .bottom-nav');
  if (!nav) return;
  mode = preferredMode(state.mode);
  nav.innerHTML = NAV.map(([view, route, icon, ...titles]) => `<a data-view="${view}" href="${route}">
    <span class="v2-nav-icon">${navigationArt(icon)}</span><span>${t(...titles)}</span></a>`).join('');
  const brand = document.querySelector('.topbar .brand');
  brand.insertAdjacentHTML('beforebegin', '<div class="v2-header-back"></div>');
  brand.href = './';
  brand.dataset.view = 'home';
  brand.setAttribute('aria-label', t('eUpdate Startseite', 'eUpdate home'));
  brand.querySelector('.logo-disc').insertAdjacentHTML('afterend', `<span class="v2-wordmark" aria-hidden="true">
    <span class="v2-wordmark-main"><strong>EUPDATE</strong></span>
    <small>GAMING</small></span>`);
  const top = document.querySelector('.topbar-actions');
  const settings = t('App-Einstellungen', 'App settings');
  const feedback = t('Feedback senden', 'Send feedback');
  top.insertAdjacentHTML('beforeend', `<a class="v2-notice" data-view="updates"
    href="Aktuell/" aria-label="${t('Aktuelle Infos','Latest updates')}">${ico('bell')}<i></i></a>`);
  const actions = document.createElement('div');
  actions.className = 'v2-header-app-actions';
  const quick = document.createElement('div');
  quick.className = 'v2-header-quick';
  const like = top.querySelector('#quickSupportLike');
  if (like) {
    like.classList.add('v2-app-like');
    const count = like.querySelector('.vote-count');
    const caption = like.querySelector('small');
    caption.className = 'v2-app-like-label';
    caption.textContent = t('App liken', 'Like the app', 'Me gusta', 'Лайк');
    const total = document.createElement('span');
    total.className = 'v2-app-like-total';
    total.append(count);
    const unit = document.createElement('small');
    unit.textContent = t('Likes', 'Likes', 'Me gusta', 'Лайков');
    total.append(unit);
    like.append(total);
    quick.append(like);
  }
  actions.insertAdjacentHTML('beforeend', `<button class="v2-header-feedback" data-open-feedback type="button"
    aria-label="${feedback}" title="${feedback}">${ico('feedback')} <span>${t('Feedback','Feedback','Opinión','Отзыв')}</span></button>
    <a class="v2-notice v2-prefs" data-view="settings" href="Einstellungen/" aria-label="${settings}" title="${settings}">
    ${ico('settings')}<span>${label('Einstellungen')}</span></a>`);
  const menu = document.createElement('details');
  menu.className = 'v2-header-menu';
  menu.innerHTML = `<summary>${ico('menu')}<span class="v2-sr">${t('Menü','Menu','Menú','Меню')}</span></summary>`;
  menu.append(actions);
  quick.append(menu);
  top.prepend(quick);
  const wide = matchMedia('(min-width: 760px)');
  const matchHeader = () => { menu.open = wide.matches; };
  wide.addEventListener('change', matchHeader);
  matchHeader();
  document.addEventListener('click', event => {
    if (!wide.matches && (!menu.contains(event.target) || actions.contains(event.target))) menu.open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !wide.matches) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  const main = document.querySelector('main');
  main.id = 'app-content';
  main.tabIndex = -1;
  document.querySelector('.topbar').insertAdjacentHTML('beforebegin', `<a class="app-skip" href="#app-content">${t(
    'Zum Inhalt', 'Skip to content', 'Saltar al contenido', 'К содержимому')}</a>`);
  document.addEventListener('click', click);
  document.addEventListener('input', event => {
    if (event.target.id !== 'v2-creator-search' || currentView() !== 'streamers') return;
    creatorSearch = event.target.value;
    refreshCreatorResults();
  });
  document.addEventListener('change', event => {
    const filter = event.target.dataset.metaFilter;
    if (filter && currentView() === 'meta') {
      const params = { ...metaBrowse(), [filter]: event.target.value };
      if (!params[filter]) delete params[filter];
      navigate('meta', { params, replace: true });
      return;
    }
    if (event.target.form?.id === 'v2-comeback-form') updateComebackForm(event.target.form);
  });
  document.addEventListener('submit', event => {
    if (event.target.id === 'v2-comeback-form') {
      event.preventDefault();
      updateComebackForm(event.target);
    }
  });
  watchAppUpdates();
  const refreshStatus = () => {
    const view = currentView();
    if (document.visibilityState === 'visible' && ['home', 'meta', 'updates', 'events', 'comeback'].includes(view)) {
      activateExperience(view, { keep: true, keepForm: true, fresh: true });
    }
  };
  setTimeout(refreshStatus, 8000);
  setInterval(refreshStatus, 180_000);
  document.addEventListener('visibilitychange', refreshStatus);
  window.addEventListener('storage', event => {
    if (event.key === 'eupdate_meta_updated') refreshStatus();
  });
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
  });
}

export function syncExperienceMode() {
  if (mode === 'resurgence' && state.mode === 'wz') return;
  if (!Object.hasOwn(MODE_LABELS, state.mode)) return;
  mode = state.mode;
  storeMode(mode);
  syncButtons();
}
