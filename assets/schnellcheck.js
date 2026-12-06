import { closeModal, el, head, html, modal, serverGet, siteConfig, toast } from './app.js';
import { ATTACHMENT_BY, BY, CAT, CLASS, WM, art, loadWeaponCatalog } from './katalog.js';
import { currentAttachmentId, weaponNames } from './katalog-abgleich.js';
import { attachmentArtwork, knownAttachmentIds, planAttachmentChange, standardCount, apexConflictMessage } from './aufsaetze.js';
import { availableInMode } from './mw4-ausruestung.js';
import { appLanguage, contentLanguage, label, locale, text as t } from './app-sprache.js';
import { loadIntel, loadWeaponGuide, playMode, preferredMode, storeMode } from './eupdate-2-daten.js';
import { currentView, navigate } from './navigation.js';
import { weaponCheck } from './waffencheck.js';
import { WEAPON_DISTANCES, distanceName, distanceOptions, weaponProfile } from './waffenprofil.js';
import { storePrivateWeapon } from './private-loadouts.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { graffiti, ico, modeChooser, modeTitle, navigationArt, pageHero } from './bubble-elements.js';
import { metaAttachmentSlot, metaCatalogWeapon, metaPartForCheck } from './meta-build.js';

const KEY = 'eupdate_quick_check_v1';
let draft = { id: '', ids: [], range: '', loot: false, skin: '' };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved && Array.isArray(saved.ids)) draft = { ...draft, ...saved };
} catch {}
let report;
let checkMode;
let request = 0;
let pending = false;
let partPickerSlot = '';
const name = w => weaponNames(w)[contentLanguage] || w?.name || '';
const partName = p => p?.[contentLanguage] || p?.name || p?.en || '';
const category = slot => {
  const row = CAT.find(item => item[0] === slot);
  return row ? t(row[1], row[2]) : slot;
};
const weaponMode = () => playMode(preferredMode());
const maxParts = () => weaponMode() === 'dmz' && draft.loot ? 8 : 5;
const activeWeapon = () => BY[draft.id];
const choosePart = () => t('Aufsatz wählen', 'Choose attachment', 'Elegir accesorio', 'Выбрать модуль');
const assess = () => t('Analyse starten', 'Start analysis', 'Iniciar análisis', 'Начать проверку');

function saveDraft() {
  try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch {}
}

export function forgetPrivateWeapon(id) {
  if (draft.reference?.id !== id) return;
  delete draft.reference;
  saveDraft();
  renderReport();
}

function normalizePart(w, id, allowed) {
  const canonical = currentAttachmentId(w.id, id, allowed);
  const item = ATTACHMENT_BY[canonical];
  return item && allowed.has(canonical) ? { ...item, id: canonical, name: item.en } : null;
}

function selectedParts(w, allowed = knownAttachmentIds(w, weaponMode())) {
  const selected = [];
  for (const id of draft.ids.slice(0, 9)) {
    const part = normalizePart(w, id, allowed);
    if (!part || selected.some(item => item.slot === part.slot)) continue;
    const next = planAttachmentChange(selected, part, maxParts()).parts;
    if (next) selected.push(part);
  }
  return selected;
}

function option(value, caption, selected) {
  return `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(caption)}</option>`;
}

export function useLoadoutForCheck(loadout, selectedId, reference) {
  const id = [loadout.primary, loadout.secondary].includes(selectedId) && selectedId || loadout.primary || loadout.secondary;
  if (!BY[id]) return;
  const intendedMode = preferredMode() === 'resurgence' && loadout.mode === 'wz' ? 'resurgence' : loadout.mode;
  storeMode(intendedMode);
  const w = BY[id];
  const mode = playMode(intendedMode);
  const assigned = knownAttachmentIds(w, mode);
  draft = { id, ids: ((loadout.attachments || loadout.parts || {})[id] || [])
    .map(p => !p.custom && normalizePart(w, p.id, assigned)?.id).filter(Boolean),
  range: weaponProfile(loadout, id).distance || '', loot: Boolean(loadout.dmzLoot),
  skin: weaponSkin(loadout, id === loadout.primary ? 'primary' : 'secondary') || '', reference };
  report = null;
  request++;
  pending = false;
  saveDraft();
  navigate('checker');
}

function source(ref) {
  let url;
  try { url = new URL(ref?.url); } catch { return ''; }
  if (url.protocol !== 'https:' || url.username || url.password) return '';
  return `<a class="v2-source" href="${html(url.href)}" target="_blank" rel="noopener noreferrer">${html(ref.title || url.hostname)} ↗</a>`;
}

