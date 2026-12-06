import { label, locale, text } from './app-sprache.js';
import { build, closeModal, el, head, html, modal, save, state, toast } from './app.js';
import { GAME, MODE } from './katalog.js';
import { weaponNames } from './katalog-abgleich.js';
import { LOADOUT_TITLE_LENGTH, generatedLoadoutTitle, loadoutWeapons, ownLoadoutTitle } from './loadout-gestaltung.js';
import { navigate } from './navigation.js';
import { inBuilderFrame } from './admin-baukasten-kontext.js';
import { downloadSnapshot } from './bildexport.js';
import { forgetPrivateWeapon, useLoadoutForCheck } from './schnellcheck.js';

const STORAGE_PREFIX = 'eupdate_private_loadout_';
const ID = /^[\da-f-]{36}$/;
const BUILD_FIELDS = ['primary', 'secondary', 'parts', 'gear', 'setupType', 'dmzLoot', 'customTitle',
  'weaponSeasons', 'weaponProfiles', 'weaponSkins'];

function snapshot(draft) {
  return structuredClone(Object.fromEntries(BUILD_FIELDS.filter((field) => Object.hasOwn(draft, field))
    .map((field) => [field, draft[field]])));
}

function readLoadout(id) {
  if (!ID.test(id || '')) return null;
  const value = localStorage.getItem(STORAGE_PREFIX + id);
  if (!value) return null;
  try {
    const item = JSON.parse(value);
    return item?.id === id && Object.hasOwn(GAME, item.game) && Object.hasOwn(MODE, item.mode) &&
      item.draft && typeof item.draft === 'object' && !Array.isArray(item.draft) ? item : null;
  } catch (_) {
    return null;
  }
}

function listLoadouts() {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(STORAGE_PREFIX))
    .map((key) => readLoadout(key.slice(STORAGE_PREFIX.length)))
    .filter(Boolean)
    .sort((a, b) => b.updated - a.updated);
}

function titleFor(draft, mode) {
  return ownLoadoutTitle(draft) || generatedLoadoutTitle({ ...draft, mode });
}

function storeLoadout(game, mode, draft, previous = null) {
  const item = {
    id: previous?.id || crypto.randomUUID(),
    revision: crypto.randomUUID(),
    game, mode, draft,
    updated: Date.now(),
  };
  localStorage.setItem(STORAGE_PREFIX + item.id, JSON.stringify(item));
  return item;
}

export function storePrivateWeapon({ game, mode, draft }, reference) {
  const previous = reference && readLoadout(reference.id);
  return storeLoadout(game, mode, snapshot(draft), previous?.revision === reference?.revision ? previous : null);
}

export function renderPrivateLoadoutControls() {
  const open = el('openPrivateLoadouts');
  const button = el('savePrivateLoadout');
  const status = el('privateLoadoutStatus');
  if (!open || !button || !status) return;
  open.hidden = button.hidden = inBuilderFrame;
  if (inBuilderFrame) return;
  const draft = build();
  let existing;
  try { existing = readLoadout(draft.privateLoadoutId); } catch (_) {}
  button.textContent = existing ? text('Änderungen speichern', 'Save changes') : label('Privat speichern');
  status.hidden = !existing;
  status.textContent = existing ? `Du bearbeitest „${titleFor(existing.draft, existing.mode)}“` : '';
}

function savePrivateLoadout() {
  const draft = build();
  if (!loadoutWeapons(draft).length) {
    toast(text('Wähle zuerst eine Waffe.', 'Choose a weapon first.'));
    return;
  }
  const previous = readLoadout(draft.privateLoadoutId);
  const newer = previous && previous.revision !== draft.privateLoadoutRevision;
  const saved = storeLoadout(state.game, state.mode, snapshot(draft), newer ? null : previous);
  draft.privateLoadoutId = saved.id;
  draft.privateLoadoutRevision = saved.revision;
  save();
  renderPrivateLoadoutControls();
  toast(newer ? text('Wegen einer neueren Fassung wurden deine Änderungen als Kopie gespeichert.', 'Your changes were saved as a copy because this loadout has a newer version.') :
    previous ? 'Änderungen gespeichert' : 'Unter „Meine Loadouts“ gespeichert');
}

