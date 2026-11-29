import { skinDefinition } from './waffenskin-katalog.js';

const atlasUrl = new URL('./bilder/skin-materialien.webp', import.meta.url).href;
const materials = {
  carbon: { tile: 0, brightness: 1.85, strength: .66, size: .84 },
  titan: { tile: 1, brightness: 1.05, strength: .61, size: 1.65 },
  panels: { tile: 2, brightness: 1.48, strength: .60, size: 1.54 },
  harz: { tile: 3, brightness: 1.73, strength: .68, size: 1.34 },
  glas: { tile: 4, brightness: 1.60, strength: .74, size: 1.08 },
  keramik: { tile: 5, brightness: 1.43, strength: .58, size: .75 },
};
const finishes = {
  satin: { pigment: .82, reflect: 20, emission: 0 },
  gloss: { pigment: .88, reflect: 49, emission: .025 },
  polished: { pigment: .91, reflect: 82, emission: .045 },
  neon: { pigment: .91, reflect: 43, emission: .26 },
};

function seededRandom(id) {
  let seed = 2166136261;
  for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function patternGrid({ radius, step }, draw) {
  for (let y = -radius; y < radius; y += step) {
    for (let x = -radius; x < radius; x += step) draw(x, y);
  }
}

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) ctx.stroke();
}

function circle(ctx, x, y, size, fill) {
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  } else ctx.stroke();
}

function trace(ctx, points, color, width, glow = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.stroke();
  ctx.restore();
}

function lightPool(ctx, x, y, size, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, color + 'de');
  gradient.addColorStop(.38, color + '78');
  gradient.addColorStop(1, color + '00');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

