import { ATTACHMENT_BY, BY, CAT, CLASS, GAME, MODE, art } from './katalog.js';
import {
  API,
  BO7_MODES,
  MW4_MODES,
  STARTERS,
  apiPost,
  build,
  candidates,
  clearCrop,
  closeModal,
  communityBlocked,
  confirmedPrivacy,
  creatorForm,
  crop,
  croppedPhoto,
  el,
  feed,
  finishLoadoutSubmission,
  head,
  html,
  localPosts,
  modal,
  picker,
  privacyConfirmation,
  privacyReceipt,
  publicationRules,
  refresh,
  renderTips,
  save,
  serverGet,
  setupSlots,
  siteConfig,
  state,
  storeCommunity,
  storedParts,
  toast,
  updateChangedPrivacy,
  weapon,
} from './app.js';
import { navigate } from './navigation.js';
import { loadIntel, preferredMode } from './eupdate-2-daten.js';
import { syncExperienceMode } from './eupdate-2.js';
import {
  apexConflictMessage, attachmentEdit, attachmentLanguage, attachmentLimit, attachmentName, attachmentUnavailable, knownAttachmentIds,
  languageButtons, planAttachmentChange, renderGunsmith, standardCount,
} from './aufsaetze.js';
import { currentAttachmentId, weaponNames } from './katalog-abgleich.js';
import { availableInMode } from './mw4-ausruestung.js';
import {
  GEAR_NAMES,
  availableGear,
  buildGearValue,
  draftGear,
  gearArtwork,
  gearLabelMarkup,
  gearSecondaryMarkup,
  gearSlots,
} from './ausruestung.js';
import { avatar, rankPlace, redrawFeed } from './ranking.js';
import { loadoutWeaponSeasons, seasonLabel, weaponSeason } from './season.js';
import { distanceName, distanceOptions, loadoutWeaponProfiles, WEAPON_HINT_LENGTH, weaponProfile } from './waffenprofil.js';
import { weaponCheck } from './waffencheck.js';
import { inBuilderFrame, inStudioBuilder, notifyAdminBuilder } from './admin-baukasten-kontext.js';
import { useLoadoutForCheck } from './schnellcheck.js';
import { generatedLoadoutTitle, ownLoadoutTitle } from './loadout-gestaltung.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { chooseWeaponSkin } from './waffenskin-dialog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { renderPrivateLoadoutControls } from './private-loadouts.js';
import { collectibleCard } from './sammelkarten.js';
import { appLanguage, label, text } from './app-sprache.js';

function setGame(game) {
  if (!GAME[game]) return;
  state.game = game;
  if (game === 'mw4' && state.mode === 'zm') state.mode = 'mp';
  if (game !== 'mw4' && state.mode === 'dmz') state.mode = 'mp';
  save();
  renderBuilder();
  renderTips();
}

function setMode(mode) {
  if (!MODE[mode]) return;
  state.mode = mode;
  if (!inBuilderFrame) syncExperienceMode();
  save();
  renderBuilder();
}

let arsenalMode = false;

function weaponPickerTools() {
  const search = text('Waffe suchen', 'Search weapons');
  return '<div class="weapon-picker-tools"><input id="pickSearch" class="field search" type="search" aria-label="' + search +
    '" placeholder="' + search + ' …" autocomplete="off"><div id="pickClasses" class="class-row" role="group" aria-label="' +
    text('Waffenklassen', 'Weapon classes') + '"></div><p id="pickResultCount" class="picker-result-count" aria-live="polite"></p></div>';
}

function openPicker(slot) {
  arsenalMode = false;
  picker.slot = slot;
  picker.category = 'all';
  modal(
    head(
      slot === 'primary' ? text('Primärwaffe wählen', 'Choose primary weapon') : text('Zweitwaffe wählen', 'Choose secondary weapon'),
      GAME[state.game] + ' · ' + MODE[state.mode],
    ) +
      weaponPickerTools() +
      '<div id="pickResults" class="weapon-options"></div>',
    'weapons',
  );
  renderPicker();
}

function openArsenal() {
  arsenalMode = true;
  picker.slot = setupSlots(build().setupType)[0];
  picker.category = 'all';
  modal(
    head(label('Waffenübersicht'), MODE[state.mode]) +
      '<p class="arsenal-note">' + text('Waffe antippen und direkt ins Loadout übernehmen.',
        'Tap a weapon to add it to your loadout.') + '</p>' +
      weaponPickerTools() +
      '<div id="pickResults" class="weapon-options arsenal-options"></div>',
    'weapons',
  );
  renderPicker();
}