const summary = copy => typeof copy === 'string' ? copy : copy?.[contentLanguage] || copy?.de || '';


const FEATURED_SLOTS = ['muzzle', 'barrel', 'optic', 'underbarrel', 'magazine'];
const gunsInMode = () => WM.filter(w => w.game === 'mw4' && availableInMode(w, weaponMode()));
const pickWeapon = () => t('Waffe auswählen', 'Choose weapon', 'Elige un arma', 'Выбрать оружие');

const partArt = slot => attachmentArtwork(slot, 'quick-part-art');

function signal(icon, value) {
  return `<li><span class="quick-signal-icon signal-${icon}">${ico(icon)}</span><span>${value}</span></li>`;
}

function localFeedback(weapon, selected, equipped) {
  const slots = equipped.length;
  const choices = slots === 1 ? t('1 Aufsatz gewählt.', '1 attachment selected.') : t(`${slots} Aufsätze gewählt.`, `${slots} attachments selected.`);
  const range = selected || (['smg','shotgun','pistol','melee'].includes(weapon.cls) ? 'short' :
    ['marksman','sniper','lmg'].includes(weapon.cls) ? 'long' : 'allround');
  const hints = {
    short: t('Für kurze Duelle lohnt sich ein Blick auf Zielzeit und Bewegung. Du kannst im Spiel prüfen, wie schnell du mit dem Setup nach dem Sprint ans Ziel kommst.',
      'For close fights, pay attention to aim speed and movement. Test how quickly you can aim with this setup after sprinting.'),
    long: t('Für weite Duelle sind Rückstoßkontrolle und ein klares Visier wichtig. Teste auf deiner üblichen Distanz, wie gut du Folgeschüsse am Ziel hältst.',
      'For long fights, prioritise recoil control and a clear sight. Test how well you can keep follow-up shots on target at your usual distance.'),
    mid: t('Auf mittlere Distanz hilft dir ein Setup, mit dem du schnell anvisierst und mehrere Treffer nacheinander platzierst.',
      'At medium range, look for a build that lets you aim quickly and keep follow-up shots on target.'),
    allround: t('Vergleiche bei einem Allround-Setup Zielzeit und Rückstoß auf den Entfernungen, auf denen du am häufigsten kämpfst.',
      'For a general-purpose setup, compare aim speed and recoil at the ranges you fight at most often.'),
  };
  return { choices, hint: hints[range] || hints.allround };
}

