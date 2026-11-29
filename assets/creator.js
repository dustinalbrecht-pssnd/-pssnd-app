import { creators, html } from './app.js';
import { importLoadout } from './bauen.js';
import { ADMIN_AUTHOR } from './admin-baukasten-kontext.js';
import { authorInitials } from './loadout-gestaltung.js';
import { STREAMER_CHANNELS, streamerChannelUrl } from './streamer-kanaele.js';
import { text } from './app-sprache.js';

function streamerFilterKey(item) {
  const name = String(item.name || item.handle || '')
    .trim()
    .replace(/\s+/g, ' ');
  return name ? 'name:' + name.normalize('NFKC').toLocaleLowerCase('de-DE') : '';
}

function avatar(item, loading = 'lazy') {
  if (item.authorLogo === ADMIN_AUTHOR.logo) {
    return '<img class="post-avatar eupdate-author-avatar" src="' + html(ADMIN_AUTHOR.image) + '" alt="" loading="lazy" decoding="async">';
  }
  const src = item.photo || '';
  const safe = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src) || /^https:\/\/[^\s"<>]+$/.test(src);
  const { initials, hue } = authorInitials(item.name);
  return safe
    ? '<img class="post-avatar" src="' + html(src) + '" alt="" loading="' + loading + '" decoding="async">'
    : '<span class="post-avatar fallback-avatar author-initials" aria-hidden="true" style="--author-hue:' +
        hue + '">' + html(initials) + '</span>';
}

function postAuthor(item, streamer) {
  const name = html(item.name || 'Community');
  if (!streamer) return `<p class="rank-author">${avatar(item)}<span>${text('von', 'by')} <strong>${name}</strong></span></p>`;
  const open = text(`Streamerprofil von ${name} öffnen`, `Open ${name}'s streamer profile`);
  return `<p class="rank-author streamer-profile-author"><button type="button" class="streamer-profile-trigger" data-streamer-profile="${html(item.id)}"
    aria-label="${open}" aria-haspopup="dialog" aria-expanded="false">
    ${avatar(item)}<strong>${name}</strong><span class="streamer-profile-chevron" aria-hidden="true"></span>
  </button></p>`;
}

const desktopProfile = matchMedia('(min-width: 700px)');
let profileDialog;
let profileTrigger;

function activeProfileTrigger() {
  if (profileTrigger?.isConnected) return profileTrigger;
  const id = Number(profileTrigger?.dataset.streamerProfile);
  return Number.isSafeInteger(id) ? document.querySelector(`.view.active [data-streamer-profile="${id}"]`) : null;
}

function closeStreamerProfile() {
  if (profileDialog?.open) profileDialog.close();
}

function positionStreamerProfile() {
  if (!profileDialog?.open || !desktopProfile.matches) return;
  const trigger = activeProfileTrigger();
  if (!trigger) return closeStreamerProfile();
  const anchor = trigger.getBoundingClientRect();
  const width = profileDialog.offsetWidth;
  const height = profileDialog.offsetHeight;
  const gap = 10;
  const margin = 12;
  const availableBelow = innerHeight - anchor.bottom - gap - margin;
  const availableAbove = anchor.top - gap - margin;
  const above = height > availableBelow && availableAbove > availableBelow;
  const left = Math.max(margin, Math.min(anchor.right - width, document.documentElement.clientWidth - width - margin));
  const top = Math.max(margin, Math.min(above ? anchor.top - gap - height : anchor.bottom + gap, innerHeight - height - margin));
  const arrow = Math.max(18, Math.min(anchor.left + anchor.width / 2 - left, width - 18));
  profileDialog.style.setProperty('--profile-left', left + 'px');
  profileDialog.style.setProperty('--profile-top', top + 'px');
  profileDialog.style.setProperty('--profile-arrow', arrow + 'px');
  profileDialog.classList.toggle('above-trigger', above);
}

function createProfileDialog() {
  const dialog = document.createElement('dialog');
  dialog.id = 'streamerProfile';
  dialog.className = 'streamer-profile';
  dialog.setAttribute('aria-labelledby', 'streamerProfileName');
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-streamer-profile]')) return closeStreamerProfile();
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) closeStreamerProfile();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const trigger = activeProfileTrigger();
    trigger?.setAttribute('aria-expanded', 'false');
    if (trigger?.closest('.view.active')) trigger.focus({ preventScroll: true });
    profileTrigger = null;
  });
  window.addEventListener('resize', positionStreamerProfile);
  window.addEventListener('scroll', positionStreamerProfile, { passive: true });
  document.body.append(dialog);
  return dialog;
}

function showStreamerProfile(item, trigger) {
  profileDialog ??= createProfileDialog();
  const profile = { ...item, ...item.streamerProfile };
  const links = STREAMER_CHANNELS.map((channel) => {
    const url = streamerChannelUrl(channel, profile[channel.key]);
    if (!url) return '';
    return `<a class="streamer-channel ${channel.key}" href="${html(url)}" target="_blank" rel="noopener noreferrer">
      <span class="streamer-channel-icon" aria-hidden="true"></span><strong>${channel.label}</strong>
      <span class="streamer-channel-external" aria-hidden="true"></span></a>`;
  }).join('');
  profileDialog.innerHTML = `<div class="streamer-profile-content">
    <header class="streamer-profile-heading">
      <span>${text('Streamerprofil', 'Streamer profile')}</span>
      <button type="button" data-close-streamer-profile aria-label="${text('Profil schließen', 'Close profile')}" autofocus>×</button>
    </header>
    <div class="streamer-profile-body">
      <div class="streamer-profile-identity">
        ${avatar(item, 'eager')}
        <div><h2 id="streamerProfileName">${html(item.name || 'Streamer')}</h2>
        ${profile.handle ? `<p>${html(profile.handle)}</p>` : ''}</div>
      </div>
      ${profile.profileBio ? `<p class="streamer-profile-bio">${html(profile.profileBio)}</p>` : ''}
      ${links ? `<nav class="streamer-profile-channels" aria-label="${text('Kanäle', 'Channels')}">${links}</nav>` : ''}
    </div>
  </div>`;
  profileTrigger = trigger;
  trigger.setAttribute('aria-controls', profileDialog.id);
  trigger.setAttribute('aria-expanded', 'true');
  profileDialog.showModal();
  positionStreamerProfile();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.streamerProfile) {
    const item = creators.find(value => value.id === Number(button.dataset.streamerProfile));
    if (item) showStreamerProfile(item, button);
  }
  if (button.dataset.copyCreator) {
    const item = creators.find((value) => value.id === Number(button.dataset.copyCreator));
    if (item) importLoadout(item, button.dataset.loadoutWeapon);
  }
});

export { avatar, closeStreamerProfile, postAuthor, streamerFilterKey };