function renderPicker() {
  if (el('modal').hidden || !el('pickResults')) return;
  const bothSlots = setupSlots(build().setupType).length === 2;
  const list = candidates(arsenalMode && bothSlots ? 'secondary' : picker.slot),
    classes = [...new Set(list.map((w) => w.cls))];
  if (arsenalMode) {
    el('modalBody').querySelector('.dialog-head p').textContent = MODE[state.mode] + ' · ' + list.length + ' ' + label('Waffen');
  }
  el('pickClasses').innerHTML = ['all', ...classes]
    .map(
      (cls) =>
        '<button type="button" data-pick-class="' +
        cls +
        '" aria-pressed="' +
        (cls === picker.category) +
        '" class="' +
        (cls === picker.category ? 'active' : '') +
        '">' +
        (cls === 'all' ? label('Alle') : label(CLASS[cls]).split(' · ')[0]) +
        '<span>' +
        list.filter((w) => cls === 'all' || w.cls === cls).length +
        '</span></button>',
    )
    .join('');
  const term = (el('pickSearch').value || '').toLocaleLowerCase('de'),
    found = list.filter(
      (w) =>
        (picker.category === 'all' || w.cls === picker.category) &&
        Object.values(weaponNames(w)).some((name) => name.toLocaleLowerCase('de').includes(term)),
    );
  el('pickResultCount').textContent =
    found.length + text(' von ', ' of ') + list.length + ' ' + label('Waffen') +
    (term ? text(' · Suche: ', ' · Search: ') + el('pickSearch').value : '');
  el('pickResults').innerHTML = found.length
    ? found
        .map((w) => {
          const slot =
              arsenalMode && bothSlots && ['pistol', 'launcher', 'melee', 'special'].includes(w.cls)
                ? 'secondary'
                : picker.slot,
            selected = build()[slot] === w.id;
          return (
            '<button type="button" class="weapon-option' +
            (selected ? ' is-selected' : '') +
            '" aria-pressed="' +
            selected +
            '" data-weapon="' +
            w.id +
            '" data-select-slot="' +
            slot +
            '"><span class="weapon-picture weapon-stage">' +
            art(w) +
            '</span><span class="weapon-option-meta"><b class="weapon-name">' +
            html(weaponNames(w)[attachmentLanguage]) +
            '</b><small>' +
            html(label(CLASS[w.cls])) +
            (w.announcedOnly ? text(' · offiziell erwähnt', ' · officially mentioned') :
              w.limited ? text(' · Beta eingeschränkt', ' · restricted in beta') : '') +
            '</small><em>' +
            (selected
              ? text('Im Loadout ✓', 'In your loadout ✓')
              : slot === 'primary'
                ? text('Primärwaffe wählen →', 'Choose as primary →')
                : text('Sekundärwaffe wählen →', 'Choose as secondary →')) +
            '</em></span></button>'
          );
        })
        .join('')
    : '<div class="picker-empty"><b>' + text('Keine Waffe gefunden.', 'No weapons found.') + '</b><p>' +
      text('Versuche einen anderen Namen oder eine andere Waffenklasse.', 'Try another name or weapon class.') + '</p></div>';
  renderWeaponSkins(el('pickResults'), true, 480);
}

function addPart() {
  const rows = el('partRows');
  if (rows.querySelectorAll('.attach-row').length >= 12) {
    toast('Bis zu zwölf Einträge pro Waffe');
    return;
  }
  const i = rows.querySelectorAll('.attach-row').length;
  const wrap = document.createElement('div');
  wrap.className = 'attach-row';
  wrap.innerHTML =
    '<select class="field" aria-label="Aufsatztyp">' +
    CAT.filter((c) => state.game === 'mw4' || c[0] !== 'apex')
      .map((c) => '<option value="' + c[0] + '">' + c[1] + '</option>')
      .join('') +
    '</select><input class="field" maxlength="65" placeholder="Aufsatzname"><button data-del-part="' +
    i +
    '" aria-label="Aufsatz löschen">×</button>';
  rows.appendChild(wrap);
  wrap.querySelector('input').focus();
}

function saveParts() {
  const w = el('partRows')?.dataset.weapon;
  if (!w) return;
  const out = [...el('partRows').querySelectorAll('.attach-row')]
    .map((r) => ({
      slot: r.querySelector('select')?.value || r.dataset.slot || 'optic',
      name: r.querySelector('input').value.trim().slice(0, 65),
    }))
    .filter((x) => x.name);
  build().parts[w] = out;
  save();
  closeModal();
  renderBuilder();
  toast(out.length + ' Aufsätze gespeichert');
}

function renderPartRows(parts) {
  el('partRows').innerHTML = parts
    .map(
      (p, i) =>
        '<div class="attach-row" data-slot="' +
        html(p.slot) +
        '"><select class="field" aria-label="Aufsatztyp">' +
        CAT.map(
          (c) =>
            '<option value="' + c[0] + '" ' + (c[0] === p.slot ? 'selected' : '') + '>' + c[1] + '</option>',
        ).join('') +
        '</select><input class="field" maxlength="65" value="' +
        html(p.name) +
        '" placeholder="Aufsatzname"><button data-del-part="' +
        i +
        '" aria-label="Aufsatz löschen">×</button></div>',
    )
    .join('');
}

function importLoadout(x, selectedId) {
  if (!inBuilderFrame) return useLoadoutForCheck(x, selectedId);
  state.game = x.game;
  state.mode = x.mode;
  const b = build();
  delete b.privateLoadoutId;
  delete b.privateLoadoutRevision;
  const selectedSlot = selectedId && (x.primary === selectedId ? 'primary' : x.secondary === selectedId ? 'secondary' : '');
  b.setupType = selectedSlot || x.setupType || (x.primary && x.secondary ? 'full' : x.secondary ? 'secondary' : 'primary');
  b.dmzLoot = !!x.dmzLoot;
  if (b.setupType === 'full') b.gear = { ...b.gear, ...(x.gear || {}) };
  b.parts = { ...b.parts };
  b.weaponSeasons = { ...b.weaponSeasons };
  b.weaponProfiles = { ...b.weaponProfiles };
  b.weaponSkins = { ...b.weaponSkins };
  b.customTitle = ownLoadoutTitle(x);
  for (const slot of setupSlots(b.setupType)) {
    const id = x[slot];
    if (!id) continue;
    b[slot] = id;
    b.parts[id] = (x.parts || x.attachments || {})[id] || [];
    delete b.weaponSeasons[id];
    delete b.weaponProfiles[id];
    const season = weaponSeason(x, id);
    const profile = weaponProfile(x, id);
    const skin = weaponSkin(x, slot);
    if (skin) b.weaponSkins[slot] = skin;
    else delete b.weaponSkins[slot];
    if (season !== undefined) b.weaponSeasons[id] = season;
    if (profile.distance || profile.hint) b.weaponProfiles[id] = profile;
  }
  save();
  renderBuilder();
  navigate('builder');
  if (!inStudioBuilder) toast(text('Setup übernommen ✓', 'Setup copied ✓'));
}