function renderReport() {
  const target = el('quickCheckReport');
  if (!target) return;
  const title = t('Setup analysieren', 'Analyse your build', 'Analiza tu configuración', 'Анализ сборки');
  const status = pending ? t('Passende Setups werden verglichen …', 'Comparing matching builds …',
    'Comparando configuraciones …', 'Сравниваем подходящие сборки …') :
    t('Vergleiche deine Aufsätze mit verfügbaren Meta- und Pro-Setups.', 'Compare your attachments with available meta and pro builds.',
      'Compara tus accesorios con las configuraciones de la meta y de los profesionales.', 'Сравни свои модули с доступными сборками меты и профи.');
  const reportStart = `<section class="v2-tile tone-gold quick-analysis-card"><span class="quick-analysis-art">${navigationArt('waffencheck')}</span>${graffiti()}
    <h2 tabindex="-1">${ico('chart')}${title}</h2><div class="quick-analysis-content">`;
  target.setAttribute('aria-busy', String(pending));
  if (!report || pending) {
    target.innerHTML = reportStart + `<p role="status">${status}</p></div></section>`;
    return;
  }
  const { match, count, suggestions, researchedAt, queuedAt, upcoming, isMetaPick } = report;
  const assessment = match ? `<div class="v2-social">${(match.sources || []).map(source).join('')}</div>
    ${researchedAt ? `<p class="v2-evidence-line">${t('Stand', 'As of')} ${html(new Date(researchedAt).toLocaleDateString(locale))}</p>` : ''}` :
    queuedAt ? `<p class="v2-evidence-line">${t('Zuletzt nach einem Setup gesucht am', 'Last searched for a build on')} ${html(new Date(queuedAt).toLocaleDateString(locale))}</p>` : '';
  const matches = t('Passende Community-Setups', 'Matching community builds', 'Configuraciones de la comunidad', 'Подходящие сборки сообщества');
  const parts = selectedParts(activeWeapon());
  const local = localFeedback(activeWeapon(), draft.range, parts);
  const comparison = match ? compareToSetup(parts, report.reference, maxParts()) : null;
  const note = upcoming ? t('Ranked startet mit Season 2. Du kannst schon jetzt deine Auswahl durchgehen.', 'Ranked starts with Season 2. You can already review your selection.') :
    t('Ein aktuelles Setup für diese Waffe und diesen Modus wird noch recherchiert.', 'A current build for this weapon and mode is still being researched.');
  const changes = (comparison?.changes || suggestions).map(item => {
    const current = item.before || parts.find(part => part.slot === item.part?.slot);
    const slot = item.part?.slot || current.slot;
    const operation = item.remove ? t('Entfernen', 'Remove', 'Quitar', 'Снять') : current ?
      t('Ersetzen', 'Replace', 'Sustituir', 'Заменить') : t('Hinzufügen', 'Add', 'Añadir', 'Добавить');
    const title = match ? operation : t('Empfohlene Alternative', 'Recommended alternative', 'Alternativa recomendada', 'Рекомендуемая альтернатива');
    const targetName = item.remove ? t('Nicht im Vergleichs-Loadout', 'Outside the reference build', 'Fuera de la configuración de referencia', 'Нет в эталонной сборке') : partName(item.part);
    const replacement = current && current.slot !== slot ? current.id : '';
    const unavailable = item.part?.id ? t('Prüfe zuerst die belegten und inkompatiblen Aufsatzplätze.',
      'Check occupied and incompatible attachment slots first.') :
      t('Dieser Aufsatz ist im Waffencheck noch nicht auswählbar.', 'This attachment is not selectable in the checker yet.',
        'Este accesorio aún no se puede seleccionar.', 'Этот модуль пока нельзя выбрать.');
    const action = item.remove ? `<button class="v2-action" type="button" data-check-apply-remove="${html(current.id)}">${operation}</button>` :
      item.part.id && item.enabled !== false ? `<button class="v2-action solid gold" type="button" data-check-apply="${html(item.part.id)}"
        data-check-replace="${html(replacement)}">${t('Übernehmen', 'Apply', 'Aplicar', 'Применить')}</button>` :
        `<small>${unavailable}</small>`;
    return `<article class="v2-panel tone-gold quick-suggestion">
      <div class="quick-suggestion-copy"><small>${html(item.type || (isMetaPick ? 'eUpdate-Meta' : t('Vergleichs-Loadout', 'Reference build')))} · ${html(category(slot))}</small>
        <h3>${title}</h3>
        ${item.reason ? `<p>${html(item.reason)}</p>` : ''}${source(item.source)}</div>
      <div class="quick-compare">
        <span>${partArt(current?.slot || slot)}<b>${html(current ? partName(current) : t('Freier Platz','Empty slot','Ranura libre','Свободный слот'))}</b></span>
        ${ico('chevron')}
        <span class="quick-recommended">${partArt(slot)}<b>${html(targetName)}</b></span>
      </div>
      ${action}</article>`;
  }).join('');
  const matched = comparison && t(`${comparison.overlap} von ${parts.length} gewählten Aufsätzen stimmen mit dem Vergleichs-Loadout überein.`,
    `${comparison.overlap} of your ${parts.length} selected attachments match the reference build.`,
    `${comparison.overlap} de tus ${parts.length} accesorios coinciden con la configuración de referencia.`,
    `Совпало модулей: ${comparison.overlap} из ${parts.length}.`);
  const referenceType = isMetaPick ? 'eUpdate-Meta' : t('Vergleichs-Loadout', 'Reference build', 'Configuración de referencia', 'Эталонная сборка');
  target.innerHTML = reportStart + `<ul class="quick-signals">${signal('check', html(local.choices))}
    ${comparison ? signal('chart', html(matched)) : ''}
    ${match ? signal('info', html([referenceType, modeTitle(preferredMode()), match.distance && distanceName(match.distance, appLanguage)].filter(Boolean).join(' · '))) : ''}
    ${count ? signal('chart', matches + ' · ' + count) : ''}
    ${signal('info', html(match ? summary(match.summary) || local.hint : local.hint))}
    ${match ? '' : signal('info', html(note))}</ul>${assessment}</div></section>${changes}
    <button class="v2-action" type="button" id="quickSavePrivate">${draft.reference ? t('Änderungen speichern', 'Save changes', 'Guardar cambios', 'Сохранить изменения') :
      t('Privat speichern', 'Save privately', 'Guardar en privado', 'Сохранить для себя')}</button>`;
}

