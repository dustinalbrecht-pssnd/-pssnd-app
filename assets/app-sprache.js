import { inAdminBuilder } from './admin-baukasten-kontext.js';
import { ADDITIONAL_COPY } from './app-uebersetzungen.js';

const LANGUAGE_KEY = 'eupdate_app_language';
export const ATTACHMENT_LANGUAGE_KEY = 'eupdate_attachment_language';
export const SETTINGS_LANGUAGE_KEY = 'eupdate_mw4_language_v1';
export const LANGUAGES = Object.freeze({ de: 'Deutsch', en: 'English', es: 'Español', ru: 'Русский' });
export const LOCALES = { de: 'de-DE', en: 'en-GB', es: 'es-ES', ru: 'ru-RU' };

function savedLanguage(key) {
  try {
    const value = localStorage.getItem(key);
    if (Object.hasOwn(LANGUAGES, value)) return value;
  } catch {}
  return undefined;
}

const urlLanguage = new URLSearchParams(location.search).get('lang');
export const appLanguage = inAdminBuilder ? 'de'
  : (Object.hasOwn(LANGUAGES, urlLanguage) ? urlLanguage : savedLanguage(LANGUAGE_KEY) || 'de');

export const text = (german, english, spanish, russian) => {
  if (appLanguage === 'de') return german;
  if (appLanguage === 'es') return spanish ?? ADDITIONAL_COPY.get(english)?.[0] ?? english ?? german;
  if (appLanguage === 'ru') return russian ?? ADDITIONAL_COPY.get(english)?.[1] ?? english ?? german;
  return english ?? german;
};
export const locale = LOCALES[appLanguage];
export const contentLanguage = appLanguage === 'de' ? 'de' : 'en';
export const preferredLanguage = (key) => {
  const saved = savedLanguage(key);
  return saved === 'de' || saved === 'en' ? saved : contentLanguage;
};