function payload() {
  const b = build();
  const slots = setupSlots(b.setupType);
  const primary = slots.includes('primary') ? b.primary : '';
  const secondary = slots.includes('secondary') ? b.secondary : '';
  const selected = { ...b, primary, secondary, mode: state.mode };
  const seasons = loadoutWeaponSeasons(selected);
  const profiles = loadoutWeaponProfiles(selected);
  const gear = slots.length === 2 ? draftGear(b.gear, state.game, state.mode) : {};
  const customTitle = ownLoadoutTitle(b);
  const weaponSkins = Object.fromEntries(slots.map(slot => [slot, weaponSkin(b, slot)]).filter(([, skin]) => skin));
  const attachments = Object.fromEntries([...new Set([primary, secondary].filter(Boolean))].map((weaponId) => {
    const parts = b.parts?.[weaponId] || [];
    const w = BY[weaponId];
    if (!w) return [weaponId, parts];
    const assigned = knownAttachmentIds(w, null);
    return [weaponId, parts.map((p) => {
      const id = currentAttachmentId(weaponId, p.id, assigned);
      return id !== p.id && !p.custom && ATTACHMENT_BY[id]
        ? { ...p, id, name: ATTACHMENT_BY[id].en }
        : p;
    })];
  }));
  return {
    game: state.game,
    mode: state.mode,
    primary,
    secondary,
    title: customTitle || generatedLoadoutTitle(selected, undefined, attachmentLanguage),
    ...(customTitle ? { customTitle } : {}),
    ...(Object.keys(weaponSkins).length ? { weaponSkins } : {}),
    ...(slots.length === 1 ? { setupType: slots[0] } : {}),
    attachments,
    gear,
    dmzLoot: !!b.dmzLoot,
    ...gear,
    ...(seasons.length ? { weaponSeasons: Object.fromEntries(seasons) } : {}),
    ...(Object.keys(profiles).length ? { weaponProfiles: profiles } : {}),
  };
}

function renderWeaponSeasons(b) {
  for (const field of document.querySelectorAll('#weaponSlots [data-weapon-season]')) {
    if (field !== document.activeElement) {
      field.value = weaponSeason(b, b[field.dataset.weaponSeason]) ?? '';
    }
  }
}

function updateProfileField(field, slot, key) {
  const b = build();
  const id = b[slot];
  if (!id || !BY[id]) return;
  const profile = { ...weaponProfile(b, id), [key]: field.value };
  b.weaponProfiles ??= {};
  if (profile.distance || profile.hint.trim()) b.weaponProfiles[id] = profile;
  else delete b.weaponProfiles[id];
  if (key === 'distance') updateTitlePlaceholder(b);
  save();
}

function renderWeaponCards(b) {
  const container = el('weaponSlots');
  const active = setupSlots(b.setupType);
  container.classList.toggle('single-weapon', active.length === 1);
  const slots = [
    ['primary', text('der Primärwaffe', 'for primary weapon')],
    ['secondary', text('der Sekundärwaffe', 'for secondary weapon')],
  ];
  if (!container.querySelector('[data-build-weapon]')) {
    const hintLabel = text('Waffenhinweis', 'Weapon tip');
    container.innerHTML = slots.map(([slot, seasonFor]) => `
      <article class="build-weapon-editor" data-build-weapon="${slot}" aria-labelledby="${slot}WeaponName">
        <div class="build-collectible"></div>
        <div class="build-weapon-actions">
          <button type="button" class="ghost-btn" data-pick="${slot}">${text('Waffe ändern', 'Change weapon')}</button>
          <button type="button" class="ghost-btn build-skin-trigger" data-pick-skin="${slot}" aria-haspopup="dialog">${label('Skin wählen')}</button>
          <button type="button" class="ghost-btn" data-attach="${slot}">
            ${text('Aufsätze bearbeiten', 'Edit attachments')} <span class="build-attachment-count"></span>
          </button>
        </div>
        <div class="build-weapon-profile">
          <label class="weapon-season-field">
            <span>${label('Waffen-Season')}</span>
            <input type="number" data-weapon-season="${slot}" min="0" max="9007199254740991"
              step="1" inputmode="numeric" aria-label="${label('Waffen-Season')} ${seasonFor}"
              aria-describedby="weaponSeasonHint" placeholder="${text('z. B. 1', 'e.g. 1')}">
          </label>
          <label><span>${label('Einsatzdistanz')}</span><select data-weapon-distance="${slot}" aria-label="${label('Einsatzdistanz')} ${seasonFor}">
            ${distanceOptions(text('Distanz wählen', 'Choose range'), '', appLanguage)}
          </select></label>
          <label><span>${hintLabel} <small>optional</small></span>
            <input data-weapon-hint="${slot}" maxlength="${WEAPON_HINT_LENGTH}" aria-label="${hintLabel} ${seasonFor}" placeholder="${text('z. B. Schnelles Zielen', 'e.g. Fast aiming')}">
          </label>
          <button class="ghost-btn weapon-check-action" type="button" data-weapon-check="${slot}">${text('Waffe prüfen', 'Check weapon')}</button>
        </div>
      </article>
    `).join('');
  }

  for (const [slot] of slots) {
    const card = container.querySelector('[data-build-weapon="' + slot + '"]');
    card.hidden = !active.includes(slot);
    if (card.hidden) continue;
    const w = weapon(slot);
    const parts = storedParts(w);
    const allowed = availableInMode(w, state.mode);
    const conflict = apexConflictMessage(parts);
    const meta = allowed
      ? CLASS[w.cls].split(' · ').at(-1) + (conflict ? ' · ' + conflict : parts.some(p => p.slot === 'apex') ? ' · Apex' : '')
      : (w ? 'Gesperrt in ' : 'Wähle eine freigegebene Waffe für ') + MODE[state.mode];
    const preview = card.querySelector('.build-collectible');
    const markup = collectibleCard({ weapon: w, slot, skin: weaponSkin(b, slot), parts }, {
      mode: state.mode, meta, nameId: slot + 'WeaponName', action: ' data-pick="' + slot + '"',
    });
    if (preview.cardMarkup !== markup) {
      preview.innerHTML = markup;
      preview.cardMarkup = markup;
      renderWeaponSkins(preview);
    }
    const attach = card.querySelector('[data-attach]');
    attach.querySelector('.build-attachment-count').textContent = standardCount(parts) + '/' + attachmentLimit();
    attach.disabled = !w;
    card.querySelector('[data-pick-skin]').disabled = !w;
    const distance = card.querySelector('[data-weapon-distance]');
    const hint = card.querySelector('[data-weapon-hint]');
    const profile = weaponProfile(b, w?.id);
    distance.disabled = hint.disabled = !w;
    if (distance !== document.activeElement) distance.value = profile.distance;
    if (hint !== document.activeElement) hint.value = profile.hint;
    card.querySelector('[data-weapon-check]').disabled = !allowed;

  }
  renderWeaponSeasons(b);
}

