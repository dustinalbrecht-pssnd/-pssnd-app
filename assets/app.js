import { BY, GAME, MODE, WM, art, loadWeaponCatalog } from './katalog.js';
import { downloadRank, exportPng, image } from './bildexport.js';
import { importLoadout, payload, postLoadout, renderBuilder, validateDraft } from './bauen.js';
import { currentParam, currentView, navigate, startNavigation } from './navigation.js';
import { GEAR_NAMES, managedItems } from './ausruestung.js';
import { availableInMode } from './mw4-ausruestung.js';
import { activateRanking, renderFeed, setFeedStatus, updateCommunityConnection } from './ranking.js';
import { avatar, closeStreamerProfile } from './creator.js';
import { STREAMER_BIO_LIMIT, STREAMER_CHANNELS, streamerChannelUrl } from './streamer-kanaele.js';
import { renderCurrentDetail } from './loadout.js';
import { applyNewsConfig, checkLive, renderLive, tick } from './news.js';
import { attachmentLanguage, renderGunsmith } from './aufsaetze.js';
import { weaponNames } from './katalog-abgleich.js';
import { createAdCarousel } from './werbeslideshow.js';
import { countPageView } from './zugriffe.js';
import { clearVisitorVerification, needsVisitorVerification, visitorVerification } from './community-verification.js';
import { applyPageSeo, SEO_PAGES } from './seo.js';
import { ADMIN_AUTHOR, ADMIN_BUILDER_STORAGE_KEY, STUDIO_BUILDER_CHANNEL, inAdminBuilder, inBuilderFrame, inStudioBuilder, notifyAdminBuilder } from './admin-baukasten-kontext.js';
import { ownLoadoutTitle } from './loadout-gestaltung.js';
import { usesExpandedSkins, usesStudioSkins } from './waffenskin-katalog.js';
import { appLanguage, label, locale, mountAppLanguage, text } from './app-sprache.js';
import { activateExperience, mountExperience, refreshExperience } from './eupdate-2.js';
import { renderQuickCheck } from './schnellcheck.js';
import { applyAppPreferences, renderAppPreferences } from './app-einstellungen.js';
import { renderCreatorStudio } from './streamer-studio.js';

const API = 'https://eupdate-server.dustin-albrecht.workers.dev';
const COMMUNITY_REFRESH_MS = 60_000;
const DRAFT_STORAGE_KEY = inAdminBuilder ? ADMIN_BUILDER_STORAGE_KEY : 'eupdate_v14';
const OLDER_DRAFT_KEYS = inAdminBuilder ? [] : ['eupdate_v13', 'eupdate_v12'];

const LOGO = new URL('./bilder/logo.jpg', import.meta.url).href;

const html = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const el = (id) => document.getElementById(id);

const BO7_MODES = ['wz', 'mp', 'ranked', 'zm'],
  MW4_MODES = ['wz', 'mp', 'ranked', 'dmz'];

let weeklyWinnerIds = [],
  weeklyStreamerWinnerIds = null,
  weeklyPeriod = null;

let state = { game: 'mw4', mode: 'wz', builds: {}, liked: false },
  feed = [],
  creators = [],
  tipMode = 'wz',
  crop = null,
  toastTimer;
const picker = { slot: '', category: 'all' };

try {
  const s = JSON.parse(
    (inStudioBuilder ? null : [DRAFT_STORAGE_KEY, ...OLDER_DRAFT_KEYS].map(key => localStorage.getItem(key)).find(Boolean)) || 'null',
  );
  if (s && s.builds && typeof s.builds === 'object') {
    state = { ...state, ...s };
    if (!GAME[state.game]) state.game = 'mw4';
  }
} catch (_) {}
if (inAdminBuilder) state.publisherType = 'player';
if (inStudioBuilder) state.publisherType = 'streamer';

function save() {
  if (inStudioBuilder) return;
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    toast(text('Speichern auf diesem Gerät nicht möglich', 'Could not save on this device'));
  }
}

function toast(s) {
  el('toast').textContent = s;
  el('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el('toast').classList.remove('show'), 3200);
}

function currentKey() {
  return state.game + '-' + state.mode;
}

function candidates(slot, game = state.game) {
  const items = WM.filter(
    (w) => w.game === game && availableInMode(w, state.mode),
  );
  return items.filter((w) =>
    slot === 'primary' ? !['pistol', 'launcher', 'melee', 'special'].includes(w.cls) : true,
  );
}

function initial() {
  const list = candidates('primary'),
    secondaryList = candidates('secondary'),
    secondary = secondaryList.find((w) => w.cls === 'pistol') ||
      secondaryList.find((w) => w.id !== list[0]?.id) || list[0];
  return { primary: list[0]?.id || '', secondary: secondary?.id || '', parts: {}, gear: {} };
}

function build() {
  const key = currentKey();
  if (!state.builds[key]) state.builds[key] = initial();
  return state.builds[key];
}

function setupSlots(type) {
  return type === 'primary' || type === 'secondary' ? [type] : ['primary', 'secondary'];
}

function weapon(slot) {
  return BY[build()[slot]] || null;
}

function pieces(slot) {
  return build().parts?.[weapon(slot)?.id] || [];
}

function storedParts(w) {
  return build().parts?.[w?.id] || [];
}

function modal(content, mode = '') {
  if (mode !== 'comments') commentsContext = null;
  if (el('modal').hidden) previousModalFocus = document.activeElement;
  const dialog = el('modal').querySelector('.dialog'),
    standard = !['weapons', 'comments', 'feedback'].includes(mode);
  dialog.classList.toggle('weapon-picker', mode === 'weapons');
  dialog.classList.toggle('comments-dialog', mode === 'comments');
  dialog.classList.toggle('feedback-dialog', mode === 'feedback');
  dialog.classList.toggle('standard-dialog', standard);
  dialog.classList.toggle('equipment-picker', mode === 'equipment');
  dialog.classList.toggle('skin-dialog', mode === 'skin');
  const body = el('modalBody');
  body.innerHTML = content;
  if (standard) {
    const heading = body.querySelector(':scope > .dialog-head');
    if (heading) {
      const scroll = document.createElement('div');
      scroll.className = 'dialog-scroll';
      while (heading.nextSibling) scroll.append(heading.nextSibling);
      body.append(scroll);
    }
  }
  dialog.setAttribute('aria-label', body.querySelector('h2')?.textContent || label('Auswahl'));
  el('modal').hidden = false;
  document.body.style.overflow = 'hidden';
  dialog.scrollTop = 0;
  body.querySelector('.close')?.focus({ preventScroll: true });
}

function closeModal() {
  commentsContext = null;
  el('modal').hidden = true;
  document.body.style.overflow = el('termsGate') && !el('termsGate').hidden ? 'hidden' : '';
  if (previousModalFocus?.isConnected) previousModalFocus.focus({ preventScroll: true });
  previousModalFocus = null;
}

function head(title, sub = '') {
  return (
    '<div class="dialog-head"><div><h2>' +
    html(title) +
    '</h2><p>' +
    html(sub) +
    '</p></div><button class="close" data-close aria-label="' + label('Schließen') + '">×</button></div>'
  );
}

const STARTERS = [];

function card(x, starter = false) {
  const w = BY[x.primary] || WM[0],
    s = BY[x.secondary];
  return (
    '<article class="loadout-card"><div class="card-top"><span class="chip">' +
    html(GAME[x.game] || 'COD') +
    ' · ' +
    html(MODE[x.mode] || '') +
    '</span><span class="heart-count">' +
    (starter ? 'VORLAGE' : '♥ ' + Number(x.likes || 0)) +
    '</span></div><div class="card-art weapon-stage">' +
    art(w) +
    '</div><h3>' +
    html(x.title) +
    '</h3><div class="card-sub">' +
    html(weaponNames(w)[attachmentLanguage]) +
    ' + ' +
    html(weaponNames(s)[attachmentLanguage] || x.secondaryText || '—') +
    '</div><p>' +
    html(x.description || x.note || 'Von ' + x.name) +
    '</p><div class="card-actions"><button data-' +
    (starter ? 'starter' : 'copy') +
    '="' +
    html(starter ? STARTERS.indexOf(x) : x.id) +
    '">Übernehmen ↗</button>' +
    (starter ? '' : '<button data-like="' + x.id + '">♡ Liken</button>') +
    '</div></article>'
  );
}

async function anonId() {
  let id = '';
  try {
    id = localStorage.getItem('eupdate_v12_visitor') || '';
    if (!/^[a-f0-9]{32}$/.test(id)) {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      id = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('eupdate_v12_visitor', id);
    }
  } catch (_) {
    throw Error('Lokale Speicherung wird benötigt');
  }
  return id;
}

async function apiPost(path, payload, { keepalive = false, onSend } = {}) {
  if ((payload?.setupType === 'primary' || payload?.setupType === 'secondary') &&
      siteConfig.supportsSingleWeaponSetups !== true) {
    throw Error('Für die Veröffentlichung von Einzelwaffen braucht der Worker das Setup-Update. Dein Entwurf ist gespeichert.');
  }
  if (payload?.weaponSeasons && siteConfig.supportsWeaponSeasons !== true) {
    throw Error('Der Community-Server speichert noch keine Waffen-Seasons. Dein Entwurf bleibt gespeichert.');
  }
  if (payload?.weaponProfiles && siteConfig.supportsWeaponProfiles !== true) {
    throw Error('Der Community-Server braucht das Update für Einsatzdistanz und Waffenhinweise. Dein Entwurf ist gespeichert.');
  }
  if ((payload?.customTitle || payload?.weaponSkins) && siteConfig.supportsLoadoutDesigns !== true) {
    await loadSiteConfig();
    if (siteConfig.supportsLoadoutDesigns !== true) {
      throw Error('Titel und Skins brauchen das Worker-Update 16.24.0. Dein Entwurf ist gespeichert.');
    }
  }
  if (usesExpandedSkins(payload?.weaponSkins) && siteConfig.supportsExpandedWeaponSkins !== true) {
    await loadSiteConfig();
    if (siteConfig.supportsExpandedWeaponSkins !== true) {
      throw Error('Dieser Skin braucht das Worker-Update 16.25.0. Dein Entwurf ist gespeichert.');
    }
  }
  if (usesStudioSkins(payload?.weaponSkins) && siteConfig.supportsPremiumWeaponSkins !== true) {
    await loadSiteConfig();
    if (siteConfig.supportsPremiumWeaponSkins !== true) {
      throw Error(text('Studio-Skins brauchen den eUpdate-Worker ab Version 20.1.0. Dein Entwurf ist gespeichert.',
        'Studio skins require eUpdate Worker 20.1.0 or later. Your draft is saved.'));
    }
  }
  const isReport = path === '/api/reports' || /^\/api\/reports\/\d+\/status$/.test(path);
  const id = isReport ? '' : await anonId();
  const verify = id && siteConfig.visitorVerification === true && needsVisitorVerification(path, payload);
  const headers = { 'content-type': 'application/json', ...(id ? { 'x-eupdate-visitor': id } : {}) };
  if (verify) headers['x-eupdate-session'] = await visitorVerification(API, id, siteConfig.turnstileSiteKey);
  const send = () => {
    onSend?.();
    return fetch(API + path, {
      method: 'POST', credentials: 'omit', redirect: 'error', headers, keepalive,
      body: JSON.stringify({ ...termsReceipt(), ...(payload || {}) }),
    });
  };
  let r = await send();
  if (verify && r.status === 428 && (await r.clone().json().catch(() => ({}))).code === 'visitor_verification') {
    clearVisitorVerification();
    headers['x-eupdate-session'] = await visitorVerification(API, id, siteConfig.turnstileSiteKey);
    r = await send();
  }
  let data = {};
  try {
    data = await r.json();
  } catch (_) {}
  if (!r.ok) {
    const err = Object.assign(Error(data.error || 'Server nicht erreichbar'), { status: r.status });
    reopenTermsAfterError(err);
    throw err;
  }
  return data;
}

function clearCrop() {
  if (crop?.url) URL.revokeObjectURL(crop.url);
  crop = null;
}

function creatorForm() {
  if (API && siteConfig.communityReady !== true) {
    communityBlocked();
    return;
  }
  const publishesDirectly = siteConfig.supportsDirectLoadoutPublishing === true;
  const profiles = siteConfig.supportsStreamerProfiles === true;
  const channelFields = STREAMER_CHANNELS.filter(channel => profiles || channel.key !== 'tiktok').map(channel =>
    `<label>${channel.label} · optional<input id="creator${channel.key[0].toUpperCase() + channel.key.slice(1)}" name="${channel.key}"
      class="field" type="url" maxlength="220" placeholder="${channel.placeholder}"></label>`).join('');
  const profileBio = profiles ? `<label class="wide">${text('Kurzbeschreibung fürs Streamerprofil · optional', 'Streamer bio (optional)')}
    <textarea id="creatorProfileBio" name="profileBio" class="field" maxlength="${STREAMER_BIO_LIMIT}" placeholder="${text('Was streamst du?', 'What do you stream?')}"></textarea></label>` : '';
  const publishLabel = publishesDirectly
    ? text('Streamer-Loadout veröffentlichen', 'Publish streamer loadout')
    : text('Streamer-Loadout speichern', 'Save streamer loadout');
  clearCrop();
  modal(
    head(text('Streamer-Loadout zeigen', 'Share your streamer loadout'), ownLoadoutTitle(build()) || text('Dein gebautes Loadout · Foto und Links sind optional', 'Your loadout · Photo and channel links are optional')) +
      '<form id="creatorForm" class="form-grid"><label class="wide">' + text('Dein Freigabecode', 'Your invite code') + '<input id="creatorCode" class="field" type="password" required maxlength="64" autocomplete="off" placeholder="' + text('Code von eUpdate', 'Code from eUpdate') + '" spellcheck="false"><small>' + text('Dein Code ordnet den Beitrag deinem Streamer-Namen zu.', 'The code links this post to your streamer profile.') + '</small></label><label>Name<input id="creatorName" class="field" maxlength="40" required placeholder="' + text('Dein Creator-Name', 'Your creator name') + '"></label><label>' + text('Kanalname', 'Channel handle') + '<input id="creatorHandle" class="field" maxlength="45" placeholder="' + text('@deinname', '@yourhandle') + '"></label><label class="wide">' + text('Kurz zum Loadout', 'About this loadout') + '<textarea id="creatorNote" class="field" maxlength="180" placeholder="' + text('Warum nutzt du es?', 'Why do you use it?') + '"></textarea></label>' + profileBio + channelFields + '<label class="wide">' + text('Dein Foto (bis 10 MB)', 'Your photo (up to 10 MB)') + '<input class="field" id="creatorPhoto" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="wide" id="cropArea" hidden><div class="crop-box" id="cropBox"><img id="cropImage" alt="' + text('Fotoausschnitt', 'Photo crop') + '"></div><div class="crop-controls"><span>−</span><input type="range" id="cropZoom" min="1" max="3" step=".02" value="1" aria-label="' + text('Foto zoomen', 'Zoom photo') + '"><span>＋</span></div><p class="fine-print">' + text('Bild mit dem Finger verschieben und mit dem Regler zoomen.', 'Drag the photo to reposition it and use the slider to zoom.') + '</p></div>' +
      privacyConfirmation() +
      publicationRules() +
      '<label class="wide consent"><input type="checkbox" name="consent" required><span>' + text('Ich darf diese Inhalte verwenden und willige in die öffentliche Veröffentlichung meines Namens, Loadouts, optionalen Fotos, meiner Kurzbeschreibung und Kanal-Links ein. Widerruf und Löschung sind jederzeit über „Meine Beiträge“ oder den Betreiberkontakt möglich.', 'I have the rights to these materials and consent to the public display of my name, loadout, optional photo, short bio and channel links. I can withdraw consent or delete my post at any time through My posts or by contacting the operator.') + '</span></label><div class="dialog-actions wide"><button type="submit" class="primary-btn">' +
      publishLabel +
      ' ↗</button><button type="button" class="ghost-btn" data-close>' + text('Zurück', 'Back') + '</button></div></form><p class="fine-print">' +
      (API
        ? publishesDirectly
          ? text('Dein Beitrag erscheint nach erfolgreicher Besucherprüfung direkt im Ranking.', 'Your post appears in the ranking after visitor verification.')
          : text('Dein Beitrag wird nach Prüfung öffentlich sichtbar.', 'Your post will be public after review.')
        : text('Zum Veröffentlichen als Streamer muss der Community-Server verbunden sein. Dort wird dein persönlicher Code geprüft.', 'Connect to the community server to publish as a streamer. The server checks your personal code.')) +
      '</p>',
  );
}

function cropStyle() {
  if (!crop) return;
  const box = el('cropBox'),
    img = el('cropImage');
  if (!box || !img) return;
  const n = 220,
    scale = Math.max(n / crop.width, n / crop.height) * crop.zoom,
    w = crop.width * scale,
    h = crop.height * scale;
  crop.x = Math.max(n - w, Math.min(0, crop.x));
  crop.y = Math.max(n - h, Math.min(0, crop.y));
  img.style.width = w + 'px';
  img.style.height = h + 'px';
  img.style.left = crop.x + 'px';
  img.style.top = crop.y + 'px';
}

async function loadCrop(file) {
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    toast('Bitte JPG, PNG oder WebP bis 10 MB wählen');
    return;
  }
  const src = URL.createObjectURL(file),
    im = await image(src);
  if (!im) {
    URL.revokeObjectURL(src);
    toast('Bild nicht lesbar');
    return;
  }
  if (crop?.url) URL.revokeObjectURL(crop.url);
  crop = { url: src, width: im.naturalWidth, height: im.naturalHeight, zoom: 1, x: 0, y: 0 };
  el('cropArea').hidden = false;
  el('cropImage').src = src;
  const scale = Math.max(220 / im.naturalWidth, 220 / im.naturalHeight);
  crop.x = (220 - im.naturalWidth * scale) / 2;
  crop.y = (220 - im.naturalHeight * scale) / 2;
  cropStyle();
}