const LABELS = {
  'Dein COD-Update': 'Your COD update',
  'Aktuelle Infos': 'Latest updates',
  'Streamerprofil': 'Streamer profile',
  'Aktive Filter': 'Active filters',
  'Aktualität der Meldungen': 'News status',
  'Aktuell sind keine Termine eingetragen.': 'There are no upcoming events.',
  'Akzeptieren & App öffnen →': 'Accept and open app →',
  'Alle': 'All',
  'Alle Distanzen': 'All ranges',
  'Alle Modi': 'All modes',
  'Alle Seasons': 'All seasons',
  'Alle Setups': 'All setups',
  'Alle Streamer': 'All streamers',
  'Alle Waffen': 'All weapons',
  'Allrounder': 'All-round',
  'Anleitung': 'App guide',
  'AR · Sturmgewehr': 'AR · Assault rifle',
  'Ansicht': 'View',
  'App liken': 'Like the app',
  'Aufsätze': 'Attachments',
  'Ausrüstung und Extras': 'Equipment and perks',
  'Auswahl': 'Selection',
  'Bauen': 'Build',
  'Beiträge verwalten': 'Manage your posts',
  'Beliebteste': 'Most liked',
  'Bild speichern': 'Save image',
  'Bildexport': 'Export image',
  'Bitte bestätige vor der Nutzung unsere Nutzungsbedingungen. Du brauchst kein Benutzerkonto.': 'Please accept our terms of use to continue. You do not need an account.',
  'Community-Ranking': 'Community ranking',
  'Dann loslegen.': 'Then get started.',
  'Datenschutz': 'Privacy policy',
  'Die Bestätigung ist keine Einwilligung zur Veröffentlichung. Diese wird vor einem Upload separat abgefragt. Die Bestätigung wird auf diesem Gerät gespeichert und bei Serververbindung mit Zeit und Fassung protokolliert.':
    'Consent to publish is requested separately before upload. Your acceptance is stored on this device. When the server is available, it records the time and version.',
  'Einsatzdistanz': 'Effective range',
  'Einstellung suchen': 'Find a setting',
  'Einstellung suchen …': 'Search settings …',
  'Einstellungen': 'Settings',
  'Einstellungen herunterladen': 'Download settings',
  'Einstellungsbereiche': 'Settings categories',
  'Eigene Angabe': 'Custom entry',
  'Eigenen Aufsatz hinzufügen': 'Add a custom attachment',
  'Extra 1': 'Perk 1',
  'Extra 2': 'Perk 2',
  'Extra 3': 'Perk 3',
  'Extra-Cola': 'Perk-a-Cola',
  'Feldaufrüstung': 'Field upgrade',
  'Filter zurücksetzen': 'Reset filters',
  'Finde passende Werte für dein Setup. Öffne eine Einstellung, um zu sehen, was sie im Spiel verändert.':
    'Find the right values for your setup. Open any setting to see what it changes in the game.',
  'Ganze Loadouts': 'Full loadouts',
  'Ganzes Loadout': 'Full loadout',
  'Geprüfte Newsquellen': 'Checked news sources',
  'Große Distanz': 'Long range',
  'Grunddesign': 'Default design',
  'Hauptmenü': 'Main menu',
  'Hilfe': 'Help',
  'Ich habe die Nutzungsbedingungen gelesen und akzeptiere sie.': 'I have read and accept the terms of use.',
  'Impressum': 'Legal notice',
  'Inhalt melden': 'Report content',
  'Kategorie': 'Category',
  'Kommende Termine': 'Upcoming events',
  'Kurz lesen.': 'Read this first.',
  'Kurze Distanz': 'Short range',
  'LOADOUTS AUS DER COMMUNITY': 'COMMUNITY LOADOUTS',
  'Leere Werte anzeigen': 'Show settings without values',
  'Loadout bauen': 'Build a loadout',
  'Loadout der Woche': 'Loadout of the week',
  'Loadout duplizieren': 'Duplicate loadout',
  'Loadout melden': 'Report loadout',
  'Loadout wird geladen …': 'Loading loadout …',
  'Loadout-Titel': 'Loadout title',
  'Löschen': 'Delete',
  'META der Season': 'Season META',
  'MW4-Einstellungen': 'MW4 settings',
  'Meine Beiträge': 'My posts',
  'Meine Beiträge / löschen': 'View or delete my posts',
  'Meine Daten löschen': 'Delete my data',
  'Meine Loadouts': 'My loadouts',
  'Meine Meldungen': 'My reports',
  'Meldungen filtern': 'Filter news',
  'Meldungen laden': 'Refresh news',
  'Meldungen werden geladen …': 'Loading news …',
  'Meldungen, Patchnotes und Turniere': 'News, patch notes and tournaments',
  'Mittlere Distanz': 'Medium range',
  'Munitions-Mod': 'Ammo mod',
  'Modus': 'Mode',
  'Modus wählen': 'Choose mode',
  'Nahkampf': 'Melee',
  'Neueste': 'Newest',
  'Neueste passende Meldung': 'Latest matching story',
  'Nicht akzeptieren': 'Decline',
  'Nur Primärwaffe': 'Primary weapon only',
  'Nur Sekundärwaffe': 'Secondary weapon only',
  'Nur Streamer': 'Streamers only',
  'Nutzungsbedingungen werden geladen …': 'Loading terms of use …',
  'Nutzungsregeln': 'Terms of use',
  'Offizielle COD- und CDL-Quellen werden auf dem Server im eingerichteten Zeitplan geprüft.':
    'Official Call of Duty and CDL sources are checked regularly.',
  'DMR · Präzisionsgewehr': 'DMR · Marksman rifle',
  'Pistole': 'Pistol',
  'Primär': 'Primary',
  'Primärwaffe': 'Primary weapon',
  'Primärwaffen': 'Primary weapons',
  'Primärausrüstung': 'Lethal equipment',
  'Privat speichern': 'Save privately',
  'Ranking-Filter': 'Ranking filters',
  'Schließen': 'Close',
  'Schrotflinte': 'Shotgun',
  'Sekundär': 'Secondary',
  'Sekundärwaffe': 'Secondary weapon',
  'Sekundärwaffen': 'Secondary weapons',
  'Setup kopieren': 'Copy setup',
  'SMG · Maschinenpistole': 'SMG · Submachine gun',
  'Spezialwaffe': 'Special weapon',
  'Skin wählen': 'Choose skin',
  'Sortierung': 'Sort by',
  'Spiel': 'Game',
  'Spiel wählen': 'Choose game',
  'Spieler': 'Player',
  'Spielereinstellungen': 'Game settings',
  'Sprache der Ausrüstung': 'Equipment language',
  'Sprache der Einstellungen': 'Settings language',
  'Sprache für Aufsätze und Ausrüstung': 'Attachments and equipment language',
  'Taktikausrüstung': 'Tactical equipment',
  'Tippe einen Slot an und wähle deinen Aufsatz.': 'Tap a slot and choose an attachment.',
  'Umfang': 'Scope',
  'Untermenüs': 'Submenus',
  'Unterstützung und Feedback': 'Support and feedback',
  'Veröffentlichen': 'Publish',
  'Veröffentlichen als': 'Publish as',
  'Waffe': 'Weapon',
  'Waffe wählen': 'Choose weapon',
  'Waffen': 'Weapons',
  'Waffen-Season': 'Weapon season',
  'Waffen-Season optional. Bei gewählter Distanz gilt für neue Beiträge standardmäßig die aktive Season.':
    'Weapon season is optional. When a range is selected, new posts default to the active season.',
  'Waffencheck': 'Check weapon',
  'Waffenübersicht': 'Weapon catalogue',
  'Weitere Filter': 'More filters',
  'Weitere Meldungen': 'More news',
  'Werfer': 'Launcher',
  'Wähle dein Loadout. Lade es als Bild herunter.': 'Pick a loadout and download it as an image.',
  'Wähle, welche Einstellungen auf die Bilder kommen.': 'Choose which settings to include in the images.',
  'eUpdate Rangliste': 'eUpdate ranking',
  'z. B. Kleine Karten': 'e.g. Small maps',
  'Übernehmen': 'Apply',
  '← Loadout bauen': '← Build a loadout',
  '← Zur Rangliste': '← Back to ranking',
  '↻ Neu laden': '↻ Refresh',
};