const motifs = {
  reactor(ctx, { width, height, skin }) {
    const { accent, color, highlight, base, phase = 0 } = skin;
    const x = f => width * f;
    const y = f => height * (f + phase);
    const panel = ctx.createLinearGradient(0, y(-.38), 0, y(.21));
    panel.addColorStop(0, highlight);
    panel.addColorStop(.13, accent);
    panel.addColorStop(.44, color);
    panel.addColorStop(.62, accent);
    panel.addColorStop(1, base);
    polygon(ctx, [[x(-.60), y(-.37)], [x(-.32), y(-.37)], [x(-.23), y(-.23)], [x(.15), y(-.23)],
      [x(.24), y(-.38)], [x(.54), y(-.38)], [x(.60), y(-.15)], [x(.35), y(-.14)], [x(.21), y(.11)],
      [x(-.44), y(.11)], [x(-.49), y(-.09)], [x(-.61), y(-.09)]], panel);
    polygon(ctx, [[x(-.36), y(-.19)], [x(.17), y(-.19)], [x(.27), y(-.07)], [x(.18), y(.06)],
      [x(-.42), y(.06)], [x(-.49), y(-.04)]], base);
    trace(ctx, [[x(-.55), y(-.34)], [x(-.33), y(-.34)], [x(-.24), y(-.20)], [x(.15), y(-.20)],
      [x(.24), y(-.35)], [x(.56), y(-.35)]], highlight, height * .018, height * .034);
    trace(ctx, [[x(-.50), y(.19)], [x(-.24), y(.19)], [x(-.15), y(.30)], [x(.11), y(.30)], [x(.19), y(.18)]],
      accent, height * .035, height * .057);
    for (let i = 0; i < 6; i++) {
      const line = -.35 + i * .079;
      polygon(ctx, [[x(line), y(-.13)], [x(line + .044), y(-.13)], [x(line + .008), y(.016)], [x(line - .036), y(.016)]],
        i % 3 === 0 ? highlight : accent);
    }
    trace(ctx, [[x(.41), y(-.10)], [x(.36), y(.04)], [x(.28), y(.04)]], highlight, height * .01, height * .025);
  },
  livery(ctx, { width, radius, height, skin }) {
    const { phase = 0, scale = 1, accent, color, highlight, base } = skin;
    const x = width * (phase - .14);
    const spread = width * (.18 + scale * .08);
    const edge = spread * .31;
    const coat = ctx.createLinearGradient(x - spread, -height * .2, x + spread, height * .4);
    coat.addColorStop(0, base);
    coat.addColorStop(.23, color);
    coat.addColorStop(.63, accent);
    coat.addColorStop(.76, highlight);
    coat.addColorStop(1, color);
    polygon(ctx, [[x - spread, -radius], [x + edge, -radius], [x + spread, radius], [x - edge, radius]], coat);
    const start = x + edge;
    const end = x + spread;
    const trim = width * .018;
    polygon(ctx, [[start + trim, -radius], [start + trim * 2, -radius], [end + trim * 2, radius], [end + trim, radius]], highlight);
    polygon(ctx, [[start - spread * .78, -radius], [start - spread * .67, -radius],
      [end - spread * .67, radius], [end - spread * .78, radius]], base + 'be');
    for (let i = 0; i < 5; i++) {
      const px = x + spread * (.64 + i * .14);
      const py = height * .12;
      polygon(ctx, [[px, py], [px + trim * .64, py], [px + trim * 1.4, py + height * .10],
        [px + trim * .77, py + height * .10]], i % 2 ? accent : highlight);
    }
  },
  prism(ctx, { width, height, radius, skin }) {
    const { base, color, accent, highlight, phase = 0 } = skin;
    const slope = skin.scale * .18;
    const x = width * phase;
    const glaze = ctx.createLinearGradient(x - width * slope, -height * .53, x + width * slope, height * .53);
    glaze.addColorStop(0, color);
    glaze.addColorStop(.20, base);
    glaze.addColorStop(.37, accent);
    glaze.addColorStop(.445, highlight);
    glaze.addColorStop(.50, color);
    glaze.addColorStop(.66, base);
    glaze.addColorStop(.81, accent);
    glaze.addColorStop(.87, highlight);
    glaze.addColorStop(1, color);
    ctx.fillStyle = glaze;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  },
  warp(ctx, { width, height, step, skin }) {
    const paint = ctx.createLinearGradient(-width / 2, -height * .17, width / 2, height * .24);
    paint.addColorStop(0, skin.color);
    paint.addColorStop(.42, skin.accent);
    paint.addColorStop(.65, skin.highlight);
    paint.addColorStop(1, skin.color);
    for (const [order, dy] of [[0, -.25], [1, .02], [2, .27]]) {
      const y = dy * height;
      ctx.beginPath();
      ctx.moveTo(-width, y - step * .35);
      ctx.bezierCurveTo(-width * .25, y + height * .46, width * .15, y - height * .65, width, y + step);
      ctx.strokeStyle = order === 1 ? paint : order === 0 ? skin.color : skin.accent;
      ctx.lineWidth = order === 1 ? step * 1.28 : step * .14;
      ctx.stroke();
    }
  },
  marbling(ctx, { width, height, step, skin }) {
    const paint = ctx.createLinearGradient(-width * .44, height * .2, width * .33, -height * .31);
    paint.addColorStop(0, skin.base);
    paint.addColorStop(.20, skin.color);
    paint.addColorStop(.51, skin.accent);
    paint.addColorStop(.78, skin.color);
    paint.addColorStop(1, skin.base);
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const y = i * step * 1.74;
      ctx.beginPath();
      ctx.moveTo(-width * .65, y + step * 1.2);
      ctx.bezierCurveTo(-width * .40, y - step * 4.4, width * .05, y + step * 4.9, width * .57, y - step * 1.5);
      ctx.strokeStyle = paint;
      ctx.lineWidth = step * (.66 + (i + 2) * .17);
      ctx.stroke();
      ctx.strokeStyle = skin.highlight + (i % 2 === 0 ? '93' : '56');
      ctx.lineWidth = Math.max(1.4, step * .072);
      ctx.stroke();
    }
  },
  shock(ctx, { width, height, step, random, skin }) {
    for (const offset of [-.24, .12, .44]) {
      const pointCount = 12;
      const points = Array.from({ length: pointCount }, (_, i) => [
        width * (i / (pointCount - 1) - .56),
        height * (offset + .24 * Math.sin(i * .62) + .24 * (random() - .5)),
      ]);
      trace(ctx, points, skin.color, step * .44, step * .72);
      trace(ctx, points, skin.accent, step * .17, step * .38);
      trace(ctx, points, skin.highlight, Math.max(1.3, step * .052));
      for (const point of points.slice(2, -2).filter((_, i) => i % 3 === 1)) {
        const [x, y] = point;
        trace(ctx, [point, [x + step * .66, y - step * .72], [x + step * 1.29, y - step * 1.58]], skin.accent, step * .057, step * .15);
      }
    }
  },
  nebula(ctx, area) {
    const { width, height, skin, random } = area;
    for (let i = 0; i < 12; i++) {
      const x = width * (i / 11 - .5);
      const y = height * (.25 * Math.sin(i * .84) + (random() - .5) * .37);
      lightPool(ctx, x, y, height * (.27 + random() * .44) * skin.scale, i % 3 === 1 ? skin.accent : skin.color);
    }
    motifs.stars(ctx, area);
  },
  camo(ctx, { width, height, step, skin, random }) {
    for (let i = 0; i < 33; i++) {
      const x = (random() - .5) * width * 1.18;
      const y = (random() - .5) * height * 1.19;
      const size = step * (.75 + random() * 1.4);
      ctx.beginPath();
      ctx.moveTo(x - size * 1.3, y + size * .1);
      ctx.bezierCurveTo(x - size * .64, y - size * .7, x + size * .38, y + size * .07, x + size * 1.20, y - size * .68);
      ctx.bezierCurveTo(x + size * 1.65, y - size * .26, x + size * .77, y + size * .8, x + size * .11, y + size * .65);
      ctx.bezierCurveTo(x - size * .45, y + size * .55, x - size * .91, y + size * .15, x - size * 1.30, y + size * .1);
      ctx.closePath();
      ctx.fillStyle = [skin.base, skin.color, skin.accent, skin.highlight + 'b5'][i % 4];
      ctx.fill();
    }
  },
  spray(ctx, { width, height, step, random, skin }) {
    for (const [index, x] of [-.34, .06, .35].entries()) {
      lightPool(ctx, width * x, index % 2 ? -height * .23 : height * .15, height * .64, index % 2 ? skin.accent : skin.color);
    }
    for (let i = 0; i < 260; i++) {
      const x = (random() - .5) * width;
      const y = (random() - .5) * height;
      const size = step * (i % 9 === 0 ? .16 : .035 + random() * .054);
      circle(ctx, x, y, size, i % 2 === 0 ? skin.highlight + 'ab' : skin.accent + 'db');
    }
  },
  bands(ctx, { radius, step, skin }) {
    for (let x = -radius; x < radius; x += step * 2) {
      const band = ctx.createLinearGradient(x, 0, x + step * skin.width, 0);
      band.addColorStop(0, skin.accent);
      band.addColorStop(.18, skin.highlight);
      band.addColorStop(.49, skin.color);
      band.addColorStop(1, skin.accent);
      ctx.fillStyle = band;
      ctx.fillRect(x, -radius, step * skin.width, radius * 2);
      ctx.fillStyle = skin.highlight;
      ctx.fillRect(x + step * (skin.width + .1), -radius, Math.max(1, step * .03), radius * 2);
    }
  },
  chips(ctx, area) {
    const { step, random, skin } = area;
    patternGrid(area, (x, y) => {
      const a = x + random() * step;
      const b = y + random() * step;
      const s = step * (.16 + random() * .36);
      polygon(ctx, [[a, b], [a + s * .92, b - s * .39], [a + s, b + s * .42], [a - s * .18, b + s]], random() < .33 ? skin.highlight : skin.color);
    });
  },
  grid(ctx, { radius, step, skin }) {
    ctx.lineWidth = 1.6;
    for (let i = -radius; i < radius; i += step) {
      ctx.strokeStyle = skin.color;
      ctx.beginPath();
      ctx.moveTo(i, -radius);
      ctx.lineTo(i, radius);
      ctx.stroke();
      ctx.strokeStyle = skin.highlight;
      ctx.globalAlpha = .56;
      ctx.beginPath();
      ctx.moveTo(-radius, i);
      ctx.lineTo(radius, i);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  },
  checks(ctx, area) {
    const { radius, step, skin, random } = area;
    patternGrid(area, (x, y) => {
      const col = Math.round((x + radius) / step);
      const row = Math.round((y + radius) / step);
      if ((col + row) % 2 !== 0) return;
      ctx.fillStyle = random() < .27 ? skin.highlight : skin.color;
      ctx.fillRect(x, y, step * .92, step * .92);
    });
  },
  facets(ctx, area) {
    const { step, random, skin } = area;
    ctx.strokeStyle = skin.highlight + 'b5';
    ctx.lineWidth = 1;
    patternGrid(area, (x, y) => {
      const a = x + step * (.22 + random() * .5);
      const b = y + step * (.23 + random() * .5);
      polygon(ctx, [[x, y], [x + step, y], [a, b]], skin.color + 'cf', true);
      polygon(ctx, [[x + step, y + step], [x, y + step], [a, b]], skin.highlight + '69', true);
    });
  },
  waves(ctx, { height, step, radius, skin }) {
    for (let i = 0; i < skin.count; i++) {
      const y = -height * .62 + (i * height * 1.24) / skin.count;
      ctx.beginPath();
      for (let x = -radius; x <= radius; x += 4) {
        const wave = Math.sin(x / (step * 2) + i * .27) * step * .64;
        ctx.lineTo(x, y + wave);
      }
      ctx.strokeStyle = i % 3 === 0 ? skin.highlight : skin.color;
      ctx.lineWidth = Math.min(step * (i % 3 === 0 ? .25 : .10), height / 12);
      ctx.stroke();
    }
  },
  cracks(ctx, area) {
    const { step, random, skin } = area;
    ctx.strokeStyle = skin.highlight;
    ctx.lineWidth = 1.55;
    patternGrid(area, (x, y) => {
      const elbow = x + step * (.2 + random() * .7);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(elbow, y + step * .44);
      ctx.lineTo(x + step, y + step);
      ctx.moveTo(elbow, y + step * .44);
      ctx.lineTo(x + step, y);
      ctx.stroke();
    });
  },
  contours(ctx, { width, height, step, skin }) {
    for (let i = 0; i < 9; i++) {
      const size = step * (1 + i * .83);
      ctx.strokeStyle = i % 3 === 0 ? skin.highlight : skin.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-width * .27, height * .03, size * 1.7, size * .82, i * .06, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  rings(ctx, { width, height, step, skin }) {
    for (let i = 0; i < skin.count; i++) {
      const size = step * (.7 + i * .67);
      ctx.strokeStyle = i % 2 === 0 ? skin.highlight : skin.color;
      ctx.lineWidth = step * (.10 + (i % 2) * .085);
      circle(ctx, width * .17, -height * .11, size);
      circle(ctx, -width * .33, height * .27, size * .80);
    }
  },
  circuits(ctx, area) {
    const { step, random, skin } = area;
    ctx.strokeStyle = skin.color;
    ctx.lineWidth = 2;
    patternGrid(area, (x, y) => {
      if (random() > .63) return;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step * .59, y);
      ctx.lineTo(x + step * .59, y - step * .45);
      ctx.lineTo(x + step, y - step * .45);
      ctx.stroke();
      circle(ctx, x + step, y - step * .45, 2.3, skin.highlight);
    });
  },
  blocks(ctx, area) {
    const { step, random, skin } = area;
    patternGrid(area, (x, y) => {
      if (random() < .31) return;
      ctx.fillStyle = random() < .37 ? skin.highlight : skin.color;
      const cells = Math.floor(random() * 3) + 1;
      ctx.fillRect(x, y, (step * cells) / 2, step * (.28 + random() * .65));
    });
  },
  hexagons(ctx, area) {
    const { radius, step, skin, random } = area;
    ctx.strokeStyle = skin.highlight + 'a0';
    ctx.lineWidth = 1.3;
    for (let col = 0, x = -radius; x < radius; col++, x += step * 1.5) {
      for (let y = -radius; y < radius; y += step * Math.sqrt(3)) {
        const cy = y + (col % 2) * step * Math.sqrt(3) / 2;
        const points = Array.from({ length: 6 }, (_, index) => {
          const angle = index * Math.PI / 3;
          return [x + Math.cos(angle) * step, cy + Math.sin(angle) * step];
        });
        polygon(ctx, points, random() < .32 ? skin.color : '', true);
      }
    }
  },
  dots(ctx, area) {
    const { step, random, skin } = area;
    patternGrid(area, (x, y) => circle(ctx, x, y, step * (.12 + random() * .17), random() < .46 ? skin.highlight : skin.color));
  },
  panels(ctx, { radius, step, skin }) {
    for (let x = -radius; x < radius; x += step * 3.2) {
      ctx.fillStyle = skin.color;
      ctx.fillRect(x, -radius, step * 1.26, radius * 2);
      ctx.fillStyle = skin.highlight;
      ctx.fillRect(x + step * 1.26, -radius, step * .64, radius * 2);
      ctx.fillStyle = skin.base;
      ctx.fillRect(x + step * .08, step * .74, step * 2.4, step * .26);
    }
  },
  scan(ctx, { radius, step, skin, random }) {
    for (let y = -radius; y < radius; y += step * .34) {
      ctx.strokeStyle = random() < .34 ? skin.highlight : skin.color;
      ctx.lineWidth = .9 + random() * 1.8;
      ctx.setLineDash([step * 1.5, step * .45]);
      ctx.lineDashOffset = -random() * step * 2;
      ctx.beginPath();
      ctx.moveTo(-radius, y);
      ctx.lineTo(radius, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  },
  bark(ctx, area) {
    const { step, skin, random } = area;
    patternGrid(area, (x, y) => {
      ctx.fillStyle = random() < .55 ? skin.highlight : skin.color;
      ctx.fillRect(x, y + random() * step * .9, step * (.55 + random() * 1.10), .8 + random() * step * .10);
    });
  },
  stars(ctx, { width, height, skin, random, step }) {
    for (let i = 0; i < 70; i++) {
      const x = (random() - .5) * width;
      const y = (random() - .5) * height;
      const size = step * (.036 + random() * .083);
      circle(ctx, x, y, size, i % 3 ? skin.highlight : skin.color);
      if (i % 7 === 0) {
        ctx.fillRect(x - size * 2.5, y - .6, size * 5, 1.2);
        ctx.fillRect(x - .6, y - size * 2.5, 1.2, size * 5);
      }
    }
  },
  craters(ctx, area) {
    const { step, skin, random } = area;
    patternGrid(area, (x, y) => {
      const size = step * (.16 + random() * .28);
      circle(ctx, x + 1.5, y + 2.8, size, skin.highlight + 'ad');
      circle(ctx, x, y, size, skin.color);
      circle(ctx, x - 1.3, y - 1.8, size * .66, skin.base + 'b0');
    });
  },
  comets(ctx, area) {
    const { step, random, skin } = area;
    patternGrid(area, (x, y) => {
      if (random() < .65) return;
      const end = x + step * 2.8;
      const trail = ctx.createLinearGradient(x, y, end, y);
      trail.addColorStop(0, skin.color + '00');
      trail.addColorStop(.85, skin.color);
      trail.addColorStop(1, skin.highlight);
      ctx.fillStyle = trail;
      ctx.fillRect(x, y, end - x, step * .13);
      circle(ctx, end, y + step * .06, step * .16, skin.highlight);
    });
  },
  hatch(ctx, area) {
    const { step, skin, random } = area;
    patternGrid(area, (x, y) => {
      ctx.fillStyle = random() < .31 ? skin.highlight : skin.color;
      ctx.fillRect(x, y + step * random(), step * (1 + random()), 1.2);
      ctx.fillRect(x + 3, y + 4, step * .83, 1.4);
    });
  },
  brushstrokes(ctx, { width, height, step, skin }) {
    for (let y = -height * .55, i = 0; y < height * .75; y += step * .9, i++) {
      ctx.strokeStyle = i % 3 === 0 ? skin.highlight : skin.color;
      ctx.lineWidth = step * (i % 2 === 0 ? .46 : .21);
      ctx.beginPath();
      ctx.moveTo(-width, y);
      ctx.quadraticCurveTo(-width * .06, y - height * .42, width * .30, y - step * .24);
      ctx.quadraticCurveTo(width * .45, y + step * .1, width, y - height * .16);
      ctx.stroke();
    }
  },
};

function drawTexture(ctx, bounds, skin) {
  const { width, height, left, top } = bounds;
  ctx.save();
  ctx.translate(left + width / 2, top + height / 2);
  ctx.rotate((skin.angle || 0) * Math.PI / 180);
  const radius = Math.ceil(Math.hypot(width, height) / 2);
  const background = ctx.createLinearGradient(-width * .38, -height * .52, width * .38, height * .45);
  background.addColorStop(0, skin.base);
  background.addColorStop(.34, skin.color);
  background.addColorStop(.64, skin.base);
  background.addColorStop(1, skin.base);
  ctx.fillStyle = background;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  motifs[skin.pattern](ctx, {
    width, height, radius, skin,
    step: Math.max(10, height * .115) * skin.scale,
    random: seededRandom(skin.id),
  });
  ctx.restore();
}

let atlasRequest;

function materialAtlas() {
  if (!atlasRequest) {
    const image = new Image();
    image.src = atlasUrl;
    atlasRequest = image.decode().then(() => image, () => null);
  }
  return atlasRequest;
}

function drawMaterial(ctx, atlas, bounds, { tile, brightness, strength, size }) {
  const { left, top, width, height } = bounds;
  const tileWidth = atlas.naturalWidth / 3;
  const tileHeight = atlas.naturalHeight / 2;
  const inset = 3;
  const sourceX = (tile % 3) * tileWidth + inset;
  const sourceY = Math.floor(tile / 3) * tileHeight + inset;
  const repeat = Math.max(height * size, width * .35);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, width, height);
  ctx.clip();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = strength;
  ctx.filter = 'brightness(' + brightness + ')';
  for (let row = 0, y = top; y < top + height; row++, y += repeat) {
    const flipY = row % 2;
    for (let col = 0, x = left; x < left + width; col++, x += repeat) {
      const flipX = col % 2;
      ctx.save();
      ctx.translate(x + flipX * repeat, y + flipY * repeat);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(atlas, sourceX, sourceY, tileWidth - inset * 2, tileHeight - inset * 2, 0, 0, repeat, repeat);
      ctx.restore();
    }
  }
  ctx.restore();
}

const sourceCache = new Map();
const renderCache = new Map();

function cached(cache, key, limit, create) {
  if (cache.has(key)) {
    const value = cache.get(key);
    cache.delete(key);
    cache.set(key, value);
    return value;
  }
  const value = create();
  cache.set(key, value);
  if (cache.size > limit) cache.delete(cache.keys().next().value);
  return value;
}

function canvas(width, height) {
  const node = document.createElement('canvas');
  node.width = width;
  node.height = height;
  return node;
}

function opaqueBounds(pixels, width, height) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 126) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right >= left ? { left, top, width: right - left + 1, height: bottom - top + 1 } : null;
}

