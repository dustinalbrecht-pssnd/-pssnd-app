import { ATTACHMENTS, ATTACHMENT_BY, ATTACHMENT_KNOWN, CAT, CLASS, MODE, VERIFIED, art } from './katalog.js';
import { attachmentNames, currentAttachmentId, distinctAttachmentIds, weaponNames } from './katalog-abgleich.js';
import { availableInMode } from './mw4-ausruestung.js';
import { illustratedArt } from './ausruestung.js';
import { navigate } from './navigation.js';
import {
  build,
  closeModal,
  el,
  head,
  html,
  modal,
  picker,
  save,
  state,
  storedParts,
  toast,
  weapon,
} from './app.js';
import { addPart, publish, renderBuilder, renderPartRows, saveParts } from './bauen.js';
import { renderCurrentDetail } from './loadout.js';
import { apexBlockedSlots, apexConflict } from './apex-regeln.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';

import { ATTACHMENT_LANGUAGE_KEY, label, preferredLanguage, text } from './app-sprache.js';

let attachmentLanguage = preferredLanguage(ATTACHMENT_LANGUAGE_KEY);

function attachmentName(part) {
  if (!part || part.custom) return attachmentNames(part)[attachmentLanguage];
  const entry = ATTACHMENT_BY[part.id] || ATTACHMENTS.find((a) => {
    if (a.slot !== part.slot) return false;
    const { de, en } = attachmentNames(a);
    return [a.name, a.de, a.en, de, en].includes(part.name);
  });
  return attachmentNames(entry || part)[attachmentLanguage];
}

function attachmentLimit() {
  return state.mode === 'dmz' && build().dmzLoot ? 8 : 5;
}

function standardCount(parts) {
  return parts.filter((p) => p.slot !== 'apex').length;
}

function categoryNames(slots) {
  return slots.map((slot) => CAT.find(([key]) => key === slot)?.[attachmentLanguage === 'en' ? 2 : 1] || slot).join(', ');
}

function apexConflictMessage(parts) {
  const conflict = apexConflict(parts);
  if (!conflict) return '';
  return attachmentName(conflict.apex) + ' sperrt ' + categoryNames(conflict.conflicts.map(({ slot }) => slot)) + '.';
}

const ATTACHMENT_ART_SLOTS = [
  'optic',
  'muzzle',
  'barrel',
  'underbarrel',
  'magazine',
  'grip',
  'stock',
  'laser',
  'ammo',
  'bolt',
  'comb',
  'trigger',
  'guard',
  'apex',
  'cylinder',
];

function attachmentArtwork(key, classes = 'attach-symbol') {
  const index = ATTACHMENT_ART_SLOTS.indexOf(key);
  return illustratedArt('attachments', index < 0 || key === 'cylinder' ? 15 : index, classes);
}

function attachmentEdit(slot) {
  navigate('attachments', { params: slot === 'secondary' ? { slot: 'secondary' } : {} });
}