async function croppedPhoto() {
  if (!crop) return '';
  const im = await image(crop.url);
  if (!im) return '';
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;
  const ctx = canvas.getContext('2d'),
    scale = Math.max(220 / crop.width, 220 / crop.height) * crop.zoom;
  ctx.drawImage(im, -crop.x / scale, -crop.y / scale, 220 / scale, 220 / scale, 0, 0, 320, 320);
  return canvas.toDataURL('image/jpeg', 0.72);
}

async function submitCreator(e) {
  e.preventDefault();
  if (!confirmedPrivacy(e.target)) return;
  if (!validateDraft()) return;
  if (!API) {
    toast('Streamer-Veröffentlichung benötigt den verbundenen Community-Server.');
    return;
  }
  if (API && siteConfig.communityReady !== true) {
    toast('Die Community ist noch geschlossen.');
    return;
  }
  const fields = new FormData(e.target);
  const links = {};
  for (const channel of STREAMER_CHANNELS) {
    const value = fields.get(channel.key)?.trim();
    if (!value) continue;
    const url = streamerChannelUrl(channel, value);
    if (!url) return toast('Bitte einen gültigen HTTPS-Link für ' + channel.label + ' eintragen.');
    links[channel.key] = url;
  }
  const profileBio = fields.get('profileBio')?.trim();
  const btn = e.target.querySelector('button[type=submit]');
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    const photo = await croppedPhoto(),
      item = {
        ...payload(),
        id: Date.now(),
        created: new Date().toISOString(),
        likes: 0,
        name: el('creatorName').value.trim().slice(0, 40),
        handle: el('creatorHandle').value.trim().slice(0, 45),
        note: el('creatorNote').value.trim().slice(0, 180),
        photo,
        ...(profileBio ? { profileBio } : {}),
        ...links,
      };
    const submission = await apiPost('/api/creators', {
      ...item,
      creatorCode: el('creatorCode').value.trim(),
      ...privacyReceipt(e.target),
    });
    finishLoadoutSubmission('creators', submission);
  } catch (err) {
    await updateChangedPrivacy(e.target, err);
    btn.disabled = false;
    toast(err.message);
  }
}

async function likeApp() {
  if (likeBusy.has('support')) return;
  const confirmed = await toggleLike('support', API ? '/api/support/like' : null, supportVote(), updateSupportHeart);
  if (confirmed) {
    state.liked = confirmed.liked;
    supportLikes = confirmed.likes;
    save();
    toast(confirmed.liked ? text('Danke für dein App-Like ♥', 'Thanks for liking eUpdate ♥', 'Gracias por tu Me gusta ♥', 'Спасибо за лайк ♥') :
      text('App-Like entfernt', 'App like removed', 'Me gusta retirado', 'Лайк убран'));
  }
  updateSupportHeart();
}

const TIPS = {
  mp: [
    [
      'Vor dem Match',
      'Teste dein MW4-Loadout auf dem Schießstand: Rückstoß, Zieltempo und Sicht mit genau diesen Aufsätzen.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-open-beta-everything-you-need-to-know',
    ],
    [
      'Gunny als Start',
      'Für kurz, ausgewogen oder lang eine Empfehlung im Spiel erzeugen, dann nur die schwache Stelle ändern.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-next-highlights-multiplayer-gameplay-systems',
    ],
    [
      'Apex zählt extra',
      'Bei MW4 belegt ein Apex-Aufsatz keinen normalen Gunsmith-Slot. Erst prüfen, ob deine Waffe ihn unterstützt.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-open-beta-everything-you-need-to-know',
    ],
  ],
  wz: [
    [
      'Legacy beachten',
      'Ältere Waffen können in Warzone verfügbar bleiben. Prüfe die aktuellen Regeln im Spiel.',
      'https://www.callofduty.com/blog/2026/09/call-of-duty-modern-warfare-4-warzone-season-1-operator-toggle',
    ],
    [
      'Rolle bestimmen',
      'In Warzone zuerst Distanz und Spielstil wählen; für die zweite Waffe die fehlende Distanz abdecken.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-open-beta-everything-you-need-to-know',
    ],
    [
      'Visier testen',
      'MW4 verändert die Sichtfeld-Darstellung. Teste FOV und Zielgröße im Spiel, bevor du einen „Pro-Wert“ übernimmst.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-next-highlights-multiplayer-gameplay-systems',
    ],
  ],
  ranked: [
    [
      'Regeln zuerst',
      'Erlaubte Waffen und Aufsätze können von normalen Multiplayer-Loadouts abweichen. Prüfe die aktuelle Ranked-Regelliste im Spiel.',
      'https://www.callofduty.com/patchnotes',
    ],
    [
      'Konstanz',
      'Halte Empfindlichkeit und FOV über mehrere Matches konstant und ändere pro Test nur eine Sache.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-open-beta-everything-you-need-to-know',
    ],
    [
      'Sichtbarkeit',
      'Stelle klare Zielerkennung über Effekte. MW4 hat überarbeitete Waffen- und Zielfeldausrichtung.',
      'https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-next-highlights-multiplayer-gameplay-systems',
    ],
  ],
  zm: [
    [
      'Rundenplan',
      'Wähle Startwaffe, Feldaufrüstung und einen sicheren Weg zur ersten Extra-Cola; die Cola ist ein Kaufplan, kein Start-Slot.',
      'https://www.callofduty.com/blog/2024/10/call-of-duty-black-ops-6-launch-comms-zombies-mode-prep-intel',
    ],
    [
      'Überleben',
      'Teste Kontrolle und Nachladezeit in frühen Runden, bevor du die Waffe nur nach Schaden auswählst.',
      'https://www.callofduty.com/blog/2024/10/call-of-duty-black-ops-6-launch-comms-zombies-mode-prep-intel',
    ],
  ],
  dmz: [
    [
      'Früher loslegen',
      'Digitale Vorbesteller können ab 20. Oktober in DMZ starten.',
      'https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-dmz-how-to-play-forward-operating-base-guide',
    ],
    [
      '5 im Gunsmith, bis zu 8 im Loot',
      'Gunsmith-Waffen haben fünf reguläre Slots. Gefundene Waffen können bis zu acht haben. Wähle beim Bauen die passende Herkunft.',
      'https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-dmz-how-to-play-forward-operating-base-guide',
    ],
    [
      'Waffen freischalten',
      'Finde das Waffenhandbuch und bringe es aus dem Einsatz mit. Danach kannst du die Grundwaffe im Gunsmith kaufen.',
      'https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-dmz-how-to-play-forward-operating-base-guide',
    ],
  ],
};

const LOCAL_KEY = 'eupdate_v14_posts';

const LIKE_KEY = 'eupdate_v14_loadout_likes';

const STREAMER_KEY = 'eupdate_v16_streamers';

const STREAMER_LIKES_KEY = 'eupdate_v16_streamer_likes';

let localStreamers = [],
  streamerLikes = {};

try {
  const v = JSON.parse(localStorage.getItem(STREAMER_KEY) || '[]');
  if (Array.isArray(v)) localStreamers = v.filter((x) => x && BY[x.primary] && GAME[x.game]).slice(0, 25);
} catch (_) {}

try {
  streamerLikes = JSON.parse(localStorage.getItem(STREAMER_LIKES_KEY) || '{}') || {};
} catch (_) {}

GEAR_NAMES.wildcard = 'Wildcard';

const SUGGESTED = {
  optic: ['Rotpunktvisier', 'Reflexvisier', 'Vergrößertes Visier'],
  muzzle: ['Schalldämpfer', 'Kompensator', 'Mündungsbremse'],
  barrel: ['Langer Lauf', 'Kurzer Lauf', 'Verstärkter Lauf'],
  underbarrel: ['Vertikaler Griff', 'Winkelgriff', 'Vordergriff'],
  magazine: ['Erweitertes Magazin', 'Schnellmagazin'],
  grip: ['Rückstoßgriff', 'Sprintgriff'],
  stock: ['Stabiler Schaft', 'Leichter Schaft'],
  laser: ['Ziel-Laser', 'Hüftfeuer-Laser'],
  ammo: ['Spezialmunition', 'Schnelle Munition'],
  mod: ['Schnellfeuer-Mod', 'Präzisions-Mod'],
  comb: ['Wangenauflage'],
};

let localPosts = [],
  likedIds = {};
let communityLoaded = false;

try {
  const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
  if (Array.isArray(v))
    localPosts = v.filter((x) => x && BY[x.primary] && GAME[x.game] && MODE[x.mode]).slice(0, 100);
} catch (_) {}

try {
  const v = JSON.parse(localStorage.getItem(LIKE_KEY) || '{}');
  if (v && typeof v === 'object') likedIds = v;
} catch (_) {}

const DEMOS = [];

function storeCommunity() {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(localPosts));
    localStorage.setItem(LIKE_KEY, JSON.stringify(likedIds));
  } catch (_) {
    toast('Gerätespeicher voll. Ältere lokale Beiträge löschen, um weiter zu speichern.');
  }
}

let communityRequest = 0,
  communityLoading = false,
  communityResponse = '',
  communityCatalogRevision = 0,
  communityVoteRevision = 0;

async function refresh({ background = false, includeCatalog = true } = {}) {
  if (!API) {
    creators = localStreamers;
    feed = localPosts
      .filter((x) => !x.demo)
      .map((x) => ({ ...x, likes: Number(x.likes || 0) + (likedIds[x.id] ? 1 : 0) }));
    setFeedStatus('Deine Beiträge auf diesem Gerät · öffentliche Rangliste nach Serververbindung');
    updateCommunityConnection('setup');
    renderFeed();
    communityLoaded = true;
    renderCurrentDetail();
    return;
  }
  if (background && communityLoading) return;
  const request = ++communityRequest;
  const voteRevision = communityVoteRevision;
  communityLoading = true;
  let redrawDetail = !background;
  if (!background) setFeedStatus(text('Lade Community-Loadouts …', 'Loading community loadouts …'));
  try {
    const view = currentView();
    const needsCatalog = includeCatalog && ['detail', 'checker', 'builder', 'attachments', 'home', 'meta', 'comeback', 'streamers', 'streamer', 'studio'].includes(view);
    const [r, catalogRevision] = await Promise.all([
      fetch(API + '/api/sets', { cache: 'no-store', headers: existingVisitorHeaders() }),
      needsCatalog ? loadWeaponCatalog().catch(() => communityCatalogRevision) : communityCatalogRevision,
    ]);
    if (!r.ok) throw Error();
    const response = await r.text();
    if (request !== communityRequest) return;
    const staleVotes = voteRevision !== communityVoteRevision;
    if (!background || staleVotes || catalogRevision !== communityCatalogRevision || response !== communityResponse) {
      const data = JSON.parse(response);
      const previousSets = staleVotes ? new Map(feed.map(item => [item.id, item])) : null;
      const previousCreators = staleVotes ? new Map(creators.map(item => [item.id, item])) : null;
      feed = (data.sets || [])
        .filter((x) => BY[x.primary || x.secondary] && GAME[x.game] && MODE[x.mode])
        .map((x) => ({ ...x, description: x.note }));
      creators = (data.creators || []).filter((x) => BY[x.primary || x.secondary] && GAME[x.game]);
      reconcileVotes(feed, likedIds, previousSets);
      reconcileVotes(creators, streamerLikes, previousCreators);
      if (!staleVotes) {
        weeklyWinnerIds = Array.isArray(data.weeklyWinnerIds) ? data.weeklyWinnerIds : [];
        weeklyStreamerWinnerIds = Array.isArray(data.weeklyStreamerWinnerIds) ? data.weeklyStreamerWinnerIds : null;
        weeklyPeriod = data.week || null;
        state.liked = !!data.supportLiked;
        supportLikes = Number(data.supportLikes || 0);
        settleResumedLikes(data);
      }
      updateSupportHeart();
      renderFeed();
      refreshExperience(currentView());
      if (currentView() === 'checker' && catalogRevision !== communityCatalogRevision) renderQuickCheck();
      communityResponse = staleVotes ? '' : response;
      communityCatalogRevision = catalogRevision;
      redrawDetail = true;
    }
    updateCommunityConnection('');
    setFeedStatus(
      text('Community · aktualisiert ', 'Community · updated ') +
        new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) +
        text(' Uhr', ''),
    );
  } catch (_) {
    if (request === communityRequest && (!background || !communityResponse)) {
      setFeedStatus(text('Community gerade nicht erreichbar · bitte später neu laden',
        'The community is unavailable. Try refreshing later.'));
      updateCommunityConnection('offline');
    }
  } finally {
    if (request === communityRequest) {
      communityLoading = false;
      communityLoaded = true;
      if (redrawDetail) renderCurrentDetail();
    }
  }
}

function reconcileVotes(items, liked, previous) {
  for (const item of items) {
    const old = previous?.get(item.id);
    if (old) {
      item.likes = old.likes;
      item.weekLikes = old.weekLikes;
      item.liked = liked[item.id];
    }
    liked[item.id] = Boolean(item.liked);
  }
}

function refreshVisibleCommunity() {
  if (!API || document.hidden) return;
  const view = currentView();
  if (view === 'feed' || view === 'detail') refresh({ background: true });
  if (view === 'builder' || view === 'attachments') loadWeaponCatalog().catch(() => {});
}

let siteConfig = {
  controllerName: '',
  controllerAddress: '',
  controllerEmail: '',
  legalReady: false,
  communityReady: false,
};
let communityCopyReady = false;
let siteConfigPending = null;

const OWNER_KEY = 'eupdate_v16_own_posts';

function rememberSubmission(kind, r) {
  if (!r?.id || !r.deleteKey) return;
  try {
    const list = JSON.parse(localStorage.getItem(OWNER_KEY) || '[]');
    list.unshift({ kind, id: r.id, key: r.deleteKey, status: r.status || 'pending' });
    localStorage.setItem(OWNER_KEY, JSON.stringify(list));
  } catch (_) {
    toast('Löschschlüssel konnte nicht gespeichert werden. Bei Bedarf Betreiber kontaktieren.');
  }
}

function finishLoadoutSubmission(kind, submission) {
  rememberSubmission(kind, submission);
  closeModal();
  toast(submission.status === 'approved' ? 'Dein Loadout ist im Ranking veröffentlicht ✓' : 'Eingereicht · nach Prüfung sichtbar ✓');
  refresh({ includeCatalog: false });
  navigate('feed', kind === 'creators' ? { params: { streamer: '1' } } : undefined);
}

async function serverGet(path) {
  const r = await fetch(API + path, { cache: 'no-store', credentials: 'omit' });
  const data = await r.json();
  if (!r.ok) throw Object.assign(Error(data.error || 'Server nicht erreichbar'), { status: r.status });
  return data;
}

async function loadSiteConfig() {
  if (!API) return;
  if (siteConfigPending) return siteConfigPending;
  siteConfigPending = (async () => {
    try {
      siteConfig = await serverGet('/api/config');
      communityCopyReady = true;
      applyNewsConfig(siteConfig);
      applySiteContent();
      renderLive();
    } finally {
      if (!inBuilderFrame) checkTermsGate();
    }
  })().catch(() => {}).finally(() => { siteConfigPending = null; });
  return siteConfigPending;
}

function legacyUsageMarkup() {
  return '<div class="legal-text"><h3>Öffentlich teilen ab 18 Jahren</h3><p>Öffentliche Loadouts, Streamer-Beiträge und Kommentare sind für volljährige Personen vorgesehen. Es wird kein Geburtsdatum und kein Ausweisdokument erhoben. Die Altersbestätigung ist eine Selbstauskunft. Bauen und Bildexport sind auch ohne Veröffentlichung möglich.</p><h3>Deine Inhalte und Rechte</h3><p>Verwende nur eigene Inhalte oder solche, für die du die erforderlichen Rechte hast. Lade nur dein eigenes Profilfoto hoch, auf dem keine weiteren Personen erkennbar sind. Keine fremden Fotos, Spiel-Screenshots, kopierten Grafiken, Adressen oder anderen privaten Angaben. Nutze einen Spielernamen. Veröffentliche keine Beleidigungen, Drohungen, rechtswidrigen Inhalte, Spam oder Werbung.</p><h3>Was eUpdate mit deinem Beitrag macht</h3><p>Du erlaubst eUpdate für die Dauer deiner Veröffentlichung, den Beitrag zu speichern, anzuzeigen und anderen Nutzern als Loadout-Bild bereitzustellen. Damit überträgst du nicht deine Urheberrechte. Du kannst die Veröffentlichung jederzeit unter „Meine Beiträge“ beenden. Bereits von anderen gespeicherte Bilder lassen sich nicht zurückholen. Streamer-Loadouts werden nach den erforderlichen Bestätigungen und der erfolgreichen Besucherprüfung im öffentlichen Streamerbereich angezeigt. Kommentare werden gemäß den angezeigten Kommentarregeln geprüft.</p><h3>Meldungen und Entscheidungen</h3><p>Über „Inhalt melden“ oder den Kontakt im Impressum kannst du problematische Inhalte melden. eUpdate kann Inhalte ausblenden oder entfernen. Die Begründung findest du mit deinem privaten Löschschlüssel unter „Meine Beiträge“. Gegen eine Entscheidung kannst du dich über den Betreiberkontakt wenden und die Beitragsnummer nennen. Es gibt keine automatische E-Mail-Benachrichtigung; öffne „Meine Beiträge“ zum Abrufen. Gesetzliche Rechte bleiben unberührt.</p></div>';
}