function openSkinPicker(slot) {
  const w = weapon(slot);
  if (!w) return;
  const b = build();
  chooseWeaponSkin(w, weaponSkin(b, slot), (id) => {
    b.weaponSkins ??= {};
    if (id) b.weaponSkins[slot] = id;
    else delete b.weaponSkins[slot];
    save();
    renderWeaponCards(b);
  });
}

let currentWeaponCheck;

function renderWeaponCheck({ panel, target, slot, source, intel }) {
  const w = weapon(slot);
  if (panel !== el('weaponCheckResult') || el('modal').hidden || w?.id !== target.weaponId ||
      state.game !== target.game || state.mode !== target.mode || weaponProfile(build(), w.id).distance !== target.distance) return;
  const allowed = knownAttachmentIds(w);
  const current = storedParts(w);
  const normalize = (part) => {
    const id = currentAttachmentId(w.id, part?.id, allowed);
    const option = ATTACHMENT_BY[id];
    return option && allowed.has(id) && part.slot === option.slot && !part.custom
      ? { slot: option.slot, id, name: option.en }
      : undefined;
  };
  const resolveParts = (parts, entry) => {
    if (!Array.isArray(parts)) return [];
    const selected = parts.map(normalize);
    if (selected.some((part) => !part) || new Set(selected.map(({ slot }) => slot)).size !== selected.length ||
        standardCount(selected) > (entry.mode === 'dmz' && entry.dmzLoot ? 8 : 5) || apexConflictMessage(selected)) return [];
    return selected;
  };
  const canEquip = part => Boolean(planAttachmentChange(current, part).parts);
  const community = target.distance && Number.isSafeInteger(target.season) && target.season >= 0
    ? weaponCheck(source, target, current.map(part => normalize(part) || part), resolveParts, canEquip)
    : { count: 0, suggestions: [] };
  const snapshot = intel?.snapshot;
  const matches = snapshot && !snapshot.stale ? snapshot.recommendations.filter(item => item.build.weaponId === w.id) : [];
  const recommendation = target.distance
    ? matches.find(item => item.distance === target.distance) || matches.find(item => item.distance === 'allround') ||
      matches.find(item => !item.distance)
    : matches[0];
  const prior = new Set(current.map(part => normalize(part)?.id).filter(Boolean));
  const metaSuggestions = (recommendation?.build.attachments?.[w.id] || []).map(normalize)
    .filter(part => part && !prior.has(part.id) && canEquip(part))
    .map(part => ({ part, reason: text('Dieser Aufsatz gehört zur aktuellen, mit Quellen belegten Meta-Kombination für diese Waffe.',
      'This attachment is part of the current sourced meta build for this weapon.'), type: 'eUpdate AI' }));
  for (const alternate of recommendation?.alternatives || []) {
    const part = normalize(alternate.part);
    if (part && !prior.has(part.id) && canEquip(part) && !metaSuggestions.some(item => item.part.id === part.id)) {
      metaSuggestions.push({ part, reason: alternate.reason?.[appLanguage] || alternate.reason?.de, type: 'eUpdate AI', source: alternate.source });
    }
  }
  const covered = new Set([...prior, ...metaSuggestions.map(item => item.part.id)]);
  const proSuggestions = [];
  if (snapshot && !snapshot.stale) {
    for (const entry of snapshot.pro || []) {
      if (entry.olderThanPatch || entry.build.weaponId !== w.id) continue;
      for (const part of resolveParts(entry.build.attachments?.[w.id], entry.build)) {
        if (covered.has(part.id) || !canEquip(part)) continue;
        covered.add(part.id);
        proSuggestions.push({
          part, source: entry.source, type: text('Recherchiertes Pro-Loadout', 'Researched pro loadout'),
          reason: text(`${entry.name} verwendet diesen Aufsatz in einem veröffentlichten Setup für deinen Spielmodus.`,
            `${entry.name} uses this attachment in a published setup for your game mode.`),
        });
        if (proSuggestions.length === 2) break;
      }
      if (proSuggestions.length === 2) break;
    }
  }
  const suggestions = [...metaSuggestions, ...proSuggestions, ...community.suggestions.filter(item => !covered.has(item.part.id))
    .map(({ part, count, currentCount }) => ({
      part, type: 'Community', reason: count > currentCount
        ? text('Diese Variante wird in den passenden Community-Builds häufiger gewählt.', 'This option is more common in matching community builds.')
        : text('Dieser Aufsatz kommt in passenden Community-Builds vor.', 'This attachment appears in matching community builds.'),
    }))];
  const cite = source => source?.url?.startsWith('https://') ?
    `<a class="v2-source" href="${html(source.url)}" target="_blank" rel="noopener noreferrer">${html(source.title)} ↗</a>` : '';
  const context = [MODE[target.mode], Number.isSafeInteger(target.season) ? seasonLabel(target.season) : '',
    distanceName(target.distance, appLanguage)].filter(Boolean).join(' · ');
  const summary = recommendation
    ? `<p>${html(recommendation.summary?.[appLanguage] || recommendation.summary?.de)}</p>
        <p class="fine-print">${html([
          distanceName(recommendation.distance, appLanguage),
          text('Recherchiert', 'Researched') + ' ' + new Date(snapshot.researchedAt).toLocaleString(appLanguage),
        ].filter(Boolean).join(' · '))}</p>
        <div class="v2-social">${recommendation.sources.map(cite).join('')}</div>`
    : `<p>${target.distance ? text('Für diese Waffe und Distanz liegt noch keine aktuelle Meta-Empfehlung vor.',
      'There is no current meta recommendation for this weapon and range yet.') :
      text('Für diese Waffe liegt noch keine aktuelle Meta-Analyse vor.', 'There is no current meta analysis for this weapon yet.')}</p>`;
  currentWeaponCheck.suggestions = suggestions;
  panel.innerHTML = `<p class="weapon-check-context">${html(context)}</p>${summary}
    <p class="fine-print">${target.distance ? text('Passende Community-Builds', 'Matching community builds') + ' · ' + community.count :
      text('Wähle die Einsatzdistanz am Setup, um passende Community-Builds einzubeziehen.', 'Select the effective range to include matching community builds.')}</p>
    ${suggestions.map(({ part, reason, type, source }) => `<article class="weapon-check-tip">
      <div><small>${type}</small><h3>${html(attachmentName(part))}</h3><p>${html(reason)}</p>${cite(source)}</div>
      <button type="button" class="ghost-btn" data-apply-check-part="${html(part.id)}">${text('Aufsatz übernehmen','Equip attachment')}</button>
    </article>`).join('')}
    ${suggestions.length ? '' : `<p>${text('Aktuell gibt es für dein Setup keinen belegten Aufsatzwechsel.', 'There is no supported attachment change for this setup right now.')}</p>`}`;
}