function renderGunsmith() {
  if (!el('attachmentHero')) return;
  const slot = picker.slot === 'secondary' ? 'secondary' : 'primary',
    w = weapon(slot),
    parts = storedParts(w),
    can = availableInMode(w, state.mode) && w.cls !== 'melee' && w.cls !== 'launcher';
  el('attachmentHero').innerHTML =
    '<div class="gunsmith-stage weapon-stage"><div class="slot-row"><span>' +
    html(slot === 'primary' ? text('PRIMÄRWAFFE', 'PRIMARY WEAPON') : text('SEKUNDÄRWAFFE', 'SECONDARY WEAPON')) +
    '</span><button data-pick="' +
    slot +
    '">' + text('Waffe ändern →', 'Change weapon →') + '</button></div><div class="gunsmith-gun">' +
    (w ? art(w, weaponSkin(build(), slot)) : '') +
    '</div><div class="gunsmith-name"><strong>' +
    html(weaponNames(w)[attachmentLanguage] || label('Waffe wählen')) +
    '</strong><span>' +
    html(label(CLASS[w?.cls])) +
    '</span></div></div>';
  renderWeaponSkins(el('attachmentHero'));
  el('gunsmithLanguage').innerHTML = languageButtons();
  el('attachmentCount').textContent =
    standardCount(parts) +
    ' / ' +
    attachmentLimit() +
    (parts.some((p) => p.slot === 'apex') ? ' + Apex' : '');
  el('attachmentRule').textContent =
    text('Freigegebene Aufsätze für diese Waffe in ', 'Attachments available for this weapon in ') + MODE[state.mode] +
    text('. Apex hat einen eigenen Aufsatzplatz.', '. Apex has a dedicated attachment slot.') + (apexConflictMessage(parts) ? ' ' + apexConflictMessage(parts) : '');
  const known = knownAttachmentIds(w);
  const apex = parts.find((part) => part.slot === 'apex'),
    locked = apexBlockedSlots(apex);
  const counts = new Map();
  for (const a of ATTACHMENTS) {
    if (known.has(a.id)) counts.set(a.slot, (counts.get(a.slot) || 0) + 1);
  }
  el('attachmentSlots').innerHTML = can || parts.length
    ? CAT.filter(([key]) => state.game === 'mw4' || key !== 'apex')
        .filter(([key]) => counts.has(key) || parts.some((p) => p.slot === key))
        .map(([key, de, en]) => {
          const part = parts.find((p) => p.slot === key),
            available = counts.get(key) || 0,
            lockedByApex = locked.includes(key);
          return (
            '<button type="button" class="attachment-tile ' +
            (part ? 'selected' : '') +
            (lockedByApex ? ' apex-locked' : '') +
            '" data-attach-slot="' +
            key +
            '"' + (lockedByApex && !part ? ' disabled' : '') + '>' +
            attachmentArtwork(key) +
            '<span><b>' +
            html(attachmentLanguage === 'en' ? en : de) +
            '</b><small>' +
            html(
              part
                ? attachmentName(part) + (part.custom ? text(' · eigene Angabe', ' · custom entry') : '') +
                  (lockedByApex ? text(' · mit Apex gesperrt', ' · locked by Apex') : attachmentUnavailable(w, part, known) ? text(' · gesperrt', ' · unavailable') : '')
                : lockedByApex ? text('Gesperrt durch ', 'Locked by ') + attachmentName(apex) : available + text(' passende Aufsätze', ' matching attachments'),
            ) +
            '</small></span><span class="attach-chevron">›</span></button>'
          );
        })
        .join('') || '<div class="empty">' + text('Für diese Waffe sind in diesem Modus keine Aufsätze freigegeben.', 'This weapon has no attachments available in this mode.') + '</div>'
    : '<div class="empty">' + (w && availableInMode(w, state.mode)
      ? text('Für diese Waffe gibt es keine Gunsmith-Aufsätze.', 'This weapon has no Gunsmith attachments.')
      : text('Wähle eine freigegebene Waffe für diesen Modus.', 'Choose a weapon available for this mode.')) + '</div>';
}

function languageButtons(title = 'Sprache für Aufsätze und Ausrüstung') {
  return (
    '<div class="attachment-language" role="group" aria-label="' + html(label(title)) + '"><button type="button" data-attachment-lang="de" aria-pressed="' +
    (attachmentLanguage === 'de') +
    '"><svg class="language-flag" viewBox="0 0 30 20" aria-hidden="true"><path fill="#111" d="M0 0h30v7H0z"/><path fill="#d92332" d="M0 7h30v6H0z"/><path fill="#ffce00" d="M0 13h30v7H0z"/></svg> DE</button><button data-attachment-lang="en" aria-pressed="' +
    (attachmentLanguage === 'en') +
    '"><svg class="language-flag" viewBox="0 0 30 20" aria-hidden="true"><path fill="#173c8c" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="5" d="m0 0 30 20M30 0 0 20"/><path stroke="#ce2436" stroke-width="2" d="m0 0 30 20M30 0 0 20"/><path stroke="#fff" stroke-width="7" d="M15 0v20M0 10h30"/><path stroke="#ce2436" stroke-width="4" d="M15 0v20M0 10h30"/></svg> EN</button></div>'
  );
}