function compareToSetup(current, reference, limit) {
  const slots = new Set(reference.map(part => part.slot).filter(Boolean));
  const completeSlots = slots.size === reference.length && reference.length >= 5;
  const extras = completeSlots ? current.filter(part => !slots.has(part.slot)) : [];
  const same = (active, wanted) => active && (wanted.id ? active.id === wanted.id :
    active.name.normalize('NFKC').toLowerCase() === wanted.name.normalize('NFKC').toLowerCase());
  const changes = [];
  let overlap = 0;
  for (const part of reference) {
    const before = current.find(active => active.slot === part.slot);
    if (same(before, part)) { overlap++; continue; }
    let replaced = before;
    let enabled = part.id && Boolean(planAttachmentChange(current, part, limit).parts);
    if (part.id && !enabled && !before) {
      const extra = extras.find(active => planAttachmentChange(current.filter(value => value.id !== active.id), part, limit).parts);
      if (extra) {
        replaced = extra;
        extras.splice(extras.indexOf(extra), 1);
        enabled = true;
      }
    }
    changes.push({ part, before: replaced, enabled });
  }
  for (const before of extras) changes.push({ before, remove: true });
  return { changes, overlap };
}

function attachmentTiles(allowed, parts) {
  if (!allowed.size) return `<p>${t('Für diese Waffe gibt es in diesem Modus keine auswählbaren Aufsätze.',
    'This weapon has no selectable attachments in this mode.', 'Esta arma no tiene accesorios seleccionables en este modo.',
    'Для этого оружия нет доступных модулей в данном режиме.')}</p>`;
  const slots = new Set([...allowed].map(id => ATTACHMENT_BY[id]?.slot));
  const available = [...new Set([...FEATURED_SLOTS, ...slots])].filter(slot => slots.has(slot));
  const tile = slot => {
    const part = parts.find(item => item.slot === slot);
    const title = part ? category(slot) + ' · ' + partName(part) : category(slot);
    return `<button class="quick-slot${part ? ' is-equipped' : ''}${slot === 'apex' ? ' quick-slot-apex' : ''}" type="button" data-check-slot="${slot}" aria-label="${html(choosePart() + ' · ' + title)}"
      title="${html(title)}">${partArt(slot)}<span>${html(slot === 'apex' && part ? partName(part) : category(slot))}</span></button>`;
  };
  const buttons = available.filter(slot => slot !== 'apex').slice(0, 5).map(tile);
  return `${buttons.length ? `<div class="quick-slot-grid">${buttons.join('')}</div>` : ''}
    ${slots.has('apex') ? tile('apex') : ''}
    ${parts.length ? `<section class="quick-chosen" aria-labelledby="quickChosenTitle"><h3 id="quickChosenTitle">${t('Gewählte Aufsätze', 'Selected attachments', 'Accesorios seleccionados', 'Выбранные модули')}</h3>
      <ul class="quick-parts">${parts.map(part => `<li>
        <button class="quick-part-change" type="button" data-check-slot="${html(part.slot)}" data-quick-part-row aria-label="${html(choosePart() + ' · ' + partName(part))}">
          ${partArt(part.slot)}<span><small>${html(category(part.slot))}</small><strong>${html(partName(part))}</strong></span>${ico('chevron')}
        </button>
        <button class="v2-action quick-part-remove" type="button" data-check-remove="${html(part.id)}" aria-label="${html(t('Entfernen','Remove','Quitar','Убрать') + ' ' + partName(part))}">×</button>
      </li>`).join('')}</ul></section>` : ''}`;
}

