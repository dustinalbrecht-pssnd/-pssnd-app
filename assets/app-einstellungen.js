import { appLanguage, LANGUAGES, switchLanguage, text as t } from './app-sprache.js';
import { MODE_LABELS, preferredMode, storeMode } from './eupdate-2-daten.js';
import { modeTitle } from './bubble-elements.js';

const KEY = 'eupdate_display_preferences_v1';
const values = {
  textSize: ['standard', 'large'],
  contrast: ['high', 'standard'],
  motion: ['system', 'reduced'],
  theme: ['dark', 'light'],
};
const defaults = { textSize: 'standard', contrast: 'high', motion: 'system', theme: 'dark' };
let preferences = { ...defaults };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const [key, choices] of Object.entries(values)) {
    if (choices.includes(saved?.[key])) preferences[key] = saved[key];
  }
} catch {}

export function applyAppPreferences() {
  const root = document.documentElement;
  root.dataset.appText = preferences.textSize;
  root.dataset.appContrast = preferences.contrast;
  root.dataset.appMotion = preferences.motion;
  root.dataset.appTheme = preferences.theme;
}

export function reducedMotion() {
  return preferences.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const select = (values, selected) => Object.entries(values).map(([id, name]) =>
  `<option value="${id}"${id === selected ? ' selected' : ''}>${name}</option>`).join('');

export function renderAppPreferences() {
  const root = document.querySelector('#view-settings.active .v2-content');
  if (!root) return;
  const regular = t('Standard', 'Default', 'Predeterminado', 'По умолчанию');
  root.innerHTML = `<a class="v2-back" href="./" data-view="home">← ${t('Zurück', 'Back')}</a>
    <div class="v2-inner-hero tone-violet"><div><h1>${t('APP-EINSTELLUNGEN.', 'APP SETTINGS.', 'AJUSTES DE LA APP.', 'НАСТРОЙКИ ПРИЛОЖЕНИЯ.')}</h1>
    <p>${t('Sprache und Anzeige auf diesem Gerät einstellen.', 'Set language and display on this device.', 'Configura el idioma y la pantalla de este dispositivo.', 'Настройте язык и отображение на этом устройстве.')}</p></div></div>
    <section class="v2-panel tone-violet v2-form" id="appDisplayPreferences">
      <h2>${t('Barrierefreiheit', 'Accessibility', 'Accesibilidad', 'Доступность')}</h2>
      <label>${t('Sprache', 'Language', 'Idioma', 'Язык')}<select id="siteLanguage">${select(LANGUAGES, appLanguage)}</select></label>
      <label>${t('Darstellung', 'Appearance', 'Apariencia', 'Оформление')}<select name="theme">
        ${select({ dark: t('Dunkel', 'Dark', 'Oscura', 'Тёмное'), light: t('Hell', 'Light', 'Clara', 'Светлое') }, preferences.theme)}</select></label>
      <label>${t('Textgröße', 'Text size', 'Tamaño del texto', 'Размер текста')}<select name="textSize">
        ${select({ standard: regular, large: t('Größer', 'Larger', 'Más grande', 'Крупный') }, preferences.textSize)}</select></label>
      <label>${t('Kontrast', 'Contrast', 'Contraste', 'Контраст')}<select name="contrast">
        ${select({ standard: regular, high: t('Hoch', 'High', 'Alto', 'Высокий') }, preferences.contrast)}</select></label>
      <label>${t('Animationen', 'Animations', 'Animaciones', 'Анимация')}<select name="motion">
        ${select({ system: t('Geräteeinstellung', 'Follow device', 'Según el dispositivo', 'Как в системе'),
          reduced: t('Weniger Bewegung', 'Reduced motion', 'Reducir movimiento', 'Меньше движения') }, preferences.motion)}</select></label>
      <p class="v2-evidence-line" id="appPreferencesStatus" aria-live="polite"></p>
    </section>
    <section class="v2-panel tone-gold v2-form"><h2>${t('Spielmodus', 'Game mode')}</h2>
      <label>${t('Bevorzugter Spielmodus', 'Preferred game mode', 'Modo de juego preferido', 'Предпочитаемый режим')}
      <select id="appPreferredMode">${select(Object.fromEntries(Object.keys(MODE_LABELS).map(id => [id, modeTitle(id)])), preferredMode())}</select></label></section>
    <section class="v2-panel tone-violet"><h2>${t('Hilfe und Feedback', 'Help and feedback', 'Ayuda y comentarios', 'Помощь и отзывы')}</h2>
      <div class="v2-actions"><button type="button" class="v2-action" data-open-feedback>${t('Feedback senden', 'Send feedback')}</button>
      <button type="button" class="v2-action" data-app-guide>${t('Anleitung', 'App guide', 'Guía', 'Руководство')}</button>
      <button type="button" class="v2-action" data-v2-utility="install">${t('App installieren', 'Install app', 'Instalar app', 'Установить приложение')}</button>
      <button type="button" class="v2-action" data-open-private-loadouts>${t('Meine Loadouts', 'My loadouts')}</button>
      <button type="button" class="v2-action" data-open-my-posts>${t('Meine Beiträge', 'My posts', 'Mis publicaciones', 'Мои публикации')}</button>
      <button type="button" class="v2-action" data-open-data-erasure>${t('Meine Daten löschen', 'Delete my data', 'Eliminar mis datos', 'Удалить мои данные')}</button></div></section>`;
}

document.addEventListener('change', event => {
  const field = event.target;
  if (field.id === 'appPreferredMode') {
    storeMode(field.value);
    return;
  }
  if (!field.closest('#appDisplayPreferences')) return;
  if (field.id === 'siteLanguage') {
    switchLanguage(field.value);
    return;
  }
  if (!values[field.name]?.includes(field.value)) return;
  preferences = { ...preferences, [field.name]: field.value };
  applyAppPreferences();
  const status = document.getElementById('appPreferencesStatus');
  try {
    localStorage.setItem(KEY, JSON.stringify(preferences));
    status.textContent = t('Gespeichert.', 'Saved.', 'Guardado.', 'Сохранено.');
  } catch {
    status.textContent = t('Nur für diese Sitzung aktiv.', 'Active for this session.', 'Activo en esta sesión.', 'Действует в этом сеансе.');
  }
});