function knownAttachmentIds(w, mode = state.mode) {
  if (!w || (mode && !availableInMode(w, mode))) return new Set();
  const assigned = [
    ...(w.catalogAssigned ? w.attachmentIds || [] : ATTACHMENT_KNOWN[w.id] || []),
    ...(w.customAttachments || []).map((a) => a.id),
  ];
  const distinct = distinctAttachmentIds(w.id, assigned);
  return mode ? new Set([...distinct].filter((id) => availableInMode(ATTACHMENT_BY[id], mode))) : distinct;
}

function attachmentUnavailable(w, part, allowed = knownAttachmentIds(w)) {
  if (!part.id || part.custom) return false;
  const id = currentAttachmentId(w.id, part.id, knownAttachmentIds(w, null));
  return !allowed.has(id);
}

function pickAttachment(key, query = '') {
  const w = weapon(picker.slot === 'secondary' ? 'secondary' : 'primary'),
    cat = CAT.find((c) => c[0] === key);
  if (!cat || !w) return;
  activeAttachSlot = key;
  modal(
    head(
      (attachmentLanguage === 'en' ? cat[2] : cat[1]) + ' · ' + weaponNames(w)[attachmentLanguage],
      text('Antippen genügt. Dein Aufsatz wird sofort übernommen.', 'Tap an attachment to equip it.'),
    ) +
      languageButtons() +
      '<label class="field-label">' + text('Aufsatz suchen', 'Search attachments') + '<input id="attachmentSearch" class="field" type="search" placeholder="' + text('Name, Freischaltwaffe oder Stufe', 'Name, unlock weapon or level') + '" autocomplete="off" value="' + html(query) + '"></label>' +
      '<p class="fine-print" id="attachmentInfo"></p>' +
      (availableInMode(w, state.mode) ? '<button class="custom-attachment-entry" id="addOwnAttachment">' + text('＋ Eigenen Aufsatz hinzufügen ', '＋ Add a custom attachment ') + '<span>' + text('Fehlt dein Aufsatz? Trage ihn hier ein.', 'Missing an attachment? Add it here.') + '</span></button>' : '') +
      '<div id="attachmentOptions" class="attachment-options"></div>' +
      '<div class="dialog-actions"><button class="ghost-btn" data-close>' + text('Zurück', 'Back') + '</button>' +
      (storedParts(w).some((p) => p.slot === key)
        ? '<button class="ghost-btn" id="removeSlot">' + text('Aufsatz entfernen', 'Remove attachment') + '</button>'
        : '') +
      '</div>' +
      '<p class="fine-print attachment-source"><a href="https://warzoneloadout.games/de/mw4/attachments" target="_blank" rel="noopener">' + text('Aufsatzkatalog ↗', 'Attachment catalogue ↗') + '</a> · <a href="https://ggranked.com/games/call-of-duty-modern-warfare-4/meta/weapons" target="_blank" rel="noopener">' + text('Waffenlisten ↗', 'Weapon listings ↗') + '</a></p>',
  );
  renderAttachmentOptions();
}

