import { closeModal, el, head, html, modal } from './app.js';
import { art } from './katalog.js';
import { weaponNames } from './katalog-abgleich.js';
import { SKIN_GROUPS, skinDefinition } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';

export function chooseWeaponSkin(weapon, selected, apply) {
  let choice = selected;
  const activeGroup = SKIN_GROUPS.find(group => group.skins.some(skin => skin.id === choice));
  modal(
    head('Skin wählen', weaponNames(weapon).de) +
      '<div class="skin-preview weapon-stage" id="skinPreviewArt"></div>' +
      '<div class="skin-gallery-toolbar"><label>Kategorie <select id="weaponSkinGroup">' +
      SKIN_GROUPS.map(group =>
        '<option value="' + group.id + '"' + (group === activeGroup ? ' selected' : '') + '>' +
        html(group.name) + '</option>',
      ).join('') + '</select></label><button type="button" class="ghost-btn" id="resetWeaponSkin">Grunddesign</button>' +
      '<strong id="skinPreviewName" aria-live="polite"></strong></div>' +
      '<div id="weaponSkinOptions" class="skin-gallery" role="group" aria-label="Skins dieser Kategorie"></div>' +
      '<div class="dialog-actions skin-dialog-actions"><button id="applyWeaponSkin" type="button" class="primary-btn">Skin übernehmen</button></div>',
    'skin',
  );
  const category = el('weaponSkinGroup');
  const options = el('weaponSkinOptions');
  const preview = el('skinPreviewArt');
  const applyButton = el('applyWeaponSkin');
  const resetButton = el('resetWeaponSkin');
  el('modalBody').append(applyButton.parentElement);

  function previewChoice() {
    const skin = skinDefinition(choice);
    el('skinPreviewName').textContent = skin?.name || 'Grunddesign';
    resetButton.setAttribute('aria-pressed', String(!skin));
    preview.style.setProperty('--skin-tone', skin?.accent || '#62718c');
    preview.style.removeProperty('--foil-image');
    preview.dataset.skinFoil = skin?.id || '';
    preview.innerHTML = art(weapon, choice);
    renderWeaponSkins(preview);
    for (const button of options.querySelectorAll('[data-skin-option]')) {
      button.setAttribute('aria-pressed', String(button.dataset.skinOption === choice));
    }
  }

  function drawOptions() {
    const group = SKIN_GROUPS.find(group => group.id === category.value) || SKIN_GROUPS[0];
    options.innerHTML = group.skins.map(skin =>
      '<button type="button" class="skin-option" data-skin-option="' + skin.id + '" aria-label="' + html(skin.name) +
      '" aria-pressed="' + (skin.id === choice) + '" style="--skin-tone:' + skin.accent +
      '"><span class="skin-option-art weapon-stage" data-skin-foil="' + skin.id + '">' +
      art(weapon, skin.id) + '</span><span>' + html(skin.name) + '</span></button>',
    ).join('');
    renderWeaponSkins(options, true, 360);
  }

  options.addEventListener('click', event => {
    const button = event.target.closest('[data-skin-option]');
    if (!button || button.dataset.skinOption === choice) return;
    choice = button.dataset.skinOption;
    previewChoice();
  });
  category.addEventListener('change', drawOptions);
  resetButton.addEventListener('click', () => {
    if (!choice) return;
    choice = '';
    previewChoice();
  });
  applyButton.addEventListener('click', () => {
    closeModal();
    apply(choice);
  });
  previewChoice();
  drawOptions();
}