async function surface(source, resolution) {
  const image = new Image();
  if (/^https?:/i.test(source)) image.crossOrigin = 'anonymous';
  image.src = source;
  await image.decode();
  const scale = Math.min(1, resolution / image.naturalWidth, resolution * .65 / image.naturalHeight);
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const ctx = canvas(width, height).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const bounds = opaqueBounds(pixels.data, width, height);
  return { width, height, pixels, bounds };
}

const defaultFoil = {
  id: '', base: '#21222c', color: '#525967', highlight: '#c5cbd8', accent: '#878ea1',
  pattern: 'bands', material: 'titan', finish: 'satin', angle: -20, scale: 1.35, width: .38,
};
const foilCache = new Map();

async function paintFoil(skin, resolution) {
  const { base, color, highlight, accent } = skin;
  const width = resolution;
  const height = Math.round(width * .53);
  const ctx = canvas(width, height).getContext('2d');
  const bounds = { left: 0, top: 0, width, height };

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = .47;
  drawTexture(ctx, bounds, skin);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(width * .5, height * .51);
  ctx.rotate((-26 + (skin.angle || 0) * .22) * Math.PI / 180);
  const radius = Math.hypot(width, height);
  const foil = ctx.createLinearGradient(0, -height * .65, 0, height * .78);
  foil.addColorStop(0, base + 'ea');
  foil.addColorStop(.24, color + '62');
  foil.addColorStop(.27, accent + '92');
  foil.addColorStop(.43, color + '30');
  foil.addColorStop(.46, highlight + '8a');
  foil.addColorStop(.61, accent + '80');
  foil.addColorStop(.63, base + 'd8');
  foil.addColorStop(.81, color + '51');
  foil.addColorStop(1, base + 'fe');
  ctx.fillStyle = foil;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();

  const atlas = await materialAtlas();
  if (atlas) drawMaterial(ctx, atlas, bounds, materials[skin.material]);

  const glow = ctx.createRadialGradient(width * .66, height * .48, 0, width * .66, height * .48, width * .7);
  glow.addColorStop(0, highlight + '42');
  glow.addColorStop(.32, color + '08');
  glow.addColorStop(.78, '#0a0a14ad');
  glow.addColorStop(1, '#0a0a14da');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  return ctx.canvas.toDataURL('image/webp', .89);
}

