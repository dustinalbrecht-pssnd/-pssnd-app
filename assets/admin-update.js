import { profileImageData } from './profil-bilder.js';
import { WEAPON_DISTANCES, distanceName } from './waffenprofil.js';
import { renderMetaCard } from './meta-card.js?v=2.7.0';

const MODES = { wz: 'Warzone', resurgence: 'Resurgence', mp: 'Multiplayer', dmz: 'DMZ', ranked: 'Ranked' };
const CLASSES = { ar: 'Sturmgewehre', smg: 'SMG', dmr: 'DMR', sniper: 'Sniper', shotgun: 'Schrotflinten',
  lmg: 'LMG', br: 'Kampfgewehre', pistol: 'Pistolen', launcher: 'Werfer', melee: 'Nahkampf', special: 'Spezialwaffen' };
const TYPES = { status: 'Serverstatus', issue: 'Bekannter Fehler', patch: 'Patchänderung', event: 'Event',
  reward: 'Belohnung oder kostenloser Inhalt', trend: 'Belegter Trend', comeback: 'Comeback-Hinweis',
  settings: 'Comeback · Spieleinstellung' };
const PLATFORMS = { all: 'Alle', pc: 'PC', ps: 'PlayStation', xbox: 'Xbox', switch2: 'Switch 2' };
const STATES = { success: 'Gespeichert', partial: 'Teilweise gespeichert', failed: 'Fehlgeschlagen', running: 'Läuft',
  queued: 'Vorgemerkt', meta_partial: 'Eine Distanz belegt', guides_only: 'Waffencheck aktualisiert', no_meta: 'Noch keine bestätigte Meta',
  upcoming: 'Start mit Season 2', weapon_scan: 'Einzelprüfung gespeichert', waiting: 'Keine weiteren Prüfungen offen',
  no_evidence: 'Kein belegtes Setup gefunden',
  in_progress: 'Eine Recherche läuft bereits', budget_reached: 'Das verbleibende Monatsbudget reicht für diesen Lauf nicht aus',
  disabled: 'KI deaktiviert', missing_secret: 'OpenAI-Secret fehlt', cooldown: 'Rechercheintervall noch aktiv',
  budget_or_busy: 'Budget erreicht oder Recherche läuft', mode_disabled: 'Modus ist für die Recherche deaktiviert', unavailable: 'Recherche nicht verfügbar' };
const MESSAGES = {
  patch_source_unavailable: 'Die offiziellen Patchnotes für diesen Modus konnten nicht bestätigt werden. Für den Modus fallen 0 € an.',
  insufficient_patch_evidence: 'Es fehlt eine bestätigte Patchquelle.',
  insufficient_loadout_evidence: 'Früherer Lauf ohne übernommene Builds.',
  incomplete_research: 'Die Suche oder Modellantwort war unvollständig.',
  invalid_research_json: 'Die Modellantwort konnte nicht gelesen werden.',
  openai_400: 'OpenAI hat die Anfrage abgelehnt (openai_400).',
  openai_401: 'OpenAI hat den API-Schlüssel abgelehnt (openai_401).',
  openai_403: 'OpenAI hat den API-Zugriff verweigert (openai_403). Prüfe die Berechtigungen im API-Projekt.',
  openai_429: 'OpenAI meldet ein Anfragelimit (openai_429). Prüfe die API-Abrechnung und Nutzungslimits.',
  openai_timeout: 'Die OpenAI-Anfrage hat das Zeitlimit erreicht.',
  research_failed: 'Die Recherche konnte nicht abgeschlossen werden.',
};
const euro = n => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format((n || 0) / 1e6);
const usd = n => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format((n || 0) / 1e6);
const when = value => value ? new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }) : '–';
const bool = value => value ? ' checked' : '';
const options = (values, selected, h) => Object.entries(values).map(([id, name]) =>
  `<option value="${h(id)}"${id === selected ? ' selected' : ''}>${h(name)}</option>`).join('');
const timestamp = value => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const actualTime = input => input ? new Date(input).toISOString() : '';
const selectModes = (selected, h) => `<fieldset class="update-modes"><legend>Spielmodi</legend>
  ${Object.entries(MODES).map(([mode,name]) => `<label><input type="checkbox" name="mode" value="${mode}"${bool(selected?.includes(mode))}>${h(name)}</label>`).join('')}</fieldset>`;

