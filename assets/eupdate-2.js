import {
  creators, html, modal, head, serverGet, state, toast,
} from './app.js';
import { currentParam, currentView, navigate, replaceViewParam } from './navigation.js';
import { BY, CAT, art } from './katalog.js';
import { weaponNames } from './katalog-abgleich.js';
import { selectQuickCheckMode, useLoadoutForCheck } from './schnellcheck.js';
import { downloadSnapshot } from './bildexport.js';
import { appLanguage, contentLanguage, label, locale, text as t } from './app-sprache.js';
import { inBuilderFrame } from './admin-baukasten-kontext.js';
import { MODE_LABELS, loadIntel, playMode, preferredMode, storeMode } from './eupdate-2-daten.js';
import { attachmentName } from './aufsaetze.js';
import { loadoutEquipment } from './sammelkarten.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { WEAPON_DISTANCES, distanceName, distanceOptions } from './waffenprofil.js';

import { arrow, graffiti, ico, modeChooser, operator, pageHero, sprite } from './bubble-elements.js';
const ACTIVISION_STATUS = 'https://support.activision.com/onlineservices';
const VIEWS = new Set(['home', 'meta', 'updates', 'comeback', 'streamers', 'streamer']);
const SOURCE_KINDS = {
  official: ['Offiziell', 'Official'], measurements: ['Messdatenquelle', 'Measurement source'],
  comparison: ['Meta-Vergleich', 'Meta comparison'], creator: ['Creator-Quelle', 'Creator source'],
  community: ['Community-Meinung', 'Community opinion'],
};
const NAV = [
  ['home', './', 'home', 'Start', 'Home'],
  ['checker', 'Bauen/', 'multiplayer', 'Waffencheck', 'Weapon check'],
  ['comeback', 'Comeback/', 'calendar', 'Comeback', 'Comeback'],
  ['streamers', 'Streamer/', 'twitch', 'Streamer', 'Streamers'],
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
let selector = 'all';
let installPrompt;
let analysedModes = Object.keys(MODE_LABELS);
let briefing = { preset: 'week', since: '', platform: 'all' };
let creatorSearch = '';
let streamerIntel;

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
  return `<a class="${classes}" href="${html(url)}" target="_blank" rel="noopener noreferrer">${html(caption || domain)} <span aria-hidden="true">↗</span></a>`;
}

function sourceTags(sources) {
  return `<ul class="v2-sources">${(sources || []).map(source => {
    const role = SOURCE_KINDS[source.type];
    return `<li>${sourceLink(source.url, source.title)}${role ? `<small>${t(...role)}</small>` : ''}</li>`;
  }).join('')}</ul>`;
}

