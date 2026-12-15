// The sky above the harbour, for the homepage's first screen: the same camera raised by one picture, so its bottom row
// carries on from harbour.js's top row (both are the palette's first blue there). Deeper blue overhead, the stars, the
// Milky Way and four shooting stars, the bright ones kept off the headline. Its clouds are painted after, by clouds.js.
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => ({
  id: 'cadence-dusk',
  name: 'Dusk above the harbour',
  seed: 11,
  build(seed) {
    const pal = [
      0x27489f, // 0 the harbour's top blue, where the two pictures meet
      0x131d4d, 0x16245b, 0x1a2c6b, 0x1e357c, 0x233f8e, 0x27489f, // 1-6 overhead down to the join
      0x7a6fae, 0xa684c2, 0xc08ab8, 0xe2a2b2, 0xf5c0b4, 0xffdccb // 7-12 clouds
    ];
    const B = makeBuilder(seed, pal);
    const { rr } = B;
    const S = K.sculpt(makeSculpt(B));
    const Q = +process.env.INK_Q || 1, rs = v => v / Q;
    S.res = 0.1 / Q;
    S.sun = B.norm([0.5, 0.35, -0.8]);
    S.amb = 0.3; S.sky = 0.34; S.sunK = 0.6;
    const CY = +process.env.SKY_Y || 33;                    // how far the camera is raised
    S.focus = { p: [0, CY, 2], near: 9, far: 26, coarse: 2.4 };
    const LO = CY - 29, HI = CY + 29;                       // what the picture shows of the backdrop, bottom to top
    S.box([0, (LO + HI) / 2, -70], [120, (HI - LO) / 2 + 14, 0.2], {
      r: [1], em: true, noLine: true,
      tex: (x, y) => {
        const u = (y - LO) / (HI - LO);                     // 0 at the join, 1 at the top
        if (u < 0.1) return 6;
        return Math.max(1, Math.min(6, 6 - Math.floor((u - 0.1) * 8.6 + (B.fbm(x * 0.06, y * 0.3, 4.4, 2) - 0.5) * 1.5)));
      }
    }, { res: rs(0.8) });
    S.bake();
    const W = B.finish({
      cam: { target: [0, CY, -6], dist: 21, pitch: 0, yaw: 0 },
      detail: 16 * (+process.env.INK_D || 1), dither: 0.25, radius: 60, palName: 'Cadence dusk'
    });
    // Stars are drawn by hand on the finished pixels: too small to sculpt, and a star has to sit exactly on the grid to read
    // as one. Four points, a white heart, tips that fade. Everything that moves here does it in whole turns of the loop, so
    // the loop closes. Only sky is painted over, so clouds pass in front.
    const COOL = [0xffffff, 0xc9d5fb, 0x8fa5e6, 0x5570bd], WARM = [0xffffff, 0xffe9bd, 0xd6b394, 0x85789a], ROSE = [0xffffff, 0xffd3e2, 0xc796c4, 0x7a6bae];
    const rgb = h => [h >> 16, (h >> 8) & 255, h & 255], hex = (a, b, c) => (Math.min(255, a) << 16) | (Math.min(255, b) << 8) | Math.min(255, c);
    const lift = (h, k) => { const [a, b, c] = rgb(h); return hex(a + 15 * k, b + 15 * k, c + 24 * k); };
    const sky = new Set(pal.slice(0, 7)); for (const h of pal.slice(0, 7)) { sky.add(lift(h, 1)); sky.add(lift(h, 2)); }
    let q = 20261214; const rnd = () => ((q = (q * 1664525 + 1013904223) >>> 0) / 4294967296);
    // the Milky Way: a band of mist and fine stars from low on the left to high on the right, above the headline
    const way = x => 152 - x * 0.205 + Math.sin(x * 0.019) * 7;
    const haze = (x, y) => Math.exp(-(((y - way(x)) / 17) ** 2)) * (0.45 + 1.1 * B.fbm(x * 0.045, y * 0.07, 7.7, 3));
    const middle = (x, y) => x > 158 && x < 482 && y > 106;               // behind the headline: only the faintest specks
    const corner = (x, y) => (x < 56 || x > 506) && y > 58 && y < 124;    // behind the logo and the menu
    const stars = [];
    const put = (x, y, size, tint = COOL) => stars.push({ x, y, size, c: tint, ph: rnd() * 6.283, turns: 2 + Math.floor(rnd() * 4) });
    // placed by eye, clear of the words at every width: [column, row] of the 640x274 picture
    for (const [x, y, w] of [[66, 130], [186, 92, WARM], [494, 134], [530, 176, WARM], [470, 66, ROSE], [108, 46], [566, 38], [330, 44, WARM]]) put(x, y, 4, w);
    for (const [x, y, w] of [[26, 152], [150, 112, ROSE], [292, 80], [400, 84], [512, 100, WARM], [604, 164], [590, 224], [34, 214, WARM], [228, 34], [430, 26], [622, 30], [20, 34, WARM], [112, 214], [556, 152, ROSE]]) put(x, y, 3, w);
    for (const [x, y, w] of [[90, 152, WARM], [208, 62], [132, 134], [486, 160], [502, 78], [588, 188], [618, 206, WARM], [10, 134], [118, 78], [360, 70], [300, 100], [446, 98], [60, 22], [160, 18], [498, 18], [606, 10], [280, 20], [384, 12, WARM], [70, 228], [146, 206], [502, 206], [548, 236, WARM]]) put(x, y, 2, w);
    const apart = (x, y, d) => stars.every(s => Math.hypot(s.x - x, s.y - y) > d + s.size * 2);
    for (let k = 0, n = 0; k < 20000 && n < 330; k++) {
      const x = 2 + Math.floor(rnd() * 636), y = 2 + Math.floor(Math.pow(rnd(), 1.5) * 236), near = haze(x, y);
      if (rnd() > 0.25 + near * 1.4 || corner(x, y) || !apart(x, y, near > 0.5 ? 2.5 : 5)) continue;
      const still = middle(x, y), size = still ? 0 : rnd() < 0.3 ? 1 : 0;
      put(x, y, size, rnd() < 0.16 ? WARM : rnd() < 0.12 ? ROSE : COOL); if (still) stars[stars.length - 1].faint = true; n++;
    }
    const mist = [];
    for (let y = 0; y < 200; y++) for (let x = 0; x < 640; x++) {
      const h = haze(x, y), grain = ((x * 13 + y * 7) % 4) / 4 * 0.3 + rnd() * 0.12;
      if (h > 0.82 + grain * 0.5) mist.push([x, y, 2]); else if (h > 0.42 + grain) mist.push([x, y, 1]);
    }
    // shooting stars: [starts at (seconds of 12), from column, row, columns and rows a frame, how many frames]
    const falls = [[1.0, 636, 122, -5.6, 2.7, 20], [4.2, 190, 56, -5.2, 2.9, 22], [6.9, 456, 56, -6.2, 2.2, 18], [9.6, 634, 62, -6.0, 2.6, 22]];
    const paint = (im, turn) => {
      const px = (x, y) => (y * im.w + x) * 3, inside = (x, y) => x >= 0 && y >= 0 && x < im.w && y < im.h;
      const get = o => (im.rgb[o] << 16) | (im.rgb[o + 1] << 8) | im.rgb[o + 2];
      const set = (o, c) => { im.rgb[o] = c >> 16; im.rgb[o + 1] = (c >> 8) & 255; im.rgb[o + 2] = c & 255; };
      const base = new Uint8Array(im.w * im.h);                           // what is sky, before anything is drawn on it
      for (let i = 0; i < base.length; i++) base[i] = sky.has(get(i * 3)) ? 1 : 0;
      const at = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (inside(x, y) && base[y * im.w + x]) set(px(x, y), c); };
      for (const [x, y, k] of mist) if (base[y * im.w + x]) { const o = px(x, y); set(o, lift(get(o), k)); }
      const arms = (s, r, c) => { at(s.x - r, s.y, c); at(s.x + r, s.y, c); at(s.x, s.y - r, c); at(s.x, s.y + r, c); };
      const diag = (s, r, c) => { at(s.x - r, s.y - r, c); at(s.x + r, s.y - r, c); at(s.x - r, s.y + r, c); at(s.x + r, s.y + r, c); };
      for (const s of stars) {
        const b = Math.sin(turn * s.turns + s.ph), [heart, near, mid, far] = s.c;
        if (s.size === 0) { if (b > -0.75) at(s.x, s.y, s.faint ? far : b > 0.35 ? near : mid); continue; }
        if (s.size === 1) { at(s.x, s.y, b > 0 ? heart : near); if (b > 0.82) arms(s, 1, far); continue; }
        if (s.size === 2) { if (b > -0.6) arms(s, 1, b > 0.3 ? near : mid); if (b > 0.3) arms(s, 2, far); at(s.x, s.y, heart); continue; }
        if (s.size === 3) {
          if (b > 0.55) arms(s, 4, far);
          if (b > -0.2) arms(s, 3, b > 0.55 ? mid : far);
          arms(s, 2, b > -0.2 ? mid : far); diag(s, 1, far); arms(s, 1, near); at(s.x, s.y, heart); continue;
        }
        // the big ones breathe: five steps of reach
        const reach = 3 + Math.round((b + 1) * 2);
        for (let k = reach; k > 0; k--) arms(s, k, k === reach ? far : k > reach - 2 ? mid : k > 1 ? near : heart);
        diag(s, 1, b > 0 ? near : mid); if (b > 0.4) diag(s, 2, far); at(s.x, s.y, heart);
      }
      const frame = turn / (Math.PI * 2) * 144;
      for (const [t0, x0, y0, vx, vy, n] of falls) {
        const k = frame - t0 * 12;
        if (k < 0 || k > n + 5) continue;
        const gone = Math.max(0, k - n), len = 46, m = Math.hypot(vx, vy);  // the tail catches up once the head burns out
        for (let d = len; d >= 0; d--) {
          const head = Math.min(k, n), x = x0 + vx * head - (vx / m) * d, y = y0 + vy * head - (vy / m) * d;
          if ((x - x0) * vx + (y - y0) * vy < 0) continue;
          const f = d / len + gone * 0.22;
          if (f > 1) continue;
          at(x, y, f < 0.2 ? COOL[0] : f < 0.45 ? COOL[1] : f < 0.72 ? COOL[2] : COOL[3]);
          if (d < 9 && !gone) at(x, y - 1, COOL[1]);
          if (d < 1 && !gone) { at(x - 1, y, COOL[0]); at(x + 1, y, COOL[1]); at(x, y + 1, COOL[1]); at(x - 2, y, COOL[2]); at(x, y + 2, COOL[2]); at(x, y - 2, COOL[2]); }
        }
      }
    };
    W.marks = { paint };
    return W;
  }
});