export function cardFoilSource(id, resolution = 900) {
  const skin = skinDefinition(id) || defaultFoil;
  return cached(foilCache, skin.id + '\n' + resolution, 120, () =>
    paintFoil(skin, resolution).catch(() => ''));
}

// The catalog illustration remains the visible texture. Its silhouette defines a
// shallow bevel and a side surface, projected together from one fixed camera.
function reliefFace(ctx, width, height, bevel) {
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  const distance = new Uint16Array(width * height);
  const cap = Math.ceil(bevel * 3);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (pixels[i * 4 + 3] < 100) continue;
      const up = i - width;
      distance[i] = Math.min(cap, distance[i - 1] + 3, distance[up] + 3,
        distance[up - 1] + 4, distance[up + 1] + 4);
    }
  }
  for (let y = height - 2; y > 0; y--) {
    for (let x = width - 2; x > 0; x--) {
      const i = y * width + x;
      const down = i + width;
      distance[i] = Math.min(distance[i], distance[i + 1] + 3, distance[down] + 3,
        distance[down - 1] + 4, distance[down + 1] + 4);
    }
  }
  const levels = Array.from({ length: cap + 1 }, (_, step) => {
    const remaining = Math.max(0, 1 - step / cap);
    return Math.sqrt(1 - remaining * remaining) * bevel;
  });
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!distance[i] || distance[i] >= cap && distance[i - width] === cap &&
          distance[i + width] === cap && distance[i - 1] === cap && distance[i + 1] === cap) continue;
      const nx = (levels[distance[i - 1]] - levels[distance[i + 1]]) * .5;
      const ny = (levels[distance[i - width]] - levels[distance[i + width]]) * .5;
      const length = Math.hypot(nx, ny, 1);
      const diffuse = (-.34 * nx - .60 * ny + .72) / length;
      const contrast = Math.max(-21, Math.min(53, (diffuse - .72) * 137));
      const pixel = i * 4;
      for (let channel = 0; channel < 3; channel++) pixels[pixel + channel] += contrast;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function projectWeaponArtwork(surface, bounds) {
  const { width, height, left, top } = bounds;
  const size = Math.max(width, height);
  const inset = Math.ceil(size * .016) + 2;
  const face = canvas(width + inset * 2, height + inset * 2);
  const faceCtx = face.getContext('2d', { willReadFrequently: true });
  faceCtx.drawImage(surface, inset - left, inset - top);

  const bevel = Math.max(1.6, Math.min(6.8, size * .0068));
  reliefFace(faceCtx, face.width, face.height, bevel);

  const side = canvas(face.width, face.height);
  const sideCtx = side.getContext('2d');
  sideCtx.filter = 'brightness(.62) saturate(.81)';
  sideCtx.drawImage(face, 0, 0);

  const tilt = 8 * Math.PI / 180;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const foreshorten = .94;
  const matrix = [c, s, -s * foreshorten, c * foreshorten];
  const depth = Math.max(3, Math.min(size * .031, height * .135));
  const backX = -depth * .37;
  const backY = -depth;
  const projectedWidth = face.width * c + face.height * s * foreshorten - backX;
  const projectedHeight = face.width * s + face.height * c * foreshorten - backY;
  const margin = Math.ceil(size * .014);
  const framed = canvas(Math.ceil(projectedWidth) + 2 * margin, Math.ceil(projectedHeight) + 2 * margin);
  const ctx = framed.getContext('2d');
  const x = margin + face.height * s * foreshorten - backX;
  const y = margin - backY;

  // Draw the exposed side from back to front, at roughly one-pixel intervals.
  const slices = Math.ceil(depth);
  for (let slice = slices; slice > 0; slice--) {
    const portion = slice / slices;
    ctx.setTransform(...matrix, x + backX * portion, y + backY * portion);
    ctx.drawImage(side, 0, 0);
  }
  ctx.setTransform(...matrix, x, y);
  ctx.drawImage(face, 0, 0);
  return framed;
}