function publicationRules() {
  return (
    '<section class="wide privacy-confirmation"><details><summary>' + text('Nutzungsregeln lesen', 'Read terms of use') + '</summary>' +
    usageMarkup() +
    '</details><label class="consent"><input type="checkbox" name="adultConfirmed" required><span>' + text('Ich bin mindestens 18 Jahre alt.', 'I am at least 18 years old.') + '</span></label><label class="consent"><input type="checkbox" name="rightsAccepted" required><span>' + text('Ich akzeptiere die Nutzungsregeln. Ich darf meine Inhalte veröffentlichen; das optionale Foto zeigt nur mich. Ich erlaube die Anzeige und den Bilddownload meines Beitrags.', 'I accept the terms of use. I have the right to publish these materials. The optional photo shows only me. I give permission to display my post and offer it as an image download.') + '</span></label></section>'
  );
}

function communityBlocked() {
  modal(
    head(text('Die Community öffnet bald', 'The community opens soon'), text('Dein Loadout kannst du schon jetzt bauen.', 'You can build a loadout now.')) +
      '<p>' + text('Neue Veröffentlichungen sind noch nicht freigegeben. Dein Entwurf bleibt erhalten.', 'Publishing is currently unavailable. Your draft is saved.') + '</p><button class="primary-btn" data-close>' + text('Weiterbauen →', 'Continue building →') + '</button>',
  );
}

const updatePrivacy = '<h3>Meta-Recherche und Pro-Loadouts mit OpenAI</h3>' +
  '<p>Wenn die Recherche aktiviert ist, nutzt der eUpdate-Worker die OpenAI Responses API mit Websuche, um belegte öffentliche Meta-Empfehlungen und Pro-Loadouts nach Spielmodus und Gefechtsdistanz zu recherchieren. Läufe starten zeitgesteuert oder im Adminbereich. An OpenAI gehen Rechercheanweisungen, Datum, Spielmodus, öffentliche Patchangaben mit Quellen, freigegebene Waffen-IDs und Aufsatzbezeichnungen aus dem Katalog sowie die Liste erlaubter Suchdomains.</p>' +
  '<p>Besucherkennungen, private Entwürfe, persönliche Loadouts, Studio-Codes, Fotos und Feedback sind kein Teil dieser Anfrage. Beim Öffnen oder Wechseln einer Meta-Kachel ruft dein Browser gespeicherte Ergebnisse vom eUpdate-Worker ab. Öffentliche Spielernamen, Veröffentlichungsdaten und Quellenlinks können bei der Websuche ermittelt werden und in den geprüften Ergebnissen erscheinen. eUpdate speichert die geprüften Ergebnisse mit Quellen und Zeitpunkt in Cloudflare D1.</p>' +
  '<p>Empfänger der Rechercheanfrage ist OpenAI über den API-Endpunkt api.openai.com. eUpdate sendet die Anfrage mit deaktivierter Antwortspeicherung (store: false). OpenAI beschreibt für reguläre API-Konten separate Missbrauchsprotokolle, die Inhalte und Metadaten bis zu 30 Tage enthalten können. Ausnahmen richten sich nach rechtlichen oder sicherheitsbezogenen Erfordernissen und den Kontoeinstellungen. API-Inhalte werden laut OpenAI standardmäßig ohne freiwillige Datenfreigabe nicht für Modelltraining verwendet. <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noopener noreferrer">OpenAI-Datenkontrollen</a></p>' +
  '<p class="legal-draft">Vom Betreiber zu prüfen sind der konkrete OpenAI-Vertragspartner, die Vereinbarung zur Auftragsverarbeitung, die aktivierte Speicher- und Verarbeitungsregion, etwaige Drittlandübermittlungen samt Garantien sowie die Rechtsgrundlage und Löschfrist für öffentliche Personenangaben in der Recherche. <a href="https://openai.com/policies/data-processing-addendum/" target="_blank" rel="noopener noreferrer">OpenAI-Vereinbarung zur Datenverarbeitung</a></p>' +
  '<h3>Streamer-Studio und öffentliche Profile</h3>' +
  '<p>Für die Anmeldung verarbeiten wir deinen persönlichen Streamer-Code und die Bestätigung der Besucherprüfung. Der Browser speichert den Sitzungsschlüssel für den Tab. Der Server speichert einen Hash des Schlüssels mit der zugehörigen Code-Kennung und dem Ablaufzeitpunkt. Die Sitzung endet beim Abmelden oder nach acht Stunden. Veröffentlichte Loadouts werden deinem Streamer-Code zugeordnet.</p>' +
  '<p>Im Studio kannst du Anzeigename, Beschreibung, Spielmodi, Einstellungen, Kanal-Links, Profilbild und Banner zur öffentlichen Anzeige hinterlegen. Bereits veröffentlichte Streamer-Angaben können in einer Profilansicht erscheinen. Im Studio kannst du Profilangaben bearbeiten, Bilder entfernen und Studio-Loadouts löschen. Für die Entfernung des gesamten Profils oder einen Widerruf nutze den Betreiberkontakt. Bei aktiviertem Twitch-Abgleich fragt der Server für verknüpfte öffentliche Kanäle den Live-Status und den veröffentlichten Zuschauerstand ab.</p>' +
  '<h3>Installierte App und Offline-Speicher</h3>' +
  '<p>Bevorzugter Spielmodus, Sprache, Anzeigeoptionen, der Entwurf im Waffencheck und privat gespeicherte Loadouts liegen lokal auf deinem Gerät. Der Browser kann öffentliche App-Dateien für den Offline-Zugriff speichern. Du kannst diese Daten über „Meine Daten löschen“ oder die Einstellungen deines Browsers entfernen.</p>';

function privacyMarkup() {
  const c = siteConfig,
    email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.controllerEmail) ? c.controllerEmail : '';
  if (c.privacyTextFull === true && c.privacyText) {
    return '<div class="legal-text" lang="de"><p style="white-space: pre-line">' + html(c.privacyText) + '</p>' + updatePrivacy + '</div>';
  }
  return (
    '<div class="legal-text" lang="de">' +
    (!c.legalReady
      ? '<p class="legal-draft"><b>Einrichtung noch nicht abgeschlossen.</b> Verantwortlicher, ladungsfähige Anschrift und Kontakt müssen ergänzt sein. Öffentliche Uploads und Kommentare sind bis dahin serverseitig gesperrt.</p>'
      : '') +
    (c.privacyText
      ? '<h3>Ergänzende Angaben des Betreibers</h3><p>' + html(c.privacyText).replace(/\n/g, '<br>') + '</p>'
      : '') +
    '<h3>1. Verantwortlicher und Kontakt</h3><p>' +
    html(c.controllerName || 'Noch einzutragen') +
    '<br>' +
    html(c.controllerAddress || 'Anschrift noch einzutragen').replace(/\n/g, '<br>') +
    '<br>' +
    html(email || 'Datenschutzkontakt noch einzutragen') +
    '</p><p>Bei Fragen und zur Ausübung deiner Rechte nutze den genannten Kontakt. Du brauchst kein Nutzerkonto. Die zufälligen Kennungen und Löschschlüssel sind pseudonyme technische Daten; sie bedeuten keine vollständige Anonymität.</p>' +
    '<h3>Privates Feedback</h3><p>Unter Unterstützen kannst du Fehler, Ideen oder Wünsche privat senden. Verarbeitet werden Kategorie, Nachricht, freiwilliger Name und E-Mail-Adresse, Zeitpunkte, Bearbeitungsstatus, Einwilligung und Datenschutzhinweis-Version sowie ein gehashter Löschschlüssel. Nur der Betreiber hat Zugriff. Zweck ist die Bearbeitung deiner Nachricht und eine mögliche Antwort; Grundlage ist deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO. Feedback wird spätestens nach 90 Tagen gelöscht. Du kannst es unter Mein Feedback entfernen oder deine Einwilligung beim Betreiber widerrufen. Auf deinem Gerät werden nur Feedback-Nummer, Zeitpunkt und der geheime Löschschlüssel gespeichert. Zur Missbrauchsbegrenzung wird eine täglich wechselnde, gesalzene Kennung aus der IP-Adresse bis zu 24 Stunden gespeichert. Widerruf berührt die Rechtmäßigkeit der bisherigen Verarbeitung nicht.</p>' +
    '<h3>2. Aufruf und Hosting</h3><p>Die App wird über GitHub Pages bereitgestellt (GitHub, Inc., USA). Der Community-Server verwendet Cloudflare Workers und D1 (Cloudflare, Inc., USA). Dabei verarbeiten die Anbieter technisch notwendige Verbindungsdaten wie IP-Adresse, Zeitpunkt, URL und Browserinformationen. Zweck ist die sichere Bereitstellung; Grundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser Interesse ist ein funktionsfähiger, sicherer Dienst. Die Region der D1-Datenbank richtet sich nach der tatsächlichen Einrichtung; eine EU-Datenbank begrenzt nicht sämtliche Verarbeitung im weltweiten Workers-Netz. Eine Verarbeitung in Drittländern kann stattfinden. GitHub und Cloudflare veröffentlichen Informationen zu Datenübermittlungen, darunter dem EU-US Data Privacy Framework und Standardvertragsklauseln. Welche Grundlage im konkreten Betrieb gilt und wo Nachweise erhältlich sind, ist in den nachfolgenden Betreiberangaben dokumentiert.</p>' +
    (c.hostingDetails
      ? '<h3>Hostingangaben des Betreibers</h3><p>' + html(c.hostingDetails).replace(/\n/g, '<br>') + '</p>'
      : '<p class="legal-draft">Die konkreten Angaben zu Hosting-Verträgen, Speicherregion und Übermittlungsgarantien werden vor der Startfreigabe ergänzt. Neue Veröffentlichungen sind bis dahin gesperrt.</p>') +
    '<h3>Statistik zu Seitenaufrufen</h3><p>eUpdate zählt pro Tag die aufgerufene Seite, die Herkunfts-Domain und das Land, soweit diese Angaben vorliegen. Für diese Zählung speichert eUpdate weder Besucherkennungen noch IP-Adressen und setzt keine Analyse-Cookies. Do Not Track und Global Privacy Control werden berücksichtigt.</p>' +
    '<h3>KI-gestützte Aufbereitung öffentlicher Gaming-Nachrichten</h3><p>eUpdate nutzt Cloudflare Workers AI (Cloudflare, Inc.) zur automatisierten sprachlichen Bearbeitung, Übersetzung und Zusammenfassung öffentlich zugänglicher Gaming-Nachrichten. Dabei werden Artikeltexte, Überschriften und Quellenangaben an das KI-Modell übermittelt. Nutzereingaben aus Kommentaren, Loadouts, Profilen, Feedback und private Kontaktdaten werden für diese News-Funktion nicht an das KI-Modell übermittelt. Die News-Verarbeitung erfolgt serverseitig unabhängig vom einzelnen Besuch. Beim bloßen Lesen einer News wird keine personenbezogene Anfrage an das KI-Modell gesendet. Enthalten öffentlich zugängliche Quellartikel personenbezogene Angaben, können diese Teil der KI-Eingabe sein; ihre Verarbeitung muss im Einzelfall auf eine Rechtsgrundlage gestützt werden. Die hierfür eingesetzten Cloudflare-Dienste und etwaige Drittlandübermittlungen sind unter den Hostingangaben beschrieben. Weitere Informationen: <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" target="_blank" rel="noopener noreferrer">Cloudflare Workers AI – Datenverwendung ↗</a>.</p>' +
    '<h3>3. Loadouts, Fotos und Streamer-Beiträge</h3><p>Deine freiwilligen Angaben umfassen Spielernamen, Texte, Waffen, Aufsätze, Ausrüstung, gegebenenfalls Fotos und Kanal-Links. ' +
    (c.supportsDirectLoadoutPublishing === true
      ? 'Nach deiner Einwilligung und erfolgreicher Besucherprüfung erscheinen veröffentlichte Streamer-Angaben im Streamerbereich. Öffentliche Loadouts können als Bild heruntergeladen werden.'
      : 'Wir speichern sie zunächst privat zur Prüfung. Nach Freigabe sind sie öffentlich abrufbar und können als Bild heruntergeladen werden.') +
    ' Gib einen Spielernamen statt deines vollständigen Namens an und veröffentliche keine fremden personenbezogenen Daten. Profilfotos werden im Browser zugeschnitten und auf dem Server mit Cloudflare Images als neues Bild ohne die ursprünglichen Metadaten erzeugt. Grundlage der freiwilligen Veröffentlichung ist deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO. Die Prüfung zum Schutz der Community beruht außerdem auf Art. 6 Abs. 1 lit. f DSGVO. Du kannst deine Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen und deinen Beitrag unter „Meine Beiträge“ löschen oder den Betreiber kontaktieren. Vor dem Senden bestätigst du, dass du die Datenschutzhinweise zur Kenntnis genommen hast, und erteilst getrennt deine Einwilligung zur Veröffentlichung. Zeitpunkt und Fassung der Hinweise werden mit dem Beitrag gespeichert und erscheinen nicht öffentlich. Ohne Einwilligung wird kein Beitrag veröffentlicht. Bauen und Bildexport bleiben möglich. Von Dritten gespeicherte Bilder können wir nicht zurückholen.</p><p>Streamer-Freigabecodes werden zur Prüfung als Hash und für die erneute Anzeige im geschützten Adminbereich zusätzlich verschlüsselt gespeichert. Der Entschlüsselungsschlüssel wird aus einem Cloudflare-Secret abgeleitet und steht nicht in der öffentlichen App. Nur der angemeldete Administrator kann die Codes erneut anzeigen und kopieren; die Speicherung dient der Verwaltung, bis der Code ersetzt oder entfernt wird. Sie ermöglichen die Zuordnung zum freigegebenen Streamer-Namen und können vom Betreiber gesperrt werden. Öffentliches Veröffentlichen ist ab 18 Jahren vorgesehen. Wir speichern die Bestätigung mit Zeitpunkt im Beitrag, ohne Geburtsdatum oder Ausweiskopie. Du bestätigst zudem deine Nutzungsrechte. Die Angaben sind Selbstauskünfte; sie ersetzen keine Prüfung bei konkreten Zweifeln.</p>' +
    '<h3>4. Kommentare und Moderation</h3><p>Bei einem Kommentar speichern wir den optionalen Spielernamen, Text, Loadout-Bezug, Zeitpunkt, Freigabestatus, Nachweis deiner Bestätigung und Einwilligung und einen Hash deines privaten Löschschlüssels. Kommentare bleiben bis zur manuellen Freigabe privat. Für öffentliche Kommentare bestätigst du ebenfalls Volljährigkeit und die Nutzungsregeln. Ohne Namen erscheint „Gast“. Grundlage der Veröffentlichung ist deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO; Moderation und Missbrauchsschutz beruhen auf Art. 6 Abs. 1 lit. f DSGVO. Du kannst deine Kommentare über „Meine Beiträge“ löschen oder deine Einwilligung über den Betreiberkontakt widerrufen.</p><p>Ein serverseitiger Regelfilter prüft Namen und Text auf hinterlegte Begriffe, Links, mögliche Kontaktangaben, auffällige Schreibweisen und Spam. Bekannte gesperrte Ausdrücke und direkte Links führen zur Ablehnung; andere erkannte Auffälligkeiten zur manuellen Prüfung. Dabei wird keine externe KI genutzt und kein Kommentar an einen KI-Anbieter gesendet. Abgewiesene Texte werden nicht in der App-Datenbank gespeichert. Der Filter kann harmlose Texte anhalten oder problematische Texte übersehen. Öffentliche Inhalte lassen sich melden; der Betreiber kann sie ausblenden oder löschen. Bei einer irrtümlichen Ablehnung oder einer offenen Prüfung kannst du den Betreiber kontaktieren.</p>' +
    '<h3>5. Meldungen problematischer Inhalte</h3>' +
    (c.reportContactMode === 'in-app'
      ? '<p>Du kannst Nutzereinträge und Seiteninhalte privat melden. Wir speichern die Fundstelle, die Begründung, den Zeitpunkt, den Bearbeitungsstand, die Entscheidung und deinen Namen, wenn du ihn angibst. Bei Meldungen zu sexualisierter Gewalt gegen Kinder kannst du deinen Namen weglassen. Wir verarbeiten die Angaben zur Erfüllung anwendbarer gesetzlicher Pflichten nach Art. 6 Abs. 1 lit. c DSGVO und im Übrigen zur Prüfung von Verstößen und zum Schutz Betroffener nach Art. 6 Abs. 1 lit. f DSGVO.</p>' +
        '<p>eUpdate bestätigt den Eingang direkt in der App. Mit deinem privaten Empfangsschlüssel kannst du die Entscheidung unter „Meine Meldungen“ abrufen. Die App speichert die Meldungsnummer und den Empfangsschlüssel in deinem Browser und der Server speichert den Hash des Schlüssels.</p>'
      : '<p>Du kannst Nutzereinträge und Seiteninhalte privat melden. Wir speichern Inhalt, Begründung, Zeitpunkt und Entscheidung sowie, falls angegeben, Name und E-Mail-Adresse. Bei Meldungen zu sexualisierter Gewalt gegen Kinder können die Kontaktdaten wegbleiben. Wir nutzen die Daten zur Bearbeitung gesetzlicher Meldepflichten und zum Schutz Betroffener. Bei einer angegebenen Adresse versenden wir Bestätigung und Entscheidung über den eingerichteten Versanddienst. ' +
        (c.reportEmailProvider === 'resend' ? 'Hierfür nutzen wir Resend.' : c.reportEmailProvider === 'cloudflare' ? 'Hierfür nutzen wir Cloudflare Email Service.' : '') + ' Du kannst die Entscheidung auch mit deinem Empfangsschlüssel abrufen.</p>') +
    '<h3>6. Likes und Missbrauchsschutz</h3><p>Cloudflare Turnstile prüft den Zugriff beim Veröffentlichen, beim Kommentieren und beim Liken der App. Cloudflare verarbeitet dafür Verbindungs- und technische Browserdaten. eUpdate nutzt die Bestätigung für eine zeitlich begrenzte Sitzung und die Verhinderung automatisierten Missbrauchs. Erst bei einer ausdrücklich ausgelösten Serveraktion wird eine zufällige Kennung auf deinem Gerät gespeichert. Der Server speichert einen mit geheimem Zusatz gebildeten Hash davon, um deine Like-Auswahl wiederzufinden und doppelte Likes zu verhindern. Ein erneuter Klick entfernt deinen Like und den zugehörigen Datenbankeintrag. Für Tageslimits wird aus IP-Adresse, Datum und geheimem Zusatz ein kurzlebiger Hash gebildet. Die App-Datenbank speichert keine vollständige IP-Adresse; Hostinganbieter können IP-Adressen in eigenen Protokollen verarbeiten. Grundlage ist Art. 6 Abs. 1 lit. f DSGVO für die gewünschte Like-Funktion und den Schutz vor Missbrauch. Die Rangliste verwendet Like-Zahlen, kein personenbezogenes Profiling. Ohne Konto ist der Missbrauchsschutz begrenzt.</p>' +
    '<h3>7. Speicherfristen und Löschung</h3><p>Nicht freigegebene und ausgeblendete Loadouts werden nach 30 Tagen, öffentliche Loadouts nach 365 Tagen bei der nächsten automatischen Bereinigung gelöscht. Ihre Like-Einträge und Kommentare werden mitgelöscht. Nicht freigegebene oder ausgeblendete Kommentare werden nach 7 Tagen, alle Kommentare spätestens nach 90 Tagen bei der nächsten Bereinigung entfernt. Meldungen werden 90 Tage nach Abschluss, spätestens 180 Tage nach Eingang bereinigt. Private Moderationsmitteilungen speichern nur Beitragsbezug, Löschschlüssel-Hash, Status, Begründung und Zeitpunkt. Sie werden nach 180 Tagen bei der nächsten Bereinigung gelöscht; ein entfernter Inhalt wird darin nicht erneut gespeichert. Support-Likes werden nach 365 Tagen entfernt. Tageslimit-Hashes verfallen nach 24 Stunden und werden bei der nächsten Bereinigung gelöscht. Die Bereinigung läuft über den eingerichteten regelmäßigen Cloudflare-Cron. Du und der Administrator können Inhalte vorher löschen. Lokale Daten bleiben bis zu deiner Löschung oder dem Entfernen der Browserdaten. Anbieterprotokolle und Datenbank-Sicherungskopien können bis zum Ablauf der jeweiligen Anbieterfristen fortbestehen.</p>' +
    '<h3>8. Daten auf deinem Gerät</h3><p>LocalStorage enthält nach Nutzung der jeweiligen Funktionen Loadout-Entwürfe, lokal vorbereitete Bilder, Like-Auswahl sowie private Lösch- und Empfangsschlüssel. Neue öffentliche Nachrichten- und Katalogdaten bleiben im Arbeitsspeicher dieses Tabs. Ältere Cache-Daten aus Vorversionen kannst du über „Meine Daten löschen“ entfernen. Für eigene Kommentare wird außerdem eine lokale Kopie mit Status gespeichert. Das ermöglicht dir Speichern, Wiederfinden und Löschen ohne Konto. Technisch notwendige Speicherung für ausdrücklich gewünschte Funktionen erfolgt gemäß § 25 Abs. 2 Nr. 2 TDDDG. Es gibt keine Analyse-Cookies, Werbetracker oder automatisch geladenen Social-Media-Einbettungen. „Meine Daten löschen“ entfernt anhand der vorhandenen Schlüssel und Gerätekennung deine zuordenbaren gespeicherten Beiträge, Kommentare, Meldungen, Likes, Feedback und Protokolleinträge. Anschließend entfernt die Funktion die eUpdate-Daten aus dem Browser. Für Daten aus anderen Browsern nutze den dortigen Speicher oder wende dich an den Betreiber.</p>' +
    '<h3>9. News, externe Links und Unterstützung</h3><p>Der eingerichtete Server prüft offizielle Call-of-Duty-Quellen regelmäßig über den eingerichteten Cloudflare-Cron, sofern die Automatik aktiviert ist. Nutzerkennungen und Profilfotos werden dabei nicht an die Quelle übertragen. Quellen-, Social-Media-, Werbe- und PayPal-Links öffnen externe Seiten erst nach deinem Klick. Dann gelten die Hinweise der jeweiligen Anbieter. Für eine Zahlung ist PayPal zuständig; eUpdate verarbeitet hier keine Zahlungsdaten.</p>' +
    '<h3>Protokoll und Nutzungsbedingungen</h3><p>Beim ausdrücklichen Bestätigen der Nutzungsbedingungen speichern wir deren Fassung und Zeitpunkt auf deinem Gerät. Bei Serververbindung wird die Bestätigung im geschützten Betriebsprotokoll erfasst. Dieses enthält wesentliche Community- und Verwaltungsaktionen mit Zeitpunkt, Vorgangsart, Beitragsbezug, Ergebnis, gegebenenfalls pseudonymer technischer Kennung und den bestätigten Fassungen. Es enthält keine vollständigen IP-Adressen, Passwörter, Freigabecodes, Löschschlüssel oder Kopien gelöschter Beiträge und Fotos. Normales Lesen und jeder einzelne Seitenaufruf werden darin nicht protokolliert. Zweck ist die Nachvollziehbarkeit von Bestätigungen, Moderation und technischen Vorgängen sowie die Bearbeitung zuordenbarer Anfragen; Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse besteht in einem sicheren, nachvollziehbaren Community-Betrieb. Einwilligungsnachweise dienen zusätzlich dem Nachweis nach Art. 7 Abs. 1 DSGVO. Nur der angemeldete Administrator hat Zugriff. Protokolleinträge werden spätestens bei der nächsten Bereinigung nach 180 Tagen gelöscht. Bedingungen werden als Fassungen gespeichert und nach Ablauf dieser Frist entfernt, sofern sie weder aktuell sind noch von verbleibenden Einträgen benötigt werden. Exportierte Kopien sind vom Betreiber entsprechend zu löschen. Du kannst der Verarbeitung aus Gründen deiner besonderen Situation widersprechen. Ohne gespeicherten Löschschlüssel ist eine sichere Zuordnung möglicherweise nicht mehr möglich.</p>' +
    updatePrivacy +
    '<h3>10. Deine Rechte</h3><p>Du hast unter den gesetzlichen Voraussetzungen Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit sowie Widerspruch gegen Verarbeitung auf Grundlage berechtigter Interessen. Freiwillige Einwilligungen kannst du jederzeit widerrufen, ohne dass die Rechtmäßigkeit der bisherigen Verarbeitung berührt wird. Nutze den oben genannten Kontakt. Zur Zuordnung können Beitragsnummer und Löschschlüssel helfen; übersende keinen Admin-Schlüssel. Du kannst dich bei einer Datenschutzaufsichtsbehörde beschweren, etwa der LDI Nordrhein-Westfalen. Die aktuellen Kontaktdaten findest du auf deren verlinkter Webseite.</p>' +
    '<p><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub-Datenschutz ↗</a><br><a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare-Datenschutz ↗</a><br><a href="https://www.cloudflare.com/cloudflare-customer-dpa/" target="_blank" rel="noopener noreferrer">Cloudflare-Auftragsverarbeitung ↗</a><br><a href="https://www.ldi.nrw.de/" target="_blank" rel="noopener noreferrer">LDI NRW ↗</a></p></div>'
  );
}

