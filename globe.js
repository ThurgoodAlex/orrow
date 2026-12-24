// Paints Orrow from far away, and the zoom between there and one valley. Like paint.js, it's handed
// a plain description of a year and never sees Python or the log.
//
// One zoom is made of three paintings, each with finer strokes than the last: the whole planet, the land
// around one valley, and the valley itself, which paint.js made. As you pull out, each one shrinks into
// its place on the next and melts away at the edges.
import { LANDS, clamp, mix, smooth, hash, mixC, rgb, dab, disc, oval, lamp } from "./paint.js";

const RAD = Math.PI / 180;
const REGION = 4.2; // how much closer the middle painting is than the whole planet
const POINTS = 13000; // strokes on the whole planet
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const spot = (north, east) => [Math.cos(north * RAD) * Math.sin(east * RAD), Math.sin(north * RAD), Math.cos(north * RAD) * Math.cos(east * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c);
  const row = (j, k) => mix(hash3(a, b + j, c + k), hash3(a + 1, b + j, c + k), u), face = k => mix(row(0, k), row(1, k), v);
  return mix(face(0), face(1), w);
}

export class Globe {
  constructor(painter, map) {
    this.p = painter;
    this.valleys = map.valleys.map((v, n) => ({ ...v, n, at: spot(v.north, v.east) }));
    this.north = 8; this.east = 0; // the spot on the planet that faces you
    this.worn = 0; // 0 is rested, 1 has nothing left
    this.regions = []; // the middle painting of each valley, once it's been needed
    this.whole = this.points(POINTS, 0, POINTS);
  }

  // --- the shape of the planet ---
  // Strokes are spread evenly by turning a little further each time, like the seeds of a sunflower.
  points(total, from, to, near = null) {
    const list = [], least = near ? Math.cos(near.reach) : -1;
    for (let i = from; i < to; i++) {
      const y = 1 - 2 * (i + .5) / total, r = Math.sqrt(1 - y * y), a = i * GOLDEN + (hash(i, 1) - .5) * .02, at = [Math.sin(a) * r, y, Math.cos(a) * r];
      if (near && dot(at, near.at) < least) continue;
      list.push(this.stroke(at, i, r));
    }
    return list;
  }
  height([x, y, z]) {
    let h = noise3(x * 1.7 + 9, y * 1.7 + 4, z * 1.7 + 2) * .62 + noise3(x * 4.1 + 3, y * 4.1, z * 4.1 + 7) * .27 + noise3(x * 11, y * 11 + 5, z * 11) * .11;
    for (const v of this.valleys) { const far = Math.acos(clamp(dot([x, y, z], v.at), -1, 1)) / RAD; h += .3 * Math.exp(-((far / 13) ** 2)); } // every valley is on dry land
    return h - .52;
  }
  stroke(at, i, r) {
    const [x, y, z] = at, h = this.height(at), a = hash(i, 2), rough = noise3(x * 7 + 20, y * 7, z * 7) * .62 + noise3(x * 19 + 5, y * 19, z * 19 + 8) * .38, cold = smooth((Math.abs(y) + (rough - .5) * .2 - .84) / .08);
    let c, turn;
    if (h < 0) { c = mixC([98, 178, 184], [38, 84, 134], smooth(-h / .16)); turn = (noise3(x * 3, y * 3 + 9, z * 3) - .5) * 1.6; }
    else {
      c = mixC([124, 162, 94], [64, 120, 98], smooth((rough - .42) / .2));
      let near = 0;
      for (const v of this.valleys) { const w = Math.exp(-((Math.acos(clamp(dot(at, v.at), -1, 1)) / RAD / 17) ** 2)), land = LANDS[v.n]; if (w > .03) { c = mixC(c, rough > .5 ? land.wood : land.grass, w * 1.3); if (land.snow) c = mixC(c, [232, 236, 248], w * .7 * smooth((rough - .35) / .2)); near = Math.max(near, w); } }
      if (h < .025) c = mixC(c, [222, 194, 142], .75); // beaches
      const ridge = 1 - Math.abs(noise3(x * 4.6 + 40, y * 4.6, z * 4.6) - .5) * 2, up = smooth((ridge - .86) / .1) * smooth((h - .06) / .08);
      c = mixC(mixC(c, [120, 86, 134], up * .85), [238, 232, 247], smooth((ridge - .955) / .03) * up);
      turn = (noise3(x * 5, y * 5, z * 5 + 30) - .5) * 5;
    }
    c = mixC(c, [240, 242, 250], cold).map(q => q + (a - .5) * 30);
    // which way the stroke runs: some of the way east, some of the way north
    const e = r > .001 ? [z / r, 0, -x / r] : [1, 0, 0], n = [-y * x / (r || 1), r, -y * z / (r || 1)], u = Math.cos(turn), v = Math.sin(turn);
    return { at, c, len: .7 + hash(i, 3) * .7, w: (.8 + a * .5) * (1 + .7 * cold), along: [e[0] * u + n[0] * v, e[1] * u + n[1] * v, e[2] * u + n[2] * v] };
  }

