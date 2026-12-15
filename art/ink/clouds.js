#!/usr/bin/env node
/* Paints the clouds on the homepage's evening picture (dusk.js stacked on harbour.js, 640x541).

     ffmpeg <stacked frames> -f rawvideo -pix_fmt rgb24 - | node art/ink/clouds.js --frames 144 | ffmpeg -f rawvideo ... evening.webp

   Real cumulus at dusk: a flat base, tops that billow, edges that tear, and light from a low sun on the right. Each cloud is
   60 to 130 round puffs. A pixel takes the puff nearest the viewer, shades it like a ball, darkens it where puffs crowd, and
   picks from a twelve-step ramp with a little ordered dither. Edges are torn by noise, and the thinnest part lets the sky
   through. Near the horizon clouds flatten into long warm streaks, as they do in life.
   Movement is small: a few pixels of drift, less for far clouds, while the puffs swell and settle. All of it is made of whole
   turns, so the 12-second loop closes. Clouds go over the stars and behind the boats and the hills. */
const W = 640, H = 541, SEAM = 274;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
const FRAMES = arg('frames', 144), FIRST = arg('first', 0), TOTAL = arg('total', 144), HOLD = 3;   // clouds move on every third frame

const rgb = h => [h >> 16, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// shade to light. HIGH is for clouds up in the night, LOW for those down in the sunset; a cloud sits somewhere between.
const HIGH = [0x35428c, 0x424a96, 0x5255a0, 0x6662aa, 0x7c70b2, 0x947fb8, 0xab8ebb, 0xc29dbd, 0xd6adbe, 0xe7bfc1, 0xf4d3c9, 0xfde7d8].map(rgb);
const LOW = [0x5b4f97, 0x70599f, 0x8865a6, 0xa173aa, 0xb981aa, 0xcf90a8, 0xe1a0a5, 0xeeb1a3, 0xf7c3a5, 0xfcd4ae, 0xffe3be, 0xfff2d8].map(rgb);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
const HARBOUR_SKY = [0x27489f, 0x3a5cb3, 0x5368be, 0x7a75c4, 0xa684c2, 0xd095b6, 0xeba6a5, 0xf6bc96, 0xfbd08f].map(rgb);
// sky, not a sail or a mast: close to one of the harbour's sky colours (where two bands meet a pixel can be in between)
const isSky = (a, b, c) => HARBOUR_SKY.some(([x, y, z]) => Math.abs(a - x) + Math.abs(b - y) + Math.abs(c - z) < 46);

const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ease = t => t * t * (3 - 2 * t);
const noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
};
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 5, y * 2.1, z + 3) * 0.29 + noise(x * 4.3 + 9, y * 4.3, z + 7) * 0.16;

/* A cloud: x, base (its flat underside), w, h, warm (0 night, 1 sunset), far (0 near, 1 far), seed, and the towers along it:
   [where 0..1, how tall 0..1, how wide 0..1]. */