function openPrivateLoadouts() {
  const items = listLoadouts();
  const rows = items.map(({ id, game, mode, draft, updated }) => {
    const name = titleFor(draft, mode);
    const weapons = loadoutWeapons(draft).map(({ weapon }) => weaponNames(weapon).de).join(' / ');
    return `<article class="private-loadout-row">
      <div class="private-loadout-copy">
        <small>${html(GAME[game] + ' · ' + MODE[mode])}</small>
        <h3>${html(name)}</h3>
        ${ownLoadoutTitle(draft) && weapons ? `<p>${html(weapons)}</p>` : ''}
        <small>${html(new Date(updated).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }))}</small>
      </div>
      <div class="private-loadout-row-actions">
        <button type="button" class="primary-btn" data-private-edit="${id}">${label('Waffencheck')}</button>
        <button type="button" class="ghost-btn" data-private-export="${id}">${label('Bild speichern')}</button>
        <button type="button" class="ghost-btn" data-private-copy="${id}">${text('Duplizieren', 'Duplicate')}</button>
        <button type="button" class="ghost-btn private-loadout-delete" data-private-delete="${id}">${label('Löschen')}</button>
      </div>
    </article>`;
  }).join('');
  modal(head(label('Meine Loadouts'), text('Privat in diesem Browser gespeichert', 'Saved privately in this browser')) +
    (rows ? `<div class="private-loadout-list">${rows}</div>` : '<p class="empty">' + text('Du hast noch keine privaten Loadouts gespeichert.', 'You have no saved private loadouts yet.') + '</p>') +
    '<div class="dialog-actions"><button type="button" class="ghost-btn" data-private-new>' + text('Neues Loadout', 'New loadout') + '</button></div>');
}

function editPrivateLoadout(item = null) {
  closeModal();
  if (!item) return navigate('checker');
  const single = !(item.draft.primary && item.draft.secondary) || ['primary', 'secondary'].includes(item.draft.setupType);
  return useLoadoutForCheck({ ...item.draft, game: item.game, mode: item.mode },
    item.draft.setupType === 'secondary' ? item.draft.secondary : item.draft.primary, single ? { id: item.id, revision: item.revision } : undefined);
}

function duplicatePrivateLoadout(item) {
  const draft = snapshot(item.draft);
  draft.customTitle = titleFor(draft, item.mode).slice(0, LOADOUT_TITLE_LENGTH - ' (Kopie)'.length).trimEnd() + ' (Kopie)';
  storeLoadout(item.game, item.mode, draft);
  openPrivateLoadouts();
  toast(text('Kopie gespeichert', 'Copy saved'));
}

function confirmPrivateDelete(item) {
  modal(head(text('Loadout löschen?', 'Delete loadout?', '¿Eliminar configuración?', 'Удалить сборку?')) +
    `<p>${html(titleFor(item.draft, item.mode))}</p><p>${text('Das Loadout wird dauerhaft aus deinen gespeicherten Loadouts entfernt.',
      'This build will be permanently removed from your saved loadouts.', 'La configuración se eliminará de forma permanente.', 'Сборка будет удалена навсегда.')}</p>
    <div class="dialog-actions"><button type="button" class="ghost-btn" data-private-cancel-delete>${label('Abbrechen')}</button>
    <button type="button" class="ghost-btn private-loadout-delete" data-private-confirm-delete="${item.id}">${label('Löschen')}</button></div>`);
}

function deletePrivateLoadout(item) {
  localStorage.removeItem(STORAGE_PREFIX + item.id);
  forgetPrivateWeapon(item.id);
  for (const draft of Object.values(state.builds)) {
    if (draft?.privateLoadoutId !== item.id) continue;
    delete draft.privateLoadoutId;
    delete draft.privateLoadoutRevision;
  }
  save();
  renderPrivateLoadoutControls();
  openPrivateLoadouts();
  toast(text('Privates Loadout gelöscht', 'Private loadout deleted'));
}

document.addEventListener('click', async (event) => {
  if (inBuilderFrame) return;
  const button = event.target.closest('[data-open-private-loadouts], #savePrivateLoadout, [data-private-new], [data-private-edit], [data-private-export], [data-private-copy], [data-private-delete], [data-private-confirm-delete], [data-private-cancel-delete]');
  if (!button) return;
  try {
    if (button.hasAttribute('data-open-private-loadouts') || button.hasAttribute('data-private-cancel-delete')) openPrivateLoadouts();
    else if (button.id === 'savePrivateLoadout') savePrivateLoadout();
    else if (button.hasAttribute('data-private-new')) await editPrivateLoadout();
    else {
      const { privateEdit, privateExport, privateCopy, privateDelete, privateConfirmDelete } = button.dataset;
      const item = readLoadout(privateEdit || privateExport || privateCopy || privateDelete || privateConfirmDelete);
      if (!item) {
        openPrivateLoadouts();
        toast(text('Dieses Loadout ist nicht mehr gespeichert.', 'This loadout is no longer saved.'));
      } else if (button.dataset.privateEdit) await editPrivateLoadout(item);
      else if (button.dataset.privateExport) {
        closeModal();
        await downloadSnapshot({ ...item.draft, game: item.game, mode: item.mode, attachments: item.draft.parts });
      }
      else if (button.dataset.privateCopy) duplicatePrivateLoadout(item);
      else if (privateConfirmDelete) deletePrivateLoadout(item);
      else confirmPrivateDelete(item);
    }
  } catch (_) {
    toast(text('Der Browser-Speicher ist nicht verfügbar oder voll.', 'Browser storage is unavailable or full.'));
  }
});
