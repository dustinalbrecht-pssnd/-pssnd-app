export const STUDIO_FORMAT = { width: 1600, height: 900 };

const stock = {
  ink: [9, 10, 15], silver: [143, 151, 169], gloss: .72,
  accent: [247, 185, 32], highlight: [255, 233, 142], pigment: .83, finish: 'satin',
};
const violetBounce = [13, 1, 34];
const finishes = {
  signature: { pigment: .93, gloss: .96 },
  vivid: { pigment: .9, gloss: .82 },
  porcelain: { ink: [16, 18, 24], silver: [154, 161, 179], pigment: .18, gloss: .44 },
  graphite: { ink: [9, 10, 13], silver: [134, 144, 158], pigment: .26, gloss: .58 },
  street: { pigment: .96, gloss: .66 },
  chrome: { ink: [16, 20, 33], silver: [236, 243, 254], pigment: .32, gloss: 1.16 },
};
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (a, b, weight) => a + (b - a) * weight;
const smooth = (left, right, value) => {
  const x = clamp((value - left) / (right - left));
  return x * x * (3 - 2 * x);
};
const hex = color => [1, 3, 5].map(offset => Number.parseInt(color.slice(offset, offset + 2), 16));
const luminance = (pixels, i) => pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722;

function contrast(lights, pixels) {
  const histogram = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < lights.length; i++) {
    lights[i] = luminance(pixels, i * 4);
    if (pixels[i * 4 + 3] < 210) continue;
    histogram[Math.round(lights[i])]++;
    total++;
  }
  function percentile(fraction) {
    let count = 0;
    for (let value = 0; value < histogram.length; value++) {
      count += histogram[value];
      if (count >= total * fraction) return value;
    }
    return 255;
  }
  const start = percentile(.08);
  return { start, range: Math.max(50, percentile(.95) - start) };
}

function palette(skin) {
  if (!skin?.studio) return stock;
  return {
    ...stock, ...finishes[skin.studio], finish: skin.studio,
    accent: hex(skin.accent), highlight: hex(skin.highlight),
  };
}

export function studioFinish(pixels, bounds, skin) {
  const material = palette(skin);
  const { data: source, width, height } = pixels;
  const lights = new Float32Array(width * height);
  const { start, range } = contrast(lights, source);
  const result = new Uint8ClampedArray(source);
  const ceramic = material.finish === 'porcelain';
  const chrome = material.finish === 'chrome';
  const top = Math.max(0, bounds.top), left = Math.max(0, bounds.left);
  const right = Math.min(width, bounds.left + bounds.width), bottom = Math.min(height, bounds.top + bounds.height);

  for (let y = top; y < bottom; y++) {
    const v = (y - bounds.top) / bounds.height;
    for (let x = left; x < right; x++) {
      const i = y * width + x;
      const offset = i * 4;
      if (!source[offset + 3]) continue;
      const u = (x - bounds.left) / bounds.width;
      const light = lights[i];
      const tone = clamp((light - start) / range);
      const northWest = i - width - 1;
      const southEast = i + width + 1;
      const shades = source[northWest * 4 + 3] > 170 && source[southEast * 4 + 3] > 170;
      const bevel = shades ? clamp((lights[northWest] - lights[southEast]) * -.27, -15, 23) : 0;
      const reflection = material.gloss * (32 * tone ** 4 + 12 * smooth(.48, .82, tone) * (1 - v));
      const key = .67 + .24 * (1 - v) + .09 * (1 - u);
      const warmBand = u + .27 * v;
      const panel = smooth(.31, .42, u) * (1 - smooth(.86, .98, u)) * (1 - smooth(.62, .83, v));
      const stripe = 1 - smooth(.028, .035, Math.abs(warmBand - .609));
      const scoring = 1 - smooth(.004, .011, Math.abs(warmBand - .675));
      const inset = (1 - smooth(.008, .015, Math.abs(u - .83 + .21 * v))) * (1 - smooth(.52, .69, v));
      const distressed = ((Math.imul(x + 27, 374761393) ^ Math.imul(y + 17, 668265263)) >>> 24) / 255;
      let pigment = panel * (stripe * .78 + scoring * .88 + inset * .57);
      let texture = (distressed - .5) * 2.2;
      let graffiti = 0;
      if (material.finish === 'signature') pigment += panel * (1 - smooth(.043, .057, Math.abs(warmBand - .86))) * .49;
      if (material.finish === 'vivid') pigment += panel * (1 - smooth(.04, .053, Math.abs(warmBand - .81))) * .66;
      if (material.finish === 'graphite') {
        const row = (y + x) & 7, column = (x - y) & 7;
        texture += ((row < 3) !== (column < 3) ? 9 : -9) * (.42 + tone * .58);
      }
      if (material.finish === 'street') {
        const curl = v - .71 + u * .59 + .16 * Math.sin(u * 31);
        const brush = 1 - smooth(.075, .16 + .054 * distressed, Math.abs(curl));
        const speck = distressed > .94 && Math.abs(curl) < .24 ? distressed * .66 : 0;
        pigment = Math.max(pigment * .33, panel * (.98 * brush + speck));
        graffiti = smooth(-.06, .04, curl + .09 * Math.sin(u * 78));
      }
      const deposit = clamp(pigment * material.pigment * (.48 + tone * .52) * (.83 + distressed * .17));
      const rim = smooth(.54, 1, u) * (1 - smooth(.36, .72, v)) * (tone + Math.max(0, bevel) * .028);
      const enamelPanel = ceramic ? smooth(.16, .26, u) * (1 - smooth(.45, .64, v)) * smooth(.11, .38, tone) : 0;
      const strip = chrome ? (1 - smooth(.025, .09, Math.abs(v + .16 * u - .34))) * 44 * tone : 0;
      for (let channel = 0; channel < 3; channel++) {
        const metal = mix(material.ink[channel], material.silver[channel], (.14 * light / 255 + .86 * tone) * key);
        const enamel = 138 + tone * 108 + channel * 3;
        const bouncedLight = rim * violetBounce[channel] * (ceramic ? .32 : 1);
        const colored = mix(material.accent[channel] * (.31 + .52 * tone), material.highlight[channel], clamp(tone ** 2 * .7 + graffiti * .67));
        result[offset + channel] = mix(mix(metal, enamel, enamelPanel) + reflection + strip + bevel * .68 + bouncedLight,
          colored + bevel * .45, deposit) + texture;
      }
    }
  }
  return new ImageData(result, width, height);
}