const CLOUDS = [
  { x: 57, base: 196, w: 176, h: 46, warm: 0.28, far: 0, seed: 3, towers: [[0.18, 0.5, 0.16], [0.4, 1, 0.2], [0.58, 0.78, 0.16], [0.78, 0.4, 0.16]] },
  { x: 576, base: 222, w: 150, h: 42, warm: 0.36, far: 0, seed: 8, towers: [[0.2, 0.42, 0.15], [0.44, 0.74, 0.17], [0.63, 1, 0.18], [0.84, 0.5, 0.14]] },
  { x: 606, base: 150, w: 124, h: 17, warm: 0.18, far: 0.5, seed: 15, towers: [[0.34, 0.8, 0.26], [0.62, 1, 0.28]] },
  { x: 108, base: 97, w: 92, h: 9, warm: 0.1, far: 0.7, seed: 24, towers: [[0.56, 1, 0.36]] },
  // the ones that show between the button and the window, and beside it
  { x: 248, base: 323, w: 120, h: 25, warm: 0.62, far: 0.3, seed: 31, towers: [[0.22, 0.55, 0.16], [0.45, 1, 0.18], [0.7, 0.66, 0.16]] },
  { x: 388, base: 320, w: 100, h: 19, warm: 0.6, far: 0.4, seed: 37, towers: [[0.28, 0.7, 0.18], [0.56, 1, 0.2], [0.8, 0.5, 0.15]] },
  { x: 506, base: 326, w: 92, h: 18, warm: 0.64, far: 0.4, seed: 43, towers: [[0.3, 0.8, 0.2], [0.6, 1, 0.2]] },
  { x: 140, base: 329, w: 84, h: 17, warm: 0.66, far: 0.45, seed: 47, towers: [[0.35, 1, 0.2], [0.68, 0.7, 0.2]] },
  { x: 26, base: 344, w: 112, h: 13, warm: 0.8, far: 0.6, seed: 53, towers: [[0.3, 0.8, 0.22], [0.62, 1, 0.24]] },
  { x: 612, base: 350, w: 124, h: 13, warm: 0.84, far: 0.6, seed: 59, towers: [[0.36, 1, 0.26], [0.7, 0.7, 0.2]] },
  { x: 70, base: 368, w: 140, h: 7, warm: 0.95, far: 0.8, seed: 61, towers: [[0.4, 1, 0.4]] },
  { x: 560, base: 372, w: 150, h: 7, warm: 1, far: 0.8, seed: 67, towers: [[0.55, 1, 0.4]] },
  { x: 330, base: 360, w: 170, h: 8, warm: 0.92, far: 0.8, seed: 71, towers: [[0.5, 1, 0.4]] }
];
for (const c of CLOUDS) {
  const r = rng(c.seed * 7919);
  const top = t => { let v = 0.16; for (const [m, tall, wide] of c.towers) v = Math.max(v, tall * Math.exp(-(((t - m) / wide) ** 2))); return v * Math.min(1, Math.min(t, 1 - t) / 0.09 + 0.12); };
  const puffs = [], n = Math.round(26 + c.w * 0.62);
  const flat = Math.min(1, c.h / c.w * 3.7);                                 // long low clouds are made of wide, flat puffs
  for (let k = 0; k < n; k++) {
    const t = r(), lim = top(t) * c.h, up = Math.pow(r(), 0.72);
    const size = (0.1 + 0.2 * (1 - up) + 0.07 * r()) * c.h * (0.55 + 0.45 * Math.sqrt(top(t))) * 1.35 + 1.3 + c.h * 0.035;
    puffs.push({ x: (t - 0.5) * c.w, y: -Math.max(size * 0.35, up * (lim - size * 0.5)), r: size, rx: size * (1.15 + (1 - flat) * 2.6), z: (1 - up) * c.h * 0.32 + r() * c.h * 0.2, ph: r() * 6.283 });
  }
  c.puffs = puffs;
  c.ramp = HIGH.map((h, i) => mix(h, LOW[i], c.warm).map(Math.round));
  c.ph = r() * 6.283;
}

