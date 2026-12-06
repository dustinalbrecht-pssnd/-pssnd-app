import { profileImageData } from './profil-bilder.js';
import { distanceName } from './waffenprofil.js';

const MODES = { wz: 'Warzone', resurgence: 'Resurgence', mp: 'Multiplayer', dmz: 'DMZ', ranked: 'Ranked' };
const TYPES = { status: 'Serverstatus', issue: 'Bekannter Fehler', patch: 'Patchänderung', event: 'Event',
  reward: 'Belohnung oder kostenloser Inhalt', trend: 'Belegter Trend', comeback: 'Comeback-Hinweis',
  settings: 'Comeback · Spieleinstellung' };
const PLATFORMS = { all: 'Alle', pc: 'PC', ps: 'PlayStation', xbox: 'Xbox', switch2: 'Switch 2' };
const STATES = { success: 'Gespeichert', partial: 'Teilweise gespeichert', failed: 'Fehlgeschlagen', running: 'Läuft',
  queued: 'Vorgemerkt', meta_partial: 'Eine Distanz belegt', guides_only: 'Waffencheck aktualisiert', no_meta: 'Noch keine bestätigte Meta',
  upcoming: 'Start mit Season 2',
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

export function mountAdminUpdate({ request, note, esc: h }) {
  const areas = Object.fromEntries(Object.entries({ update: 'adminUpdate', intel: 'adminIntel', streamerprofiles: 'adminStreamer' })
    .map(([view, id]) => [view, { panel: document.getElementById(id + 'Panel'), message: document.getElementById(id + 'Message') }]));
  let records;
  let view;
  let codes = [];
  let generation = 0;
  const busy = new Set();
  let researchFeedback = {};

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
    button.textContent = pending ? 'Recherche läuft …' : 'Jetzt alle Spielmodi recherchieren';
    notice.textContent = text;
    notice.classList.toggle('error', error);
    outcomes.hidden = !results.length;
    outcomes.innerHTML = results.map(item => `<li><b>${h(MODES[item.mode])}</b>
      <span>${h(STATES[item.status] || item.status)}${item.error ? ' · ' + h(MESSAGES[item.error] || item.error) :
        (item.ranges?.length ? ' · ' + h(item.ranges.map(range => distanceName(range, 'de')).join(', ')) :
          Array.isArray(item.ranges) ? ' · Für die Meta fehlt ein aktuelles Setup mit belegter Distanz' : '') +
        (item.guideCount ? ' · ' + h(item.guideCount) + ' für den Waffencheck' : '') +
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
      const open = new Set([...area.panel.querySelectorAll('details[data-report][open]')].map(item => item.dataset.report));
      records = next;
      if (invitations) codes = invitations.codes;
      render(target);
      for (const detail of area.panel.querySelectorAll('details[data-report]')) detail.open = open.has(detail.dataset.report);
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
      <p class="update-research-modes" id="updateResearchModes">Die KI sucht in den verfügbaren Spielmodi nach je einem belegten Setup für kurze und weite Distanz. Weitere Läufe ergänzen den Waffencheck.</p>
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
      <details><summary>Automatik und Quellen · ${config.domains.length} Domains</summary>
        <form data-update-form="config">
          <label class="update-check"><input name="enabled" type="checkbox"${bool(config.enabled)}>Recherche aktiv</label>
          <p>Cloudflare-Zeitplan zuletzt ausgelöst · ${h(when(records.lastScheduledAt))}</p>
          <label>Automatisches Intervall in Stunden<input type="number" name="interval" min="2" max="168" step="1" value="${config.interval}" required></label>
          <label class="update-check"><input name="autoPatch" type="checkbox"${bool(config.autoPatch)}>Auf neue offizielle Patches reagieren</label>
          <label>Erlaubte Quellen-Domains<textarea name="domains" rows="8" required>${h(config.domains.join('\n'))}</textarea></label>
          <p>${records.model ? `Recherchemodell ${h(records.model)}. ` : ''}Der Worker rechnet bei der Budgetprüfung einen Sicherheitspuffer ein.${currency?.day ? ' EZB-Wechselkurs vom ' + h(currency.day) + '.' : ''}</p>
          <button type="submit" class="primary">KI-Einstellungen speichern</button>
        </form>
      </details>
      <details><summary>Recherche- und Fehlerprotokoll</summary>
        ${records.runs.length ? `<ul class="update-log">${records.runs.map(item =>
          `<li><b>${h(when(item.started))} · ${h(MODES[item.mode])}</b><span>${h(STATES[item.status] || item.status)}
          · ${Number.isFinite(item.usage_eur) ? 'geschätzt ' + euro(item.usage_eur) : 'Budgetbuchung ' + euro(item.cost_eur)}${item.error ? ' · ' + h(MESSAGES[item.error] || item.error) : ''}</span></li>`).join('')}</ul>` :
          '<p>Es liegt noch kein Recherchelauf vor.</p>'}
      </details></section>`;
  }

  function reviewMarkup() {
    const publication = records.publication || {};
    const modeUrl = (mode, distance) => './Meta/?' + new URLSearchParams({ mode, ...(distance && { distance }) });
    const choices = Object.entries(publication);
    return `<section class="update-panel"><h2>Öffentliche Meta</h2>
      <p>Hier siehst du die Waffen, die Besucher aktuell sehen. Öffne einen Recherchebericht, wähle eine Distanz und klicke auf „In Meta veröffentlichen“, um ein Setup zu übernehmen.</p>
      ${choices.length ? `<ul class="update-publication">${choices.map(([mode, entry]) => `<li><strong>${h(MODES[mode])}</strong>
        ${entry.upcoming ? '<span>Noch nicht verfügbar</span>' : ['short', 'long'].map(distance => {
          const item = entry.picks[distance];
          return `<span>${h(distanceName(distance, 'de'))} · ${item ?
            '<a href="' + h(modeUrl(mode, distance)) + '" target="_blank" rel="noopener noreferrer">' + h(item.name) + ' ↗</a>' + (item.editorial ? ' · Manuell' : '') :
            'Offen'}</span>`;
        }).join('')}</li>`).join('')}</ul>` : ''}
      <h2>Rechercheberichte</h2>
      ${records.history.length ? records.history.map(record => `<details data-report="${h(record.id)}">
        <summary>${h(MODES[record.mode])} · ${h(when(record.researchedAt))} · ${h(record.version)}${record.origin === 'editorial' ? ' · Redaktioneller Quellenvergleich' : ''}</summary>
        ${[
          ...record.recommendations.map(item => [item.id || item.build.weaponId, item.summary, item.sources, item.build, '', item.distance, item.rangeConfirmed]),
          ...record.pro.map(item => ['pro:' + item.id, item.note, [item.source], item.build, item.name]),
        ].map(([id, copy, sources, build, name, distance, confirmed]) => {
          const review = records.reviews.find(item => item.snapshot_id === record.id && item.item === id);
          const correction = review && JSON.parse(review.override || '{}');
          const notes = correction?.summary || correction?.note || {};
          const named = build.weapons?.map(item => item.name).join(' / ');
          const parts = build.weapons?.flatMap(item => item.parts) || Object.values(build.attachments || {}).flat();
          const current = publication[record.mode];
          const activeSlot = Object.entries(current?.picks || {}).find(([, item]) => item.item === id && item.snapshotId === record.id)?.[0];
          const manual = current?.picks?.[activeSlot]?.editorial;
          const canPublish = !name && !current?.upcoming && current?.patchDate === record.patchDate &&
            Date.now() - Date.parse(record.researchedAt) <= 96 * 3_600_000;
          const chosen = activeSlot || (['short', 'long'].includes(distance) ? distance : '');
          const description = activeSlot ? 'Sichtbar · ' + distanceName(activeSlot, 'de') :
            review?.state === 'blocked' ? 'Ausgeblendet' : canPublish ? 'Zur Freigabe verfügbar' : 'Im Archiv';
          return `<form class="update-review" data-update-form="review" data-snapshot="${h(record.id)}" data-item="${h(id)}">
            <h3>${h([name, named || build.weaponId].filter(Boolean).join(' · '))}</h3>
            <p><b>${h(description)}</b>${confirmed && distance ? ' · KI-Empfehlung für ' + h(distanceName(distance, 'de').toLowerCase()) : ''}</p>
            <p>${h(notes.de || copy?.de)}</p>
            <p>${parts.map(part => h(part.name)).join(' · ')}</p>
            <ul>${sources.map(source => `<li><a href="${h(source.url)}" target="_blank" rel="noopener noreferrer">${h(source.title || source.url)}</a></li>`).join('')}</ul>
            ${canPublish ? `<label>Öffentlicher Platz<select name="distance">${options({ '': 'Distanz wählen', short: distanceName('short', 'de'), long: distanceName('long', 'de') }, chosen, h)}</select></label>` : ''}
            <details><summary>Beschreibung bearbeiten</summary>
              <label>Deutsch<input name="de" maxlength="280" value="${h(notes.de)}"></label>
              <label>Englisch<input name="en" maxlength="280" value="${h(notes.en)}"></label>
              <button name="action" value="copy" type="submit">Beschreibung speichern</button>
            </details>
            <div class="update-review-actions">
              ${canPublish ? '<button name="action" value="approved" type="submit" class="primary">In Meta veröffentlichen</button>' : ''}
              ${manual || review?.state === 'blocked' ? '<button name="action" value="pending" type="submit">Automatik entscheiden lassen</button>' : ''}
              ${review?.state !== 'blocked' ? '<button name="action" value="blocked" type="submit">Setup ausblenden</button>' : ''}
            </div><p class="update-review-result" role="status"></p></form>`;
        }).join('')}
      </details>`).join('') : '<p>Die geprüften Ausgaben erscheinen nach der ersten erfolgreichen Recherche.</p>'}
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
      panel.innerHTML = configMarkup() + reviewMarkup();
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
      if (kind === 'refresh') {
        showResearchFeedback({ text: 'Die verfügbaren Spielmodi werden geprüft. Bei wenig verbleibendem Budget läuft die Recherche in Etappen.', pending: true });
        const result = await request('/api/admin/update/refresh', 'POST', {});
        if (view === target) await load();
        const text = result.status === 'success' ? 'Für alle verfügbaren Spielmodi sind beide Distanzen belegt.' :
          result.status === 'partial' ? 'Meta-Ergebnisse gespeichert. Die Übersicht zeigt, welche Distanzen belegt sind.' :
          result.status === 'no_meta' ? 'Für diesen Lauf fehlt eine aktuelle Meta-Empfehlung mit belegter Distanz. Vorhandene gültige Empfehlungen bleiben sichtbar.' :
            (STATES[result.status] || 'Recherche beendet') + (result.error ? '. ' + (MESSAGES[result.error] || result.error) : '');
        showResearchFeedback({ text, results: result.results, error: result.status === 'failed' || result.status === 'unavailable' });
        return;
      }
      if (kind === 'review') {
        const { item, snapshot } = form.dataset;
        const result = await request('/api/admin/update/review/' + snapshot, 'PUT', {
          item, state: submit.value, distance: data.distance, correction: { de: data.de, en: data.en },
        });
        if (view === target) {
          await load();
          const current = records.publication?.[result.mode]?.picks?.[result.distance];
          const message = result.distance && current?.snapshotId === snapshot && current.item === item ?
            'In der öffentlichen Meta sichtbar · ' + MODES[result.mode] + ' · ' + distanceName(result.distance, 'de') :
            result.distance ? 'Freigabe gespeichert. Prüfe den aktuellen Platz in der öffentlichen Meta.' :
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
        if (kind === 'review') form.querySelector('.update-review-result').textContent = error.message;
      }
    } finally {
      if (kind !== 'refresh') submit.disabled = false;
      busy.delete(target);
    }
  });

  return {
    show(next) { generation++; view = next; if (areas[next]) void load(); },
    reset() {
      generation++; view = ''; records = null; codes = []; researchFeedback = {};
      for (const area of Object.values(areas)) { area.panel.replaceChildren(); status(area, ''); }
    },
  };
}