async function openWeaponCheck(slot) {
  const w = weapon(slot);
  if (!availableInMode(w, state.mode)) return;
  const distance = weaponProfile(build(), w.id).distance;
  modal(head(label('Waffencheck'), weaponNames(w)[attachmentLanguage]) + '<div id="weaponCheckResult" aria-live="polite"><p>' + text('Passende Builds werden verglichen …', 'Comparing matching builds …') + '</p></div>');
  const panel = el('weaponCheckResult');
  const target = { game: state.game, mode: state.mode, weaponId: w.id, distance };
  currentWeaponCheck = null;
  try {
    const preferred = preferredMode(state.mode);
    const mode = state.mode === 'wz' && preferred === 'resurgence' ? preferred : state.mode;
    const [intel, config, published] = await Promise.all([
      loadIntel(mode),
      distance ? serverGet('/api/config').catch(() => null) : null,
      distance ? serverGet('/api/sets').catch(() => null) : null,
    ]);
    if (panel !== el('weaponCheckResult') || el('modal').hidden) return;
    target.season = config?.weaponCheckSeason;
    const source = [...(published?.sets || []), ...(published?.creators || [])];
    currentWeaponCheck = { panel, target, slot, source, intel };
    renderWeaponCheck(currentWeaponCheck);
  } catch {
    if (panel === el('weaponCheckResult')) panel.textContent = text('Der Vergleich ist gerade nicht erreichbar. Versuche es gleich noch einmal.', 'The comparison is unavailable. Try again in a moment.');
  }
}

function applyWeaponCheckPart(id) {
  const check = currentWeaponCheck;
  const selected = check?.suggestions?.find(({ part }) => part.id === id)?.part;
  if (!selected || check.panel !== el('weaponCheckResult') || el('modal').hidden) return;
  const w = weapon(check.slot);
  if (w?.id !== check.target.weaponId || state.mode !== check.target.mode ||
      weaponProfile(build(), w.id).distance !== check.target.distance || !knownAttachmentIds(w).has(id)) return;
  const change = planAttachmentChange(storedParts(w), selected);
  if (change.reason) return toast(change.reason);
  build().parts[w.id] = change.parts;
  save();
  renderBuilder();
  renderWeaponCheck(check);
  toast(text('Aufsatz übernommen ✓', 'Attachment equipped ✓'));
}

function updateTitlePlaceholder(draft) {
  const title = el('buildLoadoutTitle');
  if (title) {
    title.placeholder = generatedLoadoutTitle({ ...draft, mode: state.mode }, undefined, attachmentLanguage);
  }
}