const SUN = [0.66, 0.5, 0.56];                                             // from the right, a little above, toward us
function paint(buf, u) {
  const free = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) free[i] = i < SEAM * W || (i < 386 * W && isSky(buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2])) ? 1 : 0;
  const zx = Math.cos(u) * 0.085, zy = Math.sin(u) * 0.085;                 // the noise goes once round a very small circle: more and they boil
  for (const c of [...CLOUDS].sort((a, b) => b.far - a.far)) {
    const drift = Math.sin(u + c.ph) * (2.4 - 1.7 * c.far), cx = c.x + drift, pad = 8;
    const list = c.puffs.map(p => { const s = 1 + 0.022 * Math.sin(u + p.ph), y = p.y - 0.25 * Math.sin(u + p.ph); return { x: p.x + 0.3 * Math.cos(u + p.ph), y, r: p.r * s, rx: p.rx * s, z: p.z }; });
    const x0 = Math.max(0, Math.floor(cx - c.w / 2 - pad - c.h * 0.4)), x1 = Math.min(W - 1, Math.ceil(cx + c.w / 2 + pad + c.h * 0.4));
    const y0 = Math.max(0, Math.floor(c.base - c.h * 1.25 - pad)), y1 = Math.min(H - 1, Math.ceil(c.base + 5));
    const tear = 0.9 + c.h * 0.045, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const steps = new Int8Array(bw * bh).fill(-1), cov = new Float32Array(bw * bh);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const lx = x - cx, ly = y - c.base, sx = lx * (0.11 + 0.05 * (1 - Math.min(1, c.h / 40))), sy = ly * 0.16;
      const n1 = fbm(sx + c.seed + zx, sy + zy, c.seed * 0.37), n2 = fbm(sx + 40 - zy, sy + 17 + zx, c.seed * 0.71);
      const qx = lx + (n1 - 0.5) * 9 * tear, qy = ly + (n2 - 0.5) * 6 * tear;
      let best = -1e9, bf = 0, nx = 0, ny = 0, cover = -1e9, crowd = 0;
      for (const p of list) {
        const dx = (qx - p.x) / p.rx, dy = (qy - p.y) / p.r, f = 1 - dx * dx - dy * dy;
        if (f > cover) cover = f;
        if (f <= 0) continue;
        crowd++;
        const z = p.z + p.r * Math.sqrt(f);
        if (z > best) { best = z; bf = f; nx = dx; ny = dy; }
      }
      // the underside is flat, a little ragged, and melts into the air
      const sag = 1.2 + (n1 - 0.5) * 5, under = (ly - sag) / 2.6;
      let solid = cover + (n2 - 0.5) * 0.5;
      if (under > 0) solid -= under * 0.9;
      if (solid < -0.22) continue;
      const thin = solid < 0.02 ? 0.34 : solid < 0.14 ? 0.68 : 1;
      if (solid < 0.02 && n1 < 0.47) continue;                             // wisps only here and there
      const nz = Math.sqrt(Math.max(0, bf));
      const ball = Math.max(0, nx * SUN[0] - ny * SUN[1] + nz * SUN[2]);
      const height = Math.max(0, Math.min(1, -ly / c.h)), side = Math.max(0, Math.min(1, lx / c.w + 0.5));
      let l = 0.1 + ball * 0.48 + height * 0.3 + side * 0.13 + (n1 - 0.5) * 0.24 - Math.min(0.16, crowd * 0.011) * (1 - height);
      if (best < -1e8) l = 0.3 + height * 0.25;
      const o = (y - y0) * bw + x - x0;
      steps[o] = Math.max(0, Math.min(11, Math.round(l * 11.4 + BAYER[(y & 3) * 4 + (x & 3)] * 0.6)));
      cov[o] = thin;
    }
    // close the holes: an empty pixel that the sky outside can't reach is inside the cloud
    const out = new Uint8Array(bw * bh), q = [];
    const see = (a, b) => { const o = b * bw + a; if (a >= 0 && b >= 0 && a < bw && b < bh && !out[o] && cov[o] < 0.5) { out[o] = 1; q.push(a, b); } };
    for (let a = 0; a < bw; a++) { see(a, 0); see(a, bh - 1); }
    for (let b = 0; b < bh; b++) { see(0, b); see(bw - 1, b); }
    while (q.length) { const b = q.pop(), a = q.pop(); see(a + 1, b); see(a - 1, b); see(a, b + 1); see(a, b - 1); }
    for (let b = 1; b < bh - 1; b++) for (let a = 1; a < bw - 1; a++) {
      const o = b * bw + a;
      if (!out[o] && cov[o] < 1) { if (steps[o] < 0) steps[o] = Math.max(2, steps[o - 1], steps[o - bw]) - 1; cov[o] = 1; }
      // a lone speck outside is noise, not a wisp
      else if (cov[o] > 0 && [o - 1, o + 1, o - bw, o + bw].filter(k => cov[k] > 0).length < 2) cov[o] = 0;
    }
    // scraps too small to read as cloud go
    const seen = new Uint8Array(bw * bh);
    for (let k0 = 0; k0 < bw * bh; k0++) {
      if (seen[k0] || cov[k0] <= 0) continue;
      const part = [k0]; seen[k0] = 1;
      for (let n = 0; n < part.length; n++) for (const d of [1, -1, bw, -bw, bw + 1, bw - 1, 1 - bw, -bw - 1]) { const k = part[n] + d; if (k >= 0 && k < bw * bh && !seen[k] && cov[k] > 0) { seen[k] = 1; part.push(k); } }
      if (part.length < 34) for (const k of part) cov[k] = 0;
    }
    for (let b = 0; b < bh; b++) for (let a = 0; a < bw; a++) {
      const k = b * bw + a, i = (b + y0) * W + a + x0, o = i * 3;
      if (cov[k] <= 0 || !free[i]) continue;
      const col = c.ramp[steps[k]], t = cov[k] * (1 - c.far * 0.16);
      for (let n = 0; n < 3; n++) buf[o + n] = Math.round(buf[o + n] + (col[n] - buf[o + n]) * t);
    }
  }
}

const SIZE = W * H * 3;
let held = Buffer.alloc(0), f = 0;
process.stdin.on('data', d => {
  held = Buffer.concat([held, d]);
  while (held.length >= SIZE && f < FRAMES) {
    const frame = Buffer.from(held.subarray(0, SIZE));
    held = held.subarray(SIZE);
    paint(frame, (Math.floor((f + FIRST) / HOLD) * HOLD / TOTAL) * Math.PI * 2);
    process.stdout.write(frame); f++;
  }
});