let emblem;
function emblemInk() {
  if (emblem) return emblem;
  emblem = (async () => {
    const image = new Image();
    image.src = new URL('./bilder/eupdate-profil.webp', import.meta.url).href;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const size = image.naturalWidth;
    // Sample the original controller and mask. The ring and wordmark sit outside this crop.
    ctx.drawImage(image, size * .239, size * .151, size * .522, size * .522, 0, 0, 144, 144);
    const ink = ctx.getImageData(0, 0, 144, 144);
    for (let i = 0; i < ink.data.length; i += 4) {
      const darkness = 1 - smooth(43, 110, luminance(ink.data, i));
      ink.data[i + 3] *= darkness;
    }
    ctx.putImageData(ink, 0, 0);
    return canvas;
  })().catch(() => {
    emblem = undefined;
    return null;
  });
  return emblem;
}

function emblemPosition(pixels, bounds) {
  const preferred = Math.min(bounds.width * .065, bounds.height * .24);
  for (const scale of [1, .74, .55]) {
    const size = Math.floor(preferred * scale);
    if (size < 14) break;
    let best;
    for (let u = .43; u <= .80; u += .036) {
      for (let v = .20; v <= .62; v += .05) {
        const x = Math.round(bounds.left + bounds.width * u - size / 2);
        const y = Math.round(bounds.top + bounds.height * v - size / 2);
        let visible = 0;
        for (let dy = 0; dy <= 4; dy++) {
          for (let dx = 0; dx <= 4; dx++) {
            const i = ((y + Math.round(size * dy / 4)) * pixels.width + x + Math.round(size * dx / 4)) * 4;
            if (pixels.data[i + 3] >= 220) visible++;
          }
        }
        if (visible !== 25) continue;
        const score = Math.abs(u - .65) * 1.3 + Math.abs(v - .37);
        if (!best || score < best.score) best = { x, y, size, score };
      }
    }
    if (best) return best;
  }
  return null;
}

export async function studioEmblem(ctx, pixels, bounds, skin) {
  const position = emblemPosition(pixels, bounds);
  if (!position) return;
  const ink = await emblemInk();
  if (!ink) return;
  const { x, y, size } = position;
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = size;
  const sheen = stamp.getContext('2d');
  sheen.drawImage(ink, 0, 0, size, size);
  sheen.globalCompositeOperation = 'source-in';
  const metal = sheen.createLinearGradient(0, 0, size * .6, size);
  metal.addColorStop(0, skin?.highlight || '#fff0a5');
  metal.addColorStop(.51, skin?.studio === 'porcelain' ? '#55596b' : skin?.accent || '#ffcc00');
  metal.addColorStop(1, '#896133');
  sheen.fillStyle = metal;
  sheen.fillRect(0, 0, size, size);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = .68;
  ctx.drawImage(stamp, x, y);
  ctx.restore();
}