function renderBuilder() {
  if (!el('gameSelect')) return;
  renderPrivateLoadoutControls();
  for (const button of document.querySelectorAll('[data-audience]')) {
    const selected = button.dataset.audience === state.publisherType;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', selected);
  }
  const g = state.game,
    mode = state.mode,
    b = build();
  const title = el('buildLoadoutTitle');
  if (title && title !== document.activeElement) title.value = b.customTitle || '';
  updateTitlePlaceholder(b);
  if (el('buildSetupType')) el('buildSetupType').value = b.setupType || 'full';
  for (const button of document.querySelectorAll('[data-build-setup]')) {
    button.setAttribute('aria-pressed', String(button.dataset.buildSetup === (b.setupType || 'full')));
  }
  if (el('builderGear')) el('builderGear').hidden = setupSlots(b.setupType).length === 1;
  el('gameSelect').innerHTML = Object.entries(GAME)
    .map(
      ([id, name]) => '<option value="' + id + '" ' + (id === g ? 'selected' : '') + '>' + name + '</option>',
    )
    .join('');
  const modes = g === 'mw4' ? MW4_MODES : BO7_MODES;
  el('modeSelect').innerHTML = modes
    .map(
      (id) => '<option value="' + id + '" ' + (id === mode ? 'selected' : '') + '>' +
        MODE[id] + '</option>',
    )
    .join('');
  const modeButtons = el('builderModes');
  if (modeButtons) {
    const existingModes = [...modeButtons.children].map((button) => button.dataset.mode);
    if (existingModes.join() !== modes.join()) {
      modeButtons.innerHTML = modes.map((id) =>
        '<button type="button" data-mode="' + html(id) + '">' + html(MODE[id]) + '</button>',
      ).join('');
    }
    for (const button of modeButtons.children) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
  }
  renderWeaponCards(b);
  const keys = builderGearSlots(b);
  if (el('gearLanguage')) el('gearLanguage').innerHTML = languageButtons('Sprache der Ausrüstung');
  el('gearSlots').dataset.slotCount = String(keys.length);
  el('gearSlots').innerHTML = keys
    .map((key) => {
      const opts = availableGear(key, g, mode);
      const value = buildGearValue(b.gear, key, opts);
      const previous = b.gear?.[key];
      const unavailable = previous && !value && !['Keine', 'None'].includes(previous);
      return `
        <button type="button" class="equip-tile${key === 'wildcard' ? ' wildcard' : ''}" data-gear-pick="${html(key)}">
          <span class="equip-icon">${gearArtwork(key, value)}</span>
          <span class="equip-copy">
            <small>${html(label(GEAR_NAMES[key]))}</small>
            <b>${gearLabelMarkup(key, value)}</b>
            ${unavailable ? '<small class="gear-original">' + text('Bisher: ', 'Previous: ') + gearLabelMarkup(key, previous) +
              text(' · neu wählen', ' · choose again') + '</small>' : ''}
          </span>
        </button>`;
    })
    .join('');
  const notes = {
    wz: 'Elite-Extras und Feldaufrüstungen erhältst du im Match.',
    dmz: 'Belegte Funde und Freischaltungen. Operator-Traits verwaltest du im Spiel.',
    ranked: 'Die Auswahlliste für Ranked folgt den Freigaben im Adminbereich.',
  };
  const note = siteConfig[mode + 'Note'] || (g === 'mw4' ? notes[mode] : '');
  el('gameNote').textContent = note || '';
  el('gameNote').hidden = !note;
  el('openArsenal').title = candidates('secondary').length + ' Waffen für ' + MODE[mode] + ' ansehen';
  el('dmzLootPanel').hidden = !(g === 'mw4' && mode === 'dmz');
  el('dmzLootPanel').innerHTML =
    '<span class="eyebrow">' + text('DMZ · HERKUNFT DER WAFFE', 'DMZ · WEAPON SOURCE') +
    '</span><div class="mode-tabs"><button data-dmz-loot="0" class="' +
    (!b.dmzLoot ? 'active' : '') +
    '">Gunsmith · 5</button><button data-dmz-loot="1" class="' +
    (b.dmzLoot ? 'active' : '') +
    '">' + text('Gefunden · bis 8', 'Looted · up to 8') + '</button></div>';
}

function builderGearSlots(b) {
  if (setupSlots(b.setupType).length === 1) return [];
  const slots = gearSlots(state.game, state.mode);
  const saved = Object.keys(GEAR_NAMES).filter((key) => b.gear?.[key] && !['Keine', 'None'].includes(b.gear[key]));
  return [...new Set([...slots, ...saved])];
}

function pickGear(key) {
  if (!builderGearSlots(build()).includes(key)) return;
  const options = availableGear(key);
  const current = buildGearValue(build().gear, key, options);
  modal(
    head(
      text(GEAR_NAMES[key] + ' wählen', 'Choose ' + label(GEAR_NAMES[key]).toLowerCase()),
      key === 'wildcard'
        ? text('Revolverheld: 8 statt 5 Aufsätze für die Primärwaffe.',
          'Gunfighter allows up to eight attachments on your primary weapon.')
        : text('Freigegebene Ausrüstung für ' + MODE[state.mode] + '. Deine Auswahl wird direkt übernommen.',
          'Equipment available in ' + MODE[state.mode] + '. Tap an item to equip it.'),
    ) +
      '<div class="choice-grid"' + (options.length >= 8 ? ' data-wide' : '') + '>' +
      (options.includes('Keine') ? options : [...options, ''])
        .map((v) => {
          const selected = current === v;
          return (
            '<button type="button" data-gear-option="' +
            html(key) +
            '" data-gear-value="' +
            html(v) +
            '" aria-pressed="' +
            selected +
            '" class="' +
            (selected ? 'selected' : '') +
            '"><span class="equipment-art-stage">' +
            gearArtwork(key, v) +
            '</span><b class="gear-choice-name">' +
            gearLabelMarkup(key, v) +
            '</b>' +
            gearSecondaryMarkup(key, v) +
            '</button>'
          );
        })
        .join('') +
      '</div>',
    'equipment',
  );
}

function chooseGear(key, value) {
  if (value && !availableGear(key).includes(value)) return;
  build().gear[key] = value;
  save();
  closeModal();
  renderBuilder();
  el('gearSlots').querySelector('[data-gear-pick="' + CSS.escape(key) + '"]')?.focus({ preventScroll: true });
}

function validateDraft() {
  for (const slot of setupSlots(build().setupType)) {
    const w = weapon(slot);
    if (!w || !candidates(slot).includes(w)) {
      toast('Wähle eine freigegebene ' + (slot === 'primary' ? 'Primärwaffe' : 'Sekundärwaffe') + ' für ' + MODE[state.mode] + '.');
      return false;
    }
    const parts = storedParts(w);
    const conflict = apexConflictMessage(parts);
    if (conflict || standardCount(parts) > attachmentLimit()) {
      toast((conflict || 'Zu viele reguläre Aufsätze.') + ' Prüfe ' + weaponNames(w)[attachmentLanguage] + '.');
      return false;
    }
    const allowed = knownAttachmentIds(w);
    const blocked = parts.find((part) => attachmentUnavailable(w, part, allowed));
    if (blocked) {
      toast(attachmentName(blocked) + ' ist gesperrt. Ändere die Aufsätze bei ' + weaponNames(w)[attachmentLanguage] + '.');
      return false;
    }
  }
  const gear = build().gear || {};
  for (const key of builderGearSlots(build())) {
    if (gear[key] && !['Keine', 'None'].includes(gear[key]) && !availableGear(key).includes(gear[key])) {
      toast('Ändere „' + GEAR_NAMES[key] + '“. Die bisherige Auswahl ist hier gesperrt.');
      return false;
    }
  }
  return true;
}

