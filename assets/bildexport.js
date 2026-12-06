import {
  artworkTile,
  draftGear,
  gearEntry,
  gearVisual,
} from './ausruestung.js';
import { LOGO, build, creators, feed, head, modal, setupSlots, siteConfig, state, toast, weapon } from './app.js';
import { BY, MODE, skinArtSource } from './katalog.js';
import { attachmentLanguage } from './aufsaetze.js';
import { weaponNames } from './katalog-abgleich.js';
import { ownLoadoutTitle } from './loadout-gestaltung.js';
import { skinDefinition, weaponSkin } from './waffenskin-katalog.js';
import { cardFoilSource, skinnedImageSource } from './waffenskin-renderer.js';
import { attachmentRows, loadoutEquipment, loadoutParts } from './sammelkarten.js';
import { label, text } from './app-sprache.js';

const GOLD = '#ffcc00';
const VIOLET = '#a020f0';
const INK = '#09090d';
const DISPLAY = 'italic 800 ';
const DISPLAY_FONT = 'px "Barlow Condensed", Arial, sans-serif';
const EXPORT_WIDTH = 1080;
const EXPORT_MARGIN = 48;
const CONTENT_WIDTH = EXPORT_WIDTH - 2 * EXPORT_MARGIN;
const ROLES = ['Primärwaffe', 'Sekundärwaffe', 'Ausrüstung und Extras'].map(label);