export function renderQuickCheck() {
  const root = document.querySelector('#view-checker.active .v2-content');
  if (!root) return;
  const mode = preferredMode();
  const guns = gunsInMode();
  const sameWeapon = guns.some(w => w.id === draft.id);
  if (checkMode !== mode || !sameWeapon) {
    checkMode = mode;
    report = null;
    pending = false;
    request++;
  }
  if (!sameWeapon) draft = { ...draft, id: guns[0]?.id || '', ids: [], skin: '', reference: undefined };
  const w = activeWeapon();
  const allowed = w ? knownAttachmentIds(w, weaponMode()) : new Set();
  const parts = w ? selectedParts(w, allowed) : [];
  const sameFocus = document.activeElement?.id;
  root.innerHTML = `${pageHero(t('WAFFENCHECK', 'WEAPON CHECK', 'ANALIZA TU ARMA', 'ПРОВЕРКА ОРУЖИЯ'), 'gold', { dot: true,
    description: t('Wähle deine Waffe und prüfe dein Setup.', 'Choose your weapon and check your build.',
      'Elige tu arma y analiza tu configuración.', 'Выбери оружие и проверь свою сборку.') })}
    ${modeChooser(mode)}
    <button type="button" id="quickPickWeapon" class="v2-tile v2-meta-tile v2-weapon-split v2-quick-weapon tone-gold"${guns.length ? '' : ' disabled'}>
      <span class="v2-meta-spatter" aria-hidden="true">${ico('crown')}</span>
      <span class="meta-tile-copy">
        <span class="v2-tile-label">${w ? html(label(CLASS[w.cls])) : pickWeapon()}</span>
        <strong class="quick-weapon-title">${html(w ? name(w) : t('Keine Waffe verfügbar', 'No weapon available', 'No hay armas disponibles', 'Нет доступного оружия'))}</strong>
      </span>
      ${w ? `<span class="v2-feature-weapon">${art(w, '', { priority: true })}</span>` : ''}
      ${w ? `<span class="quick-weapon-switch">${ico('search')}${t('Wechseln', 'Change', 'Cambiar', 'Сменить')}</span>` : ''}
    </button>
    <section class="v2-panel quick-attachments"><div class="quick-heading"><h2>${ico('settings')}${label('Aufsätze')}</h2>
      <div class="quick-slot-actions"><span>${standardCount(parts)} / ${maxParts()}${parts.some(p => p.slot === 'apex') ? ' + Apex' : ''}</span>
      ${allowed.size ? `<button class="v2-action quick-add" type="button" id="quickAddPart" aria-label="${choosePart()}"
        title="${choosePart()}"><span aria-hidden="true">＋</span></button>` : ''}</div></div>
      ${attachmentTiles(allowed, parts)}
    </section>
    <div class="quick-report" id="quickCheckReport" aria-live="polite"></div>
    <button class="v2-action solid gold quick-run" type="button" id="quickCheckRun"${w && !pending ? '' : ' disabled'}>${ico('play')}${assess()}</button>
    <div class="v2-actions quick-tools">
      <details class="quick-options"><summary>${t('Distanz und Optionen', 'Range and options', 'Distancia y opciones', 'Дистанция и параметры')}</summary>
        <div class="v2-form"><label>${t('Gefechtsdistanz', 'Engagement range', 'Distancia de combate', 'Дистанция боя')}
          <select id="quickCheckRange">${distanceOptions(label('Alle Distanzen'), draft.range, appLanguage)}</select></label>
        ${mode === 'dmz' ? `<label class="quick-toggle"><input type="checkbox" id="quickCheckLoot"${draft.loot ? ' checked' : ''}>
          ${t('Im Match gefunden', 'Looted in a match', 'Encontrada en partida', 'Найдено в матче')}</label>` : ''}
        </div></details>
      <button class="v2-action" type="button" data-open-private-loadouts>${label('Meine Loadouts')}</button>
    </div>`;
  renderReport();
  if (sameFocus) document.getElementById(sameFocus)?.focus({ preventScroll: true });
}


function renderWeaponOptions() {
  const target = el('quickWeaponResults');
  if (!target) return;
  const term = el('quickWeaponSearch').value.trim().toLocaleLowerCase(locale);
  const kind = el('quickWeaponClass').value;
  const guns = gunsInMode().filter(w => (!kind || w.cls === kind) &&
    Object.values(weaponNames(w)).some(value => value.toLocaleLowerCase(locale).includes(term)));
  target.innerHTML = guns.map(w => {
    const selected = draft.id === w.id;
    return `<button type="button" class="weapon-option${selected ? ' is-selected' : ''}" data-check-weapon="${html(w.id)}" aria-pressed="${selected}">
      <span class="weapon-picture">${art(w)}</span>
      <span class="weapon-option-meta"><strong class="weapon-name">${html(name(w))}</strong><small>${html(label(CLASS[w.cls]))}</small>
      ${selected ? `<em>${t('Ausgewählt', 'Selected', 'Seleccionada', 'Выбрано')} ✓</em>` : ''}</span></button>`;
  }).join('') || `<p class="empty">${t('Keine Waffe gefunden.', 'No weapons found.', 'No se encontraron armas.', 'Оружие не найдено.')}</p>`;
}