async function paintWeapon(source, skin, resolution) {
  const [base, atlas] = await Promise.all([
    cached(sourceCache, resolution + '\n' + source, 16, () => surface(source, resolution)),
    skin ? materialAtlas() : null,
  ]);
  const { width, height, pixels, bounds } = base;
  if (!bounds) return source;
  const output = canvas(width, height);
  const ctx = output.getContext('2d', { willReadFrequently: true });
  if (skin) {
    drawTexture(ctx, bounds, skin);
    if (atlas) drawMaterial(ctx, atlas, bounds, materials[skin.material]);
  }
  const coat = skin && ctx.getImageData(0, 0, width, height).data;
  const original = pixels.data;
  const result = new Uint8ClampedArray(original);
  const lighting = new Float32Array(width * height);
  const histogram = new Uint32Array(256);
  let opaquePixels = 0;
  for (let index = 0; index < lighting.length; index++) {
    const pixel = index * 4;
    const intensity = original[pixel] * .2126 + original[pixel + 1] * .7152 + original[pixel + 2] * .0722;
    lighting[index] = intensity / 255;
    if (original[pixel + 3] > 200) {
      histogram[Math.round(intensity)]++;
      opaquePixels++;
    }
  }
  const percentile = (fraction) => {
    const target = opaquePixels * fraction;
    let total = 0;
    for (let bin = 0; bin < histogram.length; bin++) {
      total += histogram[bin];
      if (total >= target) return bin / 255;
    }
    return 1;
  };
  const black = percentile(.08);
  const range = Math.max(.24, percentile(.94) - black);
  const { pigment, reflect, emission } = skin ? finishes[skin.finish] : { pigment: 0, reflect: 38, emission: 0 };

  for (let y = bounds.top; y < bounds.top + bounds.height; y++) {
    const keyLight = .97 + .13 * (1 - (y - bounds.top) / bounds.height);
    for (let x = bounds.left; x < bounds.left + bounds.width; x++) {
      const index = y * width + x;
      const pixel = index * 4;
      if (!original[pixel + 3]) continue;
      const light = lighting[index];
      const above = y > 0 && original[pixel - width * 4 + 3] > 96 ? lighting[index - width] : light;
      const below = y + 1 < height && original[pixel + width * 4 + 3] > 96 ? lighting[index + width] : light;
      const left = x > 0 && original[pixel - 1] > 96 ? lighting[index - 1] : light;
      const right = x + 1 < width && original[pixel + 7] > 96 ? lighting[index + 1] : light;
      const detail = Math.max(-23, Math.min(23, (light - (above + below + left + right) / 4) * 102));
      const tone = Math.max(0, Math.min(1, (light - black) / range));
      const bevel = Math.max(0, (below - above) + (right - left) * .36) * 18;
      const glint = Math.max(0, tone - .55) ** 2 * (reflect + 30) * 1.6 + bevel;
      const coverage = coat ? pigment * (.46 + .24 * tone) * coat[pixel + 3] / 255 : 0;
      const shade = .18 + .72 * tone + emission * .19;
      for (let channel = 0; channel < 3; channel++) {
        const source = original[pixel + channel] * keyLight;
        const colored = coat ? coat[pixel + channel] * shade : source;
        result[pixel + channel] = source + (colored - source) * coverage + detail + glint;
      }
    }
  }
  ctx.putImageData(new ImageData(result, width, height), 0, 0);

  if (opaquePixels >= bounds.width * bounds.height * .94) return output.toDataURL('image/webp', .95);
  return projectWeaponArtwork(output, bounds).toDataURL('image/webp', .95);
}