  // --- from a place on the planet to a place on the screen ---
  get R() { return Math.min(this.p.W * .43, this.p.H * .355); }
  get most() { return this.p.W / (this.R * 2 * Math.sin(7.5 * RAD)); } // how much closer a valley is than the planet
  turned([x, y, z]) { // x is right, y is up and z is toward you, once the planet has turned to face you
    const e = this.east * RAD, n = this.north * RAD, a = x * Math.cos(e) - z * Math.sin(e), b = x * Math.sin(e) + z * Math.cos(e);
    return [a, y * Math.cos(n) - b * Math.sin(n), y * Math.sin(n) + b * Math.cos(n)];
  }
  middle(k = 1) { const { W, H } = this.p; return [W / 2, mix(H * .5, H * .405, smooth(k))]; }
  place(at, up = 1) { const [x, y, z] = this.turned(at), [cx, cy] = this.middle(); return { x: cx + x * this.R * up, y: cy - y * this.R * up, z, seen: z > .06 || Math.hypot(x, y) * up > 1 }; }

  dabs(g, list, R, cx, cy, size) {
    g.lineCap = "round";
    const { W, H } = this.p, worn = this.worn * .5;
    for (const s of list) {
      const [x, y, z] = this.turned(s.at);
      if (z < -.02) continue;
      const sx = cx + x * R, sy = cy - y * R, edge = size * R * 2;
      if (sx < -edge || sy < -edge || sx > W + edge || sy > H + edge) continue;
      const [dx, dy] = this.turned(s.along), l = size * R * s.len, light = .74 + .34 * clamp(z * .75 + (y - x) * .32, 0, 1);
      const grey = (s.c[0] + s.c[1] + s.c[2]) / 3;
      dab(g, sx - dx * l, sy + dy * l, sx + dx * l, sy - dy * l, size * R * s.w * (.45 + .55 * Math.max(0, z)) * (1 - worn * .3) * 1.5, rgb(s.c.map(q => mix(q, grey + 14, worn) * light)));
    }
  }
  sheet() { const c = document.createElement("canvas"); c.width = this.p.canvas.width; c.height = this.p.canvas.height; return c; }
  // The whole planet, painted again only when it has turned or changed.
  still() {
    const key = [this.north.toFixed(2), this.east.toFixed(2), this.worn.toFixed(2), this.p.canvas.width, this.p.canvas.height].join();
    if (this.key === key) return this.sheet1;
    if (!this.sheet1 || this.sheet1.width !== this.p.canvas.width || this.sheet1.height !== this.p.canvas.height) { this.sheet1 = this.sheet(); this.regions = []; this.space = null; }
    this.key = key;
    const g = this.sheet1.getContext("2d"), q = this.p.Q, [cx, cy] = this.middle(), R = this.R;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.sheet1.width, this.sheet1.height); g.setTransform(q, 0, 0, q, 0, 0);
    disc(g, cx, cy, R * .995, "#34607E");
    this.dabs(g, this.whole, R, cx, cy, .016);
    return this.sheet1;
  }
  region(n) {
    if (this.regions[n]) return this.regions[n];
    const v = this.valleys[n], { W, H } = this.p, total = Math.round(POINTS * REGION * REGION * .8), reach = Math.asin(clamp(Math.hypot(W, H) / 2 / (this.R * REGION) + .04, 0, 1));
    const low = Math.sin(Math.max(-Math.PI / 2, v.north * RAD - reach)), high = Math.sin(Math.min(Math.PI / 2, v.north * RAD + reach)); // only the rows of strokes that could be in it
    const list = this.points(total, Math.max(0, Math.floor((1 - high) / 2 * total)), Math.min(total, Math.ceil((1 - low) / 2 * total)), { at: v.at, reach });
    const image = this.sheet(), g = image.getContext("2d"), q = this.p.Q, was = [this.north, this.east];
    [this.north, this.east] = [v.north, v.east];
    g.setTransform(q, 0, 0, q, 0, 0);
    for (const size of [2.4, 1.12]) this.dabs(g, list, this.R * REGION, W / 2, H / 2, .016 / REGION * size); // broad strokes first, so nothing shows between the fine ones
    [this.north, this.east] = was;
    this.feather(g, W / 2, H / 2, W * .52, H * .54, .55);
    return this.regions[n] = image;
  }
  // Melt a painting away toward its edges.
  feather(g, x, y, rx, ry, from) {
    g.save(); g.globalCompositeOperation = "destination-in"; g.translate(x, y); g.scale(rx, ry);
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(from, "#000"); fade.addColorStop(mix(from, 1, .5), "rgba(0,0,0,.55)"); fade.addColorStop(1, "transparent");
    g.fillStyle = fade; g.fillRect(-20, -20, 40, 40); g.restore();
  }
  // Remember the valley as it looks now, for the zoom.
  keep() {
    const { W, H, Q } = this.p;
    this.close = this.sheet(); this.close.getContext("2d").drawImage(this.p.canvas, 0, 0);
    this.soft = this.sheet(); const g = this.soft.getContext("2d");
    g.drawImage(this.p.canvas, 0, 0); g.setTransform(Q, 0, 0, Q, 0, 0);
    this.feather(g, W / 2, H * .56, W * .5, H * .42, .3);
  }

  face(n) { [this.north, this.east] = [clamp(this.valleys[n].north, -70, 70), this.valleys[n].east]; }
  // Turn toward a valley, the short way around. Returns true once it's there.
  turnTo(n, dt) {
    const v = this.valleys[n], k = Math.min(1, dt * 4.5), east = ((v.east - this.east + 540) % 360) - 180, north = v.north - this.north;
    if (Math.abs(east) + Math.abs(north) < .3 || k === 1) { [this.north, this.east] = [v.north, v.east]; return true; }
    this.east += east * k; this.north += north * k;
    return false;
  }
  drag(dx, dy) { this.east = (this.east - dx / this.R / RAD + 540) % 360 - 180; this.north = clamp(this.north + dy / this.R / RAD, -80, 80); }

  backdrop(g) {
    const { W, H, Q } = this.p;
    if (!this.space) {
      this.space = this.sheet(); const s = this.space.getContext("2d"); s.setTransform(Q, 0, 0, Q, 0, 0); s.lineCap = "round"; s.fillStyle = "#1A1230"; s.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) { const x = hash(i, 1) * W, y = hash(i, 2) * H, n = noise3(x * .004, y * .006, 3), a = (n - .5) * 4, l = 16 + hash(i, 3) * 20; dab(s, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, 11, rgb(mixC([24, 16, 46], n > .55 ? [66, 42, 92] : [30, 40, 78], clamp(Math.abs(n - .5) * 3, 0, .8)).map(q => q + (hash(i, 4) - .5) * 9))); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.space, 0, 0); g.setTransform(Q, 0, 0, Q, 0, 0);
  }

  // --- every frame. k is how far out you are: 0 is down in the valley, and 1 is the whole planet ---
  live(year, t, { k, u = 1, here, still = false }) {
    const g = this.p.g, { W, H, Q } = this.p, most = this.most, m = most ** (1 - k), [cx, cy] = this.middle(k), [px, py] = this.middle();
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.lineCap = "round"; g.lineJoin = "round";
    this.backdrop(g);
    if (k > .5) for (let i = 0; i < 110; i++) { const a = .3 + .5 * (still ? .6 : Math.sin(t * (.5 + hash(i, 7)) + i) ** 2); disc(g, hash(i, 5) * W, hash(i, 6) * H, .6 + hash(i, 8) * 1.3, `rgba(255,240,214,${a * smooth((k - .5) * 2)})`); }
    // a painting made around (x, y), drawn at some scale around the middle of the screen
    const put = (image, x, y, scale, alpha) => { if (alpha <= 0 || scale > 30) return; g.globalAlpha = alpha; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(image, (cx - x * scale) * Q, (cy - y * scale) * Q, image.width * scale, image.height * scale); g.setTransform(Q, 0, 0, Q, 0, 0); g.globalAlpha = 1; };
    const R = this.R * m;
    if (m < 5) {
      const glow = g.createRadialGradient(cx, cy, R * .96, cx, cy, R * 1.16);
      glow.addColorStop(0, "rgba(150,214,214,.5)"); glow.addColorStop(.35, "rgba(150,190,226,.18)"); glow.addColorStop(1, "transparent");
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      put(this.still(), px, py, m, 1);
      const shade = g.createRadialGradient(cx - R * .34, cy - R * .4, R * .3, cx - R * .1, cy - R * .12, R * 1.16);
      shade.addColorStop(0, "rgba(255,236,200,.1)"); shade.addColorStop(.5, "rgba(40,24,70,0)"); shade.addColorStop(1, "rgba(22,12,48,.66)");
      g.save(); g.globalAlpha = smooth((k - .25) / .5); g.beginPath(); g.arc(cx, cy, R * 1.012, 0, 7); g.clip(); g.fillStyle = shade; g.fillRect(0, 0, W, H); g.restore();
    }
    if (k < 1) {
      put(this.region(here), W / 2, H / 2, m / REGION, m > 3 ? 1 : smooth((m - 1) / 2));
      const size = m / most;
      put(this.soft, W / 2, H / 2, size, smooth((size - .06) / .12));
      put(this.close, W / 2, H / 2, size, clamp(1 - k * 14, 0, 1));
      const haze = Math.sin(Math.PI * clamp((k - .04) / .66, 0, 1)) * .5; // thin clouds go by on the way
      if (haze > 0) for (let i = 0; i < 46; i++) {
        const a = hash(i, 21) * 6.283, far = (.25 + hash(i, 22) * .95) * W * m ** .35 / 2.6, x = cx + Math.cos(a) * far, y = cy + Math.sin(a) * far * .7, l = (34 + hash(i, 23) * 60) * m ** .3 / 1.6;
        for (let j = 0; j < 4; j++) oval(g, x + (j - 1.5) * l * .5, y + (hash(i, 24 + j) - .5) * l * .3, l * (.8 - j * .1), l * (.3 - j * .03), `rgba(248,240,244,${haze * (.07 + hash(i, 28) * .08)})`);
      }
    }
    const a = smooth((k - .72) / .28);
    this.marks = [];
    if (a > 0) { g.globalAlpha = a; this.overlay(g, year, t, u, here, still); g.globalAlpha = 1; }
  }

  // The lights, the letters, and what you're doing to them.
  overlay(g, { towns, letters, trips, friends, acts, news = [] }, t, u, here, still) {
    const fade = g.globalAlpha, R = this.R, S = clamp(R / 230, .8, 1.5), at = this.valleys.map(v => this.place(v.at));
    const home = name => this.valleys.findIndex(v => v.towns.includes(name));
    // A path over the ground, a little above it. w is how far along: 0 at one valley, 1 at the other.
    const path = (a, b, lift = .13) => { const p = this.valleys[a].at, q = this.valleys[b].at, angle = Math.acos(clamp(dot(p, q), -1, 1)); return w => { const s = Math.sin((1 - w) * angle) / Math.sin(angle), e = Math.sin(w * angle) / Math.sin(angle); return this.place(p.map((c, i) => c * s + q[i] * e), 1 + lift * angle * Math.sin(w * Math.PI)); }; };
    const line = (way, from, to, width, color) => { let last = null; for (let i = 0; i <= 30; i++) { const q = way(mix(from, to, i / 30)); if (last?.seen && q.seen) dab(g, last.x, last.y, q.x, q.y, width, color(i / 30)); last = q; } };
    for (const [a, b] of friends) line(path(a, b), 0, 1, 1.3 * S, () => "rgba(255,236,206,.2)"); // who knows who
    for (const act of acts) if (act.valley !== null && at[act.valley].seen) this.deed(g, act.what, at[act.valley], u, t, S, still);
    const labels = []; // the names go on last, so that nobody walks over them
    this.valleys.forEach((v, n) => {
      const { x, y, z, seen } = at[n];
      if (!seen || z < .06) return;
      const live = v.towns.map((name, i) => name && towns[name].settled ? { name, i, ...towns[name] } : null).filter(Boolean), open = .5 + .5 * z;
      if (n === here) { g.strokeStyle = "rgba(255,210,122,.95)"; g.lineWidth = 2 * S; g.setLineDash([6 * S, 6 * S]); g.lineDashOffset = still ? 0 : -t * 6; g.beginPath(); g.ellipse(x, y, 30 * S * open, 25 * S, 0, 0, 7); g.stroke(); g.setLineDash([]); }
      for (const town of live) {
        const tx = x + ([-10, 11, -3][town.i] * (live.length > 1 ? 1 : 0)) * S * open, ty = y + ([2, 0, -12][town.i] * (live.length > 1 ? 1 : 0)) * S;
        if (town.alive) lamp(g, tx, ty, (1.7 + Math.sqrt(town.alive) * .42) * S * (still ? 1 : 1 + .06 * Math.sin(t * 2.4 + n * 2 + town.i)), 1);
        else { disc(g, tx, ty, 3.6 * S, "rgba(34,20,44,.85)"); disc(g, tx, ty, 1.7 * S, "#7A6C82"); } // nobody left to light a lamp
      }
      if (news.includes(n)) { // something happened here, and you haven't looked
        const nx = x + 14 * S * open, ny = y - 20 * S, beat = still ? .5 : .5 + .5 * Math.sin(t * 3.2);
        disc(g, nx, ny, (8 + 4 * beat) * S, "rgba(255,210,122,.3)"); disc(g, nx, ny, 4.6 * S, "#FFD27A"); disc(g, nx - S, ny - S, 1.6 * S, "#FFF6DC");
      }
      const people = live.reduce((sum, town) => sum + town.alive, 0), name = v.name, note = people ? `${people} people${live.some(town => town.begging) ? ", hungry" : ""}` : "empty";
      labels.push(() => {
        g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "rgba(24,14,40,.82)"; g.fillStyle = "#FBF0DD";
        g.font = `700 ${17 * S}px Alegreya, Georgia, serif`; g.lineWidth = 4 * S; g.strokeText(name, x, y + 43 * S); g.fillText(name, x, y + 43 * S);
        g.font = `500 ${14 * S}px "Alegreya Sans", system-ui, sans-serif`; g.fillStyle = live.some(town => town.begging) ? "#FFB3A1" : "#E2D6E4"; g.strokeText(note, x, y + 59 * S); g.fillText(note, x, y + 59 * S);
      });
      this.marks.push({ n, x, y: y + 10 * S, r: 44 * S });
    });
    this.walkers = [];
    trips.forEach(trip => {
      const a = home(trip.from), b = home(trip.to), way = path(a, b, 0), along = v => mix(trip.begins, trip.ends, clamp(v, 0, 1));
      const w = along((trip.gone - 1 + u) / trip.takes), q = way(w), next = way(w + (trip.ends > trip.begins ? .02 : -.02)), side = (hash(trip.event, 3) - .5) * 16 * S; // side by side, when two are on the same road
      if (!q.seen) return;
      const dx = next.x - q.x, dy = next.y - q.y, d = Math.hypot(dx, dy) || 1, x = q.x - dy / d * side, y = q.y + dx / d * side;
      const angle = Math.acos(clamp(dot(this.valleys[a].at, this.valleys[b].at), -1, 1)), at3 = v => this.valleys[a].at.map((c, i) => (c * Math.sin((1 - v) * angle) + this.valleys[b].at[i] * Math.sin(v * angle)) / Math.sin(angle));
      const wet = [-.02, 0, .02].filter(o => this.height(at3(clamp(w + o, 0, 1))) < 0).length > 1; // are they at sea?
      const color = { army: "240,120,120", messenger: "150,240,208" }[trip.kind];
      if (color) line(v => { const p = way(v); return { ...p, x: p.x - dy / d * side, y: p.y + dx / d * side }; }, trip.begins, w, (trip.kind === "army" ? 2.6 : 1.8) * S, i => `rgba(${color},${.55 * i})`); // the way they've come
      (wet ? this.boat : this.walker).call(this, g, trip, x, y, (dx < 0 ? -1 : 1), S * 1.15, still ? 0 : t);
      this.walkers.push({ says: trip.says, x, y: y - 6 * S, r: 17 * S });
    });
    for (const letter of letters) {
      const a = home(letter.from), b = home(letter.to), way = path(a, b), w = clamp((letter.gone - 1 + u) / letter.takes, 0, 1), q = way(w), tail = Math.max(0, w - .16);
      line(way, tail, w, 2 * S, i => `rgba(255,246,214,${.75 * i})`);
      if (q.seen) { disc(g, q.x, q.y, 7 * S, "rgba(150,240,208,.28)"); disc(g, q.x, q.y, 3.1 * S, "#EFFFF4"); }
      if (letter.gone === letter.takes && u > .8 && at[b].seen) { const v = (u - .8) * 5; g.strokeStyle = `rgba(150,240,208,${(1 - v) * fade})`; g.lineWidth = 2.4 * S; g.beginPath(); g.arc(at[b].x, at[b].y, (8 + 30 * v) * S, 0, 7); g.stroke(); }
    }
    for (const label of labels) label();
  }
  // Whoever is on the way, where they really are this year. A war is red, a family carries a lantern, and
  // someone running after an army is the same green as a letter.
  boat(g, trip, x, y, way, S, t) {
    const rock = Math.sin(t * 2 + trip.event) * 1.2 * S, many = trip.kind === "army" && trip.count > 3 ? 2 : 1;
    for (let i = many - 1; i >= 0; i--) {
      const bx = x - way * i * 13 * S, by = y - i * 6 * S + (i ? -rock : rock), sail = { army: "#D8505A", messenger: "#9CF2D2", family: "#F2D9A0", traders: "#FFF1D6" }[trip.kind];
      dab(g, bx - 12 * S, by + 5 * S, bx + 12 * S, by + 5 * S, 2.4 * S, "rgba(214,240,240,.6)"); // the wake
      g.fillStyle = "#2A1828"; g.beginPath(); g.moveTo(bx - 10 * S, by - 1 * S); g.lineTo(bx + 10 * S, by - 1 * S); g.lineTo(bx + 6 * S, by + 5 * S); g.lineTo(bx - 6 * S, by + 5 * S); g.fill();
      dab(g, bx - 8 * S, by + .6 * S, bx + 8 * S, by + .6 * S, 1.8 * S, "#A8683E");
      dab(g, bx, by, bx, by - 17 * S, 1.6 * S, "#2A1828");
      g.strokeStyle = "#2A1828"; g.lineWidth = 1.4 * S; g.fillStyle = sail; g.beginPath(); g.moveTo(bx + way * S, by - 17 * S); g.quadraticCurveTo(bx + way * 13 * S, by - 9 * S, bx + way * 9 * S, by - 3 * S); g.lineTo(bx + way * S, by - 3 * S); g.closePath(); g.fill(); g.stroke();
      if (trip.kind === "family") { disc(g, bx - way * 6 * S, by - 4 * S, 5 * S, "rgba(255,210,122,.35)"); disc(g, bx - way * 6 * S, by - 4 * S, 2 * S, "#FFD27A"); }
    }
  }
  walker(g, trip, x, y, way, S, t) {
    const many = trip.kind === "messenger" || trip.suitor ? 1 : trip.kind === "traders" ? 2 : Math.min(5, Math.max(1, trip.count ?? 1)), coat = { army: "#D8505A", messenger: "#9CF2D2", family: "#F2C078", traders: "#FFF1D6" }[trip.kind];
    oval(g, x, y + 2 * S, (6 + many * 4) * S, 4 * S, "rgba(30,18,44,.45)");
    for (let i = many - 1; i >= 0; i--) {
      const px = x - way * (i - (many - 1) / 2) * 6.5 * S, py = y + (i % 2) * 2.4 * S - Math.abs(Math.sin(t * (trip.kind === "messenger" ? 9 : 5) + i * 1.7)) * 1.5 * S;
      dab(g, px, py, px, py - 6 * S, 6 * S, "#2A1828"); dab(g, px, py - .5 * S, px, py - 5.5 * S, 3.8 * S, coat); // a dark edge, so they show up on any ground
      disc(g, px, py - 10.5 * S, 3.2 * S, "#2A1828"); disc(g, px, py - 10.5 * S, 2.2 * S, "#F3C9A4");
      if (trip.kind === "army") { dab(g, px + way * 3.6 * S, py + S, px + way * 3.6 * S, py - 17 * S, 1.4 * S, "#2A1828"); if (i === 0) { g.fillStyle = "#D8505A"; g.beginPath(); g.moveTo(px + way * 3.6 * S, py - 18 * S); g.lineTo(px - way * 7 * S, py - 14.5 * S); g.lineTo(px + way * 3.6 * S, py - 11 * S); g.fill(); } }
    }
    if (trip.kind === "traders") { const px = x - way * 13 * S; oval(g, px, y - 5 * S, 7 * S, 4.6 * S, "#2A1828"); oval(g, px, y - 5 * S, 5.6 * S, 3.4 * S, "#8A5A3C"); dab(g, px - 3 * S, y - 2 * S, px - 3 * S, y + 2 * S, 1.8 * S, "#2A1828"); dab(g, px + 3 * S, y - 2 * S, px + 3 * S, y + 2 * S, 1.8 * S, "#2A1828"); oval(g, px, y - 9.5 * S, 4.4 * S, 3 * S, "#F0C24F"); }
    if (trip.kind === "family") { const px = x + way * (many * 3.2 + 3) * S; disc(g, px, y - 7 * S, 6 * S, "rgba(255,210,122,.35)"); disc(g, px, y - 7 * S, 2.2 * S, "#FFD27A"); }
  }
  deed(g, what, { x, y }, u, t, S, still) {
    const swell = still ? .8 : Math.sin(Math.PI * clamp(u, 0, 1));
    if (/^(shook|raised)/.test(what)) for (let i = 0; i < 3; i++) { const v = still ? (i + 1) / 3 : clamp(u * 1.5 - i * .2, 0, 1); g.strokeStyle = `rgba(240,138,160,${(still ? .7 : 1 - v) * .95})`; g.lineWidth = (4 - i) * S; g.beginPath(); g.ellipse(x, y, (12 + v * 62) * S, (10 + v * 50) * S, 0, 0, 7); g.stroke(); }
    if (/^melted/.test(what)) for (let i = 0; i < 9; i++) dab(g, x - (26 - i * 2) * S, y - (12 - i * 4) * S, x + (22 - i) * S, y - (15 - i * 4) * S, 4 * S, `rgba(90,186,204,${.75 * swell})`);
    if (/^sent/.test(what)) { const dark = /storm/.test(what); for (let i = 0; i < 26; i++) oval(g, x + (hash(i, 1) - .5) * 88 * S + (still ? 0 : Math.sin(t + i) * 3), y - 6 * S + (hash(i, 2) - .5) * 46 * S, 17 * S, 9 * S, dark ? `rgba(48,46,78,${.6 * swell})` : `rgba(196,214,230,${.42 * swell})`); }
  }
}