function openWeapon() {
  const search = t('Waffe suchen', 'Search weapons', 'Buscar arma', 'Поиск оружия');
  const filter = t('Waffenklasse', 'Weapon class', 'Clase de arma', 'Класс оружия');
  const classes = new Set(gunsInMode().map(w => w.cls));
  modal(head(pickWeapon(), modeTitle(preferredMode())) +
    `<div class="weapon-picker-tools quick-weapon-filters"><input id="quickWeaponSearch" class="field search" type="search" aria-label="${search}"
      placeholder="${search} …" autocomplete="off"><select id="quickWeaponClass" class="field" aria-label="${filter}">
        ${option('', t('Alle Klassen', 'All classes', 'Todas las clases', 'Все классы'), '')}
        ${[...classes].map(id => option(id, label(CLASS[id]), '')).join('')}</select></div>
      <div class="weapon-options" id="quickWeaponResults"></div>`, 'weapons');
  renderWeaponOptions();
}

function selectWeapon(id) {
  if (!gunsInMode().some(weapon => weapon.id === id)) return;
  closeModal();
  if (draft.id === id) return;
  draft = { ...draft, id, ids: [], skin: '', reference: undefined };
  updateDraft();
  el('quickPickWeapon')?.focus({ preventScroll: true });
}

function renderPartOptions() {
  const target = el('quickPartResults');
  if (!target) return;
  const w = activeWeapon();
  const slot = partPickerSlot;
  const term = el('quickPartSearch').value.trim().toLocaleLowerCase(locale);
  const allowed = knownAttachmentIds(w, weaponMode());
  const current = selectedParts(w, allowed).find(p => p.slot === slot)?.id;
  const entries = [...allowed].map(id => ATTACHMENT_BY[id]).filter(p => p?.slot === slot && partName(p).toLocaleLowerCase(locale).includes(term))
    .sort((a, b) => partName(a).localeCompare(partName(b), locale));
  target.innerHTML = entries.map(part => {
    const selected = part.id === current;
    return `<button type="button" class="attachment-option${selected ? ' selected' : ''}" aria-pressed="${selected}" data-check-attachment="${html(part.id)}">
      ${attachmentArtwork(part.slot, 'attachment-option-art')}
      <span><strong>${html(partName(part))}</strong><small>${html(category(part.slot))}</small></span><span aria-hidden="true">${selected ? '✓' : '+'}</span>
    </button>`;
  }).join('') || `<p class="empty">${t('Keine passenden Aufsätze.', 'No matching attachments.', 'No se encontraron accesorios.', 'Модули не найдены.')}</p>`;
  el('quickPartError').textContent = '';
}

function openParts(selected) {
  const w = activeWeapon();
  if (!w) return;
  const available = new Set([...knownAttachmentIds(w, weaponMode())].map(id => ATTACHMENT_BY[id]?.slot));
  const slots = CAT.filter(([slot]) => available.has(slot));
  if (!slots.length) return;
  partPickerSlot = available.has(selected) ? selected : slots[0][0];
  const search = t('Aufsatz suchen', 'Search attachments', 'Buscar accesorio', 'Поиск модуля');
  modal(head(choosePart(), name(w)) + `<div class="v2-form quick-part-picker">
    <div class="quick-part-categories" role="group" aria-label="${label('Kategorie')}">${slots.map(([slot]) =>
      `<button type="button" data-quick-part-category="${slot}" aria-pressed="${slot === partPickerSlot}">${html(category(slot))}</button>`).join('')}</div>
    <label>${search}<input type="search" id="quickPartSearch" class="field" autocomplete="off"></label>
    <p role="alert" id="quickPartError"></p>
    <div class="attachment-options" id="quickPartResults"></div></div>`);
  renderPartOptions();
}

function updateDraft() {
  report = null;
  request++;
  pending = false;
  saveDraft();
  renderQuickCheck();
}

function equip(id, replace) {
  const w = activeWeapon();
  const allowed = knownAttachmentIds(w, weaponMode());
  const part = normalizePart(w, id, allowed);
  if (!part) return false;
  const current = selectedParts(w, allowed);
  const other = replace ? current.filter(item => item.id !== replace) : current;
  const next = planAttachmentChange(other, part, maxParts());
  if (!next.parts) {
    const message = (appLanguage === 'de' && next.reason) || t('Der Aufsatz passt erst, wenn du einen belegten oder inkompatiblen Aufsatz entfernst.', 'Remove an occupied or incompatible attachment slot before applying this part.',
      'Quita un accesorio incompatible o libera un espacio antes de añadir este.', 'Освободите слот или снимите несовместимый модуль.');
    if (el('quickPartError')) el('quickPartError').textContent = message;
    else toast(message);
    return false;
  }
  draft.ids = next.parts.map(p => p.id);
  return true;
}