function publish() {
  for (const field of document.querySelectorAll('#weaponSlots [data-build-weapon]:not([hidden]) [data-weapon-season]')) {
    if (!field.reportValidity()) return;
  }
  if (inBuilderFrame) {
    if (!validateDraft()) return;
    const draft = payload();
    if (draft.primary === draft.secondary) {
      toast(text('Wähle zwei unterschiedliche Waffen.', 'Choose two different weapons.'));
      return;
    }
    notifyAdminBuilder('prepare', {
      draft,
      title: draft.title,
      kind: state.publisherType === 'streamer' ? 'creators' : 'sets',
    });
    return;
  }
  if (API && siteConfig.communityReady !== true) {
    communityBlocked();
    return;
  }
  const slots = setupSlots(build().setupType);
  if (API && slots.length === 1 && siteConfig.supportsSingleWeaponSetups !== true) {
    toast('Für die Veröffentlichung von Einzelwaffen braucht der Worker das Setup-Update.');
    return;
  }
  if (!validateDraft()) return;
  if (!['player', 'streamer'].includes(state.publisherType)) {
    toast(text('Wähle zuerst Spieler oder Streamer.', 'Choose player or streamer first.'));
    navigate('builder');
    return;
  }
  if (state.publisherType === 'streamer') {
    creatorForm();
    return;
  }
  const w = weapon(slots[0]),
    name = weaponNames(w)[attachmentLanguage],
    weapons = slots.map((slot) => weaponNames(weapon(slot))[attachmentLanguage]).join(' + '),
    mode = MODE[state.mode],
    local = !API;
  const publishesDirectly = siteConfig.supportsDirectLoadoutPublishing === true;
  clearCrop();
  modal(
    head(label('Veröffentlichen'), ownLoadoutTitle(build()) || text('Dein Setup auf einen Blick', 'Your setup at a glance')) +
      '<div class="publish-preview"><div class="preview-image weapon-stage">' +
      art(w, weaponSkin(build(), slots[0])) +
      '</div><span class="rank-tag">' +
      html(GAME[state.game]) +
      ' · ' +
      html(mode) +
      '</span><h3>' +
      html(name) +
      ' · ' +
      html(mode) +
      '</h3><p>' +
      html(weapons) +
      ' · ' +
      storedParts(w).length +
      ' ' + label('Aufsätze') + '</p></div>' +
      '<form id="postForm" class="form-grid"><label class="wide">' + text('Dein Name', 'Your name') + '<input id="postName" class="field" maxlength="35" required placeholder="' + text('Spielername', 'Player name') + '" value="' +
      html(state.lastName || '') +
      '"></label><label class="wide">' + text('Profilbild · optional', 'Profile photo (optional)') + '<input id="postPhoto" class="field" type="file" accept="image/jpeg,image/png,image/webp"></label>' +
      (state.profilePhoto
        ? '<div class="wide saved-avatar">' +
          avatar({ photo: state.profilePhoto, name: state.lastName }) +
          '<span>' + text('Dein bisheriges Foto · neues Bild zum Ändern wählen', 'Choose a new image to replace your current photo') + '</span></div>'
        : '') +
      '<div class="wide" id="cropArea" hidden><div class="crop-box" id="cropBox"><img id="cropImage" alt="' + text('Dein Fotoausschnitt', 'Photo crop') + '"></div><div class="crop-controls"><span>−</span><input type="range" id="cropZoom" min="1" max="3" step=".02" value="1" aria-label="' + text('Profilbild zoomen', 'Zoom profile photo') + '"><span>＋</span></div><p class="fine-print">' + text('Mit dem Finger verschieben und mit dem Regler zoomen.', 'Drag the photo to reposition it and use the slider to zoom.') + '</p></div>' +
      '<label class="wide">' + text('Dein kurzer Tipp', 'Your tip') + '<textarea id="postNote" class="field" maxlength="180" placeholder="' + text('Wann spielst du dieses Loadout?', 'When do you use this loadout?') + '"></textarea></label>' +
      privacyConfirmation() +
      (local ? '' : publicationRules()) +
      (local
        ? ''
        : '<label class="wide consent"><input type="checkbox" name="consent" required><span>' + text('Ich willige in die öffentliche Veröffentlichung meines Spielernamens, Loadouts, Tipps und optionalen Fotos ein. Widerruf und Löschung sind jederzeit über „Meine Beiträge“ oder den Betreiberkontakt möglich.', 'I consent to the public display of my player name, loadout, tip and optional photo. I can withdraw consent or delete my post at any time through My posts or by contacting the operator.') + '</span></label>') +
      '<button class="primary-btn wide" type="submit">' +
      (local ? text('Auf diesem Gerät veröffentlichen', 'Publish on this device') : publishesDirectly ? text('Loadout veröffentlichen', 'Publish loadout') : text('Ohne Konto zur Prüfung senden', 'Submit for review without an account')) +
      ' →</button></form>' +
      '<p class="fine-print">' +
      (local
        ? text('Ein öffentlicher Beitrag für alle benötigt den Community-Server. Dieser Beitrag bleibt auf diesem Gerät.', 'Public posting requires a connection to the community server. This post stays on this device.')
        : publishesDirectly
          ? text('Dein Beitrag erscheint nach erfolgreicher Besucherprüfung direkt im Ranking.', 'Your post appears in the ranking after visitor verification.')
          : text('Nach Prüfung erscheint dein Beitrag in der Rangliste.', 'Your post appears in the ranking after review.')) +
      '</p>',
  );
  renderWeaponSkins(el('modalBody'));
}

