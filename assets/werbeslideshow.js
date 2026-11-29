import { BANNER_HEIGHT, BANNER_WIDTH } from './mw4-inhalte.js';
import { text } from './app-sprache.js';

const SLIDE_TIME = 3_000;
const CROSSFADE_TIME = 550;

function adMarkup(ad, escape) {
  const banner = ad.img ? '<img class="ad-banner" src="' + escape(ad.img) + '" alt="' + escape(ad.title) +
    '" width="' + BANNER_WIDTH + '" height="' + BANNER_HEIGHT + '" loading="lazy" decoding="async">' : '';
  const link = /^https:\/\/[^\s"<>]+$/.test(ad.url || '') ?
    ' href="' + escape(ad.url) + '" target="_blank" rel="noopener noreferrer sponsored"' : '';
  const media = banner && link ? '<a class="ad-banner-link"' + link + '>' + banner + '</a>' : banner;
  return '<article class="ad-card"><span class="eyebrow">' + text('Werbung', 'Advertisement') + '</span>' + media +
    '<div class="ad-footer"><div><strong>' + escape(ad.title) + '</strong>' +
    (ad.text ? '<p>' + escape(ad.text) + '</p>' : '') + '</div>' +
    (link ? '<a class="ad-cta"' + link + '>' + text('Mehr erfahren', 'Learn more') + '</a>' : '') + '</div></article>';
}

export function createAdCarousel(area, escape) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ads = [];
  let slides = [];
  let index = 0;
  let active = false;
  let playing = true;
  let timer;
  let fade;
  let outgoing;

  function canRotate() {
    const focused = document.activeElement;
    return active && playing && slides.length > 1 && !document.hidden &&
      !(slides[index]?.contains(focused) && focused.matches(':focus-visible'));
  }

  function schedule() {
    clearTimeout(timer);
    if (!canRotate()) return;
    timer = setTimeout(() => {
      if (canRotate()) show(index + 1);
      schedule();
    }, SLIDE_TIME);
  }

  function preloadNeighbors() {
    if (!active || slides.length < 2) return;
    for (const offset of [-1, 1]) {
      const neighbor = slides[(index + offset + slides.length) % slides.length];
      const image = neighbor.querySelector('.ad-banner[loading="lazy"]');
      if (!image) continue;
      image.loading = 'eager';
      image.decode().catch(() => {});
    }
  }

  function finishFade() {
    fade?.cancel();
    outgoing?.classList.remove('ad-outgoing');
    fade = outgoing = undefined;
  }

  function show(nextIndex) {
    const previous = slides[index];
    index = (nextIndex + slides.length) % slides.length;
    const current = slides[index];
    finishFade();
    slides.forEach((slide, position) => {
      slide.hidden = position !== index;
      slide.inert = slide.hidden;
    });
    if (active && previous !== current && !document.hidden && !reducedMotion.matches && current.animate) {
      outgoing = previous;
      outgoing.classList.add('ad-outgoing');
      const animation = current.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: CROSSFADE_TIME,
        easing: 'cubic-bezier(.4, 0, .2, 1)',
      });
      fade = animation;
      animation.onfinish = () => {
        if (fade === animation) finishFade();
      };
    }
    preloadNeighbors();
    const position = area.querySelector('.ad-position');
    if (position) position.textContent = text('Anzeige ', 'Ad ') + (index + 1) + text(' von ', ' of ') + slides.length;
  }

  function paintPlayback() {
    const toggle = area.querySelector('[data-ad-toggle]');
    if (!toggle) return;
    toggle.textContent = playing ? text('Anhalten', 'Pause') : text('Abspielen', 'Play');
    toggle.setAttribute('aria-label', playing ? text('Anzeigenwechsel anhalten', 'Pause ads') : text('Anzeigenwechsel starten', 'Play ads'));
    area.querySelector('.ad-position').setAttribute('aria-live', playing ? 'off' : 'polite');
  }

  area.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-ad-toggle')) {
      playing = !playing;
      paintPlayback();
    } else if (button.dataset.adStep) {
      show(index + Number(button.dataset.adStep));
    } else {
      return;
    }
    schedule();
  });

  area.addEventListener('focusin', schedule);
  area.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finishFade();
    schedule();
  });
  reducedMotion.addEventListener('change', finishFade);

  return (nextAds, isActive) => {
    const unchanged = nextAds.length === ads.length && nextAds.every((ad, position) =>
      ['id', 'img', 'url', 'title', 'text'].every(key => ad[key] === ads[position][key]));
    if (unchanged && active === isActive) return;
    active = isActive;
    if (!active || !unchanged) finishFade();
    if (!unchanged) {
      const previousId = ads[index]?.id;
      const previousIndex = previousId == null ? -1 : nextAds.findIndex(ad => ad.id === previousId);
      ads = nextAds;
      const markup = ads.map(ad => adMarkup(ad, escape)).join('');
      area.innerHTML = ads.length > 1 ? '<div class="ad-slides">' + markup + '</div>' +
        '<div class="ad-controls" role="group" aria-label="' + text('Werbeslideshow', 'Ad slideshow') + '">' +
        '<button type="button" data-ad-step="-1" aria-label="' + text('Vorherige Anzeige', 'Previous ad') + '">‹</button>' +
        '<span class="ad-position" aria-live="off" aria-atomic="true"></span>' +
        '<button type="button" data-ad-step="1" aria-label="' + text('Nächste Anzeige', 'Next ad') + '">›</button>' +
        '<button type="button" data-ad-toggle></button></div>' : markup;
      slides = [...area.querySelectorAll('.ad-card')];
      index = Math.max(0, previousIndex);
      if (slides.length) {
        show(index);
        paintPlayback();
      }
    } else preloadNeighbors();
    schedule();
  };
}
