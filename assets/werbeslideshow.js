import { BANNER_HEIGHT, BANNER_WIDTH } from './mw4-inhalte.js';

const SLIDE_TIME = 7_000;

function adMarkup(ad, escape) {
  const banner = ad.img ? '<img class="ad-banner" src="' + escape(ad.img) + '" alt="' + escape(ad.title) +
    '" width="' + BANNER_WIDTH + '" height="' + BANNER_HEIGHT + '" loading="lazy">' : '';
  const link = /^https:\/\/[^\s"<>]+$/.test(ad.url || '') ?
    ' href="' + escape(ad.url) + '" target="_blank" rel="noopener noreferrer sponsored"' : '';
  const media = banner && link ? '<a class="ad-banner-link"' + link + '>' + banner + '</a>' : banner;
  return '<article class="ad-card"><span class="eyebrow">Werbung</span>' + media +
    '<div class="ad-footer"><div><strong>' + escape(ad.title) + '</strong>' +
    (ad.text ? '<p>' + escape(ad.text) + '</p>' : '') + '</div>' +
    (link ? '<a class="ad-cta"' + link + '>Mehr erfahren</a>' : '') + '</div></article>';
}

export function createAdCarousel(area, escape) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover)');
  let ads = [];
  let slides = [];
  let index = 0;
  let active = false;
  let playing = !motion.matches;
  let timer;

  function canRotate() {
    const focused = document.activeElement;
    return active && playing && slides.length > 1 && !document.hidden &&
      !(hover.matches && area.matches(':hover')) &&
      (!area.contains(focused) || focused.matches('[data-ad-toggle]'));
  }

  function schedule() {
    clearTimeout(timer);
    if (!canRotate()) return;
    timer = setTimeout(() => {
      if (canRotate()) show(index + 1);
      schedule();
    }, SLIDE_TIME);
  }

  function show(nextIndex) {
    index = (nextIndex + slides.length) % slides.length;
    slides.forEach((slide, position) => {
      slide.hidden = position !== index;
      slide.inert = slide.hidden;
    });
    const position = area.querySelector('.ad-position');
    if (position) position.textContent = 'Anzeige ' + (index + 1) + ' von ' + slides.length;
  }

  function paintPlayback() {
    const toggle = area.querySelector('[data-ad-toggle]');
    if (!toggle) return;
    toggle.textContent = playing ? 'Anhalten' : 'Abspielen';
    toggle.setAttribute('aria-label', playing ? 'Anzeigenwechsel anhalten' : 'Anzeigenwechsel starten');
    area.querySelector('.ad-position').setAttribute('aria-live', playing ? 'off' : 'polite');
  }

  area.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-ad-toggle')) {
      playing = !playing;
      paintPlayback();
      schedule();
    } else if (button.dataset.adStep) {
      playing = false;
      paintPlayback();
      show(index + Number(button.dataset.adStep));
      schedule();
    }
  });

  area.addEventListener('mouseenter', schedule);
  area.addEventListener('mouseleave', schedule);
  area.addEventListener('focusin', schedule);
  area.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      playing = false;
      paintPlayback();
      schedule();
    }
  });

  return (nextAds, isActive) => {
    const unchanged = nextAds.length === ads.length && nextAds.every((ad, position) =>
      ['id', 'img', 'url', 'title', 'text'].every(key => ad[key] === ads[position][key]));
    if (unchanged && active === isActive) return;
    active = isActive;
    if (!unchanged) {
      const previousId = ads[index]?.id;
      const previousIndex = previousId == null ? -1 : nextAds.findIndex(ad => ad.id === previousId);
      ads = nextAds;
      const markup = ads.map(ad => adMarkup(ad, escape)).join('');
      area.innerHTML = ads.length > 1 ? '<div class="ad-slides">' + markup + '</div>' +
        '<div class="ad-controls" role="group" aria-label="Werbeslideshow">' +
        '<button type="button" data-ad-step="-1" aria-label="Vorherige Anzeige">‹</button>' +
        '<span class="ad-position" aria-live="off" aria-atomic="true"></span>' +
        '<button type="button" data-ad-step="1" aria-label="Nächste Anzeige">›</button>' +
        '<button type="button" data-ad-toggle></button></div>' : markup;
      slides = [...area.querySelectorAll('.ad-card')];
      index = Math.max(0, previousIndex);
      if (slides.length) {
        show(index);
        paintPlayback();
      }
    }
    schedule();
  };
}