function localLink(view, route, name, kind = '') {
  return `<a class="v2-action ${kind}" data-view="${view}" href="${route}">${name} ${ico('arrow')}</a>`;
}
const rowActions = (...links) => `<div class="v2-actions">${links.join('')}</div>`;
const statusText = info => {
  if (info?.severity === 'critical') return t('Störung gemeldet', 'Reported outage');
  if (info?.severity === 'warning') return t('Einschränkung gemeldet', 'Reported disruption');
  if (info?.severity === 'normal') return t('Zuletzt geprüft', 'Last checked');
  return t('Status offen', 'Status unconfirmed');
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
function recommendations(data) {
  return (data?.snapshot?.recommendations || []).filter(item => actualWeapon(item.build.weaponId));
}
const metaDistance = () => {
  const value = currentParam('distance');
  return Object.hasOwn(WEAPON_DISTANCES, value) ? value : '';
};
const distanceLabel = item => Object.hasOwn(WEAPON_DISTANCES, item?.distance) ? distanceName(item.distance, appLanguage) : '';
function checkable(build) {
  return [build.primary, build.secondary].filter(Boolean).every(id => actualWeapon(id));
}

function supportStatus(info) {
  return `<span class="v2-status status-${html(info?.severity || 'unknown')}"><i></i>${statusText(info)}</span>`;
}

function onHome(data, pending) {
  const current = recommendations(data)[0];
  const snapshot = data?.snapshot;
  const recommendation = current && !snapshot.stale ? current : null;
  const weapon = actualWeapon((recommendation || current)?.build.weaponId) ||
    actualWeapon('mw4-cronen-osprey') || Object.values(BY).find(item => item.active !== false);
  const title = recommendation ? weaponTitle(weapon.id) : snapshot?.stale ? t('Letzter Meta-Stand', 'Last saved meta') :
    t('Meta im Blick', 'See the meta');
  const distance = distanceLabel(recommendation);
  const message = recommendation ? B(recommendation.summary) : pending ? t('Stand wird geladen …', 'Loading latest analysis …') :
    t('Für diesen Modus liegt noch keine aktuelle Analyse vor.', 'There is no current analysis for this mode yet.');
  return `<header class="v2-hero">
    <div class="v2-hero-copy"><h1>${t('DEIN', 'YOUR')}<br>${t('COD-UPDATE.', 'COD UPDATE.')}</h1>
      <span class="v2-brush" aria-hidden="true"></span>
      <p>${t('Aktuelle Meta. Trends. Fehler.', 'Current meta. Trends. Issues.')}<br>${t('Alles auf einen Blick.', 'All at a glance.')}</p>
    </div>
    ${operator()}
    <span class="hero-tag hero-tag-1" aria-hidden="true">${ico('crown')}</span>
    <span class="hero-tag hero-tag-2" aria-hidden="true">✦</span>
  </header>
  ${modeChooser(mode, analysedModes)}
  ${data?.status?.severity === 'critical' ? `<a class="v2-alert" data-view="updates" href="Aktuell/">${ico('bell')}${html(B(data.status.title))} ${ico('arrow')}</a>` : ''}
  <a class="v2-tile v2-meta-tile tone-gold" data-view="meta" href="Meta/">
    <span class="v2-meta-spatter" aria-hidden="true">${ico('crown')}</span>
    <div class="meta-tile-copy">
      <span class="v2-tile-label">${ico('crown')}${t('AKTUELLE META', 'CURRENT META')}</span>
      <h2>${html(title)}</h2>
      <span class="v2-rank-brush">${recommendation ? '#'+recommendation.publishedRank+' META' : 'eUPDATE AI'}</span>
      <p>${html(message)}</p>
      <div class="v2-tile-facts"><span>${MODE_LABELS[mode]}</span>${distance ? `<span>${html(distance)}</span>` : ''}${snapshot?.researchedAt ? `<time datetime="${html(snapshot.researchedAt)}">${html(jobTime(snapshot.researchedAt))}</time>` : ''}</div>
    </div>
    ${weapon ? `<div class="v2-feature-weapon" aria-hidden="true">${art(weapon, '', { priority: true })}${!current ? `<small>${t('Katalogmotiv', 'Catalogue image')}</small>` : ''}</div>` : ''}
    ${arrow()}
  </a>
  <div class="v2-duo">
    <a class="v2-tile v2-square tone-violet" data-view="streamers" href="Streamer/">${sprite('headset')}
      <span class="v2-stream-icon" aria-hidden="true">${ico('screen')}</span>
      <div class="v2-square-copy"><h2>STREAMER</h2><p>${t('Pro-Loadouts, Setups & Creator entdecken.', 'Explore pro loadouts, setups and creators.')}</p></div>
      ${arrow()}
    </a>
    <a class="v2-tile v2-square tone-cyan" data-view="comeback" href="Comeback/">${sprite('calendar')}
      <span class="v2-tile-graffiti" aria-hidden="true">${ico('crown')}</span>
      <div class="v2-square-copy"><h2>COMEBACK</h2><p>${t('Länger nicht gespielt? Wir bringen dich up to date.', 'Been away? Catch up in a few minutes.')}</p></div>
      ${arrow()}
    </a>
  </div>
  <a class="v2-tile v2-info-tile tone-steel" data-view="updates" href="Aktuell/">
    ${sprite('megaphone')}
    <div><h2>${t('AKTUELLE INFOS', 'LATEST UPDATES')}</h2><p>${t('Serverstatus, bekannte Fehler & wichtige Änderungen.', 'Server status, known issues and important changes.')}</p></div>
    ${supportStatus(data?.status)}
    ${arrow()}
  </a>
  ${data?.steam && data.steam.players >= 0 ? `<a class="v2-trend-link" data-view="updates" href="Aktuell/?section=trends">
    ${t('Trends auf Steam', 'Steam trends')} ${ico('arrow')}</a>` : ''}`;
}

function rememberBuild(key, build) {
  snapshotActions.set(key, build);
  return html(key);
}


function metaLink(item) {
  const weapon = item.build.weaponId;
  const distance = metaDistance();
  return q('Meta/', { weapon, mode, variant: item.id || weapon, ...(distance && { distance }) });
}

function cardBuild(item) {
  const id = item.build.weaponId;
  const weapon = actualWeapon(id);
  const distance = distanceLabel(item);
  return `<a class="v2-tile v2-meta-list-item tone-gold" href="${html(metaLink(item))}" data-intel-weapon="${html(id)}">
    <span class="v2-meta-rank" aria-label="${t('Platz','Rank','Puesto','Место')} ${item.publishedRank}">${ico('crown')}<b>${item.publishedRank}</b></span>
    <div class="v2-meta-list-copy"><h2>${html(weaponTitle(id))}</h2>${distance ? `<p>${html(distance)}</p>` : ''}</div>
    <div class="v2-weapon-thumb">${art(weapon)}</div>${arrow()}</a>`;
}

function topMeta(item, snapshot, pending) {
  const id = item?.build.weaponId;
  const weapon = actualWeapon(id) || actualWeapon('mw4-cronen-osprey');
  const current = item && !snapshot?.stale;
  const title = item ? weaponTitle(id) : pending ? t('Meta wird geladen', 'Loading meta', 'Cargando meta', 'Загрузка меты') :
    t('Meta im Blick', 'See the meta', 'Consulta la meta', 'Следи за метой');
  const description = item ? L(item.summary) : pending ? '' : t('Für diese Auswahl liegt noch kein belegtes Setup vor.',
    'No sourced build has been saved for this selection yet.', 'Aún no hay una configuración con fuentes para esta selección.', 'Для этого выбора пока нет подтверждённой сборки.');
  const copy = `<div class="meta-tile-copy">
    <span class="v2-tile-label">${ico('crown')}${current ? 'TOP META' :
      item ? t('Letzter Meta-Stand','Last saved meta','Última meta guardada','Последняя сохранённая мета') : 'eUpdate AI'}</span>
    <h2>${html(title)}</h2>
    ${current ? `<span class="v2-rank-brush">#${item.publishedRank} META</span>` : ''}
    ${description ? `<p>${html(description)}</p>` : ''}
    ${item ? `<div class="v2-tile-facts"><span>${MODE_LABELS[mode]}</span>${distanceLabel(item) ? `<span>${html(distanceLabel(item))}</span>` : ''}</div>` : ''}
    </div>${weapon ? `<div class="v2-feature-weapon">${art(weapon, '', { priority: true })}
    ${item ? '' : `<small>${t('Katalogmotiv','Catalogue image','Imagen del catálogo','Изображение из каталога')}</small>`}</div>` : ''}
    <span class="v2-meta-spatter" aria-hidden="true">${ico('crown')}</span>`;
  return item ? `<a class="v2-tile v2-meta-tile v2-top-meta tone-gold" href="${html(metaLink(item))}" data-intel-weapon="${html(id)}">${copy}${arrow()}</a>` :
    `<section class="v2-tile v2-meta-tile v2-top-meta tone-gold">${copy}</section>`;
}

function breakdown(title, values) {
  if (!values?.length) return '';
  return `<section class="v2-panel"><h3>${title}</h3><ul class="v2-points">${values.map(value => `<li>${html(L(value))}</li>`).join('')}</ul></section>`;
}

function partList(build) {
  return [build.primary, build.secondary].filter(Boolean).map(weaponId => {
    const parts = build.attachments?.[weaponId] || [];
    return `<section class="v2-panel"><h3>${html(weaponTitle(weaponId))} · ${label('Aufsätze')}</h3>
      <ul class="v2-parts">${parts.map(part => `<li><small>${html(CAT.find(entry => entry[0] === part.slot)?.[appLanguage === 'en' ? 2 : 1] || part.slot)}</small><b>${html(attachmentName(part) || part.name)}</b></li>`).join('')}</ul></section>`;
  }).join('');
}
function metaDetail(item, snapshot) {
  const weapon = actualWeapon(item.build.weaponId);
  const action = rememberBuild('meta-detail', item.build);
  const equipment = loadoutEquipment(item.build);
  const distance = distanceLabel(item);
  return `<div class="v2-tile v2-detail-hero tone-gold">
    <span class="v2-tile-label">eUpdate AI · ${MODE_LABELS[mode]}${distance ? ' · ' + html(distance) : ''}</span>
    <h1>${html(weaponTitle(weapon.id))}</h1><p>${html(L(item.summary))}</p>
    <div class="v2-detail-weapon">${art(weapon)}</div>
  </div>
  ${snapshot.stale ? textPanel(t('Ältere Analyse', 'Older analysis'), t('Seit der Analyse kann sich das Spiel geändert haben.', 'The game may have changed since this analysis.')) : ''}
  <p class="v2-evidence-line">${t('Recherchiert', 'Researched')} ${html(jobTime(snapshot.researchedAt))} · ${sourceLink(snapshot.versionSource?.url, snapshot.version)}</p>
  ${rowActions(
    `<button class="v2-action solid" type="button" data-intel-import="${action}">${t('Im Waffencheck öffnen', 'Open in weapon check')}</button>`,
    `<button class="v2-action" type="button" data-intel-download="${action}">${label('Bild speichern')}</button>`
  )}
  ${distance && item.distanceReason ? `<section class="v2-panel"><h3>${t('Warum diese Distanz?', 'Why this range?')}</h3>
    <p>${html(L(item.distanceReason))}</p>${sourceLink(item.distanceSource?.url, item.distanceSource?.title)}</section>` : ''}
  ${partList(item.build)}
  ${equipment.length ? `<section class="v2-panel"><h3>${label('Ausrüstung und Extras')}</h3><ul class="v2-parts">
    ${equipment.map(item => `<li><small>${html(item.label)}</small><b>${html(item.name)}</b></li>`).join('')}</ul></section>` : ''}
  <div class="v2-summary-grid">
    ${breakdown(t('Stärken · KI-Einschätzung', 'Strengths · AI assessment'), item.strengths)}
    ${breakdown(t('Schwächen · KI-Einschätzung', 'Trade-offs · AI assessment'), item.weaknesses)}
  </div>
  ${item.alternatives.length ? `<section class="v2-panel"><h3>${t('Alternative Aufsätze', 'Alternative attachments')}</h3>
    <ul class="v2-points">${item.alternatives.map(option => `<li><b>${html(option.part.name)}</b> · ${html(L(option.reason))}
      ${sourceLink(option.source.url, option.source.title)}</li>`).join('')}</ul></section>` : ''}
  <section class="v2-panel"><h3>${t('Quellen der Analyse', 'Sources for this analysis')}</h3>${sourceTags(item.sources)}</section>`;
}


function onMeta(data, pending) {
  const snapshot = data?.snapshot;
  const list = recommendations(data);
  const range = metaDistance();
  const visible = range ? list.filter(item => item.distance === range) : list;
  const requested = currentParam('weapon');
  const variant = currentParam('variant');
  const picked = visible.find(entry => entry.build.weaponId === requested && (!variant || variant === (entry.id || entry.build.weaponId)));
  if (picked) return metaDetail(picked, snapshot);
  const rising = !snapshot?.stale && visible.find(item => item.previousRank > item.publishedRank);
  return `${pageHero('META', 'gold', { character: true, description: t(
    `Aktuelle Meta, Top-Waffen und Trends für ${MODE_LABELS[mode]}.`, `Current meta, top weapons and trends for ${MODE_LABELS[mode]}.`,
    `Meta, armas destacadas y tendencias para ${MODE_LABELS[mode]}.`, `Текущая мета, лучшее оружие и тренды для ${MODE_LABELS[mode]}.`) })}
    ${modeChooser(mode, analysedModes)}
    <div class="v2-meta-controls"><label class="v2-filter-label v2-meta-distance">${t('Gefechtsdistanz', 'Engagement range', 'Distancia de combate', 'Дистанция боя')}
      <select id="v2-meta-distance">${distanceOptions(t('Alle Distanzen', 'All ranges'), range, appLanguage)}</select></label>
    ${snapshot?.researchedAt ? `<p class="v2-evidence-line">${t('Recherchiert', 'Researched')} ${html(jobTime(snapshot.researchedAt))}
      ${snapshot.stale ? ' · ' + t('Älterer Stand', 'Older analysis') : ''}</p>` : ''}</div>
    ${topMeta(visible[0], snapshot, pending)}
    ${visible.length > 1 ? `<div class="v2-stack v2-meta-list">${visible.slice(1).map(cardBuild).join('')}</div>` : ''}
    ${rising ? linkedFeature('meta', metaLink(rising), html(weaponTitle(rising.build.weaponId)),
      t(`In der AI-Meta von Platz ${rising.previousRank} auf ${rising.publishedRank} gestiegen.`,
        `Rose from #${rising.previousRank} to #${rising.publishedRank} in the AI meta.`,
        `Subió del puesto ${rising.previousRank} al ${rising.publishedRank} en la meta de IA.`,
        `Поднялось с ${rising.previousRank}-го на ${rising.publishedRank}-е место в ИИ-мете.`),
      'trends', 'steel') : ''}
    ${rowActions(localLink('checker', 'Bauen/', t('Eigenes Setup prüfen', 'Check your own setup', 'Analiza tu configuración', 'Проверь свою сборку')))}`;
}

function infoItem(item) {
  const title = html(B(item.title));
  const body = html(B(item.detail) || item.summary || '');
  return `<li><span>${html(jobDate(item.date))}</span><div><h3>${title}</h3><p>${body}</p>
    ${sourceLink(item.source, t('Quelle ansehen', 'View source'))}</div></li>`;
}
const listItems = items => `<ul class="v2-info-list">${(items || []).map(infoItem).join('')}</ul>`;

function steamPanel(steam) {
  if (!steam) return '';
  const delta = steam.previous ? steam.players - steam.previous.players : null;
  const timing = stamp => jobTime(stamp);
  return `<section class="v2-panel" id="trends">
    <h2>${t('Steam-Spielerzahlen', 'Steam player count')}</h2><strong class="v2-stat">${num(steam.players)}</strong>
    <p>${t('Gleichzeitig im Steam-Titel „Call of Duty®“ aktiv.', 'Concurrent players in the Steam title “Call of Duty®”.')}</p>
    <p>${t('Gemessen', 'Sampled')} ${html(timing(steam.sampledAt))}
    ${delta !== null ? ' · ' + (delta >= 0 ? '+' : '') + num(delta) + ' ' + t('seit', 'since') + html(timing(steam.previous.sampledAt)) : ''}</p>
    ${sourceLink(steam.app, 'Steam · App 1938090')} ${sourceLink(steam.source, t('Messwertquelle', 'Measurement source'))}
  </section>`;
}

const util = (action, name) => `<button type="button" class="v2-action" data-v2-utility="${action}">${name}</button>`;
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

function featureArt(icon, graphic) {
  return `<span class="v2-feature-art">${graphic || sprite(icon)}${icon === 'xp' ? '<span class="v2-xp-mark" aria-hidden="true">XP</span>' : ''}</span>`;
}

function featureCopy(title, description, badge) {
  return `<span class="v2-feature-copy"><strong>${title}</strong>${badge || ''}
    <span class="v2-feature-description">${description}</span></span>`;
}

function foldFeature(id, title, description, icon, tone, body, badge = '') {
  return `<details class="v2-fold" id="${id}"${currentParam('section') === id ? ' open' : ''}>
    <summary class="v2-tile v2-feature-row tone-${tone}">
      ${featureArt(icon)}${featureCopy(title, description, badge)}${arrow()}
    </summary>
    <div class="v2-panel tone-${tone} v2-feature-detail">${body}</div>
  </details>`;
}

function linkedFeature(view, route, title, description, icon, tone, graphic) {
  return `<a class="v2-tile v2-feature-row tone-${tone}${graphic ? ' v2-feature-row-weapon' : ''}" data-view="${view}" href="${html(route)}">
    ${featureArt(icon, graphic)}${featureCopy(title, description)}${arrow()}
  </a>`;
}

function onUpdates(data) {
  const current = data?.current || [];
  const status = data?.status;
  const knownStatus = status?.kind === 'status';
  const positionChanges = recommendations(data).filter(item => item.previousRank && item.previousRank !== item.publishedRank);
  const changes = [...current.filter(item => item.kind === 'patch'), ...(data?.news || [])].slice(0, 6);
  const issues = current.filter(item => item.kind === 'issue');
  const events = current.filter(item => ['event','reward'].includes(item.kind));
  const trends = current.filter(item => item.kind === 'trend');
  const trendDetails = positionChanges.length ? `<section><h3>${t('Änderungen in der AI-Meta', 'AI meta changes')}</h3><ul class="v2-points">
    ${positionChanges.map(item => `<li>${html([weaponTitle(item.build.weaponId), distanceLabel(item)].filter(Boolean).join(' · '))} · #${item.previousRank} → #${item.publishedRank}</li>`).join('')}</ul></section>` : '';
  return `${pageHero(t('AKTUELLE INFOS', 'LATEST UPDATES', 'ÚLTIMAS NOVEDADES', 'СВЕЖИЕ НОВОСТИ'), 'gold', { character: true,
    description: t('Serverstatus, bekannte Fehler und wichtige Änderungen.', 'Server status, known issues and important changes.',
      'Estado de servidores, errores conocidos y cambios importantes.', 'Статус серверов, известные ошибки и важные изменения.') })}
  ${foldFeature('status', statusLabel(), knownStatus ? html(L(status.title)) :
    t('Status beim offiziellen Support prüfen.', 'Check status at official support.', 'Consulta el estado en el soporte oficial.', 'Проверь статус на сайте поддержки.'),
    'megaphone', 'gold', `${knownStatus ? `<p>${html(B(status.detail))}</p><p>${t('Geprüft', 'Checked')} ${html(jobTime(status.updatedAt))}</p>` : ''}
    ${sourceLink(status?.source || ACTIVISION_STATUS, t('Offizieller Serverstatus', 'Official server status', 'Estado oficial', 'Официальный статус'))}`, supportStatus(status))}
  ${foldFeature('issues', issuesLabel(), issues.length ? html(L(issues[0].title)) :
    t('Aktuelle Hinweise und Einschränkungen.', 'Current notices and restrictions.', 'Avisos y restricciones actuales.', 'Текущие уведомления и ограничения.'),
    'bug', 'violet', itemsOr(issues, t('Hier sind derzeit keine bestätigten Hinweise hinterlegt.', 'No confirmed notices are currently recorded here.')))}
  ${foldFeature('changes', changesLabel(), changes.length ? html(L(changes[0].title)) :
    t('Patchnotes, Balance und News.', 'Patch notes, balance and news.', 'Notas del parche, equilibrio y noticias.', 'Патчноуты, баланс и новости.'),
    'clipboard', 'cyan', itemsOr(changes, t('Aktuelle Meldungen findest du im Newsarchiv.', 'Find recent stories in the news archive.')) +
    rowActions(localLink('events', 'News/', t('Newsarchiv', 'News archive', 'Archivo de noticias', 'Архив новостей'))))}
  ${foldFeature('events', eventsLabel(), eventsDescription(), 'xp', 'violet', itemsOr(events, noEvents()), liveEvents(events) ? liveBadge() : '')}
  ${foldFeature('trends', t('Community-Trends', 'Community trends', 'Tendencias de la comunidad', 'Тренды сообщества'),
    t('Belegte Entwicklungen und Spielerzahlen auf Steam.', 'Sourced developments and Steam player counts.',
      'Tendencias con fuentes y jugadores en Steam.', 'Подтверждённые тренды и число игроков в Steam.'),
    'trends', 'gold', `${trendDetails}${trends.length ? listItems(trends) : ''}${steamPanel(data?.steam)}${
      trendDetails || trends.length || data?.steam ? '' : `<p>${t('Hier sind noch keine aktuellen Messwerte oder belegten Trends verfügbar.',
        'No current measurements or sourced trends are available here.')}</p>`}`)}
  <details class="v2-info-options"><summary>${t('Spielmodus und App-Funktionen', 'Game mode and app tools', 'Modo de juego y herramientas', 'Режим игры и функции приложения')}</summary>
    ${modeChooser(mode, analysedModes)}${rowActions(util('ownPosts', label('Meine Beiträge')),
      util('openAppGuide', label('Hilfe')), util('support', t('App unterstützen', 'Support the app')),
      util('install', t('App installieren', 'Install app')))}</details>`;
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
    <h2>${ico('calendar')}${t('Wann hast du zuletzt gespielt?', 'When did you last play?', '¿Cuándo jugaste por última vez?', 'Когда ты играл в последний раз?')}</h2>
    <div class="v2-time-presets" role="group" aria-label="${t('Spielpause', 'Time away', 'Tiempo sin jugar', 'Перерыв')}">
      ${quick.map(([id, title]) => `<button type="button" data-comeback-preset="${id}" aria-pressed="${briefing.preset === id}">${title}
        ${briefing.preset === id ? `<span>${ico('check')}</span>` : ''}</button>`).join('')}
    </div>
    <details class="v2-time-options"><summary>${t('Datum, Modus und Plattform', 'Date, mode and platform', 'Fecha, modo y plataforma', 'Дата, режим и платформа')}</summary>
      <form id="v2-comeback-form" class="v2-form">
        <label>${t('Deine Spielpause', 'Time away', 'Tiempo sin jugar', 'Перерыв')}<select name="preset">
        ${PRESETS.map(([id, de, en]) => `<option value="${id}"${id === briefing.preset ? ' selected' : ''}>${t(de,en)}</option>`).join('')}</select></label>
        <label data-v2-custom ${briefing.preset === 'custom' ? '' : 'hidden'}>${t('Letztes Spieldatum', 'Last played date', 'Fecha de última partida', 'Дата последней игры')}
          <input type="date" name="since" max="${today()}" value="${html(briefing.since)}" ${briefing.preset === 'custom' ? 'required' : 'disabled'}></label>
        <label>${t('Spielmodus','Game mode','Modo de juego','Режим игры')}<select name="mode">
          ${Object.entries(MODE_LABELS).filter(([id]) => id === mode || analysedModes.includes(id)).map(([id,name]) =>
            `<option value="${id}"${id === mode ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
        <label>${t('Plattform', 'Platform', 'Plataforma', 'Платформа')}<select name="platform">${[
          ['all',t('Alle Plattformen','All platforms','Todas las plataformas','Все платформы')], ['pc','PC'], ['ps','PlayStation'], ['xbox','Xbox'], ['switch2','Nintendo Switch 2'],
        ].map(([id,name]) => `<option value="${id}"${id === briefing.platform ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
        <button class="v2-action solid cyan" type="submit">${t('Briefing anzeigen', 'Show my briefing', 'Ver resumen', 'Показать сводку')} ${ico('arrow')}</button>
      </form>
    </details>
  </section>`;
}

function onComeback(data, pending) {
  const rec = data?.snapshot?.stale ? null : recommendations(data)[0];
  const current = data?.current || [];
  const briefingItems = data?.briefing || [];
  const settings = current.filter(item => item.kind === 'settings').slice(0, 3);
  const events = current.filter(item => ['event','reward'].includes(item.kind));
  const issues = current.filter(item => item.kind === 'issue');
  const catalogueArt = actualWeapon(rec?.build.weaponId) || actualWeapon('mw4-cronen-osprey');
  const introDescription = t('Die wichtigsten neuen Inhalte seit deiner Spielpause.', 'The newest content since you last played.',
    'Los contenidos más importantes desde tu última partida.', 'Главные новинки с момента твоей последней игры.');
  const changesDescription = t('Balance-, Gameplay- und System-Updates.', 'Balance, gameplay and system updates.',
    'Cambios de equilibrio, jugabilidad y sistema.', 'Изменения баланса, игрового процесса и системы.');
  return `${pageHero('COMEBACK', 'cyan', { character: true,
    welcome: t('Willkommen zurück!', 'Welcome back!', '¡Bienvenido de nuevo!', 'С возвращением!'),
    description: t('In wenigen Minuten wieder auf dem neuesten Stand.', 'Catch up in a few minutes.',
      'Ponte al día en pocos minutos.', 'Будь в курсе за несколько минут.') })}
  ${comebackForm()}
  <div class="v2-briefing v2-stack" id="v2-briefing" tabindex="-1" aria-busy="${pending}">
    ${pending ? `<p class="v2-sr" role="status">${t('Briefing wird geladen …', 'Loading your briefing …')}</p>` : ''}
    ${foldFeature('new-content', t('Das ist neu', 'What’s new', 'Novedades', 'Что нового'), introDescription, 'calendar', 'cyan',
      itemsOr([...briefingItems.filter(item => item.kind === 'comeback'), ...(data?.news || [])].slice(0, 5), noChanges()))}
    ${linkedFeature('meta', q('Meta/', {mode}), t('Aktuelle Meta', 'Current meta', 'Meta actual', 'Текущая мета'), rec ?
      html(weaponTitle(rec.build.weaponId)) + (distanceLabel(rec) ? ' · ' + html(distanceLabel(rec)) : '') :
      t('Top-Waffen und belegte Setups für deinen Spielmodus.', 'Top weapons and sourced setups for your mode.',
        'Armas destacadas y configuraciones con fuentes para tu modo.', 'Лучшее оружие и подтверждённые сборки для твоего режима.'),
      'crown', 'gold', catalogueArt ? art(catalogueArt) : '')}
    ${foldFeature('brief-changes', changesLabel(), changesDescription, 'changes', 'cyan',
      itemsOr(briefingItems.filter(item => item.kind === 'patch'), noChanges()))}
    ${foldFeature('brief-events', eventsLabel(), eventsDescription(), 'xp', 'violet',
      itemsOr(events, noEvents()), liveEvents(events) ? liveBadge() : '')}
    ${settings.length ? foldFeature('brief-settings', t('Deine Einstellungen','Your settings','Tus ajustes','Твои настройки'),
      t('Tipps für deine Plattform.', 'Tips for your platform.', 'Consejos para tu plataforma.', 'Советы для твоей платформы.'),
      'clipboard', 'cyan', listItems(settings)) : ''}
    ${data?.status?.severity === 'critical' || issues.length ? linkedFeature('updates', 'Aktuell/', issuesLabel(),
      data?.status?.severity === 'critical' ? html(L(data.status.title)) : html(L(issues[0].title)), 'bug', 'violet') : ''}
    <p class="v2-evidence-line">${MODE_LABELS[mode]} · ${t('Seit', 'Since', 'Desde', 'С')} ${html(jobDate(briefing.since))}</p>
  </div>`;
}

const nameInitial = value => String(value || '?').trim().slice(0, 2).toLocaleUpperCase(locale);
const avatar = (name, image) => picture(image)
  ? `<img class="v2-creator-avatar" src="${html(image)}" alt="" loading="lazy">`
  : `<span class="v2-creator-avatar initials" aria-hidden="true">${html(nameInitial(name))}</span>`;


function channelButtons(profile) {
  return `<div class="v2-social v2-channel-icons">${Object.entries(channels).map(([key,title]) => {
    const url = safeHttps(profile.channels?.[key]);
    return url ? `<a href="${html(url)}" target="_blank" rel="noopener noreferrer" aria-label="${title}" title="${title}">${ico(key)}</a>` : '';
  }).join('')}</div>`;
}

function profileCard(profile, feature = false) {
  const banner = picture(profile.banner);
  const title = html(profile.name);
  const details = profile.modes?.map(id => MODE_LABELS[id]).filter(Boolean).join(' · ');
  const card = `<a class="v2-creator-link" href="${q('Profil/',{ slug:profile.slug })}" data-intel-profile="${html(profile.slug)}">
    ${avatar(profile.name, profile.photo)}<div class="v2-creator-copy">
      ${profile.live ? liveBadge() : profile.rising ? '<span class="v2-feature-pill">RISING CREATOR</span>' : ''}
      <h2>${title}</h2>${details ? `<p>${html(details)}</p>` : ''}</div>${arrow()}</a>`;
  return `<article class="v2-tile tone-violet v2-creator-card${feature ? ' creator-feature' : ''}">
    ${banner ? `<img class="v2-profile-banner" src="${html(banner)}" alt="" loading="lazy">` : ''}
    ${card}${feature ? channelButtons(profile) : ''}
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

function proCard(item) {
  const action = rememberBuild('pro-' + item.id, item.build);
  return `<article class="v2-panel v2-post-card">
    <span class="v2-type">${t('KI-Recherche', 'AI research')} · ${item.reviewed ? t('Redaktionell geprüft','Editorially reviewed') :
      item.olderThanPatch ? t('Vor dem letzten Patch','Before the latest patch') : t('Quellenangabe','Source report')}</span>
    <h3>${html(item.name)}</h3><p><b>${html(weaponTitle(item.build.weaponId))}</b> · ${html(jobDate(item.posted))} · ${MODE_LABELS[mode]}</p>
    <div class="v2-loadout-art">${art(actualWeapon(item.build.weaponId))}</div>
    <p>${html(B(item.note))}</p>
    <details><summary>${label('Aufsätze')}</summary>${partList(item.build)}</details>
    ${sourceLink(item.source?.url, t('Zum Originalbeitrag', 'Open original post'))}
    ${rowActions(`<button type="button" class="v2-action" data-intel-import="${action}">${t('Setup übernehmen','Copy setup')}</button>`)}
  </article>`;
}


const creatorCaption = () => t('Pro-Loadouts, Setups & Creator entdecken.', 'Explore pro loadouts, setups and creators.',
  'Descubre creadores y configuraciones profesionales.', 'Открой для себя авторов и сборки профи.');

function creatorResults(data, pending) {
  const term = creatorSearch.trim().toLocaleLowerCase(locale);
  const visible = value => String(value || '').toLocaleLowerCase(locale).includes(term);
  const eligible = (streamData?.profiles || []).filter(profile => (!profile.modes?.length || profile.modes.includes(mode)) && visible(profile.name));
  const profiles = eligible.filter(profile => selector === 'live' ? profile.live :
    selector === 'rising' ? profile.rising : selector === 'de' || selector === 'int' ? profile.flag === selector : true)
    .sort((a,b) => Number(Boolean(b.live)) - Number(Boolean(a.live)));
  const published = creators.filter(item => item.mode === playMode(mode) && visible(item.name || item.handle)).slice(0, 12);
  const pro = (data?.snapshot?.pro || []).filter(item => checkable(item.build) && visible(item.name));
  if (selector === 'pro') return `
    <h2 class="v2-section-title" tabindex="-1">${t('Pro-Loadouts', 'Pro loadouts', 'Configuraciones profesionales', 'Сборки профи')}</h2>
    ${pro.length ? `<div class="v2-summary-grid">${pro.map(proCard).join('')}</div>` :
      textPanel(t('Pro-Setups mit Originalquelle','Pro setups with original sources'), t(
        'Für diese Auswahl sind noch keine ausreichend belegten Setups gespeichert.',
        'There are no sufficiently sourced setups saved for this selection.'))}
    ${published.length ? `<h2 class="v2-section-title">${t('Von Streamern auf eUpdate', 'Posted by streamers on eUpdate')}</h2>
      <div class="v2-summary-grid">${published.map(ownCreatorCard).join('')}</div>` : ''}`;

  const grid = entries => `<div class="v2-creator-grid">${entries.map(profile => profileCard(profile)).join('')}</div>`;
  return `${profiles.length ? `${profileCard(profiles[0], true)}
      ${profiles.length > 1 ? grid(profiles.slice(1, 5)) : ''}
      ${profiles.length > 5 ? `<details class="v2-creator-options"><summary>${t('Weitere Creator','More creators','Más creadores','Другие авторы')}</summary>
        ${grid(profiles.slice(5))}</details>` : ''}` :
    published.length && selector === 'all' ? `<div class="v2-summary-grid">${published.map(ownCreatorCard).join('')}</div>` :
    textPanel(pending ? t('Profile werden geladen','Loading profiles') : t('Keine passenden Creator','No matching creators','No hay creadores que coincidan','Нет подходящих авторов'),
      t('Wähle einen anderen Filter oder Spielmodus.', 'Try a different filter or game mode.',
        'Prueba otro filtro o modo de juego.', 'Выбери другой фильтр или игровой режим.'), 'tone-violet')}`;
}

function onStreamers(data, pending) {
  const live = (streamData?.profiles || []).some(profile => profile.live && (!profile.modes?.length || profile.modes.includes(mode)));
  if (!live && selector === 'live') selector = 'all';
  const filterOptions = [
    ['all', t('Alle Creator','All creators','Todos los creadores','Все авторы')], ['rising','Rising Creator'],
    ['de',t('Deutsche Creator','German creators','Creadores alemanes','Немецкие авторы')],
    ['int',t('Internationale Creator','International creators','Creadores internacionales','Международные авторы')],
    ['pro','Pro-Loadouts'], ...(live ? [['live',t('Aktuell live','Live now','En directo','Сейчас в эфире')]] : []),
  ];
  const placeholder = t('Creator suchen …', 'Search creators …', 'Buscar creadores …', 'Поиск авторов …');
  const weapon = actualWeapon(recommendations(data)[0]?.build.weaponId) || actualWeapon('mw4-cronen-osprey');
  return `${pageHero(t('STREAMER', 'STREAMERS', 'CREADORES', 'СТРИМЕРЫ'), 'violet')}
    <label class="v2-creator-search">${ico('search')}<span class="v2-sr">${placeholder}</span>
      <input type="search" id="v2-creator-search" value="${html(creatorSearch)}" placeholder="${placeholder}" autocomplete="off" maxlength="80"></label>
    <section class="v2-creator-results" id="v2-creator-results" aria-label="${t('Creator-Ergebnisse','Creator results')}" aria-live="polite">
      ${creatorResults(data, pending)}</section>
    <div class="v2-duo v2-streamer-links">
      <button class="v2-tile v2-square tone-violet" type="button" data-creator-tab="pro">
        <span class="v2-streamer-link-art">${art(weapon)}</span>
        <span class="v2-square-copy"><strong>PRO-LOADOUTS</strong><span>${t('Setups der Creator mit ihren Quellen.', 'Creator builds and their sources.',
          'Configuraciones de creadores y sus fuentes.', 'Сборки авторов с источниками.')}</span></span>${arrow()}
      </button>
      <button class="v2-tile v2-square tone-cyan" type="button" data-creator-tab="discover">${sprite('people')}
        <span class="v2-square-copy"><strong>${t('Creator entdecken', 'Discover creators', 'Descubre creadores', 'Найти авторов')}</strong>
        <span>${t('Finde neue Favoriten.', 'Find new favourites.', 'Encuentra nuevos favoritos.', 'Найди новых любимых авторов.')}</span></span>${arrow()}
      </button>
    </div>
    <details class="v2-creator-options" id="v2-creator-options"${selector === 'all' ? '' : ' open'}><summary>
      ${t('Creator und Spielmodus filtern', 'Filter creators and game mode', 'Filtrar creadores y modo', 'Фильтр по авторам и режиму')}</summary>
      ${modeChooser(mode, analysedModes)}
      <label class="v2-filter-label">${t('Entdecken', 'Discover', 'Descubrir', 'Поиск')} <select id="v2-creators-filter">${filterOptions.map(([id,name]) =>
        `<option value="${id}"${selector === id ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
    </details>
    ${linkedFeature('studio', 'Studio/', t('Streamer-Studio','Creator studio','Estudio de creadores','Студия стримера'),
      t('Profil und eigene Loadouts verwalten.', 'Manage your profile and loadouts.',
        'Gestiona tu perfil y tus configuraciones.', 'Управляй профилем и сборками.'), 'headset', 'violet')}`;
}

function refreshCreatorResults() {
  const results = document.getElementById('v2-creator-results');
  if (!results) return;
  results.innerHTML = creatorResults(streamerIntel, false);
  renderWeaponSkins(results, true, 720);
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
    <div class="v2-social">${Object.entries(channels).map(([key,title]) => sourceLink(profile.channels?.[key],title,'v2-action')).join('')}</div>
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
  wrapper.innerHTML = back('updates','Aktuell/');
  active.prepend(wrapper);
}

function updateHeaderBack(view) {
  const target = document.querySelector('.v2-header-back');
  if (!target) return;
  const distance = metaDistance();
  target.innerHTML = view === 'streamer' ? back('streamers','Streamer/') :
    view === 'meta' && currentParam('weapon') ? back('meta', q('Meta/', { mode, ...(distance && { distance }) })) :
    view === 'meta' || view === 'updates' ? back() : '';
}

const updateTarget = () => document.querySelector('.view.active .v2-content');

export async function activateExperience(view, options = {}) {
  if (inBuilderFrame) return;
  document.body.dataset.eupdateView = view;
  adornLegacy(view);
  mode = preferredMode(mode);
  const sharedMode = view === 'meta' && currentParam('mode');
  if (sharedMode && Object.hasOwn(MODE_LABELS, sharedMode)) mode = sharedMode;
  updateHeaderBack(view);
  if (!VIEWS.has(view)) { navigationToken++; return; }
  const target = updateTarget();
  if (!target) return;
  if (view === 'comeback' && !briefing.since) briefing.since = sinceDate(briefing.preset);
  const token = ++navigationToken;
  snapshotActions = new Map();
  const paint = (data, pending) => {
    if (token !== navigationToken || currentView() !== view) return;
    if (view === 'home') {
      target.innerHTML = onHome(data, pending);
      renderWeaponSkins(target, false, 880);
    }
    if (view === 'meta') target.innerHTML = onMeta(data, pending);
    if (view === 'updates') target.innerHTML = onUpdates(data);
    if (view === 'comeback') target.innerHTML = onComeback(data, pending);
    if (view === 'streamers') {
      streamerIntel = data;
      target.innerHTML = onStreamers(data, pending);
    }
    if (view === 'streamer') target.innerHTML = onStreamer(data, pending);
    if (view === 'streamers' || view === 'streamer') renderWeaponSkins(target, true, 720);
  };
  if (!options.keep) paint(null, true);
  let result;
  if (view === 'streamer') {
    const slug = currentParam('slug');
    result = /^[a-z0-9-]{1,70}$/.test(slug || '') ? await serverGet('/api/update/streamers/' + slug).catch(() => null) : null;
  } else {
    const query = view === 'comeback' && briefing.since ? { since: briefing.since, platform: briefing.platform } : {};
    const [data, directory] = await Promise.all([
      loadIntel(mode, query),
      view === 'streamers' ? serverGet('/api/update/streamers').catch(() => null) : null,
    ]);
    if (token !== navigationToken) return;
    if (view === 'streamers') streamData = directory;
    if (Array.isArray(data?.availableModes) && data.availableModes.length) {
      analysedModes = data.availableModes.filter(candidate => Object.hasOwn(MODE_LABELS,candidate));
    }
    const notice = document.querySelector('.v2-notice[data-view="updates"]');
    if (notice) notice.classList.toggle('has-alert', data?.status?.severity === 'critical');
    result = data;
  }
  paint(result, false);
  if (options.focusDistance) target.querySelector('#v2-meta-distance')?.focus({ preventScroll: true });
  if (options.focusPreset) target.querySelector('[data-comeback-preset="' + briefing.preset + '"]')?.focus({ preventScroll: true });
  if (options.scrollBriefing) target.querySelector('#v2-briefing')?.focus();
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

function click(event) {
  const control = event.target.closest('button,a');
  if (!control) return;
  const { preferredMode: selected, comebackPreset, creatorTab, intelWeapon, intelProfile, intelPost,
    intelShare, intelImport, intelDownload, v2Utility } = control.dataset;
  if (selected && Object.hasOwn(MODE_LABELS, selected)) {
    if (currentView() === 'checker') {
      mode = selected;
      selectQuickCheckMode(selected);
      return;
    }
    const menu = control.closest('.v2-more-modes');
    if (menu) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
    mode = selected;
    storeMode(mode);
    syncButtons();
    if (currentView() === 'meta') {
      const distance = metaDistance();
      navigate('meta', { params: { mode, ...(distance && { distance }) }, replace: true });
      return;
    }
    activateExperience(currentView());
  }
  if (comebackPreset && currentView() === 'comeback') {
    briefing = { ...briefing, preset: comebackPreset, since: sinceDate(comebackPreset) };
    activateExperience('comeback', { focusPreset: true });
  }
  if (creatorTab && currentView() === 'streamers') {
    const discover = creatorTab === 'discover';
    selector = discover ? 'all' : 'pro';
    const filter = document.getElementById('v2-creators-filter');
    if (filter) filter.value = selector;
    refreshCreatorResults();
    if (discover) {
      document.getElementById('v2-creator-options').open = true;
      filter?.focus();
    } else document.querySelector('#v2-creator-results h2')?.focus();
  }
  if (control.tagName === 'A' && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
  if (intelWeapon || intelProfile || intelPost) {
    event.preventDefault();
    if (intelWeapon) navigate('meta', { params: new URL(control.href).searchParams });
    if (intelProfile) navigate('streamer', { params: { slug: intelProfile } });
    if (intelPost) navigate('detail', { params: { id: intelPost, kind: 'creators' } });
  }
  if (intelImport || intelDownload) {
    const build = snapshotActions.get(intelImport || intelDownload);
    if (!build || !checkable(build)) return;
    if (intelImport) {
      mode = build.mode === 'wz' && mode === 'resurgence' ? mode : build.mode;
      storeMode(mode);
      useLoadoutForCheck(build);
    } else downloadSnapshot(build);
  }
  if (v2Utility) {
    if (v2Utility === 'support') document.querySelector('.topbar [data-support]')?.click();
    else if (v2Utility === 'install') offerInstall();
    else document.getElementById(v2Utility)?.click();
  }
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
  nav.innerHTML = NAV.map(([view, route, icon, de, en]) => `<a data-view="${view}" href="${route}">
    <span class="v2-nav-icon">${ico(icon)}</span><span>${t(de,en)}</span></a>`).join('');
  const brand = document.querySelector('.topbar .brand');
  brand.insertAdjacentHTML('beforebegin', '<div class="v2-header-back"></div>');
  brand.href = './';
  brand.dataset.view = 'home';
  brand.setAttribute('aria-label', t('eUpdate Startseite', 'eUpdate home'));
  brand.querySelector('.logo-disc').insertAdjacentHTML('afterend', `<span class="v2-wordmark" aria-hidden="true">
    <span class="v2-wordmark-crown">${ico('crown')}</span><span class="v2-wordmark-main"><b>e</b><strong>UPDATE</strong></span>
    <small>GAMING</small></span>`);
  const top = document.querySelector('.topbar-actions');
  const settings = t('App-Einstellungen', 'App settings');
  const feedback = t('Feedback senden', 'Send feedback');
  top.insertAdjacentHTML('beforeend', `<a class="v2-notice" data-view="updates"
    href="Aktuell/" aria-label="${t('Aktuelle Infos','Latest updates')}">${ico('bell')}<i></i></a>`);
  const actions = document.createElement('div');
  actions.className = 'v2-header-app-actions';
  const like = top.querySelector('#quickSupportLike');
  if (like) actions.append(like);
  actions.insertAdjacentHTML('beforeend', `<button class="v2-header-feedback" data-open-feedback type="button"
    aria-label="${feedback}" title="${feedback}">${ico('feedback')} <span>${t('Feedback','Feedback','Opinión','Отзыв')}</span></button>
    <a class="v2-notice v2-prefs" data-view="settings" href="Einstellungen/" aria-label="${settings}" title="${settings}">
    ${ico('settings')}<span>${label('Einstellungen')}</span></a>`);
  top.prepend(actions);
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
    if (event.target.id === 'v2-meta-distance' && currentView() === 'meta') {
      if (currentParam('weapon')) replaceViewParam('weapon', '');
      if (currentParam('variant')) replaceViewParam('variant', '');
      replaceViewParam('distance', event.target.value);
      activateExperience('meta', { keep: true, focusDistance: true });
    }
    if (event.target.id === 'v2-creators-filter') {
      selector = event.target.value;
      refreshCreatorResults();
    }
    if (event.target.form?.id === 'v2-comeback-form' && event.target.name === 'preset') {
      const field = event.target.form.elements.since;
      const custom = event.target.value === 'custom';
      field.closest('label').hidden = !custom;
      field.disabled = !custom;
      field.required = custom;
    }
  });
  document.addEventListener('submit', event => {
    if (event.target.id === 'v2-comeback-form') {
      event.preventDefault();
      const form = event.target.elements;
      const preset = form.preset.value;
      const since = preset === 'custom' ? form.since.value : sinceDate(preset);
      if (!since || since > today()) return;
      briefing = { preset, since, platform: form.platform.value };
      if (Object.hasOwn(MODE_LABELS, form.mode.value)) storeMode(form.mode.value);
      activateExperience('comeback', { scrollBriefing: true });
    }
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register(new URL('../service-worker.js', import.meta.url)).catch(() => {}), { once: true });
  }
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