export function skinnedImageSource(source, id, resolution = 1100) {
  if (!source) return Promise.resolve(source);
  const skin = skinDefinition(id);
  const key = (skin?.id || '') + '\n' + resolution + '\n' + source;
  return cached(renderCache, key, 72, () => paintWeapon(source, skin, resolution).catch(() => source));
}

const rendered = new WeakMap();
const observers = new WeakMap();

function renderSurface(node, resolution) {
  if (node.matches('img')) {
    const source = node.getAttribute('src');
    if (!source || rendered.has(node)) return;
    rendered.set(node, source);
    skinnedImageSource(source, node.dataset.weaponSkin, resolution).then((result) => {
      if (result !== source && node.isConnected && node.getAttribute('src') === source) {
        node.src = result;
        node.dataset.skinRendered = '';
      }
    });
    return;
  }
  const id = node.dataset.skinFoil;
  if (rendered.get(node) === id) return;
  rendered.set(node, id);
  cardFoilSource(id).then(result => {
    if (result && node.isConnected && node.dataset.skinFoil === id) {
      node.style.setProperty('--foil-image', 'url("' + result + '")');
    }
  });
}

export function renderWeaponSkins(root, lazy = false, resolution = 1100) {
  if (!root) return;
  observers.get(root)?.disconnect();
  const nodes = root.querySelectorAll('img[data-weapon-skin], [data-skin-foil]');
  if (root.matches?.('[data-skin-foil]')) renderSurface(root, resolution);
  if (!nodes.length) return;
  if (!lazy || typeof IntersectionObserver !== 'function') {
    nodes.forEach(node => renderSurface(node, resolution));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      renderSurface(entry.target, resolution);
    }
  }, { rootMargin: '240px' });
  observers.set(root, observer);
  for (const node of nodes) if (!rendered.has(node)) observer.observe(node);
}
