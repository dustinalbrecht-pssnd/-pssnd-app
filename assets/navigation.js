import { ADMIN_BUILDER_PARAM, STUDIO_BUILDER_PARAM, inAdminBuilder, inBuilderFrame, inStudioBuilder } from './admin-baukasten-kontext.js';
import { LANGUAGES, localizeStatic } from './app-sprache.js';
import { reducedMotion } from './app-einstellungen.js';
import { SEO_PAGES } from './seo.js';

const routes = {
  ...Object.fromEntries(Object.entries(SEO_PAGES).map(([view, page]) => [view, page.path.slice(1, -1)])),
  streamer: 'Profil',
  builder: 'Baukasten',
  studio: 'Studio',
  attachments: 'Aufsaetze',
  settings: 'Einstellungen',
  events: 'Aktuell/Archiv',
  detail: 'Loadout',
};
const menuViews = { attachments: 'checker', detail: 'checker',
  settings: 'home', events: 'updates', streamer: 'streamers', studio: 'streamers' };
const siteRoot = new URL('../', import.meta.url);
const pendingViews = new Map();
const routePath = pathname => pathname.replace(/index\.html$/, '').replace(/\/$/, '') || '/';
let activeView;
let activeURL;
let navigationNumber = 0;
let onActivate;

function urlFor(view, params = {}) {
  const url = new URL(routes[view] ? routes[view] + '/' : './', siteRoot);
  url.search = new URLSearchParams(params);
  const language = new URLSearchParams(location.search).get('lang');
  if (!inAdminBuilder && Object.hasOwn(LANGUAGES, language)) url.searchParams.set('lang', language);
  if (inAdminBuilder) url.searchParams.set(ADMIN_BUILDER_PARAM, '1');
  if (inStudioBuilder) url.searchParams.set(STUDIO_BUILDER_PARAM, '1');
  return url;
}

function pageURL(url) {
  const fullPage = new URL(url);
  if (!fullPage.pathname.endsWith('/')) fullPage.pathname += '/';
  return fullPage;
}

function viewElement(view) {
  return document.getElementById('view-' + view);
}

function loadView(view) {
  if (!pendingViews.has(view)) {
    const request = (async () => {
      const response = await fetch(pageURL(urlFor(view)));
      if (!response.ok) throw new Error('Die Seite ist gerade nicht erreichbar.');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const section = page.getElementById('view-' + view);
      if (!section) throw new Error('Der Seiteninhalt konnte nicht geladen werden.');
      localizeStatic(section);
      document.getElementById('advertisingContact').before(document.importNode(section, true));
    })();
    pendingViews.set(view, request);
    request.then(
      () => pendingViews.delete(view),
      () => pendingViews.delete(view),
    );
  }
  return pendingViews.get(view);
}

function updateMenu(view) {
  const streamer = view === 'detail' && activeURL?.searchParams.get('kind') === 'creators';
  const selectedView = streamer ? 'streamers' : menuViews[view] ?? view;
  for (const link of document.querySelectorAll('.bottom-nav [data-view]')) {
    const selected = link.dataset.view === selectedView;
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function updateSearchMetadata(view) {
  const canonical = new URL(routes[view] ? '/' + routes[view] + '/' : '/', 'https://eupdategaming.com').href;
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  document.head.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical);
  const robots = document.head.querySelector('meta[name="robots"]');
  if (Object.hasOwn(SEO_PAGES, view)) {
    robots?.remove();
  } else if (!robots) {
    const directive = document.createElement('meta');
    directive.name = 'robots';
    directive.content = 'noindex,follow';
    document.head.append(directive);
  }
}

export function currentView() {
  return activeView;
}

export function currentParam(name) {
  return activeURL?.searchParams.get(name);
}

export function replaceViewParam(name, value) {
  if (!activeURL) return;
  if (value) activeURL.searchParams.set(name, value);
  else activeURL.searchParams.delete(name);
  history.replaceState(null, '', activeURL);
}

export async function navigate(view, { params, replace = false, fromHistory = false } = {}) {
  if (view === 'feed') view = new URLSearchParams(params).get('streamer') === '1' ? 'streamers' : 'checker';
  if (!inBuilderFrame && view === 'attachments') view = 'checker';
  if (!inBuilderFrame && view === 'builder') view = 'studio';
  if (!Object.hasOwn(routes, view)) return false;
  if (inBuilderFrame && view !== 'builder' && view !== 'attachments') return false;

  const request = ++navigationNumber;
  const url = urlFor(view, params);
  if (!viewElement(view)) {
    try {
      await loadView(view);
    } catch {
      if (request === navigationNumber) location.assign(pageURL(url));
      return false;
    }
  }

  if (request !== navigationNumber) return false;
  for (const section of document.querySelectorAll('main > .view')) {
    section.classList.toggle('active', section.id === 'view-' + view);
  }
  activeView = view;
  activeURL = url;
  updateMenu(view);
  updateSearchMetadata(view);

  if (!fromHistory && location.href !== url.href) {
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
  }
  onActivate(view);
  if (!fromHistory && !replace) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
  return true;
}

export function startNavigation(activate) {
  onActivate = activate;

  document.addEventListener('click', (event) => {
    const control = event.target.closest('[data-view]');
    if (!control || !Object.hasOwn(routes, control.dataset.view)) return;
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const link = control.getAttribute('href');
    const params = link ? new URL(link, document.baseURI).searchParams : new URLSearchParams();
    if (control.dataset.streamerView === '1') params.set('streamer', '1');
    navigate(control.dataset.view, { params });
  });

  window.addEventListener('popstate', () => {
    const path = routePath(location.pathname);
    const view = Object.keys(routes).find(name => routePath(urlFor(name).pathname) === path);
    if (view) navigate(view, { params: new URLSearchParams(location.search), fromHistory: true });
  });

  const page = document.querySelector('main > .view.active').id.slice(5);
  const oldHash = location.hash.slice(1);
  const legacyView =
    oldHash === 'feed' || oldHash === 'builder' || oldHash === 'detail' && !new URLSearchParams(location.search).has('id') ? 'checker' : oldHash;
  const params = new URLSearchParams(location.search);
  params.delete('quelle');
  if (['creators', 'creator', 'streamer'].includes(legacyView) || page === 'creators') {
    navigate('streamers', { params, replace: true });
    return;
  }
  const view = Object.hasOwn(routes, legacyView) ? legacyView : page;
  navigate(view, { params, replace: true });
}