const PRIVACY_TEMPLATE_DATE = '2026-12-06';
const PRIVACY_TEMPLATE_VERSION = PRIVACY_TEMPLATE_DATE + '-eupdate-25';

function privacyDate() {
  const configured = siteConfig.privacyVersion;
  return configured > PRIVACY_TEMPLATE_DATE && /^\d{4}-\d{2}-\d{2}$/.test(configured)
    ? configured : PRIVACY_TEMPLATE_DATE;
}

function noticeVersion() {
  return siteConfig.privacyNoticeVersion || PRIVACY_TEMPLATE_VERSION;
}

function privacyConfirmation() {
  return (
    '<section class="wide privacy-confirmation"><details class="privacy-details"><summary>' + text('Datenschutzhinweise lesen ', 'Read the privacy notice ') + '<span>⌄</span></summary><p class="fine-print">Stand: ' +
    privacyDate() +
    '</p>' +
    privacyMarkup() +
    '</details><label class="consent"><input type="checkbox" name="privacyAcknowledged" required><span>' + text('Ich habe die Datenschutzhinweise zur Kenntnis genommen.', 'I have read the privacy notice.') + '</span></label><input type="hidden" name="privacyNoticeVersion" value="' +
    html(noticeVersion()) +
    '"></section>'
  );
}

function confirmedPrivacy(form, publication = true) {
  if (publication) {
    for (const k of ['adultConfirmed', 'rightsAccepted'])
      if (!form.elements[k]?.checked) {
        toast(
          k === 'adultConfirmed'
            ? 'Öffentlich teilen ist ab 18 Jahren möglich.'
            : 'Bitte bestätige die Nutzungsregeln und deine Rechte.',
        );
        form.elements[k]?.focus();
        return false;
      }
  }
  const ack = form.elements.privacyAcknowledged,
    consent = form.elements.consent;
  if (!ack?.checked || (publication && !consent?.checked)) {
    toast('Bitte bestätige die Datenschutzhinweise' + (publication ? ' und die Veröffentlichung.' : '.'));
    (ack?.checked ? consent : ack)?.focus();
    return false;
  }
  if (form.elements.privacyNoticeVersion.value !== noticeVersion()) {
    ack.checked = false;
    if (consent) consent.checked = false;
    form.elements.privacyNoticeVersion.value = noticeVersion();
    const details = form.querySelector('.privacy-details');
    if (details) details.querySelector('.legal-text').outerHTML = privacyMarkup();
    toast('Die Datenschutzhinweise wurden aktualisiert. Bitte erneut lesen und bestätigen.');
    return false;
  }
  return true;
}

async function updateChangedPrivacy(form, error) {
  if (error.status !== 409 || !form.isConnected) return;
  try {
    siteConfig = await serverGet('/api/config');
    if (!form.isConnected) return;
    form.elements.privacyAcknowledged.checked = false;
    if (form.elements.consent) form.elements.consent.checked = false;
    form.elements.privacyNoticeVersion.value = noticeVersion();
    const details = form.querySelector('.privacy-details');
    if (details) {
      details.querySelector('.legal-text').outerHTML = privacyMarkup();
      details.querySelector('.fine-print').textContent =
        'Stand: ' + privacyDate();
      details.open = true;
    }
    form.elements.privacyAcknowledged.focus();
  } catch (_) {
    toast('Hinweise konnten nicht neu geladen werden. Bitte lade die App erneut.');
  }
}

function privacyReceipt(form) {
  return {
    ...termsReceipt(),
    privacyAcknowledged: form.elements.privacyAcknowledged.checked,
    privacyNoticeVersion: form.elements.privacyNoticeVersion.value,
    consent: form.elements.consent?.checked === true,
    adultConfirmed: form.elements.adultConfirmed?.checked === true,
    rightsAccepted: form.elements.rightsAccepted?.checked === true,
  };
}

function privacy() {
  modal(
    head(label('Datenschutz'), text('Stand: ', 'Last updated · ') + privacyDate()) +
      privacyMarkup() +
      '<button type="button" class="ghost-btn" data-open-data-erasure>' + text('Meine Daten löschen', 'Delete my data') + '</button>',
  );
}

function imprint() {
  modal(
    head(label('Impressum'), text('Angaben gemäß § 5 DDG', 'Information under Section 5 of the German DDG')) +
      '<div class="legal-text"><p>' +
      html(siteConfig.controllerName || 'Name noch einzutragen') +
      '<br>' +
      html(siteConfig.controllerAddress || 'Ladungsfähige Anschrift noch einzutragen') +
      '<br>' +
      html(siteConfig.controllerEmail || 'E-Mail noch einzutragen') +
      '</p>' +
      (siteConfig.imprintText ? '<p>' + html(siteConfig.imprintText).replace(/\n/g, '<br>') + '</p>' : '') +
      (siteConfig.newsResponsibleName && siteConfig.newsResponsibleAddress
        ? '<h3>Verantwortlich für redaktionelle Inhalte</h3><p>' +
          html(siteConfig.newsResponsibleName) +
          '<br>' +
          html(siteConfig.newsResponsibleAddress).replace(/\n/g, '<br>') +
          '</p>'
        : '') +
      '</div>',
  );
}

function localOwnedItems() {
  return [
    ...readLocalList(LOCAL_KEY)
      .filter((x) => x && !x.demo)
      .map((x) => ({ ...x, ownedKind: 'sets' })),
    ...readLocalList(STREAMER_KEY)
      .filter((x) => x && !x.demo)
      .map((x) => ({ ...x, ownedKind: 'creators' })),
  ]
    .filter((x) => Number.isSafeInteger(Number(x.id)) && Number(x.id) > 0)
    .sort((a, b) => Number(b.id) - Number(a.id));
}

function localOwnedRow(x) {
  const key = x.ownedKind + ':' + Number(x.id),
    w = BY[x.primary],
    side = BY[x.secondary];
  return (
    '<article class="owned-row local-owned-row"><div class="owned-local-info">' +
    avatar(x) +
    '<div><span class="owned-local-badge">Nur auf diesem Gerät' +
    (x.ownedKind === 'creators' ? ' · Streamer' : '') +
    '</span><b>' +
    html(x.title || w?.name || 'Dein Loadout') +
    '</b><small>' +
    html((GAME[x.game] || x.game || 'COD') + ' · ' + (MODE[x.mode] || x.mode || '')) +
    '</small><small>' +
    html((w?.name || x.primary || 'Primärwaffe') + (side ? ' + ' + side.name : '')) +
    '</small></div></div><div class="owned-local-actions"><button class="ghost-btn" data-open-local="' +
    key +
    '">Im Builder öffnen</button><button class="ghost-btn" data-download-local="' +
    key +
    '">Als Bild herunterladen ↓</button><button class="ghost-btn owned-delete" data-delete-local="' +
    key +
    '">Löschen</button></div></article>'
  );
}

function localOwnedItem(value) {
  const [kind, raw] = value.split(':'),
    id = Number(raw);
  return localOwnedItems().find((x) => x.ownedKind === kind && Number(x.id) === id);
}

async function refreshOwnStatus() {
  if (!API) return;
  const button = el('refreshOwnStatus');
  if (button) button.disabled = true;
  try {
    const posts = readLocalList(OWNER_KEY),
      comments = readLocalList(COMMENTS_KEY),
      entries = [
        ...posts.map((x) => ({ kind: x.kind, id: x.id, key: x.key })),
        ...comments.map((x) => ({ kind: 'comments', id: x.id, key: x.key })),
      ];
    const statuses = [];
    for (let i = 0; i < entries.length; i += 100) {
      const r = await fetch(API + '/api/own/status', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ items: entries.slice(i, i + 100) }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || 'Status nicht erreichbar');
      statuses.push(...data.items);
    }
    for (const x of posts) {
      const v = statuses.find((v) => v.kind === x.kind && v.id === x.id);
      if (v) Object.assign(x, { status: v.status, reason: v.reason, updated: v.updated });
    }
    for (const x of comments) {
      const v = statuses.find((v) => v.kind === 'comments' && v.id === x.id);
      if (v) Object.assign(x, { status: v.status, reason: v.reason, updated: v.updated });
    }
    writeLocalList(OWNER_KEY, posts);
    writeLocalList(COMMENTS_KEY, comments);
    ownPosts();
    toast('Status und Entscheidungen aktualisiert');
  } catch (e) {
    toast(e.message);
    if (button) button.disabled = false;
  }
}

