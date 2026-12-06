import { API, apiPost, confirmedPrivacy, el, head, html, modal, closeModal, privacyConfirmation,
  privacyReceipt, publicationRules, refresh, reopenTermsAfterError, termsReceipt, toast, updateChangedPrivacy } from './app.js';
import { STUDIO_BUILDER_CHANNEL, STUDIO_BUILDER_PARAM } from './admin-baukasten-kontext.js';
import { appLanguage, label, text as t } from './app-sprache.js';
import { BY, art } from './katalog.js';
import { currentView } from './navigation.js';
import { profileImageData } from './profil-bilder.js';
import { weaponSkin } from './waffenskin-katalog.js';
import { renderWeaponSkins } from './waffenskin-renderer.js';
import { MODE_LABELS } from './eupdate-2-daten.js';

const KEY = 'eupdate_streamer_studio_session';
const PREFIX = '/api/update/studio';
const SOCIALS = { twitch: 'Twitch', youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' };
let token = '';
let dashboard;
let generation = 0;
let editor;
let draft;
try {
  const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
  if (/^studio\.[a-f0-9]{64}$/.test(saved?.token) && saved.expiresAt > Date.now()) token = saved.token;
} catch {}

const copy = {
  title: () => t('STREAMER-STUDIO.', 'CREATOR STUDIO.', 'ESTUDIO DE CREADORES.', 'СТУДИЯ СТРИМЕРА.'),
  new: () => t('Neues Loadout', 'New loadout', 'Nueva configuración', 'Новая сборка'),
  your: () => t('Deine Loadouts', 'Your loadouts', 'Tus configuraciones', 'Ваши сборки'),
  save: () => t('Änderungen speichern', 'Save changes', 'Guardar cambios', 'Сохранить изменения'),
  edit: () => t('Bearbeiten', 'Edit', 'Editar', 'Изменить'),
  settings: () => t('Spiel- und Controller-Setup', 'Game and controller setup', 'Configuración de juego y mando', 'Настройки игры и контроллера'),
  wait: () => t('Wird geladen …', 'Loading …', 'Cargando …', 'Загрузка …'),
  retry: () => t('Erneut versuchen', 'Try again', 'Volver a intentar', 'Повторить'),
  logout: () => t('Abmelden', 'Sign out', 'Cerrar sesión', 'Выйти'),
};

function saveSession(value) {
  token = value?.token || '';
  try {
    if (token) sessionStorage.setItem(KEY, JSON.stringify(value));
    else sessionStorage.removeItem(KEY);
  } catch {}
}

function errorText(error) {
  if (error.status === 401) return t('Melde dich erneut mit deinem Streamer-Code an.', 'Sign in again with your creator code.', 'Vuelve a iniciar sesión con tu código.', 'Войдите снова с кодом стримера.');
  if (error.status === 403 && !token) return t('Der Streamer-Code ist ungültig oder pausiert.', 'This creator code is invalid or paused.', 'El código no es válido o está pausado.', 'Код стримера недействителен или приостановлен.');
  if (error.code === 'studio_profile_paused') return t('Dieses Profil ist pausiert.', 'This profile is paused.', 'Este perfil está pausado.', 'Профиль приостановлен.');
  if (error.status === 409) return t('Der Stand wurde inzwischen geändert. Lade die Verwaltung neu.', 'This was changed elsewhere. Reload the studio.', 'Se modificó en otro lugar. Recarga el estudio.', 'Данные изменились. Обновите студию.');
  return appLanguage === 'de' && error.message || t('Die Aktion ist gerade nicht möglich.', 'The action is unavailable right now.', 'La acción no está disponible.', 'Действие сейчас недоступно.');
}

async function studioRequest(path = '', method = 'GET', payload) {
  const response = await fetch(API + PREFIX + path, { method, cache: 'no-store', credentials: 'omit', redirect: 'error',
    headers: { authorization: 'Bearer ' + token, ...(payload ? { 'content-type': 'application/json' } : {}) },
    ...(payload ? { body: JSON.stringify(payload) } : {}), signal: AbortSignal.timeout(24000) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = Object.assign(Error(result.error || ''), { status: response.status, code: result.code });
    if (error.status === 401) saveSession(null);
    reopenTermsAfterError(error);
    throw error;
  }
  return result;
}

function picture(img) {
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img || '') ? html(img) : '';
}

function login() {
  return `<section class="v2-panel tone-violet"><form id="studioLogin" class="v2-form">
    <h2>${t('Mit Streamer-Code anmelden', 'Sign in with a creator code', 'Entrar con tu código de creador', 'Войти с кодом стримера')}</h2>
    <label>${t('Persönlicher Streamer-Code', 'Your creator code', 'Tu código de creador', 'Личный код стримера')}
      <input type="password" name="code" required maxlength="35" autocomplete="off" autocapitalize="characters" spellcheck="false" class="field"></label>
    <button class="v2-action solid violet" type="submit">${t('Anmelden', 'Sign in', 'Entrar', 'Войти')} →</button><p role="alert" id="studioLoginError"></p></form></section>`;
}

function postCard(post) {
  const gun = BY[post.primary || post.secondary];
  const approved = post.status === 'approved';
  return `<article class="v2-tile tone-violet studio-post"><div class="studio-post-art">${art(gun, weaponSkin(post, post.primary ? 'primary' : 'secondary'))}</div>
    <div><small>${html(MODE_LABELS[post.mode] || post.mode)} · ${approved ?
      t('Veröffentlicht', 'Published', 'Publicada', 'Опубликовано') : t('In Prüfung', 'Under review', 'En revisión', 'На проверке')}</small>
    <h3>${html(post.title || gun?.name)}</h3></div>
    <div class="v2-actions">${approved ? `<a class="v2-action" data-view="detail" href="Loadout/?kind=creators&amp;id=${post.id}">${t('Ansehen', 'View', 'Ver', 'Открыть')}</a>` : ''}
    <button class="v2-action" data-studio-edit="${post.id}">${copy.edit()}</button>
    <button class="v2-action" data-studio-delete="${post.id}">${label('Löschen')}</button></div></article>`;
}

function studioView() {
  const data = dashboard;
  const profile = data.profile;
  const profileSlug = data.profileSlug || (profile?.active && profile.slug);
  const active = !profile || profile.active;
  const photo = picture(profile?.photo);
  return `<section class="v2-panel tone-violet studio-account">
    <div class="v2-creator-body">${photo ? `<img class="v2-creator-avatar" src="${photo}" alt="">` : ''}<h2>${html(data.name)}</h2></div>
    <div class="v2-actions"><button class="v2-action solid violet" id="studioNew">${copy.new()} ＋</button>
    <button class="v2-action" id="studioProfile"${active ? '' : ' disabled'}>${profile ? t('Profil bearbeiten', 'Edit profile', 'Editar perfil', 'Редактировать профиль') :
      t('Profil anlegen', 'Create profile', 'Crear perfil', 'Создать профиль')}</button>
    ${profileSlug ? `<a class="v2-action" data-view="streamer" href="Profil/?${new URLSearchParams({ slug: profileSlug })}">${t('Öffentliches Profil', 'Public profile', 'Perfil público', 'Публичный профиль')}</a>` : ''}
    <button class="v2-action" id="studioLogout">${copy.logout()}</button></div>
    ${active ? '' : `<p>${t('Dein öffentliches Profil ist pausiert.', 'Your public profile is paused.', 'Tu perfil público está pausado.', 'Ваш публичный профиль приостановлен.')}</p>`}</section>
    <h2 class="v2-section-title">${copy.your()}</h2>
    ${data.posts.length ? `<div class="v2-summary-grid">${data.posts.map(postCard).join('')}</div>` :
      `<section class="v2-panel tone-violet"><p>${t('Dein erstes Loadout kannst du direkt im Baukasten erstellen.', 'Create your first loadout in the builder.', 'Crea tu primera configuración en el editor.', 'Создайте первую сборку в конструкторе.')}</p></section>`}
    ${data.nextBefore ? `<button id="studioMore" class="v2-action">${t('Weitere Loadouts', 'More loadouts', 'Más configuraciones', 'Другие сборки')} ↓</button>` : ''}`;
}

function paint(content) {
  const root = document.querySelector('#view-studio.active .v2-content');
  if (!root) return;
  root.innerHTML = `<a class="v2-back" href="Streamer/" data-view="streamers">← ${t('Zurück', 'Back')}</a>
    <div class="v2-inner-hero tone-violet"><div><h1>${copy.title()}</h1>
    <p>${t('Dein Profil und deine veröffentlichten Loadouts.', 'Your profile and your published loadouts.', 'Tu perfil y tus configuraciones publicadas.', 'Ваш профиль и опубликованные сборки.')}</p></div><span class="v2-object object-headset" aria-hidden="true"></span></div>${content}`;
  renderWeaponSkins(root, true, 720);
}

export async function renderCreatorStudio() {
  const number = ++generation;
  if (!token) {
    dashboard = null;
    paint(login());
    return;
  }
  paint(`<div class="v2-panel tone-violet" role="status">${copy.wait()}</div>`);
  try {
    const data = await studioRequest();
    if (number !== generation || currentView() !== 'studio') return;
    dashboard = data;
    paint(studioView());
  } catch (error) {
    if (number !== generation || currentView() !== 'studio') return;
    if (!token) paint(login());
    else paint(`<section class="v2-panel tone-violet"><p role="alert">${html(errorText(error))}</p><button class="v2-action" id="studioRetry">${copy.retry()}</button></section>`);
  }
}

function checks() {
  return privacyConfirmation() + publicationRules() + `<label class="wide consent"><input type="checkbox" name="consent" required>
    <span>${t('Ich stimme der öffentlichen Anzeige meiner Angaben zu.', 'I consent to my details being displayed publicly.', 'Acepto que mis datos se muestren públicamente.', 'Я согласен на публичный показ моих данных.')}</span></label>`;
}

function profileEditor() {
  const profile = dashboard.profile || {};
  const filename = (field, title) => `<label>${title}<input type="file" name="${field}" accept="image/jpeg,image/png,image/webp" class="field"></label>
    ${profile[field] ? `<label class="wide consent"><input type="checkbox" name="remove_${field}">${t('Aktuelles Bild entfernen', 'Remove current image', 'Quitar imagen actual', 'Удалить текущее изображение')}</label>` : ''}`;
  modal(head(t('Streamerprofil bearbeiten', 'Edit streamer profile', 'Editar perfil de creador', 'Редактировать профиль стримера'), dashboard.name) +
    `<form id="studioProfileForm" class="form-grid"><label class="wide">${t('Beschreibung', 'Bio', 'Descripción', 'Описание')}
    <textarea name="bio" maxlength="520" class="field">${html(profile.bio)}</textarea></label>
    <label class="wide">${copy.settings()}<textarea name="settings" maxlength="650" class="field">${html(profile.settings)}</textarea></label>
    ${Object.entries(SOCIALS).map(([field, title]) => `<label>${title}<input class="field" type="url" name="${field}" maxlength="220" value="${html(profile.channels?.[field])}"></label>`).join('')}
    <fieldset class="wide studio-modes"><legend>${t('Spielmodi', 'Game modes', 'Modos de juego', 'Режимы игры')}</legend>
    ${Object.entries(MODE_LABELS).map(([id,title]) => `<label><input type="checkbox" name="mode" value="${id}"${profile.modes?.includes(id) ? ' checked' : ''}> ${title}</label>`).join('')}</fieldset>
    <label class="wide">${t('Creator-Kategorie', 'Creator category', 'Categoría del creador', 'Категория стримера')}<select name="flag" class="field">
      <option value="">—</option><option value="de"${profile.flag === 'de' ? ' selected' : ''}>Deutsch</option><option value="int"${profile.flag === 'int' ? ' selected' : ''}>International</option></select></label>
    ${filename('photo', t('Profilbild', 'Profile photo', 'Foto de perfil', 'Фото профиля'))}${filename('banner', 'Banner')}
    ${checks()}<p class="wide studio-form-error" role="alert"></p><button class="v2-action solid violet wide" type="submit">${copy.save()}</button></form>`);
}

function openEditor(post) {
  if (editor) return;
  const panel = document.createElement('dialog');
  panel.className = 'studio-builder-dialog';
  panel.setAttribute('aria-labelledby', 'studioBuilderTitle');
  const url = new URL('../Baukasten/', import.meta.url);
  url.searchParams.set(STUDIO_BUILDER_PARAM, '1');
  url.searchParams.set('lang', appLanguage);
  const title = post ? copy.edit() : copy.new();
  panel.innerHTML = `<header><h2 id="studioBuilderTitle">${title}</h2><form method="dialog"><button class="v2-action" aria-label="${label('Schließen')}">×</button></form></header>
    <iframe title="${html(title)}" src="${html(url.href)}" referrerpolicy="no-referrer"></iframe>`;
  editor = { panel, frame: panel.querySelector('iframe'), post };
  panel.addEventListener('close', () => {
    panel.remove();
    if (editor?.panel === panel) editor = null;
  }, { once: true });
  document.body.append(panel);
  panel.showModal();
}

function publishForm(editing) {
  modal(head(editing ? copy.edit() : copy.new(), dashboard.name) + `<form id="studioPublishForm" class="form-grid">
    <p class="wide">${t('Das Loadout wird deinem Streamerprofil zugeordnet.', 'This loadout will be linked to your creator profile.',
      'La configuración quedará vinculada a tu perfil.', 'Сборка будет связана с твоим профилем.')}</p>
    <label class="wide">${t('Loadout-Titel', 'Loadout title', 'Título', 'Название сборки')}<input class="field" name="title" maxlength="90" required value="${html(draft.payload.title)}"></label>
    <label class="wide">${t('Hinweis zum Setup', 'Setup notes', 'Notas sobre la configuración', 'Комментарий к сборке')}<textarea class="field" name="note" maxlength="180">${html(draft.post?.note)}</textarea></label>
    ${checks()}<p class="wide studio-form-error" role="alert"></p><button type="submit" class="v2-action solid violet wide">${editing ? copy.save() : label('Veröffentlichen')}</button></form>`);
}

window.addEventListener('message', event => {
  if (currentView() !== 'studio' || !editor || event.origin !== location.origin || event.source !== editor.frame.contentWindow ||
      event.data?.channel !== STUDIO_BUILDER_CHANNEL) return;
  if (event.data.type === 'ready') {
    if (editor.post) editor.frame.contentWindow.postMessage({ channel: STUDIO_BUILDER_CHANNEL, type: 'load', post: editor.post }, location.origin);
  } else if (event.data.type === 'prepare' && event.data.draft?.game === 'mw4') {
    draft = { post: editor.post, payload: event.data.draft, requestId: crypto.randomUUID() };
    editor.panel.close();
    publishForm(Boolean(draft.post));
  } else if (event.data.type === 'unavailable') {
    editor.panel.close();
    toast(errorText(Error()));
  }
});

async function saveProfile(form) {
  const profile = dashboard.profile;
  const fields = form.elements;
  const images = {};
  for (const field of ['photo', 'banner']) {
    if (fields[field].files[0]) images[field] = await profileImageData(fields[field].files[0], field === 'banner');
    else if (fields[`remove_${field}`]?.checked) images[field] = '';
  }
  await studioRequest('/profile', 'PUT', { ...images, ...termsReceipt(), ...privacyReceipt(form), revision: profile?.revision ?? null,
    bio: fields.bio.value, settings: fields.settings.value, flag: fields.flag.value, modes: new FormData(form).getAll('mode'),
    channels: Object.fromEntries(Object.keys(SOCIALS).map(key => [key, fields[key].value.trim()])) });
}

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['studioLogin', 'studioProfileForm', 'studioPublishForm'].includes(form.id)) return;
  event.preventDefault();
  const submit = form.querySelector('button[type=submit]');
  if (submit.disabled || (form.id !== 'studioLogin' && !confirmedPrivacy(form))) return;
  submit.disabled = true;
  const message = form.querySelector('[role=alert]');
  message.textContent = '';
  try {
    if (form.id === 'studioLogin') {
      const session = await apiPost(PREFIX + '/session', { code: form.elements.code.value.trim() });
      saveSession(session);
      await renderCreatorStudio();
      return;
    }
    if (form.id === 'studioProfileForm') await saveProfile(form);
    else {
      const id = draft.post?.id;
      await studioRequest(id ? `/posts/${id}` : '/posts', id ? 'PUT' : 'POST', {
        ...draft.payload, title: form.elements.title.value.trim(), customTitle: form.elements.title.value.trim(),
        note: form.elements.note.value.trim(), revision: draft.post?.revision, requestId: draft.requestId,
        ...termsReceipt(), ...privacyReceipt(form),
      });
      draft = null;
    }
    closeModal();
    refresh({ includeCatalog: false });
    if (currentView() === 'studio') await renderCreatorStudio();
    toast(t('Gespeichert ✓', 'Saved ✓', 'Guardado ✓', 'Сохранено ✓'));
  } catch (error) {
    if (form.id !== 'studioLogin') await updateChangedPrivacy(form, error);
    message.textContent = errorText(error);
    if (!token && form.id !== 'studioLogin') {
      closeModal();
      await renderCreatorStudio();
      const loginMessage = el('studioLoginError');
      if (loginMessage) loginMessage.textContent = errorText(error);
    }
  } finally { submit.disabled = false; }
});