function savePrivate() {
  const w = activeWeapon();
  if (!w) return;
  const setupType = ['pistol','launcher','melee','special'].includes(w.cls) ? 'secondary' : 'primary';
  const parts = selectedParts(w).map(({ id, slot, name }) => ({ id, slot, name }));
  try {
    const saved = storePrivateWeapon({ game: w.game, mode: weaponMode(), draft: {
      setupType, [setupType]: w.id, parts: { [w.id]: parts }, gear: {}, dmzLoot: draft.loot,
      weaponSkins: draft.skin ? { [setupType]: draft.skin } : {}, weaponProfiles: { [w.id]: { distance: draft.range } },
    } }, draft.reference);
    draft.reference = { id: saved.id, revision: saved.revision };
    saveDraft();
    renderReport();
    el('quickSavePrivate')?.focus({ preventScroll: true });
    toast(t('Unter Meine Loadouts gespeichert.', 'Saved to My loadouts.', 'Guardado en Mis configuraciones.', 'Сохранено в «Мои сборки».'));
  } catch {
    toast(t('Speichern auf diesem Gerät nicht möglich.', 'Could not save on this device.', 'No se pudo guardar en este dispositivo.', 'Не удалось сохранить на этом устройстве.'));
  }
}

async function analyse() {
  const w = activeWeapon();
  if (!w || pending) return;
  const ownRequest = ++request;
  pending = true;
  renderQuickCheck();
  const mode = preferredMode();
  const [intel, posts, guide] = await Promise.all([
    loadIntel(mode), serverGet('/api/sets').catch(() => null), loadWeaponGuide(mode, w.id), loadWeaponCatalog().catch(() => null),
  ]);
  if (ownRequest !== request) return;
  const allowed = knownAttachmentIds(w, playMode(mode));
  const current = selectedParts(w, allowed);
  const present = new Set(current.map(p => p.id));
  const normalize = raw => raw?.custom ? null : normalizePart(w, raw?.id, allowed);
  const resolve = (parts, entry) => {
    const result = Array.isArray(parts) ? parts.map(normalize) : [];
    return result.some(p => !p) || new Set(result.map(p => p.slot)).size !== result.length ||
      standardCount(result) > (entry.mode === 'dmz' && entry.dmzLoot ? 8 : 5) || apexConflictMessage(result) ? [] : result;
  };
  const canEquip = p => Boolean(planAttachmentChange(current, p, maxParts()).parts);
  const snapshot = intel?.snapshot;
  const forWeapon = item => !item.stale && (metaCatalogWeapon(item.build)?.id === w.id ||
    (item.build.weapons?.[0]?.name || '').normalize('NFKC').toLowerCase() === name(w).normalize('NFKC').toLowerCase());
  const publicMeta = [...Object.values(snapshot?.picks || {}), ...Object.values(snapshot?.classPicks || {})].filter(forWeapon);
  const pick = entries => entries.find(item => draft.range && item.distance === draft.range) ||
    entries.find(item => item.distance === 'allround') || entries[0];
  const pool = (guide?.guides || []).filter(forWeapon);
  const fallback = (snapshot?.recommendations || []).filter(forWeapon);
  const match = guide?.availability === 'upcoming' || intel?.modeStatus?.state === 'upcoming' ? null :
    pick(publicMeta) || pick(pool) || pick(fallback);
  const range = draft.range || match?.distance;
  const sample = range && Number.isSafeInteger(siteConfig.weaponCheckSeason) ? weaponCheck(
    [...(posts?.sets || []), ...(posts?.creators || [])],
    { game: w.game, mode: playMode(mode), weaponId: w.id, season: siteConfig.weaponCheckSeason, distance: range },
    current, resolve, canEquip,
  ) : { count: 0, suggestions: [] };
  const suggestions = [];
  function add(raw, type, reason, ref) {
    if (raw?.custom) return;
    const part = normalize(raw) || (raw?.id ? null : metaPartForCheck(raw, allowed));
    if (!part || present.has(part.id) || !canEquip(part)) return;
    present.add(part.id);
    suggestions.push({ part, type, reason, source: ref });
  }
  const isMetaPick = Boolean(match && (publicMeta.includes(match) || match.meta));
  const reportedParts = entry => entry?.build.weapons?.[0]?.parts ||
    resolve(entry?.build.attachments?.[w.id], entry?.build || {});
  const reference = (reportedParts(match) || []).map(part => normalize(part) || metaPartForCheck(part, allowed) ||
    { slot: metaAttachmentSlot(part.slot), name: part.name });
  for (const pro of snapshot && !snapshot.stale ? snapshot.pro || [] : []) {
    if (pro.stale || pro.olderThanPatch || metaCatalogWeapon(pro.build)?.id !== w.id || pro.build.mode !== playMode(mode)) continue;
    for (const part of reportedParts(pro)) add(part, 'Pro-Loadout',
      t('Dieser Aufsatz kommt im verlinkten Pro-Setup vor.', 'This attachment appears in the linked pro build.',
        'Este accesorio aparece en la configuración del profesional.', 'Этот модуль есть в сборке профессионала по ссылке.'), pro.source);
  }
  for (const { part, count } of sample.suggestions) add(part, 'Community',
    t(`In ${count} passenden Community-Setups verwendet.`, `Used in ${count} matching community builds.`,
      `Se usa en ${count} configuraciones similares de la comunidad.`, `Используется в ${count} подходящих сборках сообщества.`));
  report = { match, count: sample.count, suggestions: suggestions.slice(0, 5), reference, isMetaPick,
    queuedAt: guide?.checkedAt, upcoming: guide?.availability === 'upcoming' || intel?.modeStatus?.state === 'upcoming',
    researchedAt: match?.checkedAt || snapshot?.researchedAt };
  pending = false;
  if (currentView() !== 'checker') return;
  renderQuickCheck();
  el('quickCheckReport')?.querySelector('h2')?.focus();
}