function ownPosts() {
  const list = readLocalList(OWNER_KEY),
    comments = readLocalList(COMMENTS_KEY),
    local = localOwnedItems();
  modal(
    head(label('Meine Beiträge'), text('Deine Loadouts und Kommentare · ohne Konto', 'Your loadouts and comments · no account required')) +
      '<div class="owned-intro">' +
      (API
        ? text('Deine privaten Löschschlüssel bleiben auf diesem Gerät. Mit ihnen kannst du öffentliche Beiträge entfernen.', 'Your private deletion keys stay on this device. They let you remove your public posts.')
        : text('Hier findest du deine in diesem Browser gespeicherten Loadouts. Sie sind nur auf diesem Gerät sichtbar.', 'These loadouts are saved in this browser and visible on this device only.')) +
      '</div>' +
      '<button type="button" class="ghost-btn" data-open-private-loadouts>' + text('Meine privaten Loadouts', 'My private loadouts') + '</button>' +
      (API
        ? '<button class="ghost-btn" id="refreshOwnStatus">' + text('Status & Entscheidungen aktualisieren ↻', 'Refresh status and decisions ↻') + '</button>'
        : '') +
      '<h3>' + text('Auf diesem Gerät ', 'On this device ') + '<span class="count-chip">' +
      local.length +
      '</span></h3>' +
      (local.length
        ? local.map(localOwnedRow).join('')
        : '<p>' + text('Du hast hier noch kein Loadout gespeichert.', 'You have no loadouts saved here yet.') + '</p><button class="primary-btn" id="buildFromOwn">' + text('Loadout bauen →', 'Build a loadout →') + '</button>') +
      (API || list.length
        ? '<h3>' + text('Öffentliche Loadouts ', 'Public loadouts ') + '<span class="count-chip">' +
          list.length +
          '</span></h3>' +
          (!API
            ? '<p class="fine-print">Für diese bereits eingereichten Beiträge muss der bisherige Community-Server verbunden sein. Die Löschschlüssel bleiben erhalten.</p>'
            : '') +
          (list.length
            ? list
                .map(
                  (x) =>
                    '<div class="owned-row"><div><b>' +
                    (x.kind === 'creators' ? 'Streamer' : 'Loadout') +
                    ' #' +
                    x.id +
                    '</b><small>' +
                    html(commentStatusLabel(x.status)) +
                    '</small>' +
                    (x.reason
                      ? '<p>' +
                        html(x.reason) +
                        '</p><small>Einwände? Nutze den Betreiberkontakt und nenne die Beitragsnummer.</small>'
                      : '') +
                    '</div><button class="ghost-btn" ' +
                    (!API ? 'disabled ' : '') +
                    'data-delete-own="' +
                    x.kind +
                    ':' +
                    x.id +
                    '">Löschen</button></div>',
                )
                .join('')
            : '<p>' + text('Auf diesem Gerät sind noch keine Löschschlüssel für öffentliche Loadouts gespeichert.', 'No deletion keys for public loadouts are saved on this device.') + '</p>')
        : '') +
      (API || comments.length
        ? '<h3>' + text('Kommentare ', 'Comments ') + '<span class="count-chip">' +
          comments.length +
          '</span></h3>' +
          (comments.length
            ? (API
                ? '<button class="text-action" id="refreshOwnComments">Status aktualisieren ↻</button>'
                : '<p class="fine-print">Zum Verwalten deiner öffentlichen Kommentare den bisherigen Community-Server verbinden.</p>') +
              comments
                .map(
                  (x) =>
                    '<div class="owned-row"><div><b>' +
                    html(x.text || 'Kommentar #' + x.id) +
                    '</b><small>' +
                    html(commentStatusLabel(x.status)) +
                    ' · ' +
                    html(x.kind === 'creators' ? 'Streamer-Loadout' : 'Loadout') +
                    ' #' +
                    x.postId +
                    '</small>' +
                    (x.reason
                      ? '<p>' + html(x.reason) + '</p><small>Einwände? Nutze den Betreiberkontakt.</small>'
                      : '') +
                    '</div><button class="ghost-btn" ' +
                    (!API ? 'disabled ' : '') +
                    'data-delete-comment="' +
                    x.id +
                    '">Löschen</button></div>',
                )
                .join('')
            : '<p>' + text('Deine Kommentare erscheinen hier nach dem Absenden.', 'Your comments appear here after you submit them.') + '</p>')
        : '') +
      '<div class="dialog-actions">' +
      (API ? '<button class="ghost-btn" id="myReports">' + text('Meine Meldungen →', 'My reports →') + '</button>' : '') +
      '<button class="ghost-btn" data-close>' + text('Schließen', 'Close') + '</button></div><p class="fine-print">' + text('Lokale Loadouts und Löschschlüssel sind an diesen Browser gebunden. Nach dem Löschen der Browserdaten oder auf einem anderen Gerät stehen sie hier nicht zur Verfügung.', 'Local loadouts and deletion keys are stored in this browser. Clearing your browser data removes access to them here.') + '</p>',
  );
}

async function deleteLocalOwn(value) {
  const item = localOwnedItem(value);
  if (!item) return;
  if (!confirm('Dieses auf deinem Gerät gespeicherte Loadout endgültig löschen?')) return;
  const key = item.ownedKind === 'creators' ? STREAMER_KEY : LOCAL_KEY,
    id = Number(item.id);
  try {
    const next = readLocalList(key).filter((x) => Number(x?.id) !== id);
    localStorage.setItem(key, JSON.stringify(next));
    if (item.ownedKind === 'creators') {
      localStreamers = localStreamers.filter((x) => Number(x.id) !== id);
      delete streamerLikes[id];
      try {
        localStorage.setItem(STREAMER_LIKES_KEY, JSON.stringify(streamerLikes));
      } catch (_) {}
    } else {
      localPosts = localPosts.filter((x) => Number(x.id) !== id);
      delete likedIds[id];
      try {
        localStorage.setItem(LIKE_KEY, JSON.stringify(likedIds));
      } catch (_) {}
    }
    await refresh();
    ownPosts();
    toast('Lokales Loadout gelöscht ✓');
  } catch (e) {
    toast('Lokales Löschen nicht möglich. Bitte prüfe den Browser-Speicher.');
  }
}

async function deleteOwn(value) {
  if (!API) {
    toast('Für diesen öffentlichen Beitrag den bisherigen Community-Server verbinden.');
    return;
  }
  const [kind, raw] = value.split(':'),
    id = Number(raw),
    list = readLocalList(OWNER_KEY),
    x = list.find((v) => v.kind === kind && v.id === id);
  if (!x) return;
  if (!confirm('Diesen öffentlichen Beitrag endgültig löschen?')) return;
  try {
    const r = await fetch(API + '/api/' + kind + '/' + id, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deleteKey: x.key }),
    });
    if (!r.ok && r.status !== 404) throw Error('Löschen fehlgeschlagen. Betreiber kontaktieren.');
    localStorage.setItem(OWNER_KEY, JSON.stringify(list.filter((v) => v !== x)));
    await refresh();
    ownPosts();
    toast('Beitrag gelöscht');
  } catch (e) {
    toast(e.message);
  }
}

function openSupport() {
  modal(
    head(
      siteConfig.supportTitle || text('eUpdate unterstützen', 'Support eUpdate'),
      siteConfig.supportText || text('Danke, dass du dabei bist.', 'Thanks for being here.'),
    ) +
      '<div class="stats"><div><b id="supportModalCount">' +
      displayLikeCount(supportLikes) +
      '</b><span>' +
      (API ? 'App-Likes' : text('Dein Like auf diesem Gerät', 'Your like on this device')) +
      '</span></div></div><div class="dialog-actions"><button class="primary-btn" id="likeApp" aria-pressed="' +
      !!state.liked +
      '">' +
      (state.liked ? text('♥ Like entfernen', '♥ Remove like') : text('♡ App liken', '♡ Like the app')) +
      '</button>' +
      (siteConfig.paypal && /^https:\/\/(paypal\.me|www\.paypal\.com|paypal\.com)\//.test(siteConfig.paypal)
        ? '<a class="ghost-btn" href="' +
          html(siteConfig.paypal) +
          '" target="_blank" rel="noopener noreferrer">' + text('Mit PayPal unterstützen ↗', 'Support with PayPal ↗') + '</a>'
        : '') +
      '<button class="ghost-btn" id="feedbackOpen">' + text('Feedback geben', 'Send feedback') + '</button><button class="ghost-btn" id="feedbackMine">' + text('Mein Feedback', 'My feedback') + '</button></div><p class="fine-print">' +
      (API
        ? text('Dein Like zählt für alle. Tippe erneut auf das Herz, um ihn zu entfernen.', 'Your like counts publicly. Tap the heart again to remove it.')
        : text('Der öffentliche Zähler startet nach der Serveranbindung.', 'The public count is available when the server is connected.')) +
      '</p>',
  );
  updateSupportHeart();
}

document.addEventListener('click', (e) => {
  const n = e.target.closest('button');
  if (!n) return;
  if (n.dataset.download) downloadRank(Number(n.dataset.download), n.dataset.downloadKind, n.dataset.loadoutWeapon);
  if (n.id === 'openPrivacy') privacy();
  if (n.id === 'openImprint') imprint();
  if (n.id === 'openUsage') modal(head(label('Nutzungsregeln'), text('Öffentlich teilen · ohne Konto', 'Share publicly without an account')) + usageMarkup());
  if (n.id === 'ownPosts') ownPosts();
  if (n.id === 'refreshOwnStatus') refreshOwnStatus();
  if (n.id === 'buildFromOwn') {
    closeModal();
    navigate('checker');
  }
  if (n.dataset.openLocal) {
    const item = localOwnedItem(n.dataset.openLocal);
    if (item) {
      closeModal();
      importLoadout(item);
    }
  }
  if (n.dataset.downloadLocal) {
    const item = localOwnedItem(n.dataset.downloadLocal);
    if (item) exportPng(item, true);
  }
  if (n.dataset.deleteLocal) deleteLocalOwn(n.dataset.deleteLocal);
  if (n.dataset.deleteOwn) deleteOwn(n.dataset.deleteOwn);
  if (n.hasAttribute('data-open-data-erasure')) openDataErasure();
  if (n.hasAttribute('data-confirm-data-erasure')) eraseOwnData(n);
});

let adminTipPlatform = 'all';
let advertisingCarousel;

function applySiteContent() {
  const c = siteConfig;
  if (c.accent) document.documentElement.style.setProperty('--gold', c.accent);
  if (c.background) document.documentElement.style.setProperty('--bg', c.background);
  for (const [key, variable] of Object.entries({
    surface: '--surface',
    surface2: '--surface2',
    textColor: '--text',
    mutedColor: '--muted',
    lineColor: '--line',
  }))
    if (c[key]) document.documentElement.style.setProperty(variable, c[key]);
  if (c.logo) {
    const img = document.querySelector('.logo-disc img');
    img.src = c.logo;
    img.classList.add('custom-logo');
  } else {
    const img = document.querySelector('.logo-disc img');
    img.src = ADMIN_AUTHOR.image;
    img.classList.remove('custom-logo');
  }
  const activeView = document.querySelector('main > .view.active');
  const viewKey = activeView?.id.replace(/^view-/, '');
  if (viewKey === 'checker') {
    applyPageSeo(document, 'builder');
  } else if (Object.hasOwn(SEO_PAGES, viewKey)) {
    if (c.seoPages) applyPageSeo(document, viewKey, c);
  } else if (activeView?.dataset.title) {
    document.title = (c.appName || 'eUpdate') + ' · ' + activeView.dataset.title;
  }
  if (appLanguage !== 'de' && activeView?.dataset.title) {
    document.title = (c.appName || 'eUpdate') + ' · ' + activeView.dataset.title;
  }
  if (!communityCopyReady) return;
  const brand = document.querySelector('.topbar .brand');
  if (c.appName && brand) {
    brand.querySelector(':scope > span:last-child').firstChild.textContent = c.appName;
    brand.classList.toggle('has-custom-name', !/^eupdate(?:\s*gaming)?$/i.test(c.appName.trim()));
  }
  for (const [view, key] of Object.entries({
    feed: 'navRanking',
    builder: 'navBuilder',
    settings: 'navGameSettings',
  })) {
    if (document.body.classList.contains('eupdate-v2')) continue;
    const button = document.querySelector('.bottom-nav [data-view="' + view + '"]');
    if (!button) continue;
    const configuredLabel = c[key];
    const label = view === 'settings' && (!configuredLabel || ['MW4-Einstellungen', 'Spieleinstellungen'].includes(configuredLabel))
      ? 'Einstellungen'
      : configuredLabel;
    if (label) {
      const labelNode = button.querySelector('.settings-nav-label') ||
        [...button.childNodes].filter((node) => node.nodeType === 3).at(-1);
      if (labelNode && labelNode.textContent !== label) labelNode.textContent = appLanguage === 'en'
        ? { feed: 'Ranking', builder: 'Build', settings: 'Settings' }[view] : label;
    }
  }
  const copy = [
    ['#rankingTitle', 'rankingTitle'],
    ['#rankingSubtitle', 'rankingSubtitle'],
    ['#view-builder .page-heading h1', 'builderTitle'],
    ['#view-builder .page-heading p', 'builderText'],
    ['#view-events .page-heading p', 'eventsText'],
    ['#setupTitle', 'setupTitle'],
    ['#setupText', 'setupText'],
  ];
  for (const [selector, key] of copy)
    if (c[key]) {
      const n = document.querySelector(selector);
      if (n) n.textContent = key === 'rankingTitle' && c[key] === 'Eure besten Loadouts.' ? 'Ranking' : label(c[key]);
    }
  const newsFootnote = document.querySelector('.live-footnote');
  if (newsFootnote)
    newsFootnote.textContent =
      c.autoNews === false
        ? text('Die automatische Quellenprüfung ist pausiert. Angezeigt wird der zuletzt gespeicherte Stand.',
          'Automatic source checks are paused. The last saved news is shown.')
        : text('Offizielle COD- und CDL-Quellen werden auf dem verbundenen Server im eingerichteten Zeitplan geprüft. Deine eigenen Texte bleiben erhalten.',
          'Official Call of Duty and CDL sources are checked regularly.');
  const advertising = el('appAdvertising');
  if (advertising) {
    advertisingCarousel ??= createAdCarousel(advertising, html);
    advertisingCarousel(managedItems('ads') || [], viewKey === 'feed');
  }
  el('advertisingContact').innerHTML = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.advertisingEmail || '')
    ? '<a href="mailto:' + html(c.advertisingEmail) + '">' +
      text('Werbung anfragen · Banner 1.200 × 400 px ↗', 'Enquire about advertising · 1,200 × 400 px banner ↗') + '</a>'
    : '';
  renderBuilder();
  if (el('tipModes')) renderTips();
}

function renderTips() {
  if (!el('tipModes') || !el('tipPlatforms') || !el('tipCards')) return;
  const modes = MW4_MODES;
  if (!modes.includes(tipMode)) tipMode = modes[0];
  el('tipModes').innerHTML = modes
    .map(
      (id) =>
        '<button data-tip-mode="' +
        id +
        '" class="' +
        (id === tipMode ? 'active' : '') +
        '">' +
        MODE[id] +
        '</button>',
    )
    .join('');
  el('tipPlatforms').innerHTML = Object.entries({ all: 'Alle', pc: 'PC', ps: 'PlayStation', xbox: 'Xbox' })
    .map(
      ([id, label]) =>
        '<button data-tip-platform="' +
        id +
        '" class="' +
        (id === adminTipPlatform ? 'active' : '') +
        '">' +
        label +
        '</button>',
    )
    .join('');
  const managed = managedItems('tips'),
    rows = managed
      ? managed.filter(
          (x) =>
            x.mode === tipMode &&
            (adminTipPlatform === 'all' || x.platform === 'all' || x.platform === adminTipPlatform),
        )
      : (TIPS[tipMode] || []).map(([title, text, url]) => ({ title, text, url, platform: 'all' }));
  el('tipCards').innerHTML = rows.length
    ? rows
        .map(
          (x, i) =>
            '<article class="tip"><span class="eyebrow">' +
            MODE[tipMode].toUpperCase() +
            ' · ' +
            ({ all: 'ALLE PLATTFORMEN', pc: 'PC', ps: 'PLAYSTATION', xbox: 'XBOX' }[x.platform] || '') +
            '</span><b>' +
            html(x.title) +
            '</b><p>' +
            html(x.text).replace(/\n/g, '<br>') +
            '</p>' +
            (x.author ? '<small>' + html(x.author) + '</small>' : '') +
            (x.url
              ? '<a href="' + html(x.url) + '" target="_blank" rel="noopener noreferrer">Quelle ↗</a>'
              : '') +
            '</article>',
        )
        .join('')
    : '<div class="empty">Für diesen Modus und diese Plattform sind noch keine Tipps veröffentlicht.</div>';
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tip-platform]');
  if (b) {
    adminTipPlatform = b.dataset.tipPlatform;
    renderTips();
  }
});

const likeBusy = new Map(),
  PENDING_LIKES_KEY = 'eupdate_pending_like_requests',
  LIKE_RELOAD_WINDOW_MS = 12_000,
  COMMENTS_KEY = 'eupdate_v16_own_comments',
  REPORTS_KEY = 'eupdate_v16_own_reports';

let commentsContext = null,
  previousModalFocus = null,
  supportLikes = null;

function arrangeHeader() {
  const bar = document.querySelector('.topbar'),
    access = document.querySelector('.my-posts-access'),
    main = document.querySelector('main');
  if (!access) return;
  if (matchMedia('(min-width:900px)').matches) {
    if (access.parentElement !== bar) bar.insertBefore(access, bar.querySelector('.topbar-actions'));
  } else if (access.parentElement !== main) main.insertBefore(access, main.firstElementChild);
}

window.addEventListener('resize', arrangeHeader);

function existingVisitorHeaders() {
  try {
    const id = localStorage.getItem('eupdate_v12_visitor') || '';
    return /^[a-f0-9]{32}$/.test(id) ? { 'x-eupdate-visitor': id } : {};
  } catch (_) {
    return {};
  }
}

function storePendingLikeRequests() {
  const time = Date.now();
  const pending = Array.from(likeBusy, ([key, vote]) => [key, vote.liked, vote.expiresAt])
    .filter(([, , expiresAt]) => expiresAt > time);
  try {
    if (pending.length) sessionStorage.setItem(PENDING_LIKES_KEY, JSON.stringify(pending));
    else sessionStorage.removeItem(PENDING_LIKES_KEY);
  } catch {}
}

function settleResumedLikes(data) {
  let changed = false;
  for (const [key, vote] of likeBusy) {
    if (!vote.resumed) continue;
    const [kind, id] = key.split(':');
    const liked = kind === 'support' ? data?.supportLiked : data?.[kind]?.find(post => post.id === Number(id))?.liked;
    if (liked === vote.liked || data?.paused || vote.expiresAt <= Date.now()) {
      likeBusy.delete(key);
      changed = true;
    }
  }
  if (changed) storePendingLikeRequests();
  return changed;
}