function renderAttachmentOptions() {
  const w = weapon(picker.slot === 'secondary' ? 'secondary' : 'primary'),
    known = knownAttachmentIds(w),
    q = (el('attachmentSearch')?.value || '').trim().toLocaleLowerCase(),
    selected = storedParts(w).find((p) => p.slot === activeAttachSlot);
  const parts = storedParts(w).filter((part) => part.slot !== activeAttachSlot);
  const options = ATTACHMENTS.filter((a) => {
    if (a.slot !== activeAttachSlot || !known.has(a.id)) return false;
    const { de, en } = attachmentNames(a);
    return [de, en, a.de, a.en, a.unlock, a.level].join(' ').toLocaleLowerCase().includes(q);
  });
  const selectedId = currentAttachmentId(w.id, selected?.id, known);
  const isSelected = (a) => selected?.custom !== true && (selectedId
    ? selectedId === a.id
    : selected && [a.name, a.en, a.de, ...Object.values(attachmentNames(a))].includes(selected.name));
  el('attachmentInfo').textContent = options.length + text(' freigegebene Aufsätze für ', ' available attachments for ') +
    weaponNames(w)[attachmentLanguage] + ' · ' + MODE[state.mode];
  el('attachmentOptions').innerHTML = options.length
    ? options
        .map((a) => {
          const blocked = apexBlockedSlots(a);
          const conflict = apexConflict([...parts, a]);
          return (
            '<button class="attachment-option ' +
            (isSelected(a) ? 'selected' : '') +
            (conflict ? ' apex-locked' : '') +
            '" type="button" aria-pressed="' + Boolean(isSelected(a)) + '" data-attachment-id="' +
            html(a.id) +
            '">' + attachmentArtwork(a.slot, 'attachment-option-art') + '<span><strong>' +
            html(attachmentNames(a)[attachmentLanguage]) +
            '</strong><small>' + text('Freischaltung: ', 'Unlock · ') +
            html(a.unlock) +
            text(' · Stufe ', ' · Level ') +
            html(a.level || '–') +
            (blocked.length ? '<br>' + text('Sperrt ', 'Blocks ') + html(categoryNames(blocked)) : '') +
            (conflict ? '<br>' + text('Entferne zuerst die inkompatiblen Aufsätze.', 'Remove incompatible attachments first.') : '') +
            '</small></span><span aria-hidden="true">' +
            (isSelected(a) ? '✓' : '+') +
            '</span></button>'
          );
        })
        .join('')
    : '<div class="empty">' + (q ? text('Keine freigegebenen Aufsätze für diese Suche.', 'No available attachments match this search.') : text('Für diese Kategorie ist in diesem Modus kein Aufsatz freigegeben.', 'No attachments in this category are available in this mode.')) + '</div>';
}

function saveCatalogAttachment(id) {
  const a = ATTACHMENT_BY[id];
  if (!a || a.slot !== activeAttachSlot) return;
  const w = weapon(picker.slot === 'secondary' ? 'secondary' : 'primary');
  if (!knownAttachmentIds(w).has(id)) return;
  saveSlot(a.en, a.id);
}

function planAttachmentChange(current, entry, limit = attachmentLimit()) {
  const parts = current.filter((part) => part.slot !== entry.slot);
  if (entry.slot !== 'apex' && standardCount(parts) >= limit) {
    return { reason: 'Alle ' + limit + ' Aufsatzplätze belegt. Entferne zuerst einen Aufsatz.' };
  }
  parts.push(entry);
  const conflict = apexConflictMessage(parts);
  return conflict ? { reason: conflict + ' Entferne zuerst die inkompatiblen Aufsätze.' } : { parts };
}

function saveSlot(value, id, custom = null) {
  const slot = picker.slot === 'secondary' ? 'secondary' : 'primary',
    w = weapon(slot),
    a = ATTACHMENT_BY[id],
    name = String(a?.en || value || '')
      .trim()
      .slice(0, 80);
  if (!name) {
    toast(text('Wähle einen Aufsatz aus der Liste', 'Choose an attachment from the list'));
    return;
  }
  if (!availableInMode(w, state.mode)) return;
  const { parts, reason } = planAttachmentChange(storedParts(w), {
    slot: activeAttachSlot,
    name,
    ...(a ? { id: a.id } : {}),
    ...(custom ? { custom: true, de: custom.de, en: custom.en } : {}),
  });
  if (reason) {
    toast(reason);
    return;
  }
  build().parts[w.id] = parts;
  save();
  closeModal();
  renderGunsmith();
  renderBuilder();
  toast(text('Aufsatz übernommen ✓', 'Attachment equipped ✓'));
}

function removeSlot() {
  const w = weapon(picker.slot === 'secondary' ? 'secondary' : 'primary');
  build().parts[w.id] = storedParts(w).filter((p) => p.slot !== activeAttachSlot);
  save();
  closeModal();
  renderGunsmith();
  renderBuilder();
}