export function mountAdminUpdate({ request, note, esc: h, catalogue }) {
  const areas = Object.fromEntries(Object.entries({ update: 'adminUpdate', intel: 'adminIntel', streamerprofiles: 'adminStreamer' })
    .map(([view, id]) => [view, { panel: document.getElementById(id + 'Panel'), message: document.getElementById(id + 'Message') }]));
  let records;
  let view;
  let codes = [];
  let generation = 0;
  const busy = new Set();
  let researchFeedback = {};
  let reviewMode = 'wz';
  let reviewChoice = '';
  let weaponMode = 'wz';
  let editingWeapon = '';
  let weaponSearch = '';
  let weaponClass = '';
  let boardMode = 'wz';
  let boardClass = '';
  let boardDistance = '';
  let boardState = 'current';
  const normal = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const categoryOf = weapon => weapon.cls === 'marksman' ? 'dmr' : weapon.cls;
  const modeForWeapon = () => weaponMode === 'resurgence' ? 'wz' : weaponMode;
  const available = weapon => weapon.active !== false && (!weapon.modes?.length || weapon.modes.includes(modeForWeapon()));
  const weaponControl = weapon => records.weaponControls?.find(item => item.mode === weaponMode && item.weapon === weapon.id);
  const notifyMeta = () => {
    try { localStorage.setItem('eupdate_meta_updated', String(Date.now())); } catch {}
  };

  function status(area, text, error = false) {
    const { message } = area;
    message.textContent = text;
    message.classList.toggle('error', error);
  }

  function showResearchFeedback(feedback = researchFeedback) {
    researchFeedback = feedback;
    const { panel } = areas.update;
    const form = panel.querySelector('[data-update-form="refresh"]');
    if (!form || !records) return;
    const { text = '', pending = false, error = false, results = [] } = feedback;
    const button = form.querySelector('button');
    const notice = panel.querySelector('#updateResearchFeedback');
    const outcomes = panel.querySelector('#updateResearchResults');
    button.disabled = pending || !records.config.enabled || !records.secretConfigured;
    button.textContent = pending ? 'Recherche läuft …' : records.weaponScan?.some(item => item.state === 'pending') ?
      'Offene Waffen weiter recherchieren' : 'Jetzt alle Spielmodi recherchieren';
    notice.textContent = text;
    notice.classList.toggle('error', error);
    outcomes.hidden = !results.length;
    const coverage = item => {
      const entries = Object.entries(item.classCoverage || {});
      if (!entries.length) return '';
      const checked = entries.filter(([,state]) => state !== 'unchecked').length;
      const missing = entries.filter(([,state]) => state === 'unchecked').map(([key]) => CLASSES[key]);
      return ' · ' + checked + ' von ' + entries.length + ' Waffenklassen geprüft' +
        (missing.length ? ' · Prüfung offen bei ' + h(missing.join(', ')) : '');
    };
    outcomes.innerHTML = results.map(item => `<li><b>${h(MODES[item.mode])}</b>
      <span>${h(STATES[item.status] || item.status)}${item.error ? ' · ' + h(MESSAGES[item.error] || item.error) :
        (item.ranges?.length ? ' · ' + h(item.ranges.map(range => distanceName(range, 'de')).join(', ')) :
          Array.isArray(item.ranges) && item.status !== 'weapon_scan' ? ' · Für die Meta fehlt ein aktuelles Setup mit belegter Distanz' : '') +
        (item.guideCount ? ' · ' + h(item.guideCount) + ' für den Waffencheck' : '') +
        (item.classes?.length ? ' · ' + h(item.classes.map(category => CLASSES[category]).filter(Boolean).join(', ')) : '') +
        coverage(item) +
        (Number.isInteger(item.weaponTargets) ? ' · ' + item.weaponChecked + ' von ' + item.weaponTargets + ' Einzelprüfungen belegt' : '') +
        (Number.isInteger(item.sourceCount) ? ' · ' + item.sourceCount + ' Quellen gesichtet' : '')}</span></li>`).join('');
  }
  async function load() {
    const target = view;
    const area = areas[target];
    if (!area) return;
    const version = ++generation;
    status(area, 'Daten werden geladen …');
    try {
      const [next, invitations] = await Promise.all([
        request('/api/admin/update'), target === 'streamerprofiles' ? request('/api/admin/creator-codes') : null,
      ]);
      if (version !== generation) return;
      records = next;
      if (invitations) codes = invitations.codes;
      render(target);
      status(area, '');
    } catch (error) {
      if (version === generation) status(area, error.message, true);
    }
  }

  function configMarkup() {
    const { config, budget, currency, secretConfigured } = records;
    const latest = records.runs.find(item => ['success', 'meta_partial'].includes(item.status));
    const spent = budget.invoice && Number.isFinite(budget.invoice.usd) ? usd(budget.invoice.usd) : '';
    const coverage = (records.guideCounts || []).reduce((total, item) => total + item.total, 0);
    return `<section class="update-panel admin-research">
      <div class="admin-research-top"><h2>Recherche starten</h2><span class="admin-state">${config.enabled ? 'Aktiv' : 'Pausiert'}</span></div>
      <p class="update-research-modes" id="updateResearchModes">Nach der ersten Übersicht prüft der Worker jede Waffe pro Modus einzeln. Offene Waffen folgen in weiteren Runden.</p>
      ${secretConfigured ? '' : '<p class="notice error">OPENAI_API_KEY fehlt im Worker.</p>'}
      <form data-update-form="refresh">
        <button type="submit" class="primary" aria-describedby="updateResearchModes updateResearchFeedback">Jetzt alle Spielmodi recherchieren</button>
      </form>
      <div class="admin-research-stats">
        <div><small>OpenAI-Abrechnung${spent ? ' · ' + h(budget.invoice.month) : ''}</small><b>${h(spent || 'Im OpenAI-Dashboard')}</b>
          <a href="https://platform.openai.com/settings/organization/analytics/spend" target="_blank" rel="noopener noreferrer">Ausgaben ansehen ↗</a></div>
        <div><small>eUpdate-Monatslimit</small><b>${euro(budget.maximum)}</b></div>
        <div><small>Zuletzt mit belegter Distanz</small><b>${h(when(latest?.finished))}</b></div>
        <div><small>Aktuelle Waffencheck-Empfehlungen im Speicher</small><b>${h(coverage)}</b></div>
      </div>
      <details class="update-billing-detail"><summary>Budgetprüfung und Abrechnung</summary>
        <p>Für die Budgetprüfung berücksichtigt der Worker im Monat ${h(budget.month)} insgesamt <b>${euro(budget.committed ?? budget.euro)}</b>.</p>
        ${budget.reserved ? `<p>Davon für laufende Anfragen reserviert · <b>${euro(budget.reserved)}</b>.</p>` : ''}
        ${budget.earlier ? `<p>Davon ältere Sicherheitsbuchungen ohne Nutzungsdaten · <b>${euro(budget.earlier)}</b>.</p>` : ''}
        ${Number.isFinite(budget.estimated) ? `<p>Aus erfassten Anfragen geschätzt · <b>${euro(budget.estimated)}</b>.</p>` : ''}
        <p>${spent ? 'OpenAI-Daten vom ' + h(when(budget.invoice.checkedAt)) + ' für das verknüpfte Projekt.' :
          budget.billingConfigured ? 'Die Projektabrechnung ist gerade nicht abrufbar.' : 'Für die automatische Abrechnung fehlen im Worker OPENAI_COSTS_ADMIN_KEY und OPENAI_PROJECT_ID.'}</p>
      </details>
      <p class="notice update-research-feedback" id="updateResearchFeedback" role="status" aria-atomic="true"></p>
      <ul class="update-log" id="updateResearchResults" hidden></ul>
      ${scanProgress()}
      <details><summary>Automatik und Quellen · ${config.domains.length} Domains</summary>
        <form data-update-form="config">
          <label class="update-check"><input name="enabled" type="checkbox"${bool(config.enabled)}>Recherche aktiv</label>
          <p>Cloudflare-Zeitplan zuletzt ausgelöst · ${h(when(records.lastScheduledAt))}</p>
          <label>Meta-Intervall in Stunden<input type="number" name="interval" min="2" max="336" step="1" value="${config.interval}" required></label>
          <p>336 Stunden entsprechen 14 Tagen. News und bekannte Fehler werden täglich geprüft.</p>
          <label class="update-check"><input name="autoPatch" type="checkbox"${bool(config.autoPatch)}>Bei bestätigten Waffenänderungen früher recherchieren</label>
          <label>Erlaubte Quellen-Domains<textarea name="domains" rows="8" required>${h(config.domains.join('\n'))}</textarea></label>
          <p>${records.model ? `Recherchemodell ${h(records.model)}. ` : ''}Der Worker rechnet bei der Budgetprüfung einen Sicherheitspuffer ein.${currency?.day ? ' EZB-Wechselkurs vom ' + h(currency.day) + '.' : ''}</p>
          <button type="submit" class="primary">KI-Einstellungen speichern</button>
        </form>
      </details>
      <details><summary>Recherche- und Fehlerprotokoll</summary>
        ${records.runs.length ? `<ul class="update-log">${records.runs.map(item =>
          `<li><b>${h(when(item.started))} · ${h(MODES[item.mode])}</b><span>${h(STATES[item.status] || item.status)}${item.reason === 'balance' ? ' · Waffen-Balancing' : ''}
          · ${Number.isFinite(item.usage_eur) ? 'geschätzt ' + euro(item.usage_eur) : 'Budgetbuchung ' + euro(item.cost_eur)}${item.error ? ' · ' + h(MESSAGES[item.error] || item.error) : ''}</span></li>`).join('')}</ul>` :
          '<p>Es liegt noch kein Recherchelauf vor.</p>'}
      </details></section>`;
  }

  function scanProgress() {
    if (!records.weaponScan?.length) return '';
    const weapons = new Map(catalogue().weapons.map(weapon => [weapon.id,weapon.name]));
    const progress = { found: 'Beleg gefunden', no_evidence: 'Gesucht · kein belegtes Setup',
      pending: 'Offen', unverified: 'Prüfung nicht bestätigt' };
    return `<details class="update-scan-progress"><summary>Einzelprüfungen nach Spielmodus</summary>
      ${Object.entries(MODES).map(([mode, label]) => {
        const entries = records.weaponScan.filter(item => item.mode === mode);
        if (!entries.length) return '';
        const checked = entries.filter(item => ['found','no_evidence'].includes(item.state)).length;
        const pending = entries.filter(item => item.state === 'pending').length;
        return `<details><summary>${h(label)} · ${checked} von ${entries.length} geprüft${pending ? ' · ' + pending + ' offen' : ''}</summary>
          <ul class="update-log">${entries.map(item => `<li><b>${h(weapons.get(item.weapon) || item.weapon)}</b>
            <span>${h(progress[item.state] || item.state)}</span></li>`).join('')}</ul></details>`;
      }).join('')}</details>`;
  }

  function metaCardFields(item, slots) {
    const aliases = { reargrip:'grip', ammunition:'ammo', scope:'optic', mag:'magazine', triggeraction:'trigger', apexattachment:'apex' };
    const parts = new Map((item.build.weapons?.[0]?.parts || []).map(part => {
      const key = normal(part.slot);
      return [aliases[key] || key, part.name];
    }));
    return `<div class="admin-meta-card-fields">${Object.entries(slots).filter(([id]) => parts.has(id)).map(([id,title]) =>
      `<label>${h(title)}<input name="part-${h(id)}" maxlength="100" value="${h(parts.get(id))}"></label>`).join('')}</div>
      <details class="admin-meta-extra-parts"><summary>Weitere Aufsatzplätze</summary><div class="admin-meta-card-fields">
      ${Object.entries(slots).filter(([id]) => !parts.has(id)).map(([id,title]) =>
        `<label>${h(title)}<input name="part-${h(id)}" maxlength="100"></label>`).join('')}</div></details>`;
  }

  function adminMetaCard(item, place, catalog) {
    const control = records.entryControls?.find(row => row.mode === boardMode && row.item === item.item);
    const weapon = catalog.weapons.find(weapon => weapon.id === item.build.weaponId ||
      [weapon.name,weapon.en,weapon.de].some(name => normal(name) === normal(item.name)));
    const art = weapon && catalog.image(weapon)?.src;
    const card = renderMetaCard({ name: item.name, label: CLASSES[item.category] || 'Loadout',
      summary: item.summary?.de || item.summary?.en,
      placement: place ? 'Platz ' + place : '', facts: [MODES[boardMode], distanceName(item.distance,'de'),
        item.editorial ? 'Redaktionell' : 'eUpdate AI', boardState === 'archived' && item.season ? 'Season ' + item.season : ''],
      date: item.checkedAt, dateLabel: when(item.checkedAt),
      art: art ? `<div class="v2-feature-weapon"><img src="${h(art)}" alt="" loading="lazy"></div>` : '' }, h);
    const formData = `data-update-form="meta-card" data-mode="${h(boardMode)}" data-item="${h(item.item)}"
      data-snapshot="${h(item.snapshotId)}" data-revision="${h(control?.revision)}"`;
    if (!Array.isArray(records.entryControls)) return `<article class="admin-meta-card">${card}</article>`;
    return `<article class="admin-meta-card">${card}
      <form class="admin-meta-card-actions" ${formData}>
        ${boardState === 'current' ? `
          <button type="submit" value="hide">Ausblenden</button><button type="submit" value="archive">Ins Archiv</button>
          ${control?.state === 'edited' ? '<button type="submit" value="auto">Automatik übernehmen</button>' : ''}` :
          '<button type="submit" value="restore">Wieder für Meta zulassen</button>'}
      </form>
      ${boardState === 'current' ? `<details class="admin-meta-edit"><summary>Bearbeiten</summary>
        <form ${formData}><label>Beschreibung auf Deutsch<textarea name="de" maxlength="280" rows="2">${h(item.summary?.de)}</textarea></label>
          <label>Beschreibung auf Englisch<textarea name="en" maxlength="280" rows="2">${h(item.summary?.en)}</textarea></label>
          ${metaCardFields(item, catalog.slots)}
          <button class="primary" type="submit" value="edit">Änderung speichern</button>
        </form></details>` : ''}</article>`;
  }

  function metaBoardMarkup() {
    const publication = records.publication?.[boardMode];
    const extant = records.entryControls?.filter(item => item.mode === boardMode && item.state === boardState) || [];
    const published = publication?.overall || Object.values(publication?.classes || {});
    let items = extant;
    if (boardState === 'current') {
      items = boardDistance ? publication?.distances?.[boardDistance] || [] :
        boardClass ? publication?.classLists?.[boardClass] || published : published;
    }
    items = items.filter(item => (!boardClass || item.category === boardClass) &&
      (boardState === 'current' || !boardDistance || item.distance === boardDistance));
    const catalog = catalogue();
    return `<section class="update-panel admin-meta-board" id="adminMetaBoard">
      <div class="admin-meta-heading"><h2>eUpdate-Meta</h2><a href="./Meta/?mode=${h(boardMode)}" target="_blank" rel="noopener noreferrer">Öffentliche Meta öffnen ↗</a></div>
      <div class="admin-meta-controls">
        <label>Spielmodus<select data-meta-board="mode">${options(MODES,boardMode,h)}</select></label>
        <label>Waffenklasse<select data-meta-board="class">${options({ '':'Alle Waffenklassen',...CLASSES },boardClass,h)}</select></label>
        <label>Gefechtsdistanz<select data-meta-board="distance">${options({ '':'Alle Distanzen',...WEAPON_DISTANCES },boardDistance,h)}</select></label>
        <label>Ansicht<select data-meta-board="state">${options({ current:'Aktuelles Ranking',hidden:'Ausgeblendet',archived:'Archiv' },boardState,h)}</select></label>
      </div>
      ${publication?.upcoming ? '<p>Ranked startet mit Season 2.</p>' : ''}
      ${items.length ? `<div class="admin-meta-deck">${items.map((item,index) =>
        adminMetaCard(item, boardState === 'current' && items.length > 1 ? index + 1 : 0, catalog)).join('')}</div>` :
        !publication?.upcoming ? '<p>Für diese Auswahl gibt es keine Loadouts.</p>' : ''}
    </section>`;
  }

  function reviewMarkup() {
    const publication = records.publication?.[reviewMode];
    const entries = records.history.filter(record => record.mode === reviewMode).flatMap(record => [
      ...record.recommendations.map(entry => ({ record, id: entry.id || entry.build.weaponId, entry })),
      ...record.pro.map(entry => ({ record, id: 'pro:' + entry.id, entry, creator: entry.name })),
    ].map(item => ({ ...item, key: record.id + ':' + item.id,
      name: item.entry.build.weapons?.map(weapon => weapon.name).join(' / ') || item.entry.build.weaponId,
      current: !publication?.upcoming && Boolean(publication?.patchDate) &&
        (!publication.balanceDate || (record.patchDate >= publication.balanceDate &&
          (!record.balanceKey || record.balanceDate !== publication.balanceDate || record.balanceKey === publication.balanceKey))) &&
        Date.now() - Date.parse(record.researchedAt) <= (records.metaFreshDays || 4) * 86_400_000,
    })));
    const selected = entries.find(item => item.key === reviewChoice) || entries.find(item => item.current && !item.creator) || entries[0];
    reviewChoice = selected?.key || '';
    const choiceGroup = (title, items) => items.length ? `<optgroup label="${title}">${items.map(({ record, entry, name, key, creator }) => {
      const caption = [name, CLASSES[entry.category], distanceName(entry.distance, 'de'), creator,
        record.season ? 'Season ' + record.season : '', when(record.researchedAt)].filter(Boolean).join(' · ');
      return `<option value="${h(key)}"${reviewChoice === key ? ' selected' : ''}>${h(caption)}</option>`;
    }).join('')}</optgroup>` : '';
    const link = (key, item, category) => {
      const params = new URLSearchParams({ mode: reviewMode, [category ? 'class' : 'distance']: key });
      return `<li><span>${h(category ? CLASSES[key] : distanceName(key, 'de'))}</span>
        <a href="./Meta/?${h(params)}" target="_blank" rel="noopener noreferrer">${h(item.name)} ↗</a>
        ${item.editorial ? '<small>Manuell</small>' : ''}</li>`;
    };
    const publicChoices = [
      ...Object.entries(publication?.classes || {}).map(([category, item]) => link(category, item, true)),
      ...Object.entries(publication?.picks || {}).map(([distance, item]) => link(distance, item, false)),
    ];
    return `<section class="update-panel" id="adminMetaReview"><h2>Historie und Empfehlungen</h2>
      <div class="update-meta-selectors">
        <label>1. Spielmodus<select data-review-mode>${options(MODES, reviewMode, h)}</select></label>
        <label>2. Loadout<select data-review-choice${selected ? '' : ' disabled'}>
          ${choiceGroup('Aktueller Patch', entries.filter(item => item.current && !item.creator))}
          ${choiceGroup('Archiv', entries.filter(item => !item.current && !item.creator))}
          ${choiceGroup('Creator-Loadouts', entries.filter(item => item.creator))}
          ${selected ? '' : '<option>Kein Loadout vorhanden</option>'}
        </select></label>
      </div>
      ${selected ? reviewForm(selected, publication) : `<p>${publication?.upcoming ? 'Dieser Modus ist noch nicht verfügbar.' : 'Für diesen Spielmodus liegt noch kein recherchiertes Loadout vor.'}</p>`}
      <details class="update-current-publication"><summary>Öffentliche Meta für ${h(MODES[reviewMode])}</summary>
        ${publicChoices.length ? `<ul class="update-publication">${publicChoices.join('')}</ul>` : '<p>Für diesen Modus ist noch keine Empfehlung öffentlich sichtbar.</p>'}
      </details></section>`;
  }

  function reviewForm({ record, id, entry, creator, name, current }, publication) {
    const review = records.reviews.find(item => item.snapshot_id === record.id && item.item === id);
    const correction = review && JSON.parse(review.override || '{}');
    const notes = correction?.summary || correction?.note || {};
    const links = creator ? [entry.source] : entry.sources || [];
    const parts = entry.build.weapons?.flatMap(weapon => weapon.parts) || Object.values(entry.build.attachments || {}).flat();
    const isActive = item => item?.item === id && item.snapshotId === record.id;
    const activeRange = Object.entries(publication?.picks || {}).find(([, item]) => isActive(item))?.[0];
    const activeClass = isActive(publication?.classes?.[entry.category]);
    const manual = (activeClass && publication.classes[entry.category].editorial) || publication?.picks?.[activeRange]?.editorial;
    const canPublish = current && !creator;
    const publicPlace = [activeClass && CLASSES[entry.category], activeRange && distanceName(activeRange, 'de')].filter(Boolean).join(' · ');
    const description = publicPlace ? 'Sichtbar · ' + publicPlace : review?.state === 'blocked' ? 'Ausgeblendet' : canPublish ? 'Zur Freigabe verfügbar' : 'Im Archiv';
    const destinations = { ...(CLASSES[entry.category] && { class: 'Waffenklasse · ' + CLASSES[entry.category] }),
      short: distanceName('short', 'de'), long: distanceName('long', 'de') };
    return `<form class="update-review" data-update-form="review" data-snapshot="${h(record.id)}" data-item="${h(id)}">
      <h3>${h(creator ? creator + ' · ' + name : name)}</h3>
      <p><b>${h(description)}</b> · ${h(when(record.researchedAt))}</p>
      <ul class="update-meta-parts">${parts.map(part => `<li>${h(part.name)}</li>`).join('')}</ul>
      <div class="update-review-actions">
        ${canPublish ? '<button name="action" value="approved" type="submit" class="primary">In Meta veröffentlichen</button>' : ''}
        ${manual || review?.state === 'blocked' ? '<button name="action" value="pending" type="submit">Automatik verwenden</button>' : ''}
        ${review?.state !== 'blocked' ? '<button name="action" value="blocked" type="submit">Setup ausblenden</button>' : ''}
      </div><p class="update-review-result" role="status"></p>
      ${canPublish ? `<details><summary>Öffentlichen Platz ändern</summary>
        <label>Platz<select name="destination">${options(destinations, CLASSES[entry.category] ? 'class' : activeRange || entry.distance, h)}</select></label></details>` : ''}
      <details><summary>Beschreibung und Quellen</summary>
        <p>${h(notes.de || entry.summary?.de || entry.note?.de)}</p>
        <label>Deutsch<input name="de" maxlength="280" value="${h(notes.de)}"></label>
        <label>Englisch<input name="en" maxlength="280" value="${h(notes.en)}"></label>
        <button name="action" value="copy" type="submit">Beschreibung speichern</button>
        <ul>${links.filter(source => source?.url).map(source => `<li><a href="${h(source.url)}" target="_blank" rel="noopener noreferrer">${h(source.title || source.url)}</a></li>`).join('')}</ul>
      </details></form>`;
  }

  function publishedWeapon(weapon) {
    const active = records.publication?.[weaponMode];
    const labels = [weapon.name, weapon.en, weapon.de, weapon.id.replace(/^mw4-/, '')].map(normal).filter(Boolean);
    const same = item => item.build?.weaponId === weapon.id || labels.includes(normal(item.name));
    const category = Object.values(active?.classes || {}).find(same);
    const range = Object.entries(active?.picks || {}).find(([, item]) => same(item));
    const saved = weaponControl(weapon)?.snapshotId;
    if (range && (!category || range[1].snapshotId === saved)) return { slot: range[0], ...range[1] };
    if (category) return { slot: 'class', ...category };
  }

  function weaponTiles(data) {
    const search = normal(weaponSearch);
    return data.weapons.map(weapon => {
      const state = weaponControl(weapon);
      const current = publishedWeapon(weapon);
      const category = categoryOf(weapon);
      const hidden = (weaponClass && category !== weaponClass) ||
        (search && ![weapon.name, weapon.en, weapon.de, weapon.id].some(value => normal(value).includes(search)));
      const art = data.image(weapon)?.src;
      const status = state?.hidden ? 'Ausgeblendet' : current ? current.editorial ? 'Redaktionell in Meta' : 'In Meta' :
        state?.saved ? 'Redaktionelles Loadout gespeichert' : available(weapon) ? 'Meta bearbeiten' : 'Für diesen Modus gesperrt';
      return `<button class="update-weapon-tile" type="button" data-edit-meta-weapon="${h(weapon.id)}"
        aria-pressed="${editingWeapon === weapon.id}"${hidden ? ' hidden' : ''}>
        ${art ? `<img src="${h(art)}" alt="" loading="lazy">` : ''}
        <strong>${h(weapon.name)}</strong><small>${h(CLASSES[category] || '')}</small><span>${status}</span>
      </button>`;
    }).join('');
  }

  function weaponEditor(weapon, data) {
    if (!weapon) return '<p>Wähle eine Waffenkachel aus.</p>';
    const state = weaponControl(weapon);
    const current = publishedWeapon(weapon);
    const source = current || state?.saved;
    const mode = modeForWeapon();
    const locked = !records.weaponControls || !available(weapon) || records.publication?.[weaponMode]?.upcoming;
    const catalogueParts = new Map([...data.attachments, ...(weapon.customAttachments || [])].map(part => [part.id, part]));
    const assigned = [...new Set([...(weapon.attachmentIds || []), ...(weapon.customAttachments || []).map(part => part.id)])]
      .map(id => catalogueParts.get(id)).filter(part => part && part.active !== false && (!part.modes?.length || part.modes.includes(mode)));
    const slotAlias = { reargrip: 'grip', ammunition: 'ammo', scope: 'optic', mag: 'magazine', triggeraction: 'trigger' };
    const equipped = new Map((source?.build?.weapons?.[0]?.parts || source?.build?.attachments?.[weapon.id] || [])
      .map(part => [slotAlias[normal(part.slot)] || normal(part.slot), part]));
    const category = categoryOf(weapon);
    const destinations = { class: 'Waffenklasse · ' + (CLASSES[category] || ''), short: distanceName('short', 'de'), long: distanceName('long', 'de') };
    if (weaponMode === 'mp' && ['lmg', 'dmr', 'sniper', 'launcher', 'special'].includes(category)) delete destinations.short;
    const selects = Object.entries(data.slots).map(([slot, title]) => {
      const parts = assigned.filter(part => part.slot === slot).sort((a, b) => (a.de || a.name).localeCompare(b.de || b.name, 'de'));
      const previous = equipped.get(slot);
      if (!parts.length && !previous) return '';
      const matched = previous && parts.find(part => part.id === previous.id ||
        [part.name, part.en, part.de].some(name => name && normal(name) === normal(previous.name)));
      const custom = Boolean(previous && !matched);
      return `<div class="update-weapon-part"><label>${h(title)}<select data-meta-weapon-part="${h(slot)}">
        <option value="">Kein Aufsatz</option>
        ${parts.map(part => `<option value="${h(part.id)}" data-name="${h(part.en || part.name)}"${matched?.id === part.id ? ' selected' : ''}>${h(part.de || part.name)}</option>`).join('')}
        <option value="custom"${custom ? ' selected' : ''}>Eigener Aufsatz</option>
      </select></label><label${custom ? '' : ' hidden'}>Name · ${h(title)}
        <input data-meta-weapon-part-name="${h(slot)}" maxlength="80" value="${custom ? h(previous.name) : ''}">
      </label></div>`;
    }).join('');
    return `<form class="update-weapon-editor" data-update-form="meta-weapon" data-weapon="${h(weapon.id)}" data-revision="${h(state?.revision)}">
      <h3>${h(weapon.name)}</h3>
      ${locked ? `<p>${records.weaponControls ? 'Diese Waffe ist für Veröffentlichungen in diesem Modus gesperrt.' : 'Für die Waffenverwaltung ist der zugehörige Worker erforderlich.'}</p>` : `
        <label>Öffentlicher Platz<select name="destination">${options(destinations, current?.slot || source?.distance || 'class', h)}</select></label>
        ${selects ? `<div class="update-weapon-parts">${selects}</div>` : '<p>Für diese Waffe stehen im Katalog keine Aufsätze zur Auswahl.</p>'}
        <details><summary>Beschreibung bearbeiten</summary>
          <label>Deutsch<textarea name="de" maxlength="280" rows="2">${h(source?.summary?.de)}</textarea></label>
          <label>Englisch<textarea name="en" maxlength="280" rows="2">${h(source?.summary?.en)}</textarea></label>
        </details>`}
      <div class="update-review-actions">
        ${!locked ? '<button name="action" value="publish" type="submit" class="primary">Meta veröffentlichen</button>' : ''}
        ${state?.saved && current?.snapshotId === state.snapshotId ? '<button name="action" value="auto" type="submit">Automatik wieder verwenden</button>' : ''}
        ${records.weaponControls ? state?.hidden ? '<button name="action" value="restore" type="submit">Wieder für Meta zulassen</button>' :
          '<button name="action" value="hide" type="submit">Aus Meta entfernen</button>' : ''}
      </div>
      <p class="update-review-result" role="status"></p>
    </form>`;
  }

  function metaWeaponsMarkup() {
    const data = catalogue();
    const groups = Object.fromEntries([...new Set(data.weapons.map(categoryOf))].filter(key => CLASSES[key]).map(key => [key, CLASSES[key]]));
    return `<section class="update-panel update-meta-weapons" id="adminMetaWeapons"><h2>Meta je Waffe</h2>
      <p>Wähle eine Waffe und lege die Aufsätze fest. Über „Aus Meta entfernen“ blendest du sie für den gewählten Spielmodus aus.</p>
      <div class="update-weapon-filter">
        <label>Spielmodus<select data-meta-weapon-mode>${options(MODES, weaponMode, h)}</select></label>
        <label>Klasse<select data-meta-weapon-class>${options({ '': 'Alle Waffenklassen', ...groups }, weaponClass, h)}</select></label>
        <label>Waffe suchen<input type="search" data-meta-weapon-search value="${h(weaponSearch)}" placeholder="z. B. AXION"></label>
      </div>
      <div class="update-weapon-tiles">${weaponTiles(data)}</div>
      <div id="adminMetaWeaponEditor">${weaponEditor(data.weapons.find(weapon => weapon.id === editingWeapon), data)}</div>
    </section>`;
  }

  function formContent(item = {}) {
    return `<form data-update-form="content" data-id="${h(item.id || 'new')}">
      <label>Typ<select name="kind">${options(TYPES, item.kind || 'patch', h)}</select></label>
      <label>Deutscher Titel<input name="titleDe" maxlength="105" value="${h(item.title?.de)}" required></label>
      <label>Englischer Titel<input name="titleEn" maxlength="105" value="${h(item.title?.en)}"></label>
      <label>Deutscher Kurztext<textarea name="detailDe" maxlength="520" required>${h(item.detail?.de)}</textarea></label>
      <label>Englischer Kurztext<textarea name="detailEn" maxlength="520">${h(item.detail?.en)}</textarea></label>
      <label>Quelle<input name="source" type="url" value="${h(item.source)}" required></label>
      <label>Veröffentlicht oder geprüft am<input name="date" type="date" value="${h(item.date || new Date().toISOString().slice(0,10))}" required></label>
      <div class="grid"><label>Gültig ab<input name="start" type="datetime-local" value="${timestamp(item.start)}"></label>
      <label>Gültig bis<input name="end" type="datetime-local" value="${timestamp(item.end)}"></label></div>
      <p>Bei Events und Angeboten legt „Gültig bis“ fest, wann sie automatisch aus der App verschwinden.</p>
      <label>Plattform<select name="platform">${options(PLATFORMS, item.platform || 'all', h)}</select></label>
      <label>Status<select name="severity">${options({ info:'Hinweis',normal:'Regelbetrieb bestätigt',warning:'Einschränkung',critical:'Störung' }, item.severity || 'info', h)}</select></label>
      ${selectModes(item.modes,h)}
      <label class="update-check"><input type="checkbox" name="visible"${bool(item.visible !== false)}>Öffentlich anzeigen</label>
      <button type="submit" class="primary">Information speichern</button>
    </form>`;
  }

  function profileForm(item) {
    const edit = Boolean(item);
    const current = item || {};
    const links = { twitch: 'Twitch', youtube:'YouTube', instagram:'Instagram', tiktok:'TikTok' };
    return `<form data-update-form="profile" data-profile="${h(current.slug)}">
      ${edit ? '' : `<label>Streamer-Code<select name="creatorId" required><option value="">Auswählen</option>${codes.map(code =>
        `<option value="${h(code.id)}">${h(code.name)}${!code.active ? ' · gesperrt' : ''}</option>`).join('')}</select></label>
        <label>Profiladresse<input name="slug" required maxlength="70" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="creator-name"></label>`}
      <label>Anzeigename<input name="name" maxlength="45" value="${h(current.name)}"></label>
      <label>Beschreibung<textarea name="bio" maxlength="520">${h(current.bio)}</textarea></label>
      <label>Spieleinstellungen<textarea name="settings" maxlength="650">${h(current.settings)}</textarea></label>
      <div class="grid">${Object.entries(links).map(([key,title]) =>
        `<label>${title}<input type="url" name="${key}" value="${h(current.channels?.[key])}"></label>`).join('')}</div>
      <label>Region<select name="flag">${options({ '': 'Offen', de: 'Deutsch', int: 'International' }, current.flag || '', h)}</select></label>
      ${selectModes(current.modes,h)}
      <div class="grid"><label>Profilbild<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <label>Banner<input name="banner" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
      ${current.photo ? '<label class="update-check"><input type="checkbox" name="removePhoto">Profilbild entfernen</label>' : ''}
      ${current.banner ? '<label class="update-check"><input type="checkbox" name="removeBanner">Banner entfernen</label>' : ''}
      <label class="update-check"><input type="checkbox" name="rising"${bool(current.rising)}>Als Rising Creator hervorheben</label>
      <label class="update-check"><input type="checkbox" name="active"${bool(current.active !== false)}>Profil sichtbar</label>
      <button type="submit" class="primary">Profil speichern</button></form>`;
  }

  function render(target) {
    const { panel } = areas[target];
    if (target === 'update') {
      const open = new Set([...panel.querySelectorAll('[data-meta-tools][open]')].map(item => item.dataset.metaTools));
      panel.innerHTML = metaBoardMarkup() + configMarkup() +
        `<details class="update-panel admin-meta-tools" data-meta-tools="review"${open.has('review') ? ' open' : ''}>
          <summary>Rechercheergebnisse und frühere Freigaben</summary>${reviewMarkup()}</details>
          <details class="update-panel admin-meta-tools" data-meta-tools="catalog"${open.has('catalog') ? ' open' : ''}>
          <summary>Loadouts aus dem Waffenkatalog anlegen</summary>${metaWeaponsMarkup()}</details>`;
      showResearchFeedback();
    } else if (target === 'intel') {
      panel.innerHTML = `<section class="update-panel"><h2>Serverstatus, Comeback und Trends</h2>
        <details><summary>Information erstellen</summary>${formContent()}</details>
        ${records.content.map(item => `<details><summary>${h(item.title.de || item.title.en)} · ${h(TYPES[item.kind])}</summary>${formContent(item)}</details>`).join('')}
      </section>`;
    } else {
      panel.innerHTML = `<section class="update-panel"><h2>Profile verwalten</h2><p>Twitch-Live-Abgleich · ${records.twitchConfigured ? 'verbunden' : 'optionaler API-Zugang fehlt'}</p>
        <button type="button" data-tab="codes">Streamer-Codes verwalten</button>
        <details><summary>Profil anlegen</summary>${profileForm()}</details>
        ${records.profiles.map(item => `<details><summary>${h(item.name || item.slug)}${item.active ? '' : ' · pausiert'}</summary>
          <p><a href="./Profil/?slug=${encodeURIComponent(item.slug)}" target="_blank" rel="noopener noreferrer">Profil-Link öffnen ↗</a></p>${profileForm(item)}</details>`).join('')}
      </section>`;
    }
  }

  areas.update.panel.addEventListener('change', event => {
    const select = event.target;
    const boardField = select.dataset.metaBoard;
    if (boardField) {
      if (boardField === 'mode') boardMode = select.value;
      if (boardField === 'class') boardClass = select.value;
      if (boardField === 'distance') boardDistance = select.value;
      if (boardField === 'state') boardState = select.value;
      areas.update.panel.querySelector('#adminMetaBoard').outerHTML = metaBoardMarkup();
      areas.update.panel.querySelector(`[data-meta-board="${boardField}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (select.matches('[data-meta-weapon-mode], [data-meta-weapon-class]')) {
      if (select.hasAttribute('data-meta-weapon-mode')) weaponMode = select.value;
      else weaponClass = select.value;
      const field = select.hasAttribute('data-meta-weapon-mode') ? 'data-meta-weapon-mode' : 'data-meta-weapon-class';
      areas.update.panel.querySelector('#adminMetaWeapons').outerHTML = metaWeaponsMarkup();
      areas.update.panel.querySelector(`[${field}]`)?.focus({ preventScroll: true });
      return;
    }
    if (select.hasAttribute('data-meta-weapon-part')) {
      select.closest('.update-weapon-part').querySelector('[data-meta-weapon-part-name]').closest('label').hidden = select.value !== 'custom';
      return;
    }
    const changingMode = select.hasAttribute('data-review-mode');
    if (!changingMode && !select.hasAttribute('data-review-choice')) return;
    if (changingMode) {
      reviewMode = select.value;
      reviewChoice = '';
    } else reviewChoice = select.value;
    areas.update.panel.querySelector('#adminMetaReview').outerHTML = reviewMarkup();
    areas.update.panel.querySelector(changingMode ? '[data-review-mode]' : '[data-review-choice]')?.focus({ preventScroll: true });
  });

  areas.update.panel.addEventListener('input', event => {
    if (!event.target.hasAttribute('data-meta-weapon-search')) return;
    weaponSearch = event.target.value;
    areas.update.panel.querySelector('.update-weapon-tiles').innerHTML = weaponTiles(catalogue());
  });
  areas.update.panel.addEventListener('click', event => {
    const tile = event.target.closest('[data-edit-meta-weapon]');
    if (!tile) return;
    const data = catalogue();
    editingWeapon = tile.dataset.editMetaWeapon;
    for (const item of areas.update.panel.querySelectorAll('[data-edit-meta-weapon]')) {
      item.setAttribute('aria-pressed', String(item === tile));
    }
    const editor = areas.update.panel.querySelector('#adminMetaWeaponEditor');
    editor.innerHTML = weaponEditor(data.weapons.find(weapon => weapon.id === editingWeapon), data);
    editor.scrollIntoView({ block: 'start' });
    const title = editor.querySelector('h3');
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
  });

  for (const [target, area] of Object.entries(areas)) area.panel.addEventListener('submit', async event => {
    const form = event.target.closest('form[data-update-form]');
    if (!form) return;
    event.preventDefault();
    const kind = form.dataset.updateForm;
    if (busy.has(target)) return;
    const fields = form.elements;
    const data = Object.fromEntries(new FormData(form));
    const selected = new FormData(form).getAll('mode');
    busy.add(target);
    const submit = event.submitter || form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      if (kind === 'config') {
        await request('/api/admin/update/config', 'PUT', {
          enabled: fields.enabled.checked, interval: Number(data.interval), autoPatch: fields.autoPatch.checked,
          domains: data.domains.split(/[\s,]+/).filter(Boolean),
        });
      }
      if (kind === 'meta-card') {
        const { mode, item, snapshot, revision } = form.dataset;
        const inputs = [...form.querySelectorAll('input[name^="part-"]')];
        const attachmentsChanged = inputs.some(field => field.value !== field.defaultValue);
        const result = await request('/api/admin/update/meta-entries/' + mode, 'PUT', {
          action: submit.value, item, snapshotId: snapshot, revision,
          summary: { de: data.de, en: data.en },
          ...(attachmentsChanged && { parts: inputs.filter(field => field.value.trim())
            .map(field => ({ slot: field.name.slice(5), name: field.value.trim() })) }),
        });
        notifyMeta();
        if (view === target) {
          await load();
          const message = { edited:'Änderung in der Meta gespeichert.', hidden:'Loadout ausgeblendet.',
            archived:'Im Archiv von Season ' + result.season + ' gespeichert.', visible:'Die Automatik kann das Loadout wieder berücksichtigen.' }[result.state];
          status(area, message);
        }
        return;
      }
      if (kind === 'meta-weapon') {
        const mode = weaponMode;
        const id = form.dataset.weapon;
        const action = submit.value;
        const parts = action === 'publish' ? [...form.querySelectorAll('[data-meta-weapon-part]')].flatMap(select => {
          if (!select.value) return [];
          const slot = select.dataset.metaWeaponPart;
          if (select.value !== 'custom') return [{ slot, id: select.value, name: select.selectedOptions[0].dataset.name }];
          const name = select.closest('.update-weapon-part').querySelector('[data-meta-weapon-part-name]').value.trim();
          if (!name) throw Error('Gib jedem eigenen Aufsatz einen Namen.');
          return [{ slot, name, custom: true }];
        }) : [];
        await request('/api/admin/update/meta-weapons/' + mode + '/' + encodeURIComponent(id), 'PUT', {
          action, revision: form.dataset.revision, destination: data.destination, parts,
          summary: { de: data.de, en: data.en },
        });
        notifyMeta();
        if (view === target) {
          await load();
          const message = { publish: 'Redaktionelles Loadout veröffentlicht.', hide: 'Waffe aus der öffentlichen Meta entfernt.',
            restore: 'Waffe ist wieder für die Meta zugelassen.', auto: 'Die Automatik kann den Platz wieder besetzen.' }[action];
          const editor = area.panel.querySelector('[data-update-form="meta-weapon"]');
          if (editor?.dataset.weapon === id && weaponMode === mode) {
            const result = editor.querySelector('.update-review-result');
            result.textContent = message;
            result.scrollIntoView({ block: 'nearest' });
          }
          status(area, message);
        }
        return;
      }
      if (kind === 'refresh') {
        showResearchFeedback({ text: 'Die nächste Rechercherunde läuft.', pending: true });
        const result = await request('/api/admin/update/refresh', 'POST', {});
        if (result.results?.some(item => ['success','meta_partial','weapon_scan'].includes(item.status))) notifyMeta();
        if (view === target) await load();
        const text = result.status === 'weapon_scan' ? 'Einzelprüfungen gespeichert. Neue belegte Loadouts sind im Ranking berücksichtigt.' :
          result.status === 'success' ? 'Die aktuelle Meta ist aktualisiert. Die Einzelprüfungen folgen in weiteren Runden.' :
          result.status === 'partial' ? 'Meta-Ergebnisse gespeichert. Die Übersicht zeigt die recherchierten Distanzen und Waffenklassen.' :
          result.status === 'no_meta' ? 'Dieser Lauf hat keine aktuelle Meta-Empfehlung ergeben. Vorhandene gültige Empfehlungen bleiben sichtbar.' :
            (STATES[result.status] || 'Recherche beendet') + (result.error ? '. ' + (MESSAGES[result.error] || result.error) : '');
        showResearchFeedback({ text, results: result.results, error: result.status === 'failed' || result.status === 'unavailable' });
        return;
      }
      if (kind === 'review') {
        const { item, snapshot } = form.dataset;
        const result = await request('/api/admin/update/review/' + snapshot, 'PUT', {
          item, state: submit.value, ...(data.destination === 'class' ? { destination: 'class' } : { distance: data.destination }),
          correction: { de: data.de, en: data.en },
        });
        notifyMeta();
        if (view === target) {
          await load();
          const currentMode = records.publication?.[result.mode];
          const current = result.category ? currentMode?.classes?.[result.category] : currentMode?.picks?.[result.distance];
          const place = CLASSES[result.category] || distanceName(result.distance, 'de');
          const message = place && current?.snapshotId === snapshot && current.item === item ?
            'In der öffentlichen Meta sichtbar · ' + MODES[result.mode] + ' · ' + place :
            place ? 'Freigabe gespeichert. Prüfe den aktuellen Platz in der öffentlichen Meta.' :
            result.state === 'copy' ? 'Beschreibung gespeichert.' :
              result.state === 'blocked' ? 'Setup ausgeblendet. Die öffentliche Übersicht zeigt den neuen Stand.' :
                'Gespeichert. Die Automatik bestimmt die öffentlichen Plätze.';
          const saved = [...area.panel.querySelectorAll('[data-update-form="review"]')].find(row =>
            row.dataset.snapshot === snapshot && row.dataset.item === item);
          if (saved) {
            saved.querySelector('.update-review-result').textContent = message;
            saved.querySelectorAll('button[type="submit"]').forEach(button => button.disabled = false);
          }
          status(area, message);
        }
        return;
      }
      if (kind === 'content') {
        await request('/api/admin/update/content/' + form.dataset.id, 'PUT', {
          kind: data.kind, title: { de: data.titleDe, en: data.titleEn }, detail: { de: data.detailDe, en: data.detailEn },
          source: data.source, date: data.date, start: actualTime(data.start), end: actualTime(data.end),
          severity: data.severity, platform: data.platform, modes: selected, visible: fields.visible.checked,
        });
      }
      if (kind === 'profile') {
        const [photo, banner] = await Promise.all([
          fields.removePhoto?.checked ? '' : profileImageData(fields.photo.files[0]),
          fields.removeBanner?.checked ? '' : profileImageData(fields.banner.files[0], true),
        ]);
        await request('/api/admin/update/profiles/' + encodeURIComponent(form.dataset.profile || data.slug), 'PUT', {
          creatorId: data.creatorId, name: data.name, bio: data.bio, settings: data.settings, flag: data.flag,
          modes: selected, channels: { twitch: data.twitch, youtube: data.youtube, instagram: data.instagram, tiktok: data.tiktok },
          photo, banner, active: fields.active.checked, rising: fields.rising.checked,
        });
      }
      if (view === target) await load();
      note('Gespeichert');
    } catch (error) {
      if (kind === 'refresh') showResearchFeedback({ text: error.message, error: true });
      else {
        status(area, error.message, true);
        if (kind === 'review' || kind === 'meta-weapon') form.querySelector('.update-review-result').textContent = error.message;
      }
    } finally {
      if (kind !== 'refresh') submit.disabled = false;
      busy.delete(target);
    }
  });

  return {
    show(next) { generation++; view = next; if (areas[next]) void load(); },
    reset() {
      generation++; view = ''; records = null; codes = []; researchFeedback = {}; reviewMode = 'wz'; reviewChoice = '';
      weaponMode = 'wz'; editingWeapon = ''; weaponSearch = ''; weaponClass = '';
      for (const area of Object.values(areas)) { area.panel.replaceChildren(); status(area, ''); }
    },
  };
}