function resumePendingLikeRequests() {
  try {
    const pending = JSON.parse(sessionStorage.getItem(PENDING_LIKES_KEY) || '[]');
    for (const [key, liked, expiresAt] of pending) {
      if (/^(support|(sets|creators):\d+)$/.test(key) &&
          typeof liked === 'boolean' && expiresAt > Date.now()) {
        likeBusy.set(key, { liked, expiresAt, resumed: true });
      }
    }
  } catch {}
  if (!likeBusy.size) return;
  for (const delay of [600, 1700, 4000, 8500, LIKE_RELOAD_WINDOW_MS + 100]) {
    setTimeout(() => {
      if (settleResumedLikes()) {
        updateSupportHeart();
        renderFeed();
        renderCurrentDetail();
      }
      if (Array.from(likeBusy.values()).some(vote => vote.resumed)) {
        refresh({ background: true, includeCatalog: false });
      }
    }, delay);
  }
}

async function toggleLike(key, path, vote, show) {
  if (likeBusy.has(key)) return null;
  const request = { liked: !vote.liked, expiresAt: 0 };
  likeBusy.set(key, request);
  let receivedReply = false;
  try {
    show(vote, true);
    if (path && !communityCopyReady && request.liked) await loadSiteConfig();
    if (path && request.liked && communityCopyReady && siteConfig.communityReady === false) {
      throw Error('Neue Likes sind derzeit pausiert.');
    }
    const saved = path ? await apiPost(path, { liked: request.liked }, {
      keepalive: true,
      onSend: () => {
        request.expiresAt = Date.now() + LIKE_RELOAD_WINDOW_MS;
        storePendingLikeRequests();
      },
    }) : { liked: request.liked, likes: Math.max(0, (vote.likes ?? 0) + (request.liked ? 1 : -1)) };
    if (typeof saved.liked !== 'boolean' || !Number.isSafeInteger(saved.likes)) throw Error('Like konnte nicht bestätigt werden.');
    receivedReply = true;
    communityVoteRevision++;
    return saved;
  } catch (error) {
    receivedReply = error.status >= 400 && error.status < 500;
    toast(error.message);
    return null;
  } finally {
    likeBusy.delete(key);
    if (request.expiresAt && receivedReply) storePendingLikeRequests();
  }
}

function displayLikeCount(count) {
  return count?.toLocaleString(locale) ?? '–';
}

function paintVoteButton(button, vote, busy) {
  button.setAttribute('aria-pressed', String(vote.liked));
  if (busy) {
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
  } else {
    button.removeAttribute('aria-busy');
    button.removeAttribute('aria-disabled');
  }
  button.querySelector('.vote-symbol').textContent = vote.liked ? '♥' : '♡';
  button.querySelector('.vote-count').textContent = displayLikeCount(vote.likes);
}

function supportVote() {
  return { liked: Boolean(state.liked), likes: supportLikes };
}

function updateSupportHeart(vote = supportVote(), busy = likeBusy.has('support')) {
  const button = el('quickSupportLike');
  if (button) {
    paintVoteButton(button, vote, busy);
    button.classList.toggle('liked', vote.liked);
    const action = vote.liked ? text('App-Like entfernen', 'Remove app like', 'Retirar Me gusta', 'Убрать лайк') : label('App liken');
    const count = vote.likes === null || vote.likes === undefined ? '' : ` · ${displayLikeCount(vote.likes)} ${text('Likes','likes','Me gusta','лайков')}`;
    button.setAttribute('aria-label', action + count);
    button.title = action + count;
    if (vote.likes >= 1000) button.querySelector('.vote-count').textContent = vote.likes.toLocaleString(locale, { notation: 'compact' });
  }
  const modalButton = el('likeApp');
  if (modalButton) {
    modalButton.disabled = busy;
    modalButton.textContent = vote.liked ? text('♥ Like entfernen', '♥ Remove like') : text('♡ App liken', '♡ Like the app');
    modalButton.setAttribute('aria-pressed', String(vote.liked));
    el('supportModalCount').textContent = displayLikeCount(vote.likes);
  }
}

function openAppGuide() {
  const steps = [
    ['home', text('Aktuelle Empfehlungen und Hinweise finden', 'Find recommendations and alerts'),
      text('Wähle auf Start deinen Spielmodus und öffne die Meta-Kachel für Empfehlungen, Aufsätze und Quellen. Über die Glocke erreichst du aktuelle Hinweise.', 'Choose your game mode on Home and open the meta tile for recommendations, attachments and sources. Use the bell to check current alerts.'),
      text('Zur Startseite', 'Open Home')],
    ['checker', label('Waffencheck'),
      text('Wähle deine Waffe und die Aufsätze. Die Analyse zeigt passende Varianten mit Begründung und Quellen.', 'Choose your weapon and attachments. See matching alternatives with explanations and sources.', 'Elige el arma y los accesorios. Consulta alternativas con explicaciones y fuentes.', 'Выберите оружие и модули. Анализ покажет подходящие варианты с объяснениями и источниками.'),
      text('Zum Waffencheck', 'Open Weapon check', 'Abrir el análisis', 'К проверке оружия')],
    ['comeback', text('Nach einer Spielpause einsteigen', 'Catch up after a break'),
      text('Gib unter Comeback an, wann du zuletzt gespielt hast. Wähle Modus und Plattform, um passende Änderungen, Events und Hinweise zu sehen.', 'In Comeback, choose when you last played. Select a mode and platform to see relevant changes, events and notices.'),
      text('Zu Comeback', 'Open Comeback')],
    ['streamers', text('Creator und Pro-Loadouts entdecken', 'Discover creators and pro loadouts'),
      text('Öffne unter Streamer ein Creator-Profil für Kanäle und veröffentlichte Loadouts. Recherchierte Pro-Loadouts verlinken ihren Originalbeitrag.', 'Open a creator profile under Streamers to find channels and published loadouts. Researched pro loadouts link to their original posts.'),
      text('Zu Streamer', 'Open Streamers')],
    ['studio', text('Eigene Loadouts veröffentlichen', 'Publish your loadouts', 'Publicar tus configuraciones', 'Публикация своих сборок'),
      text('Melde dich im Streamer-Studio mit deinem Code an. Dort verwaltest du dein Profil und deine Beiträge.', 'Sign in with your code to manage your profile and published builds.', 'Entra con tu código para gestionar tu perfil y tus configuraciones.', 'Войдите с кодом, чтобы управлять профилем и опубликованными сборками.'),
      text('Zum Streamer-Studio', 'Open Creator studio', 'Abrir el estudio', 'Открыть студию')],
    ['settings', text('App-Einstellungen', 'App settings'),
      text('Über das Zahnrad oben wählst du Sprache, Textgröße, Kontrast und Animationen.', 'Use the gear at the top to set language, text size, contrast and motion.', 'Usa el engranaje para ajustar idioma, tamaño de texto, contraste y movimiento.', 'Нажмите на шестерёнку, чтобы настроить язык, текст, контраст и анимацию.'),
      text('Zu den Einstellungen', 'Open settings')],
    ['events', text('News und Patchnotes lesen', 'Read news and patch notes'),
      text('Die neueste passende Meldung steht oben. Über die Filter findest du Meldungen für deinen Modus. Jede Meldung verlinkt ihre offizielle Quelle.', 'The latest matching story appears first. Filter by mode to find relevant stories. Each article links to its official source.'),
      text('Zu den News', 'Open news')],
    [null, text('App-Like und Feedback', 'App likes and feedback', 'Me gusta y comentarios', 'Лайки и отзывы'),
      text('Oben kannst du eUpdate liken oder Feedback senden. In den App-Einstellungen erreichst du deine bisherigen Beiträge.', 'Like eUpdate or send feedback at the top. Open App settings to manage your existing posts.', 'Pulsa Me gusta o envía comentarios en la cabecera. Consulta tus publicaciones en Ajustes.', 'В шапке можно поставить лайк или отправить отзыв. Ваши публикации доступны в настройках.'),
      ''],
  ];
  const active = currentView();
  const currentTopic = active === 'detail' ? 'streamers' : active || 'home';
  modal(
    head(label('Anleitung'), text('So nutzt du eUpdate', 'How to use eUpdate')) +
    '<div class="app-guide">' + steps.map(([view, title, text, label]) =>
      '<details' + (currentTopic === view ? ' open' : '') + '><summary>' + title + '</summary><p>' + text + '</p>' +
      (view ? '<button class="ghost-btn" type="button" data-guide-view="' + view + '">' + label + '</button>' : '') +
      '</details>').join('') + '</div>',
  );
}

function readLocalList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data : [];
  } catch (_) {
    return [];
  }
}

function writeLocalList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch (_) {
    toast(
      'Gerätespeicher voll. Löschschlüssel konnten nicht gespeichert werden. Bitte bei Bedarf den Betreiber kontaktieren.',
    );
    return false;
  }
}

function openDataErasure() {
  const contact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(siteConfig.controllerEmail || '')
    ? 'oder kontaktiere den Betreiber unter ' + html(siteConfig.controllerEmail) + '.'
    : 'oder kontaktiere den Betreiber über das Impressum.';
  modal(head('Meine Daten löschen', 'Die Löschung ist endgültig.') +
    '<p>eUpdate löscht anhand der Schlüssel dieses Browsers deine gespeicherten Loadouts, Kommentare, ' +
    'Meldungen und dein privates Feedback. Auch Likes und zuordenbare Protokolleinträge werden entfernt. ' +
    'Anschließend löscht die App ihre privaten Loadouts, Entwürfe und Einstellungen aus diesem Browser.</p>' +
    '<p>Verwende für Einträge aus einem anderen Browser dort dieselbe Funktion ' + contact + '</p>' +
    '<p id="dataErasureStatus" role="status"></p><div class="dialog-actions">' +
    '<button type="button" class="ghost-btn" data-close>Abbrechen</button>' +
    '<button type="button" class="ghost-btn" data-erase-local-data hidden>Nur Browserdaten löschen</button>' +
    '<button type="button" class="danger-btn" data-confirm-data-erasure>Endgültig löschen</button></div>');
}

let dataErasureInProgress = false;
let temporaryReports = [];

function clearCommunityStorage() {
  clearVisitorVerification();
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) if (key.startsWith('eupdate_')) storage.removeItem(key);
  }
  sessionStorage.setItem('eupdate_data_erasure_done', '1');
  location.reload();
}

document.addEventListener('click', (event) => {
  if (!event.target.closest('[data-erase-local-data]')) return;
  if (confirm('Die restlichen Löschschlüssel gehen dabei verloren. Browserdaten löschen?')) {
    try { clearCommunityStorage(); } catch { toast('Die Browserdaten konnten nicht entfernt werden.'); }
  }
});

async function eraseOwnData(button) {
  if (dataErasureInProgress || button.disabled) return;
  dataErasureInProgress = true;
  button.disabled = true;
  const status = el('dataErasureStatus');
  status.textContent = 'Deine Daten werden gelöscht …';
  try {
    const items = [
      ...readLocalList(OWNER_KEY).filter(item => ['sets', 'creators'].includes(item?.kind)),
      ...readLocalList(COMMENTS_KEY).map(item => ({ ...item, kind: 'comments' })),
      ...readLocalList(REPORTS_KEY).concat(temporaryReports).map(item => ({ ...item, kind: 'reports' })),
      ...readLocalList(FEEDBACK_KEY).map(item => ({ ...item, kind: 'feedback' })),
    ].filter(item => Number.isSafeInteger(item?.id) && item.id > 0 &&
        typeof item.key === 'string' && /^[a-z0-9_-]{32,128}$/i.test(item.key))
      .map(({ kind, id, key }) => ({ kind, id, key }));
    const visitor = existingVisitorHeaders();
    const confirmed = new Set();
    let unverified = false;
    if (API && (items.length || Object.keys(visitor).length)) {
      for (let offset = 0; offset < Math.max(1, items.length); offset += 1000) {
        const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(25000) : undefined;
        const response = await fetch(API + '/api/own/erase', {
          method: 'POST', credentials: 'omit', signal,
          headers: { 'content-type': 'application/json', ...(offset === 0 ? visitor : {}) },
          body: JSON.stringify({ confirmed: true, items: items.slice(offset, offset + 1000) }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.ok !== true) throw Error(response.status === 404
          ? 'Die Serverfunktion zum Löschen wird noch eingerichtet.' : (result.error || 'Die Löschung konnte nicht bestätigt werden.'));
        if (Array.isArray(result.items)) {
          const submitted = items.slice(offset, offset + 1000);
          submitted.forEach((item, index) => {
            if (result.items[index]?.confirmed === true) confirmed.add(item.key);
            else unverified = true;
          });
          for (const key of [OWNER_KEY, COMMENTS_KEY, REPORTS_KEY, FEEDBACK_KEY]) {
            const saved = readLocalList(key);
            const remaining = saved.filter((item) => !confirmed.has(item.key));
            if (remaining.length !== saved.length) writeLocalList(key, remaining);
          }
          temporaryReports = temporaryReports.filter((item) => !confirmed.has(item.key));
        }
      }
    }
    if (unverified) {
      const contact = siteConfig.controllerEmail ? ' Für Rückfragen erreichst du den Betreiber unter ' + siteConfig.controllerEmail + '.' : '';
      const local = document.querySelector('[data-erase-local-data]');
      if (local) local.hidden = false;
      throw Error('Bestätigte Einträge wurden entfernt. Die Schlüssel der übrigen Einträge bleiben für eine Rückfrage auf diesem Gerät.' + contact);
    }
    clearCommunityStorage();
  } catch (error) {
    const message = error.name === 'TimeoutError' ? 'Der Server hat zu lange gebraucht. Versuche es erneut.' :
      error instanceof TypeError ? 'Der Server ist gerade nicht erreichbar. Versuche es erneut.' : error.message;
    if (status.isConnected) status.textContent = message;
    else toast(message);
    button.disabled = false;
  } finally {
    dataErasureInProgress = false;
  }
}

function commentStatusLabel(status) {
  return (
    {
      pending: 'Wartet auf Freigabe',
      approved: 'Veröffentlicht',
      hidden: 'Ausgeblendet',
      deleted: 'Bereits entfernt',
      unavailable: 'Nicht mehr verfügbar',
    }[status] || 'Status noch nicht geprüft'
  );
}

async function openComments(kind, id) {
  if (!['sets', 'creators'].includes(kind) || !Number.isSafeInteger(id)) return;
  const item = (kind === 'sets' ? feed : creators).find((x) => x.id === id);
  if (!API || item?.local) {
    commentsContext = null;
    modal(
      head('Kommentare', item?.title || item?.name || 'Dein Loadout') +
        '<div class="comment-unavailable"><b>' +
        (item?.local
          ? 'Dieses Loadout ist nur auf deinem Gerät gespeichert.'
          : 'Die Community wird gerade eingerichtet.') +
        '</b><p>' +
        (item?.local
          ? 'Kommentare sind verfügbar, sobald dein Loadout öffentlich freigegeben ist.'
          : 'Sobald die App mit dem Community-Server verbunden ist, kannst du Kommentare lesen und schreiben.') +
        '</p><p>Für Kommentare brauchst du kein Nutzerkonto.</p></div><div class="dialog-actions"><button type="button" class="primary-btn" data-close>Verstanden</button></div>',
      'comments',
    );
    return;
  }
  if (id < 1) return;
  const ctx = { kind, id };
  commentsContext = ctx;
  modal(
    head('Kommentare', item?.title || item?.name || 'Loadout #' + id) +
      '<p class="comments-loading" role="status">Kommentare werden geladen …</p>',
    'comments',
  );
  try {
    const [data, c] = await Promise.all([
      serverGet('/api/' + kind + '/' + id + '/comments'),
      serverGet('/api/config'),
    ]);
    if (commentsContext !== ctx || el('modal').hidden) return;
    siteConfig = c;
    const automatic = c.autoApproveComments !== false;
    modal(
      head('Kommentare', item?.title || item?.name || 'Loadout #' + id) +
        '<div class="comment-context"><span>' +
        html(kind === 'creators' ? 'STREAMER-LOADOUT' : 'COMMUNITY-LOADOUT') +
        '</span><p>' +
        html(
          siteConfig.commentRules ||
            'Bleib sachlich. Keine Beleidigungen, Drohungen, Links oder privaten Daten.',
        ) +
        '</p></div><div id="commentsList" aria-live="polite"><p>Lade Kommentare …</p></div><div id="ownPendingComments"></div>' +
        (siteConfig.communityReady === true && siteConfig.commentsEnabled !== false
          ? '<form id="commentForm" class="comment-form" data-kind="' +
            kind +
            '" data-post="' +
            id +
            '"><h3>Dein Kommentar</h3><label class="field-label">Spielername · optional<input class="field" name="name" maxlength="30" autocomplete="off" placeholder="Gast"></label><label class="field-label">Was möchtest du zum Loadout sagen?<textarea class="field" name="text" id="commentText" minlength="2" maxlength="600" required placeholder="Wie spielt sich das Loadout? Was würdest du ändern?"></textarea></label><div class="comment-meter"><span>Keine privaten Daten oder Links.</span><span id="commentCharacters">0 / 600</span></div>' +
            privacyConfirmation() +
            publicationRules() +
            '<label class="consent comment-consent"><input type="checkbox" name="consent" required><span>Ich willige ein, dass mein Spielername und Kommentar öffentlich erscheinen. Widerruf und Löschung sind jederzeit über „Meine Beiträge“ oder den Betreiberkontakt möglich.</span></label><div class="dialog-actions"><button class="primary-btn" type="submit">' +
            (automatic ? 'Kommentar veröffentlichen →' : 'Zur Prüfung senden →') +
            '</button><button class="ghost-btn" type="button" data-close>' + text('Schließen', 'Close') + '</button></div><p class="fine-print">' +
            (automatic
              ? 'Unauffällige Kommentare erscheinen direkt. Auffällige warten auf Freigabe.'
              : 'Kommentare erscheinen erst nach Freigabe.') +
            ' Du brauchst kein Konto.</p></form>'
          : '<p class="own-part-note">Neue Kommentare sind derzeit nicht freigegeben.</p>') +
        '<div class="comments-links"><button class="text-action" data-report="' +
        kind +
        ':' +
        id +
        '">Loadout melden</button><button class="text-action" id="ownPosts">Meine Beiträge</button></div>',
      'comments',
    );
    const own = readLocalList(COMMENTS_KEY),
      list = data.comments || [];
    el('commentsList').innerHTML = list.length
      ? list
          .map((c) => {
            const mine = own.some((x) => x.id === c.id);
            return (
              '<article class="comment-item"><div class="comment-heading"><b>' +
              html(c.name) +
              '</b><time>' +
              html(
                new Date(c.created).toLocaleDateString('de-DE', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                }),
              ) +
              '</time></div><p>' +
              html(c.text).replace(/\n/g, '<br>') +
              '</p><div class="comment-item-actions">' +
              (mine
                ? '<button class="text-action" data-delete-comment="' +
                  c.id +
                  '">Mein Kommentar · löschen</button>'
                : '') +
              '<button class="text-action" data-report="comments:' +
              c.id +
              '">Melden</button></div></article>'
            );
          })
          .join('')
      : '<div class="comment-empty"><b>Noch keine Kommentare.</b><p>Hast du dieses Loadout getestet? Teile deine Erfahrung.</p></div>';
    const ids = new Set(list.map((x) => x.id));
    for (const x of own) if (ids.has(x.id)) x.status = 'approved';
    const local = own.filter(
      (x) =>
        x.kind === kind && x.postId === id && !ids.has(x.id) && !['deleted', 'approved'].includes(x.status),
    );
    writeLocalList(COMMENTS_KEY, own);
    el('ownPendingComments').innerHTML = local.length
      ? '<div class="pending-comments"><b>Deine noch nicht veröffentlichten Kommentare</b>' +
        local
          .map(
            (x) =>
              '<article><p>' +
              html(x.text) +
              '</p><small>' +
              html(commentStatusLabel(x.status)) +
              ' · nur für dich sichtbar</small><button class="text-action" data-delete-comment="' +
              x.id +
              '">Löschen</button></article>',
          )
          .join('') +
        '</div>'
      : '';
  } catch (e) {
    if (commentsContext !== ctx || el('modal').hidden) return;
    modal(
      head('Kommentare', item?.title || 'Loadout #' + id) +
        '<div class="comment-unavailable" role="alert"><b>Kommentare konnten nicht geladen werden.</b><p>' +
        html(
          e.status === 404
            ? 'Das Loadout ist nicht mehr öffentlich erreichbar oder Kommentare sind auf dem Server noch nicht verfügbar.'
            : e.message || 'Bitte versuche es erneut.',
        ) +
        '</p></div><div class="dialog-actions"><button type="button" class="primary-btn" data-comments="' +
        kind +
        ':' +
        id +
        '">Erneut laden ↻</button><button type="button" class="ghost-btn" data-close>' + text('Schließen', 'Close') + '</button></div>',
      'comments',
    );
  }
}

async function submitComment(e) {
  e.preventDefault();
  if (!confirmedPrivacy(e.target)) return;
  const form = e.target,
    button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  const data = Object.fromEntries(new FormData(form)),
    kind = form.dataset.kind,
    id = Number(form.dataset.post);
  try {
    const x = await apiPost('/api/' + kind + '/' + id + '/comments', {
      name: data.name || 'Gast',
      text: data.text,
      ...privacyReceipt(form),
    });
    const own = readLocalList(COMMENTS_KEY);
    own.unshift({
      id: x.id,
      kind,
      postId: id,
      key: x.deleteKey,
      text: data.text,
      status: x.status,
      created: new Date().toISOString(),
    });
    writeLocalList(COMMENTS_KEY, own);
    if (x.status === 'approved') await refresh();
    await openComments(kind, id);
    toast(
      x.status === 'approved'
        ? 'Dein Kommentar ist veröffentlicht.'
        : 'Dein Kommentar wird geprüft. Bis zur Freigabe siehst nur du ihn.',
    );
  } catch (err) {
    await updateChangedPrivacy(form, err);
    button.disabled = false;
    let message = form.querySelector('.inline-error');
    if (!message) {
      message = document.createElement('p');
      message.className = 'inline-error';
      message.setAttribute('role', 'alert');
      form.querySelector('.dialog-actions').before(message);
    }
    message.textContent = err.message;
    toast(err.message);
  }
}

async function deleteComment(id) {
  const list = readLocalList(COMMENTS_KEY),
    item = list.find((x) => x.id === id);
  if (!item) return;
  if (!confirm('Deinen Kommentar endgültig löschen?')) return;
  try {
    const r = await fetch(API + '/api/comments/' + id, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deleteKey: item.key }),
    });
    const data = await r.json();
    if (!r.ok && r.status !== 404) throw Error(data.error || 'Löschen fehlgeschlagen');
    writeLocalList(
      COMMENTS_KEY,
      list.filter((x) => x.id !== id),
    );
    await refresh();
    if (el('commentsList')) await openComments(item.kind, item.postId);
    else ownPosts();
    toast('Kommentar gelöscht');
  } catch (e) {
    toast(e.message);
  }
}