function ownAttachmentForm() {
  const w = weapon(picker.slot === 'secondary' ? 'secondary' : 'primary'),
    cat = CAT.find((c) => c[0] === activeAttachSlot),
    part = storedParts(w).find((p) => p.slot === activeAttachSlot && p.custom);
  modal(
    head(label('Eigenen Aufsatz hinzufügen'), weaponNames(w)[attachmentLanguage] + ' · ' + (attachmentLanguage === 'en' ? cat[2] : cat[1])) +
      '<form id="ownAttachmentForm" class="form-grid"><label class="wide">' + text('Name · Deutsch', 'German name') + '<input class="field" name="de" maxlength="80" required value="' +
      html(part?.de || '') +
      '" placeholder="' + text('Name wie im Spiel', 'Name as shown in game') + '"></label><label class="wide">' + text('Name · Englisch (optional)', 'English name (optional)') + '<input class="field" name="en" maxlength="80" value="' +
      html(part?.en || '') +
      '" placeholder="Falls bekannt"></label><p class="wide own-part-note">Dieser Aufsatz gilt nur für dein Loadout. Er wird als eigene Angabe angezeigt. Prüfe die Verfügbarkeit und Kategorie im Spiel.</p><div class="dialog-actions wide"><button type="submit" class="primary-btn">Aufsatz übernehmen ✓</button><button type="button" class="ghost-btn" id="backOwnAttachment">Zurück</button></div></form>',
  );
}

function saveOwnAttachment(e) {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target)),
    de = String(data.de || '')
      .trim()
      .slice(0, 80),
    en =
      String(data.en || '')
        .trim()
        .slice(0, 80) || de;
  if (!de) return;
  saveSlot(en, null, { de, en });
}

let activeAttachSlot = 'optic';

document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.attachmentLang) {
    attachmentLanguage = button.dataset.attachmentLang;
    try { localStorage.setItem(ATTACHMENT_LANGUAGE_KEY, attachmentLanguage); } catch {}
    const openSearch = el('attachmentSearch');
    renderBuilder();
    renderGunsmith();
    renderCurrentDetail();
    if (openSearch) pickAttachment(activeAttachSlot, openSearch.value);
    return;
  }
  if (button.dataset.attachmentId) {
    saveCatalogAttachment(button.dataset.attachmentId);
    return;
  }
  if (button.dataset.attachSlot) {
    pickAttachment(button.dataset.attachSlot);
    return;
  }
  if (button.dataset.delPart !== undefined) {
    button.closest('.attach-row')?.remove();
    return;
  }
  if (button.dataset.slotChoice !== undefined) {
    saveSlot(button.dataset.slotChoice);
    return;
  }
  if (button.id === 'addPart') addPart();
  if (button.id === 'loadExample')
    renderPartRows(VERIFIED[el('partRows').dataset.weapon].map(([slot, name]) => ({ slot, name })));
  if (button.id === 'saveParts') saveParts();
  if (button.id === 'addOwnAttachment') ownAttachmentForm();
  if (button.id === 'backOwnAttachment') pickAttachment(activeAttachSlot);
  if (button.id === 'nextAttachments') attachmentEdit('primary');
  if (button.id === 'finishAttachments') navigate('builder');
  if (button.id === 'publishFromAttachments') publish();
  if (button.id === 'saveSlot') saveSlot();
  if (button.id === 'removeSlot') removeSlot();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'attachmentSearch') renderAttachmentOptions();
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'ownAttachmentForm') saveOwnAttachment(e);
});

export {
  apexConflictMessage,
  ATTACHMENT_ART_SLOTS,
  attachmentArtwork,
  attachmentEdit,
  attachmentLanguage,
  attachmentLimit,
  attachmentName,
  attachmentUnavailable,
  knownAttachmentIds,
  languageButtons,
  planAttachmentChange,
  renderGunsmith,
  standardCount,
};