export function label(german) {
  if (Object.hasOwn(LABELS, german)) return text(german, LABELS[german]);
  return german;
}

// Called on the initial HTML and on each imported view before it receives application data.
export function localizeStatic(root) {
  if (appLanguage === 'de') return;
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (!node.parentElement || node.parentElement.closest('script, style, pre, [lang]:not(html)')) continue;
    const german = node.nodeValue.trim().replace(/\s+/g, ' ');
    const translated = label(german);
    if (translated !== german) node.nodeValue = node.nodeValue.replace(/\S[\s\S]*\S|\S/, translated);
  }
  for (const attribute of ['aria-label', 'placeholder', 'title', 'data-title', 'alt']) {
    const elements = [...root.querySelectorAll('[' + attribute + ']')];
    if (root.hasAttribute(attribute)) elements.unshift(root);
    for (const element of elements) {
      const german = element.getAttribute(attribute);
      const translated = label(german);
      if (translated !== german) element.setAttribute(attribute, translated);
    }
  }
}

export function switchLanguage(next) {
  if (!Object.hasOwn(LANGUAGES, next) || next === appLanguage) return;
  const url = new URL(location.href);
  try {
    for (const key of [ATTACHMENT_LANGUAGE_KEY, SETTINGS_LANGUAGE_KEY, LANGUAGE_KEY]) {
      localStorage.setItem(key, next);
    }
    url.searchParams.delete('lang');
  } catch {
    url.searchParams.set('lang', next);
  }
  location.replace(url);
}

export function mountAppLanguage() {
  if (inAdminBuilder) return;
  document.documentElement.lang = appLanguage;
  localizeStatic(document.body);
  const container = document.querySelector('.terms-brand');
  if (container) {
    const select = document.createElement('select');
    select.className = 'app-language-switch';
    select.setAttribute('aria-label', text('Sprache', 'Language', 'Idioma', 'Язык'));
    for (const [id, name] of Object.entries(LANGUAGES)) {
      const option = new Option(name, id, false, id === appLanguage);
      option.lang = id;
      select.add(option);
    }
    select.addEventListener('change', () => switchLanguage(select.value));
    container.append(select);
  }
}