async function refreshOwnComments() {
  await refreshOwnStatus();
}


function reportForm(value = 'page') {
  if (!API) return;
  const [kind, raw] = value.split(':');
  const id = Number(raw);
  const pageReport = kind === 'page';
  if (!pageReport && (!['comments', 'sets', 'creators'].includes(kind) || !Number.isSafeInteger(id) || id < 1)) return;
  const inApp = siteConfig.reportContactMode === 'in-app';
  const name = kind === 'comments' ? text('Kommentar', 'Comment') : kind === 'creators' ? 'Streamer-Loadout' : 'Community-Loadout';
  modal(head(label('Inhalt melden'), text('Deine Meldung geht privat an eUpdate.', 'Your report is sent privately to eUpdate.')) +
    `<form id="reportForm" class="form-grid" data-kind="${kind}" data-target="${pageReport ? 0 : id}">
      ${pageReport ? `<label class="wide">${text('Genauer Link zum Inhalt', 'Direct link to the content')}<input type="url" class="field" name="location"
        value="${html(location.href)}" maxlength="600" required></label>` : `<p class="wide report-target">${name} #${id}</p>`}
      <label>Name<input class="field" name="name" maxlength="60" required autocomplete="name"></label>
      ${inApp ? '' : '<label>E-Mail<input class="field" name="email" type="email" maxlength="254" required autocomplete="email"></label>'}
      <label class="wide consent comment-consent"><input type="checkbox" name="childProtection">
        <span>${text('Die Meldung betrifft sexualisierte Gewalt gegen Kinder.', 'This report concerns child sexual abuse.')} ${inApp
          ? text('Du kannst in diesem Fall deinen Namen weglassen.', 'You may leave your name blank in this case.')
          : text('Name und E-Mail können in diesem Fall frei bleiben.', 'You may leave your name and email blank in this case.')}</span></label>
      <label class="wide">${text('Was ist rechtswidrig oder problematisch?', 'What is illegal or concerning?')}
        <textarea class="field" name="reason" minlength="10" maxlength="1500" required
          placeholder="${text('Beschreibe den Inhalt und begründe deine Meldung.', 'Describe the content and explain why you are reporting it.')}"></textarea>
        ${inApp ? `<small>${text('Für die Begründung genügen die Angaben zum gemeldeten Inhalt.',
          'You only need to provide details about the content you are reporting.')}</small>` : ''}</label>
      <label class="wide consent comment-consent"><input type="checkbox" name="goodFaith" required>
        <span>${text('Meine Angaben sind nach bestem Wissen richtig und vollständig.', 'To the best of my knowledge, this information is accurate and complete.')}
          <button type="button" id="openPrivacy">${label('Datenschutz')}</button></span></label>
      <div class="dialog-actions wide"><button type="submit" class="primary-btn">${text('Meldung senden', 'Send report')}</button>
        <button type="button" class="ghost-btn" data-close>${label('Schließen')}</button></div>
    </form><p class="fine-print">${text('Du findest die Bestätigung und Entscheidung unter „Meine Meldungen“.',
      'Find the confirmation and decision in My reports.')}${!inApp && siteConfig.reportEmailProvider
      ? text(' Bei Angabe einer E-Mail-Adresse erhältst du beides auch per E-Mail.', ' If you provide an email address, you will also receive both by email.') : ''}</p>`);
  const form = el('reportForm');
  form.elements.childProtection.addEventListener('change', () => {
    const required = !form.elements.childProtection.checked;
    form.elements.name.required = required;
    if (form.elements.email) form.elements.email.required = required;
  });
}

async function submitReport(event) {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form));
    const report = await apiPost('/api/reports', {
      targetType: form.dataset.kind,
      targetId: Number(form.dataset.target),
      location: data.location,
      name: data.name,
      email: siteConfig.reportContactMode === 'in-app' ? undefined : data.email,
      reason: data.reason,
      childProtection: data.childProtection === 'on',
      goodFaith: data.goodFaith === 'on',
    });
    const entry = { id: report.id, key: report.receiptKey, status: report.status, decision: '',
      created: new Date().toISOString(), target: form.dataset.kind + ':' + form.dataset.target };
    const list = readLocalList(REPORTS_KEY);
    list.unshift(entry);
    if (!writeLocalList(REPORTS_KEY, list)) temporaryReports.unshift(entry);
    myReports();
    toast(text('Meldung eingegangen.', 'Report received.'));
  } catch (error) {
    button.disabled = false;
    toast(error.message);
  }
}

function myReports() {
  const list = temporaryReports.concat(readLocalList(REPORTS_KEY));
  modal(
    head('Meine Meldungen', 'Private Bestätigung und Bearbeitungsstand') +
      (list.length
        ? list
            .map(
              (x) =>
                '<article class="report-receipt"><b>Meldung #' +
                x.id +
                '</b><span class="status-badge">' +
                html(
                  {
                    pending: 'Eingegangen',
                    resolved: 'Bearbeitet',
                    dismissed: 'Nicht entfernt',
                    expired: 'Nicht mehr gespeichert',
                  }[x.status] || x.status,
                ) +
                '</span><p>' +
                html(x.decision || 'Deine Meldung ist eingegangen und wird geprüft.') +
                '</p><small>' +
                html(new Date(x.created).toLocaleString('de-DE')) +
                '</small>' +
                (temporaryReports.includes(x) ? '<label>Empfangsschlüssel sichern<input class="field" readonly value="' +
                  html(x.key) + '"></label>' : '') +
                '<button class="ghost-btn" data-report-status="' +
                x.id +
                '">Stand prüfen ↻</button></article>',
            )
            .join('')
        : '<p>Auf diesem Gerät sind noch keine Meldungen gespeichert.</p>') +
      '<p class="fine-print">Empfangsschlüssel bleiben auf deinem Gerät. Über „Stand prüfen“ rufst du die aktuelle Entscheidung ab.</p>' +
      (siteConfig.reportContactMode !== 'in-app' && siteConfig.controllerEmail
        ? '<a class="text-action" href="mailto:' +
          html(siteConfig.controllerEmail) +
          '">Betreiber kontaktieren ↗</a>'
        : '') +
      '<div class="dialog-actions"><button class="ghost-btn" data-report="page">Seiteninhalt melden</button><button class="ghost-btn" id="ownPosts">Meine Beiträge</button><button class="ghost-btn" data-close>' + text('Schließen', 'Close') + '</button></div>',
  );
}

async function refreshReportStatus(id) {
  const button = document.querySelector('[data-report-status="' + id + '"]');
  if (button?.disabled) return;
  if (button) button.disabled = true;
  const list = readLocalList(REPORTS_KEY),
    item = temporaryReports.concat(list).find((x) => x.id === id);
  if (!item) return;
  try {
    const x = await apiPost('/api/reports/' + id + '/status', { receiptKey: item.key });
    Object.assign(item, { status: x.status, decision: x.decision, updated: x.updated });
    writeLocalList(REPORTS_KEY, list);
    myReports();
  } catch (e) {
    if (e.status === 404) {
      item.status = 'expired';
      item.decision = 'Die Meldung ist nicht mehr gespeichert. Bei Bedarf den Betreiber kontaktieren.';
      writeLocalList(REPORTS_KEY, list);
      myReports();
    } else {
      toast(e.message);
      if (button) button.disabled = false;
    }
  }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.comments) {
    const [kind, id] = b.dataset.comments.split(':');
    openComments(kind, Number(id));
  }
  if (b.dataset.deleteComment) deleteComment(Number(b.dataset.deleteComment));
  if (b.id === 'refreshOwnComments') refreshOwnComments();
  if (b.dataset.report) reportForm(b.dataset.report);
  if (b.id === 'myReports') myReports();
  if (b.dataset.reportStatus) refreshReportStatus(Number(b.dataset.reportStatus));
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'commentForm') submitComment(e);
  if (e.target.id === 'reportForm') submitReport(e);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || el('modal').hidden) return;
  const nodes = [
    ...el('modalBody').querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]'),
  ].filter((n) => !n.disabled && n.tabIndex >= 0 && n.getClientRects().length);
  if (!nodes.length) return;
  const first = nodes[0],
    last = nodes[nodes.length - 1];
  if (e.shiftKey && (document.activeElement === first || !el('modalBody').contains(document.activeElement))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'commentText' && el('commentCharacters'))
    el('commentCharacters').textContent = e.target.value.length + ' / 600';
});

const BASE_TERMS =
  'Nutzungsbedingungen für eUpdate\n\n1. Angebot und Nutzung\neUpdate ist eine unabhängige Community zum Austausch von Call-of-Duty-Loadouts. Ein Benutzerkonto ist nicht erforderlich. Der Waffencheck bewertet spielbezogene Setups anhand der verfügbaren Quellen. Streamer verwalten ihre öffentlichen Beiträge über einen persönlichen Code. Es besteht keine offizielle Verbindung zu Activision oder Call of Duty.\n\n2. Öffentliche Inhalte\nÖffentliche Loadouts, Streamer-Beiträge und Kommentare sind ab 18 Jahren vorgesehen. Verwende einen Spielernamen und nur Inhalte, für die du die erforderlichen Rechte besitzt. Ein Profilfoto darf nur dich zeigen. Veröffentliche keine fremden Fotos, kopierten Spielgrafiken, privaten Kontaktdaten oder sonstigen vertraulichen Informationen.\n\n3. Community-Regeln\nBeleidigungen, Bedrohungen, diskriminierende oder strafbare Inhalte, Spam, Identitätstäuschungen, unerlaubte Werbung und die Verletzung fremder Rechte sind untersagt. Likes dürfen nicht manipuliert werden.\n\n4. Veröffentlichung und Löschung\nMit einer Veröffentlichung erlaubst du eUpdate, deinen Beitrag für deren Dauer zu speichern, öffentlich anzuzeigen und als Loadout-Bild zum Download bereitzustellen. Deine Rechte an eigenen Inhalten bleiben erhalten. Eigene Beiträge und Kommentare kannst du unter „Meine Beiträge“ löschen. Bereits von anderen gespeicherte Bilder können wir nicht zurückholen. Private Löschschlüssel bleiben auf deinem Gerät; nach deren Verlust wende dich an den Betreiber.\n\n5. Moderation und Meldungen\nStreamer-Loadouts werden nach den erforderlichen Bestätigungen und der erfolgreichen Besucherprüfung im öffentlichen Streamerbereich angezeigt. Kommentare können je nach Einstellung nach einem automatischen Regelfilter direkt erscheinen oder bis zur manuellen Prüfung zurückgehalten werden. Der Filter kann Fehler machen. Problematische Inhalte kannst du über „Inhalt melden“ oder den Betreiberkontakt melden. Inhalte können nach Prüfung zurückgehalten, ausgeblendet oder gelöscht werden. Begründungen und Bearbeitungsstände sind mit deinem privaten Empfangs- oder Löschschlüssel unter „Meine Beiträge“ beziehungsweise „Meine Meldungen“ abrufbar. Gegen eine Entscheidung kannst du dich über den Betreiberkontakt wenden. Gesetzliche Rechte bleiben unberührt.\n\n6. Datenschutz und Änderungen\nDiese Nutzungsbedingungen sind keine Einwilligung zur Veröffentlichung personenbezogener Daten. Die Datenschutzhinweise erläutern die Verarbeitung. Vor einer Veröffentlichung oder privatem Feedback wird die dafür erforderliche Einwilligung separat abgefragt. Ändern sich die Nutzungsbedingungen, ist vor der weiteren App-Nutzung eine erneute Bestätigung erforderlich. Datenschutz, Impressum, eigene Löschmöglichkeiten und Inhaltsmeldungen bleiben ohne diese Bestätigung erreichbar.';

const STUDIO_TERMS = "\n\n8. Streamer-Studio\nDer Zugang zum Streamer-Studio erfolgt mit einem persönlichen, vom Betreiber freigeschalteten Streamer-Code. Halte den Code vertraulich und melde einen Verlust oder Missbrauch dem Betreiber.\n\nIm Studio kannst du dein Profil mit Anzeigename, Beschreibung, Spielmodi, Einstellungen, Profilbild und Banner einrichten. Du darfst deine eigenen Kanäle auf Twitch, YouTube, Instagram und TikTok verlinken. Beim Veröffentlichen ordnet eUpdate neue Loadouts dem Profil bzw. dem Code deiner aktiven Sitzung zu. Aus bereits veröffentlichten Streamer-Beiträgen kann eUpdate eine Profilansicht mit den öffentlich angegebenen Daten anzeigen. Ein öffentliches Profil und veröffentlichte Loadouts sind für andere abrufbar.\n\nÖffentliches Veröffentlichen ist ab 18 Jahren möglich. Lade nur Bilder und Inhalte hoch, die du öffentlich verwenden darfst. Auf deinem Profilfoto darf nur deine eigene Person erkennbar sein. Veröffentliche keine fremden personenbezogenen Daten. Im Studio kannst du Profilangaben ändern, Bilder entfernen und deine Studio-Loadouts löschen. Für die vollständige Entfernung eines Profils oder den Verlust deines Codes erreichst du den Betreiber über das Impressum.";

const TERMS_KEY = 'eupdate_terms_acceptance_v1';

let entryAcceptance = null,
  termsInitialised = false;

function currentTermsVersion() {
  return siteConfig.termsVersion || entryAcceptance?.version || 'local:2026-10-11.1';
}

function usageMarkup() {
  return (
    '<div class="legal-text" lang="de" style="white-space:pre-line">' +
    html(
      siteConfig.termsText ||
        BASE_TERMS +
          '\n\n7. KI-unterstützte Nachrichten\neUpdate nutzt KI zur Übersetzung und Zusammenfassung öffentlich verfügbarer Gaming-Nachrichten. KI-unterstützt aufbereitete Meldungen sind gekennzeichnet und verlinken die Originalquelle. KI-Texte können Fehler enthalten.' + STUDIO_TERMS,
    ) +
    '</div>'
  );
}

function termsReceipt() {
  return entryAcceptance && entryAcceptance.version === currentTermsVersion()
    ? { termsAccepted: true, acceptedTermsVersion: entryAcceptance.version }
    : {};
}

function gateBackground(block) {
  for (const node of [...document.body.children]) {
    if (['termsGate', 'modal', 'toast'].includes(node.id) || ['SCRIPT', 'STYLE'].includes(node.tagName))
      continue;
    if (block) {
      if (!node.hasAttribute('data-gate-inert')) node.setAttribute('data-gate-inert', node.inert ? '1' : '0');
      node.inert = true;
    } else if (node.hasAttribute('data-gate-inert')) {
      node.inert = node.getAttribute('data-gate-inert') === '1';
      node.removeAttribute('data-gate-inert');
    }
  }
}

function checkTermsGate() {
  const gate = el('termsGate');
  if (!gate) return;
  if (!termsInitialised) {
    termsInitialised = true;
    try {
      const saved = JSON.parse(localStorage.getItem(TERMS_KEY) || 'null');
      if (typeof saved?.version === 'string' && saved.acceptedAt) entryAcceptance = saved;
    } catch {}
  }
  const version = currentTermsVersion();
  if (entryAcceptance?.version === version) {
    gate.hidden = true;
    gateBackground(false);
    if (el('modal').hidden) document.body.style.overflow = '';
    return;
  }
  const wasHidden = gate.hidden;
  entryAcceptance = null;
  el('termsText').lang = 'de';
  el('termsText').textContent = siteConfig.termsText || BASE_TERMS;
  el('entryTermsAccepted').checked = false;
  gate.hidden = false;
  gateBackground(true);
  document.body.style.overflow = 'hidden';
  if (wasHidden) el('termsText').focus();
}

function reopenTermsAfterError(err) {
  if ([409, 428].includes(err.status)) loadSiteConfig();
}

el('entryTermsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!el('entryTermsAccepted').checked) return;
  const button = el('acceptEntryTerms');
  button.disabled = true;
  el('termsError').textContent = '';
  const version = currentTermsVersion();
  try {
    let receipt = { version, acceptedAt: new Date().toISOString(), serverRecorded: false };
    if (API && siteConfig.termsVersion) {
      const x = await apiPost('/api/terms/accept', { termsAccepted: true, acceptedTermsVersion: version });
      receipt = { version: x.termsVersion, acceptedAt: x.acceptedAt, serverRecorded: true };
    }
    if (version !== currentTermsVersion())
      throw Object.assign(Error(text('Die Bedingungen wurden geändert. Bitte erneut bestätigen.', 'The terms have changed. Please accept the new version.')), {
        status: 409,
      });
    entryAcceptance = receipt;
    try {
      localStorage.setItem(TERMS_KEY, JSON.stringify(receipt));
    } catch {
      toast(text('Die Bestätigung gilt für diesen Tab. Der Browser konnte sie nicht speichern.', 'Acceptance applies to this tab. The browser could not save it.'));
    }
    checkTermsGate();
    el('termsGate').hidden = true;
    gateBackground(false);
    document.body.style.overflow = '';
    el('rankingTitle')?.focus?.();
  } catch (err) {
    el('termsError').textContent = err.message;
    reopenTermsAfterError(err);
  } finally {
    button.disabled = false;
  }
});

el('declineEntryTerms').onclick = () => {
  el('entryTermsAccepted').checked = false;
  el('termsError').textContent =
    text('Die App bleibt geschlossen. Datenschutz, Impressum, Löschen und Meldungen kannst du weiterhin öffnen.', 'The app stays closed. The privacy policy, legal notice, deletion and reporting are still available.');
};

el('entryPrivacy').onclick = privacy;

el('entryImprint').onclick = imprint;

el('entryOwn').onclick = ownPosts;

el('entryReport').onclick = () => reportForm('page');

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || el('termsGate').hidden || !el('modal').hidden) return;
  const nodes = [...el('termsGate').querySelectorAll('button,input,[tabindex]')].filter((x) => !x.disabled);
  const first = nodes[0],
    last = nodes.at(-1);
  if (e.shiftKey && (document.activeElement === first || !el('termsGate').contains(document.activeElement))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

function activateView(view) {
  closeStreamerProfile();
  document.body.classList.toggle('builder-view', view === 'builder');
  arrangeHeader();
  if (view === 'feed') activateRanking();
  if (view === 'builder') renderBuilder();
  if (view === 'attachments') {
    const slots = setupSlots(build().setupType);
    picker.slot = slots.includes(currentParam('slot')) ? currentParam('slot') : slots[0];
    renderGunsmith();
  }
  if (view === 'events') checkLive();
  if (view === 'detail') renderCurrentDetail();
  if (view === 'checker') renderQuickCheck();
  if (view === 'settings') renderAppPreferences();
  if (view === 'studio') renderCreatorStudio();
  applySiteContent();
  activateExperience(view);
  if (!inBuilderFrame && ['settings','events','detail'].includes(view)) countPageView(API, view);
  if (communityLoaded) refreshVisibleCommunity();
}

function startAdminBuilder() {
  document.body.classList.add('admin-builder-embed');
  if (inStudioBuilder) {
    document.body.classList.add('studio-builder-embed');
    document.querySelector('.builder-audience')?.remove();
    mountAppLanguage();
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent ||
          event.data?.channel !== STUDIO_BUILDER_CHANNEL || event.data.type !== 'load') return;
      const { post } = event.data;
      if (post && Object.hasOwn(GAME, post.game) && Object.hasOwn(MODE, post.mode)) importLoadout(post);
    });
  }
  const publishButton = el('publishLoadout');
  if (publishButton) {
    publishButton.textContent = text('Weiter zum Speichern →', 'Continue to save →', 'Continuar y guardar →', 'Далее к сохранению →');
    publishButton.disabled = true;
  }
  startNavigation(activateView);
  Promise.all([loadSiteConfig(), loadWeaponCatalog()]).then(() => {
    if (publishButton) publishButton.disabled = false;
    notifyAdminBuilder('ready');
  }).catch(() => notifyAdminBuilder('unavailable'));
  let lastActivity = 0;
  function reportActivity() {
    const now = Date.now();
    if (now - lastActivity < 10000) return;
    lastActivity = now;
    notifyAdminBuilder('activity');
  }
  document.addEventListener('pointerdown', reportActivity, { passive: true });
  document.addEventListener('keydown', reportActivity);
}

function start() {
  applyAppPreferences();
  if (inBuilderFrame) {
    startAdminBuilder();
    return;
  }
  mountAppLanguage();
  mountExperience();
  const reportLink = document.createElement('button');
  reportLink.type = 'button';
  reportLink.dataset.report = 'page';
  reportLink.textContent = label('Inhalt melden');
  document.querySelector('.legal-footer #myReports')?.before(reportLink);
  checkTermsGate();
  if (!API) supportLikes = state.liked ? 1 : 0;
  else resumePendingLikeRequests();
  updateSupportHeart();
  startNavigation(activateView);
  renderTips();
  refresh();
  loadSiteConfig();
  try {
    if (sessionStorage.getItem('eupdate_data_erasure_done') === '1') {
      sessionStorage.removeItem('eupdate_data_erasure_done');
      toast(text('Deine zugeordneten Daten wurden gelöscht.', 'The data linked to this device has been deleted.'));
    }
  } catch {}
  setInterval(() => { if (currentView() === 'events' && !document.hidden) tick(); }, 1000);
  setInterval(() => { if (currentView() === 'events' && !document.hidden) checkLive(); }, COMMUNITY_REFRESH_MS);
  setInterval(refreshVisibleCommunity, COMMUNITY_REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (currentView() === 'events') checkLive();
    refreshVisibleCommunity();
  });
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button,a,[data-close]');
  if (!button) return;
  const { scroll, tipMode: mode, close: closeDialog, support } = button.dataset;
  if (scroll) el(scroll)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (mode) {
    tipMode = mode;
    renderTips();
  }
  if (closeDialog !== undefined) closeModal();
  if (button.id === 'openAppGuide' || button.hasAttribute('data-app-guide')) openAppGuide();
  if (button.hasAttribute('data-open-my-posts')) el('ownPosts')?.click();
  if (button.dataset.guideView) {
    closeModal();
    navigate(button.dataset.guideView);
  }
  if (button.id === 'quickSupportLike' || button.id === 'likeApp') likeApp();
  if (support !== undefined) openSupport();
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'creatorPhoto' || e.target.id === 'postPhoto') loadCrop(e.target.files[0]);
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'cropZoom' && crop) {
    const old = Math.max(220 / crop.width, 220 / crop.height) * crop.zoom,
      cx = (110 - crop.x) / old,
      cy = (110 - crop.y) / old;
    crop.zoom = Number(e.target.value);
    const next = Math.max(220 / crop.width, 220 / crop.height) * crop.zoom;
    crop.x = 110 - cx * next;
    crop.y = 110 - cy * next;
    cropStyle();
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'postForm') postLoadout(e);
  if (e.target.id === 'creatorForm') submitCreator(e);
});

document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'cropBox' || !crop) return;
  const box = e.target;
  box.setPointerCapture(e.pointerId);
  crop.drag = { x: e.clientX, y: e.clientY, left: crop.x, top: crop.y };
});

document.addEventListener('pointermove', (e) => {
  if (!crop?.drag) return;
  crop.x = crop.drag.left + e.clientX - crop.drag.x;
  crop.y = crop.drag.top + e.clientY - crop.drag.y;
  cropStyle();
});

document.addEventListener('pointerup', () => {
  if (crop) crop.drag = null;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

const FEEDBACK_KEY = 'eupdate_private_feedback_receipts';

function feedbackForm() {
  if (!API) {
    toast(text('Feedback braucht die Serververbindung.', 'Feedback requires an internet connection.', 'Para enviar comentarios necesitas conexión.', 'Для отправки отзыва нужно подключение к интернету.'));
    return;
  }
  modal(
    head(text('Feedback senden', 'Send feedback'), text('Was können wir besser machen?', 'What can we improve?', '¿Qué podemos mejorar?', 'Что можно улучшить?')) +
    `<div class="feedback-scroll"><form id="feedbackForm" class="form-grid feedback-form">
    <label class="wide">${label('Kategorie')}<select class="field" name="category">
    <option value="bug">${text('Fehler melden', 'Report a bug', 'Informar de un error', 'Сообщить об ошибке')}</option>
    <option value="idea">${text('Idee oder Wunsch', 'Idea or request', 'Idea o sugerencia', 'Идея или пожелание')}</option>
    <option value="other">${text('Sonstiges', 'Other', 'Otro', 'Другое')}</option></select></label>
    <label class="wide">${text('Deine Nachricht', 'Your message', 'Tu mensaje', 'Ваше сообщение')}
    <textarea class="field" name="text" minlength="5" maxlength="2000" required></textarea></label>
    <label>${text('Name · optional', 'Name · optional', 'Nombre · opcional', 'Имя · необязательно')}
    <input class="field" name="name" maxlength="40" autocomplete="off"></label>
    <label>${text('E-Mail für eine Antwort · optional', 'Reply email · optional', 'Correo para responder · opcional', 'Почта для ответа · необязательно')}
    <input class="field" name="email" type="email" maxlength="254" autocomplete="email"></label>
    <p class="wide fine-print">${text('Nur der Betreiber sieht dein Feedback. Bitte keine fremden Daten oder Passwörter eingeben. Feedback wird spätestens nach 90 Tagen gelöscht.',
      'Only the operator can see your feedback. Please keep passwords and other people’s data out of your message. Feedback is deleted within 90 days.',
      'Solo el responsable ve tus comentarios. Evita contraseñas y datos de otras personas. Los comentarios se eliminan en un máximo de 90 días.',
      'Отзыв видит только владелец сайта. Не указывайте пароли или чужие данные. Отзыв удаляется в течение 90 дней.')}</p>
    ${privacyConfirmation()}
    <label class="wide consent"><input name="consent" type="checkbox" required><span>${text(
      'Ich stimme der Verarbeitung meiner Nachricht und meiner freiwilligen Kontaktdaten zu. Diese Einwilligung kann ich jederzeit widerrufen.',
      'I consent to my message and optional contact details being processed. I can withdraw this consent at any time.',
      'Consiento el tratamiento de mi mensaje y mis datos de contacto opcionales. Puedo retirar este consentimiento en cualquier momento.',
      'Я согласен на обработку сообщения и добровольно указанных контактов. Согласие можно отозвать в любой момент.')}</span></label>
    <div class="wide dialog-actions"><button type="submit" class="primary-btn">${text('Feedback senden', 'Send feedback')}</button></div>
    <p id="feedbackError" class="wide" role="alert"></p></form></div>`,
    'feedback',
  );
}

function myFeedback() {
  const list = readLocalList(FEEDBACK_KEY);
  modal(
    head('Mein Feedback', 'Hier kannst du dein Feedback zurückziehen.') +
      list
        .map(
          (x) =>
            '<article class="owner-card"><h3>Feedback #' +
            Number(x.id) +
            '</h3><p>' +
            html(new Date(x.created).toLocaleDateString('de-DE')) +
            '</p><button class="ghost-btn" data-delete-feedback="' +
            Number(x.id) +
            '">Feedback löschen / Einwilligung widerrufen</button></article>',
        )
        .join('') +
      (list.length ? '' : '<p>Auf diesem Gerät ist kein Feedback gespeichert.</p>') +
      '<p class="fine-print">Die Löschschlüssel bleiben nur auf diesem Gerät. Nach dem Löschen des Browser-Speichers kannst du den Betreiber mit der Feedback-Nummer kontaktieren.</p>',
  );
}

document.addEventListener('click', async (e) => {
  if (e.target.closest('#feedbackOpen, [data-open-feedback]')) feedbackForm();
  if (e.target.closest('#feedbackMine')) myFeedback();
  const b = e.target.closest('[data-delete-feedback]');
  if (!b) return;
  const list = readLocalList(FEEDBACK_KEY),
    x = list.find((x) => x.id === Number(b.dataset.deleteFeedback));
  if (!x || !confirm('Feedback endgültig löschen?')) return;
  b.disabled = true;
  try {
    const r = await fetch(API + '/api/feedback/' + x.id, {
      method: 'DELETE',
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deleteKey: x.key }),
    });
    if (!r.ok && r.status !== 404) throw Error('Löschen nicht möglich. Bitte versuche es erneut.');
    writeLocalList(
      FEEDBACK_KEY,
      list.filter((y) => y !== x),
    );
    myFeedback();
    toast('Feedback entfernt');
  } catch (err) {
    b.disabled = false;
    toast(err.message);
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'feedbackForm') return;
  e.preventDefault();
  const form = e.target;
  if (!confirmedPrivacy(form, false) || !form.elements.consent.checked) return;
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form)),
      r = await fetch(API + '/api/feedback', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...data, ...privacyReceipt(form) }),
      }),
      x = await r.json();
    if (!r.ok)
      throw Object.assign(Error(x.error || 'Feedback konnte nicht gesendet werden'), { status: r.status });
    const list = readLocalList(FEEDBACK_KEY);
    list.unshift({ id: x.id, key: x.deleteKey, created: x.created });
    writeLocalList(FEEDBACK_KEY, list);
    myFeedback();
    toast('Danke! Dein Feedback ist angekommen.');
  } catch (err) {
    await updateChangedPrivacy(form, err);
    if (form.isConnected) {
      el('feedbackError').textContent = err.message;
      button.disabled = false;
    }
    toast(err.message);
  }
});

start();

export {
  clearCrop,
  API,
  BO7_MODES,
  LOGO,
  MW4_MODES,
  STARTERS,
  STREAMER_KEY,
  STREAMER_LIKES_KEY,
  apiPost,
  build,
  candidates,
  closeModal,
  communityBlocked,
  communityLoaded,
  confirmedPrivacy,
  creatorForm,
  creators,
  crop,
  croppedPhoto,
  el,
  feed,
  finishLoadoutSubmission,
  head,
  html,
  likeBusy,
  likedIds,
  loadSiteConfig,
  localPosts,
  localStreamers,
  modal,
  paintVoteButton,
  picker,
  privacyConfirmation,
  privacyReceipt,
  publicationRules,
  refresh,
  reopenTermsAfterError,
  renderTips,
  save,
  serverGet,
  setupSlots,
  siteConfig,
  state,
  storeCommunity,
  storedParts,
  streamerLikes,
  termsReceipt,
  toast,
  toggleLike,
  updateChangedPrivacy,
  weapon,
  weeklyStreamerWinnerIds,
  weeklyWinnerIds,
};