function round(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function image(src) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

const exportSprites = new Map();
const exportImageBounds = new WeakMap();

function exportTextLines(ctx, value, width) {
  const words = String(value || '')
      .trim()
      .split(/\s+/),
    lines = [];
  let line = '';
  for (let word of words) {
    const plain = word.replace(/\u00ad/g, '');
    if (ctx.measureText(plain).width > width) {
      if (line) {
        lines.push(line);
        line = '';
      }
      if (word.includes('\u00ad')) {
        const chunks = word.split('\u00ad');
        let chunk = chunks.shift();
        while (chunks.length && ctx.measureText(chunk + '-').width <= width) {
          lines.push(chunk + '-');
          chunk = chunks.shift();
        }
        word = chunk + chunks.join('');
      }
      let piece = '';
      for (const char of word.replace(/\u00ad/g, '')) {
        if (piece && ctx.measureText(piece + char).width > width) {
          lines.push(piece);
          piece = '';
        }
        piece += char;
      }
      line = piece;
      continue;
    }
    const next = line ? line + ' ' + plain : plain;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = plain;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function exportBounds(im) {
  if (exportImageBounds.has(im)) return exportImageBounds.get(im);
  let result = { x: 0, y: 0, w: im.width, h: im.height };
  try {
    const scale = Math.min(1, 640 / Math.max(im.width, im.height)),
      probe = document.createElement('canvas');
    probe.width = Math.max(1, Math.round(im.width * scale));
    probe.height = Math.max(1, Math.round(im.height * scale));
    const p = probe.getContext('2d', { willReadFrequently: true });
    p.drawImage(im, 0, 0, probe.width, probe.height);
    const data = p.getImageData(0, 0, probe.width, probe.height).data;
    let left = probe.width,
      top = probe.height,
      right = -1,
      bottom = -1;
    for (let y = 0; y < probe.height; y++)
      for (let x = 0; x < probe.width; x++)
        if (data[(y * probe.width + x) * 4 + 3] > 30) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    if (right >= left && bottom >= top) {
      const pad = Math.ceil(Math.max(right - left, bottom - top) * 0.025),
        x = Math.max(0, left - pad),
        y = Math.max(0, top - pad),
        r = Math.min(probe.width, right + pad + 1),
        b = Math.min(probe.height, bottom + pad + 1);
      result = { x: x / scale, y: y / scale, w: (r - x) / scale, h: (b - y) / scale };
    }
  } catch (_) {
    /* An opaque or protected custom image is fitted without cropping. */
  }
  exportImageBounds.set(im, result);
  return result;
}

function fitExportImage(ctx, im, x, y, w, h, trim = true) {
  if (!im) return;
  const b = trim ? exportBounds(im) : { x: 0, y: 0, w: im.width, h: im.height },
    scale = Math.min(w / b.w, h / b.h),
    dw = b.w * scale,
    dh = b.h * scale;
  ctx.drawImage(im, b.x, b.y, b.w, b.h, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawExportWeapon(ctx, gun, x, y, width, height) {
  ctx.save();
  ctx.filter = 'drop-shadow(0 12px 9px #000b)';
  fitExportImage(ctx, gun, x, y, width, height);
  ctx.restore();
}

async function drawExportArt(ctx, group, index, x, y, size) {
  const tile = artworkTile(group, index);
  if (!exportSprites.has(group)) exportSprites.set(group, image(tile.url));
  const im = await exportSprites.get(group);
  if (!im) return;
  const scale = size / Math.max(tile.width, tile.height);
  const width = tile.width * scale, height = tile.height * scale;
  ctx.drawImage(im, tile.x, tile.y, tile.width, tile.height,
    x + (size - width) / 2, y + (size - height) / 2, width, height);
}

function filledPolygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function exportMasthead(ctx, logo, mode, role, title) {
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(83, 72, 36, 0, Math.PI * 2);
    ctx.clip();
    if (siteConfig.logo) fitExportImage(ctx, logo, 47, 36, 72, 72, false);
    else ctx.drawImage(logo, 28, 1, 241, 241, 47, 36, 72, 72);
    ctx.restore();
  }
  ctx.fillStyle = '#faf9f7';
  ctx.font = DISPLAY + '43' + DISPLAY_FONT;
  ctx.fillText((MODE[mode] || role).toUpperCase(), 140, 69, 550);
  ctx.fillStyle = '#c1bec3';
  ctx.font = '700 25px Geist, Arial, sans-serif';
  ctx.fillText(role.toUpperCase(), 140, 106, 550);
  if (title) {
    ctx.textAlign = 'right';
    ctx.fillText(title, 1032, 86, 430);
    ctx.textAlign = 'left';
  }
}

function exportTitleBand(ctx, title) {
  filledPolygon(ctx, [[0, 176], [1080, 125], [1025, 297], [0, 348]], GOLD);
  ctx.fillStyle = INK;
  ctx.font = DISPLAY + '117' + DISPLAY_FONT;
  ctx.fillText(title.toUpperCase(), 45, 275, 972);
}

async function exportWeaponCard(canvas, { weapon, skin, parts, mode, page, logo, title, author }) {
  const ctx = canvas.getContext('2d');
  const { rows, requirements } = attachmentRows(weapon, parts);
  ctx.font = '750 36px Geist, Arial, sans-serif';
  const names = rows.map(row => exportTextLines(ctx, row.name, 722));
  const heights = names.map(lines => Math.max(69, lines.length * 42 + 17));
  ctx.font = '24px Geist, Arial, sans-serif';
  const unlockLines = [requirements?.other, requirements?.pending].filter(Boolean)
    .flatMap(line => exportTextLines(ctx, line, CONTENT_WIDTH));
  const stageBottom = 792;
  const detailsTop = stageBottom + 82;
  canvas.height = Math.max(1250, detailsTop + heights.reduce((total, height) => total + height, 0) +
    (rows.length ? 0 : 57) + unlockLines.length * 31 + 53);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  exportMasthead(ctx, logo, mode, ROLES[page], title);

  const [foil, artwork] = await Promise.all([
    cardFoilSource(skin, EXPORT_WIDTH),
    skinnedImageSource(skinArtSource(weapon), skin, EXPORT_WIDTH),
  ]);
  const [background, gun] = await Promise.all([foil ? image(foil) : null, image(artwork)]);
  const artTop = 126;
  const artHeight = stageBottom - artTop;
  const stageGradient = ctx.createLinearGradient(0, artTop, canvas.width, stageBottom);
  stageGradient.addColorStop(0, '#2b3859');
  stageGradient.addColorStop(.55, '#161820');
  stageGradient.addColorStop(1, '#2c1e41');
  ctx.fillStyle = stageGradient;
  ctx.fillRect(0, artTop, canvas.width, artHeight);
  if (background) {
    const scale = Math.max(canvas.width / background.width, artHeight / background.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, artTop, canvas.width, artHeight);
    ctx.clip();
    ctx.drawImage(background, (canvas.width - background.width * scale) / 2,
      artTop + (artHeight - background.height * scale) / 2, background.width * scale, background.height * scale);
    ctx.restore();
  }
  exportTitleBand(ctx, weaponNames(weapon)[attachmentLanguage]);
  ctx.fillStyle = '#faf9f7';
  ctx.font = DISPLAY + '48' + DISPLAY_FONT;
  ctx.fillText(skinDefinition(skin)?.name || label('Grunddesign'), EXPORT_MARGIN, 393, 940);
  drawExportWeapon(ctx, gun, 70, 412, 936, 280);
  if (author) {
    ctx.fillStyle = '#faf9f7';
    ctx.font = DISPLAY + '35' + DISPLAY_FONT;
    ctx.fillText(text('von ', 'by ') + author, EXPORT_MARGIN, 758, 630);
  }
  if (requirements?.ownLevel) {
    filledPolygon(ctx, [[814, 700], [1080, 700], [1080, stageBottom], [747, stageBottom]], page === 0 ? VIOLET : GOLD);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.font = DISPLAY + '68' + DISPLAY_FONT;
    ctx.fillText(String(requirements.ownLevel), 1048, 754, 182);
    ctx.font = DISPLAY + '24' + DISPLAY_FONT;
    ctx.fillText(requirements.ownLabel.toUpperCase(), 1046, 781, 237);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#faf9f7';
  ctx.font = DISPLAY + '55' + DISPLAY_FONT;
  ctx.fillText(label('Aufsätze').toUpperCase(), EXPORT_MARGIN, stageBottom + 55);
  let y = detailsTop;
  for (const [i, row] of rows.entries()) {
    ctx.font = '700 26px Geist, Arial, sans-serif';
    ctx.fillStyle = '#c1bec3';
    ctx.fillText(row.label.toUpperCase(), EXPORT_MARGIN, y + 32, 220);
    ctx.font = '750 36px Geist, Arial, sans-serif';
    ctx.fillStyle = '#faf9f7';
    for (const [line, name] of names[i].entries()) ctx.fillText(name, 295, y + 35 + line * 42);
    y += heights[i];
    ctx.fillStyle = '#68666c';
    ctx.fillRect(EXPORT_MARGIN, y - 10, CONTENT_WIDTH, 1);
  }
  ctx.font = '24px Geist, Arial, sans-serif';
  ctx.fillStyle = '#c1bec3';
  if (!rows.length) {
    ctx.fillText(text('Keine angegeben', 'None specified'), EXPORT_MARGIN, y + 28);
    y += 57;
  }
  for (const [line, unlock] of unlockLines.entries()) ctx.fillText(unlock, EXPORT_MARGIN, y + 29 + line * 31);
}

async function exportGearCard(canvas, { gear, mode, logo, title }) {
  const ctx = canvas.getContext('2d');
  ctx.font = '750 33px Geist, Arial, sans-serif';
  const width = 480;
  const gap = 24;
  const rows = gear.map(entry => ({ ...entry, lines: exportTextLines(ctx, entry.name, 350) }));
  const heights = [];
  for (let i = 0; i < rows.length; i += 2)
    heights.push(Math.max(140, ...rows.slice(i, i + 2).map(row => 62 + row.lines.length * 39)));
  canvas.height = Math.max(1200, 436 + heights.reduce((total, height) => total + height + gap, 0));
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  exportMasthead(ctx, logo, mode, ROLES[2], title);
  exportTitleBand(ctx, 'Ausrüstung und Extras');
  let y = 371;
  for (const [row, height] of heights.entries()) {
    for (const [column, entry] of rows.slice(row * 2, row * 2 + 2).entries()) {
      const x = EXPORT_MARGIN + column * (width + gap);
      round(ctx, x, y, width, height, 12, '#1a191c', '#68666c');
      const data = gearEntry(entry.key, entry.value, mode);
      const visual = gearVisual(entry.value, data);
      if (data?.img) fitExportImage(ctx, await image(data.img), x + 14, y + 32, 72, 72);
      else if (visual) await drawExportArt(ctx, visual[2], visual[3], x + 14, y + 32, 72);
      ctx.fillStyle = '#c1bec3';
      ctx.font = '700 22px Geist, Arial, sans-serif';
      ctx.fillText(entry.label, x + 103, y + 38, 346);
      ctx.fillStyle = '#faf9f7';
      ctx.font = '750 33px Geist, Arial, sans-serif';
      for (const [line, name] of entry.lines.entries()) ctx.fillText(name, x + 103, y + 82 + line * 39);
    }
    y += height + gap;
  }
  if (!rows.length) {
    ctx.font = '29px Geist, Arial, sans-serif';
    ctx.fillStyle = '#c1bec3';
    ctx.fillText(text('Keine angegeben', 'None specified'), EXPORT_MARGIN, y + 28);
  }
}

async function exportLoadoutImages(item = null, direct = false, weaponId) {
  const b = item || build();
  const weapons = [item ? BY[item.primary] : weapon('primary'), item ? BY[item.secondary] : weapon('secondary')];
  const slots = setupSlots(b.setupType);
  const chosen = weaponId || (slots.length === 1 ? b[slots[0]] :
    item && (!b.primary || !b.secondary) ? b.primary || b.secondary : '');
  const selectedPage = chosen ? weapons.findIndex(w => w?.id === chosen) : -1;
  if (chosen ? selectedPage < 0 : weapons.some(w => !w)) {
    toast(text('Waffen nicht verfügbar', 'Weapons unavailable'));
    return;
  }
  const single = selectedPage >= 0;
  const mode = item?.mode || state.mode;
  const gear = single ? [] : loadoutEquipment({
    ...b, mode, gear: item ? b.gear : draftGear(b.gear, state.game, mode),
  });
  const results = [];
  await document.fonts.load(DISPLAY + '96' + DISPLAY_FONT).catch(() => []);
  await document.fonts.load('750 36px Geist').catch(() => []);
  const logo = await image(siteConfig.logo || LOGO);
  const title = ownLoadoutTitle(b);
  for (const page of single ? [selectedPage] : [0, 1, 2]) {
    const w = weapons[page];
    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_WIDTH;
    if (w) {
      await exportWeaponCard(canvas, {
        weapon: w, skin: weaponSkin(b, page === 0 ? 'primary' : 'secondary'),
        parts: loadoutParts(b, w.id), mode, page, logo, title, author: item?.name,
      });
    } else {
      await exportGearCard(canvas, { gear, mode, logo, title });
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('PNG konnte nicht erstellt werden');
    const name = single ? 'eupdate-' + w.id + '.png' : 'eupdate-loadout-' + (page + 1) + '.png';
    results.push({ blob, url: URL.createObjectURL(blob), name });
  }
  if (window.eupdateThreeUrls) window.eupdateThreeUrls.forEach((x) => URL.revokeObjectURL(x));
  window.eupdateThreeUrls = results.map((x) => x.url);
  if (window.eupdateThreeArchive) URL.revokeObjectURL(window.eupdateThreeArchive.url);
  window.eupdateThreeArchive = null;
  window.eupdateThreeResults = results;
  const mobile = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (single) {
    const caption = text('Waffenbild mit Aufsätzen', 'Weapon image with attachments');
    const action = mobile ? text('Bild sichern / teilen ↗', 'Save or share image ↗') :
      text('Bild herunterladen ↓', 'Download image ↓');
    modal(
      head(weaponNames(weapons[selectedPage])[attachmentLanguage], caption) +
      '<img class="export-preview" src="' + results[0].url + '" alt="' + caption + '">' +
      '<div class="dialog-actions"><button class="primary-btn" data-export-page="0">' + action + '</button></div>',
    );
    if (direct && !mobile) await saveThreePage(0);
    return;
  }
  const archive = await loadoutZip(results);
  window.eupdateThreeArchive = {
    blob: archive,
    url: URL.createObjectURL(archive),
    name: 'eupdate-loadout-3-bilder.zip',
  };
  const action = mobile ? text('Alle 3 Bilder sichern / teilen ↗', 'Save or share all three images ↗') :
    text('Alle 3 Bilder herunterladen ↓', 'Download all three images ↓');
  const captions = text(
    ['1 · Primärwaffe + Aufsätze', '2 · Sekundärwaffe + Aufsätze', '3 · Perks + Granaten'],
    ['1 · Primary weapon + attachments', '2 · Secondary weapon + attachments', '3 · Perks + grenades'],
  );
  modal(
    head(text('Deine 3 Loadout-Bilder', 'Your three loadout images'),
      text('Alle drei PNGs in voller Auflösung zusammen herunterladen oder teilen.', 'Download or share all three full-resolution PNGs.')) +
      '<div class="dialog-actions"><button class="primary-btn" id="saveAllThreePages">' + action +
      '</button></div><p class="fine-print">' +
      text('Der Download enthält alle drei PNG-Bilder in einer ZIP-Datei. Auf unterstützten Geräten kannst du die drei Bilder gemeinsam teilen.',
        'The ZIP contains all three PNG images. You can share them together on supported devices.') + '</p>' +
      results
        .map(
          (r, i) =>
            '<div style="margin:18px 0"><h3>' +
            captions[i] +
            '</h3><img class="export-preview" src="' +
            r.url +
            '" alt="' + text('Loadout Seite ', 'Loadout page ') +
            (i + 1) +
            '"><div class="dialog-actions"><button class="primary-btn" data-export-page="' +
            i +
            '">' + text('Bild ' + (i + 1) + ' speichern ↗', 'Save image ' + (i + 1) + ' ↗') +
            '</button></div></div>',
        )
        .join('') +
      '<div class="dialog-actions"><button class="ghost-btn" data-close>' + label('Schließen') + '</button></div>',
  );
  if (direct && !mobile) await saveAllThreePages(false);
}

function loadoutCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function loadoutZip(results) {
  const files = [],
    central = [];
  let offset = 0,
    centralSize = 0;
  for (const result of results) {
    const name = new TextEncoder().encode(result.name),
      data = new Uint8Array(await result.blob.arrayBuffer()),
      crc = loadoutCrc32(data),
      header = new Uint8Array(30 + name.length),
      h = new DataView(header.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(12, 33, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true);
    h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true);
    header.set(name, 30);
    files.push(header, data);
    const record = new Uint8Array(46 + name.length),
      r = new DataView(record.buffer);
    r.setUint32(0, 0x02014b50, true);
    r.setUint16(4, 20, true);
    r.setUint16(6, 20, true);
    r.setUint16(14, 33, true);
    r.setUint32(16, crc, true);
    r.setUint32(20, data.length, true);
    r.setUint32(24, data.length, true);
    r.setUint16(28, name.length, true);
    r.setUint32(42, offset, true);
    record.set(name, 46);
    central.push(record);
    centralSize += record.length;
    offset += header.length + data.length;
  }
  const end = new Uint8Array(22),
    e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, results.length, true);
  e.setUint16(10, results.length, true);
  e.setUint32(12, centralSize, true);
  e.setUint32(16, offset, true);
  return new Blob([...files, ...central, end], { type: 'application/zip' });
}

async function saveAllThreePages(share = true) {
  const results = window.eupdateThreeResults;
  if (!results?.length) return;
  if (share && navigator.share && navigator.canShare) {
    try {
      const files = results.map((r) => new File([r.blob], r.name, { type: 'image/png' }));
      if (navigator.canShare({ files })) {
        await navigator.share({ files, title: 'Meine 3 eUpdate Loadout-Bilder' });
        return;
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const archive = window.eupdateThreeArchive;
  if (!archive) return;
  const a = document.createElement('a');
  a.href = archive.url;
  a.download = archive.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Alle 3 Bilder als ZIP bereit ✓');
}

async function saveThreePage(index) {
  const r = window.eupdateThreeResults?.[index];
  if (!r) return;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.share && navigator.canShare) {
    try {
      const file = new File([r.blob], r.name, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'eUpdate Loadout' });
        return;
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = r.url;
  a.download = r.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function exportPng(item = null, direct = false) {
  return exportLoadoutImages(item, direct);
}

async function downloadRank(id, kind, weaponId) {
  const item = kind === 'creators' ? creators.find((x) => x.id === id) : feed.find((x) => x.id === id);
  if (item) await exportLoadoutImages(item, true, weaponId);
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.id === 'shareLoadout') exportPng();
  if (button.dataset.exportPage !== undefined) saveThreePage(Number(button.dataset.exportPage));
  if (button.id === 'saveAllThreePages') saveAllThreePages();
});

async function downloadSnapshot(item) {
  try {
    await exportLoadoutImages(item, true);
  } catch {
    toast(text('Das Bild konnte gerade nicht gespeichert werden.', 'The image could not be saved right now.'));
  }
}

export { downloadRank, downloadSnapshot, exportPng, image };