async function postLoadout(e) {
  e.preventDefault();
  if (!confirmedPrivacy(e.target, !!API)) return;
  if (!validateDraft()) return;
  if (API && !siteConfig.legalReady) {
    toast('Betreiberangaben werden noch eingerichtet.');
    return;
  }
  const name = el('postName').value.trim().slice(0, 35),
    note = el('postNote').value.trim().slice(0, 180);
  if (!name) return;
  const photo = crop ? await croppedPhoto() : state.profilePhoto || '';
  const data = {
    ...payload(), name,
    note, photo,
  };
  state.lastName = name;
  state.profilePhoto = photo;
  save();
  if (!API) {
    const post = { ...data, id: Date.now(), likes: 0, created: new Date().toISOString(), local: true };
    localPosts.unshift(post);
    storeCommunity();
    closeModal();
    await refresh();
    if (!(await navigate('feed'))) return;
    el('feedGame').value = state.game;
    el('feedMode').value = state.mode;
    el('feedWeapon').value = 'all';
    if (el('feedDistance')) el('feedDistance').value = 'all';
    if (el('feedSeason')) el('feedSeason').value = 'all';
    if (el('rankViewAll')) el('rankViewAll').checked = true;
    el('feedSort').value = 'new';
    redrawFeed();
    const place = rankPlace(post.id);
    toast(place ? 'Dein Loadout: Platz #' + place + ' auf diesem Gerät ✓' : 'Loadout auf diesem Gerät gespeichert ✓');
    return;
  }
  const btn = e.target.querySelector('button[type=submit]');
  if (btn.disabled) return;
  btn.disabled = true;
  btn.textContent = text('Wird gesendet …', 'Sending …');
  try {
    const submission = await apiPost('/api/sets', { ...data, ...privacyReceipt(e.target) });
    finishLoadoutSubmission('sets', submission);
  } catch (err) {
    await updateChangedPrivacy(e.target, err);
    btn.disabled = false;
    btn.textContent = text('Erneut senden', 'Send again');
    toast(err.message);
  }
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.audience) {
    state.publisherType = button.dataset.audience;
    save();
    renderBuilder();
    return;
  }
  if (button.dataset.game) {
    setGame(button.dataset.game);
    return;
  }
  if (button.dataset.buildSetup) {
    build().setupType = button.dataset.buildSetup;
    save();
    renderBuilder();
    return;
  }
  if (button.dataset.mode) {
    setMode(button.dataset.mode);
    return;
  }
  if (button.dataset.pick) {
    openPicker(button.dataset.pick);
    return;
  }
  if (button.dataset.pickClass) {
    picker.category = button.dataset.pickClass;
    renderPicker();
    return;
  }
  if (button.dataset.weapon) {
    if (['primary', 'secondary'].includes(button.dataset.selectSlot)) picker.slot = button.dataset.selectSlot;
    if (!candidates(picker.slot).some((w) => w.id === button.dataset.weapon)) return;
    build()[picker.slot] = button.dataset.weapon;
    save();
    closeModal();
    renderBuilder();
    renderGunsmith();
    return;
  }
  if (button.dataset.attach) {
    attachmentEdit(button.dataset.attach);
    return;
  }
  if (button.dataset.weaponCheck) {
    openWeaponCheck(button.dataset.weaponCheck);
    return;
  }
  if (button.dataset.pickSkin) {
    openSkinPicker(button.dataset.pickSkin);
    return;
  }
  if (button.dataset.applyCheckPart) {
    applyWeaponCheckPart(button.dataset.applyCheckPart);
    return;
  }
  if (button.dataset.gearPick) {
    pickGear(button.dataset.gearPick);
    return;
  }
  if (button.dataset.gearOption) {
    chooseGear(button.dataset.gearOption, button.dataset.gearValue);
    return;
  }
  if (button.dataset.copy) {
    const item = feed.find((v) => v.id === Number(button.dataset.copy));
    if (item) importLoadout(item, button.dataset.loadoutWeapon);
    return;
  }
  if (button.dataset.starter !== undefined) {
    importLoadout(STARTERS[Number(button.dataset.starter)]);
    return;
  }
  if (button.dataset.dmzLoot !== undefined) {
    const loot = button.dataset.dmzLoot === '1';
    if (!loot && ['primary', 'secondary'].some((slot) => standardCount(storedParts(weapon(slot))) > 5)) {
      toast('Entferne zuerst Aufsätze auf maximal 5.');
      return;
    }
    build().dmzLoot = loot;
    save();
    renderBuilder();
    return;
  }
  if (button.id === 'openArsenal') openArsenal();
  if (button.id === 'publishLoadout') publish();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'buildSetupType') {
    build().setupType = e.target.value;
    save();
    renderBuilder();
  }
  if (e.target.id === 'gameSelect') setGame(e.target.value);
  if (e.target.id === 'modeSelect') setMode(e.target.value);
  if (e.target.dataset.weaponDistance) updateProfileField(e.target, e.target.dataset.weaponDistance, 'distance');
  if (e.target.dataset.gear) {
    build().gear[e.target.dataset.gear] = e.target.value;
    save();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'buildLoadoutTitle') {
    build().customTitle = e.target.value;
    save();
    return;
  }
  if (e.target.id === 'pickSearch') renderPicker();
  if (e.target.dataset.weaponHint) updateProfileField(e.target, e.target.dataset.weaponHint, 'hint');
  const slot = e.target.dataset.weaponSeason;
  if (!slot || !e.target.validity.valid) return;
  const b = build();
  const weaponId = b[slot];
  if (!weaponId) return;
  b.weaponSeasons ??= {};
  if (e.target.value === '') delete b.weaponSeasons[weaponId];
  else b.weaponSeasons[weaponId] = e.target.valueAsNumber;
  renderWeaponSeasons(b);
  save();
});

export { addPart, importLoadout, payload, postLoadout, publish, renderBuilder, renderPartRows, renderPicker, saveParts, setMode, validateDraft };