export function selectQuickCheckMode(mode) {
  if (preferredMode() === mode) return;
  storeMode(mode);
  delete draft.reference;
  if (mode !== 'dmz') draft.loot = false;
  updateDraft();
  document.querySelector('#view-checker .v2-modes [aria-pressed="true"]')?.focus({ preventScroll: true });
}

document.addEventListener('change', event => {
  if (event.target.id === 'quickWeaponClass') renderWeaponOptions();
  if (currentView() !== 'checker') return;
  const { id, value, checked } = event.target;
  if (id === 'quickCheckRange') {
    draft.range = Object.hasOwn(WEAPON_DISTANCES, value) ? value : '';
  } else if (id === 'quickCheckLoot' && activeWeapon()) {
    draft.loot = checked;
    draft.ids = selectedParts(activeWeapon()).map(p => p.id);
  } else return;
  updateDraft();
  document.querySelector('.quick-options').open = true;
  el(id)?.focus({ preventScroll: true });
});

document.addEventListener('click', event => {
  if (currentView() !== 'checker') return;
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'quickPickWeapon') openWeapon();
  if (button.dataset.checkWeapon) selectWeapon(button.dataset.checkWeapon);
  if (button.dataset.quickPartCategory) {
    partPickerSlot = button.dataset.quickPartCategory;
    for (const category of button.parentElement.children)
      category.setAttribute('aria-pressed', String(category === button));
    renderPartOptions();
  }
  if (button.dataset.checkAttachment && equip(button.dataset.checkAttachment)) {
    const slot = partPickerSlot;
    closeModal();
    updateDraft();
    document.querySelector('[data-quick-part-row][data-check-slot="' + slot + '"]')?.focus({ preventScroll: true });
  }
  if (button.id === 'quickAddPart' || button.dataset.checkSlot) openParts(button.dataset.checkSlot);
  if (button.id === 'quickCheckRun') void analyse();
  if (button.id === 'quickSavePrivate') savePrivate();
  if (button.dataset.checkRemove) {
    draft.ids = draft.ids.filter(id => id !== button.dataset.checkRemove);
    updateDraft();
    el('quickAddPart')?.focus({ preventScroll: true });
  }
  if (button.dataset.checkApplyRemove) {
    draft.ids = draft.ids.filter(id => id !== button.dataset.checkApplyRemove);
    saveDraft();
    renderQuickCheck();
    (document.querySelector('[data-check-apply], [data-check-apply-remove]') || el('quickSavePrivate'))?.focus({ preventScroll: true });
  }
  if (button.dataset.checkApply && equip(button.dataset.checkApply, button.dataset.checkReplace)) {
    const selected = selectedParts(activeWeapon());
    report.suggestions = report.suggestions.filter(({ part }) => part.id !== button.dataset.checkApply &&
      !selected.some(item => item.id === part.id) && planAttachmentChange(selected, part, maxParts()).parts);
    saveDraft();
    renderQuickCheck();
    (document.querySelector('[data-check-apply]') || el('quickSavePrivate'))?.focus({ preventScroll: true });
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'quickWeaponSearch') renderWeaponOptions();
  if (event.target.id === 'quickPartSearch') renderPartOptions();
});