document.addEventListener('click', async event => {
  if (currentView() !== 'studio') return;
  const button = event.target.closest('button');
  if (!button) return;
  const id = Number(button.dataset.studioEdit || button.dataset.studioDelete);
  const post = dashboard?.posts.find(row => row.id === id);
  if (button.id === 'studioRetry') await renderCreatorStudio();
  if (!dashboard || !token) return;
  if (button.id === 'studioNew') openEditor(null);
  if (button.id === 'studioProfile') profileEditor();
  if (button.dataset.studioEdit && post) openEditor(post);
  if (button.id === 'studioLogout' || button.id === 'studioMore' || button.dataset.studioDelete && post) {
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (button.id === 'studioLogout') {
        await studioRequest('/session', 'DELETE').catch(() => {});
        saveSession(null);
        draft = null;
        await renderCreatorStudio();
      } else if (button.id === 'studioMore') {
        const page = await studioRequest(`?before=${dashboard.nextBefore}`);
        dashboard.posts.push(...page.posts);
        dashboard.nextBefore = page.nextBefore;
        paint(studioView());
      } else if (confirm(t('Dieses Loadout dauerhaft löschen?', 'Permanently delete this loadout?', '¿Eliminar esta configuración definitivamente?', 'Удалить эту сборку навсегда?'))) {
        await studioRequest(`/posts/${id}`, 'DELETE');
        refresh({ includeCatalog: false });
        await renderCreatorStudio();
      }
    } catch (error) {
      toast(errorText(error));
      if (!token) await renderCreatorStudio();
    } finally { button.disabled = false; }
  }
});
