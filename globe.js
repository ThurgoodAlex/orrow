// Paints Orrow from far away, and the zoom between there and one valley. Like paint.js, it's handed
// a plain description of a year and never sees Python or the log.
//
// One zoom is made of three paintings, each with finer strokes than the last: the whole planet, the land
// around one valley, and the valley itself, which paint.js made. As you pull out, each one shrinks into
// its place on the next and melts away at the edges.
import { LANDS, clamp, mix, smooth, hash, mixC, rgb, dab, disc, oval, lamp } from "./paint.js";
import { WHOLE, wearOf, wornColor } from "./drained.js";
import { boat, flies, pack, party, shipOf, traveler } from "./travelers.js";
import { airship, engine, observatory, running } from "./works.js";
import { holyPlace } from "./temples.js";
import { farNerves, spire, tower } from "./nerves.js";
import { clash, farFort, farScar } from "./forts.js";
import { airRoute, cart, farMarket, farRoad, seaLane, ship } from "./ways.js";

const RAD = Math.PI / 180;
const REGION = 4.2; // how much closer the middle painting is than the whole planet
const POINTS = 13000; // strokes on the whole planet
const SPREAD = 12;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const spot = (north, east) => [Math.cos(north * RAD) * Math.sin(east * RAD), Math.sin(north * RAD), Math.cos(north * RAD) * Math.cos(east * RAD)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c);
  const row = (j, k) => mix(hash3(a, b + j, c + k), hash3(a + 1, b + j, c + k), u), face = k => mix(row(0, k), row(1, k), v);
  return mix(face(0), face(1), w);
}

const even = patch => 1 / (1 + Math.exp((.5 - patch) * SPREAD)); // so that about as many strokes come off with each bit of life

export class Globe {
  constructor(painter, map) {
    this.p = painter;
    this.valleys = map.valleys.map((v, n) => ({ ...v, n, at: spot(v.north, v.east) }));
    this.north = 8; this.east = 0; // the spot on the planet that faces you
    this.worn = 0; // 0 is rested, 1 has nothing left
    this.life = WHOLE; // how much paint is left on you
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
    const patch = noise3(x * 3.1 + 50, y * 3.1, z * 3.1 + 11) * .66 + noise3(x * 13, y * 13 + 8, z * 13) * .22 + hash(i, 5) * .12;
    return { rank: h < 0 ? .35 + even(patch) * .65 : even(patch), a, at, c, len: .7 + hash(i, 3) * .7, w: (.8 + a * .5) * (1 + .7 * cold), along: [e[0] * u + n[0] * v, e[1] * u + n[1] * v, e[2] * u + n[2] * v] };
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
      const c = wornColor(s.c, wearOf(s.rank, this.life), s.a), grey = (c[0] + c[1] + c[2]) / 3;
      dab(g, sx - dx * l, sy + dy * l, sx + dx * l, sy - dy * l, size * R * s.w * (.45 + .55 * Math.max(0, z)) * (1 - worn * .3) * 1.5, rgb(c.map(q => mix(q, grey + 14, worn) * light)));
    }
  }
  // Your paint comes off as you're drained. The closer paintings are made again too, but only when it shows.
  wear(life) { const step = v => Math.round(v / 4); if (step(life.left) !== step(this.life.left) || step(life.low) !== step(this.life.low)) this.regions = []; this.life = life; }
  sheet() { const c = document.createElement("canvas"); c.width = this.p.canvas.width; c.height = this.p.canvas.height; return c; }
  // The whole planet, painted again only when it has turned or changed.
  still() {
    const key = [this.north.toFixed(2), this.east.toFixed(2), this.worn.toFixed(2), this.life.left, this.life.low, this.p.canvas.width, this.p.canvas.height].join();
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
  overlay(g, { towns, letters, trips, friends, acts, news = [], roads, lanes, routes, clashes = [], fogs = [], nerves }, t, u, here, still) {
    const fade = g.globalAlpha, R = this.R, S = clamp(R / 230, .8, 1.5), at = this.valleys.map(v => this.place(v.at));
    const home = name => this.valleys.findIndex(v => v.towns.includes(name));
    // A path over the ground, a little above it. w is how far along: 0 at one valley, 1 at the other.
    const path = (a, b, lift = .13) => { const p = this.valleys[a].at, q = this.valleys[b].at, angle = Math.acos(clamp(dot(p, q), -1, 1)); return w => { const s = Math.sin((1 - w) * angle) / Math.sin(angle), e = Math.sin(w * angle) / Math.sin(angle); return this.place(p.map((c, i) => c * s + q[i] * e), 1 + lift * angle * Math.sin(w * Math.PI)); }; };
    const line = (way, from, to, width, color) => { let last = null; for (let i = 0; i <= 30; i++) { const q = way(mix(from, to, i / 30)); if (last?.seen && q.seen) dab(g, last.x, last.y, q.x, q.y, width, color(i / 30)); last = q; } };
    for (const [a, b] of friends) line(path(a, b), 0, 1, 1.3 * S, () => "rgba(255,236,206,.2)"); // who knows who
    const ground = (a, b, lift = 0) => { const way = path(a, b, lift), wet = this.wetBetween(a, b); return wet.map((w, i) => ({ ...way(mix(.035, .965, i / (wet.length - 1))), wet: w })); };
    for (const lane of lanes) seaLane(g, ground(...lane), S, still ? 0 : t);
    for (const road of roads) farRoad(g, ground(road.a, road.b), S, { ...road, done: road.done < 1 ? Math.max(0, road.done - (1 - u) / road.takes) : 1 });
    for (const route of routes) airRoute(g, ground(...route, .2), S);
    this.valleys.forEach((v, n) => { // what the later ages do to you, under everything else
      const live = v.towns.filter(name => name && towns[name].alive), heat = live.concat(v.towns.filter(name => name && !towns[name].alive)).reduce((sum, name) => sum + towns[name].heat, 0), wrong = live.map(name => towns[name].wrong).filter(w => w !== null);
      if (wrong.length) this.survey(g, v, 1 - Math.min(...wrong) / 7, S);
      if (heat && at[n].seen) this.fever(g, v, Math.min(1, heat / 10), t, still);
    });
    if (nerves) farNerves(this, g, nerves, u, t, S, still);
    for (const act of acts) if (act.valley !== null && at[act.valley].seen) this.deed(g, act.what, at[act.valley], u, t, S, still);
    const labels = []; // the names go on last, so that nobody walks over them
    this.valleys.forEach((v, n) => {
      const { x, y, z, seen } = at[n];
      if (!seen || z < .06) return;
      const live = v.towns.map((name, i) => name && towns[name].settled ? { name, i, ...towns[name] } : null).filter(Boolean), open = .5 + .5 * z;
      if (n === here) { g.strokeStyle = "rgba(255,210,122,.95)"; g.lineWidth = 2 * S; g.setLineDash([6 * S, 6 * S]); g.lineDashOffset = still ? 0 : -t * 6; g.beginPath(); g.ellipse(x, y, 30 * S * open, 25 * S, 0, 0, 7); g.stroke(); g.setLineDash([]); }
      const scar = Math.max(0, ...live.map(town => town.scar)); if (scar > 1) farScar(g, x + 2 * S, y + 21 * S, S * open, scar); // where armies fought, on the near side so that you can see it
      for (const town of live) {
        const tx = x + ([-10, 11, -3][town.i] * (live.length > 1 ? 1 : 0)) * S * open, ty = y + ([2, 0, -12][town.i] * (live.length > 1 ? 1 : 0)) * S;
        if (town.grove) for (let i = 0; i < 15; i++) { const a = i * 2.4 + town.i, r = (13 + hash(i, 6) * 8) * S, px = tx + Math.cos(a) * r * open, py = ty + Math.sin(a) * r * .6 + 4 * S; dab(g, px, py, px, py - 5 * S, 4.6 * S, i % 3 ? "#3F9A72" : "#8FD6A0"); } // the forest you grew
        if (town.alive) lamp(g, tx, ty, (1.7 + Math.sqrt(town.alive) * .42) * S * (still ? 1 : 1 + .06 * Math.sin(t * 2.4 + n * 2 + town.i)), 1);
        if (town.alive && town.numb) oval(g, tx, ty + 4 * S, 24 * S * open, 13 * S, "rgba(18,12,40,.5)"); // you can't feel it
        if (town.alive && town.sides) { const [l, d] = town.sides, lit = !town.numb, k = .2 * S; if (l) spire(g, tx - 9 * S * open, ty - 4 * S, k, l / (l + d), lit); if (d) tower(g, tx + 9 * S * open, ty - 4 * S, k, d / (l + d), lit); }
        if (town.alive && town.faith) holyPlace(g, tx + (town.i === 1 ? 1 : -1) * (["Renaissance", "Steampunk"].includes(town.age) ? 40 : 21) * S * open, ty + 7 * S, { shrine: .62, statue: .5, temple: .38 }[town.holy] * S, { holy: town.holy, faith: town.faith }, n);
        if (town.alive && town.market) farMarket(g, tx + (town.i === 1 ? 6 : -6) * S * open, ty + 15 * S, S);
        const out = (town.i === 1 ? 1 : -1) * 30 * S * open, [mx, my] = this.middle(); // on the outside, unless that's off the edge of you
        if (town.alive && town.fort) farFort(g, tx + (Math.hypot(tx + out - mx, ty - my) > R * .96 ? -out : out), ty - 9 * S, S * .9, town.masons);
        if (town.alive && town.age === "Renaissance") observatory(g, tx + (town.i === 1 ? 17 : -17) * S * open, ty + 7 * S, .42 * S, true);
        if (town.alive && town.age === "Steampunk") {
          const ex = tx + (town.i === 1 ? 21 : -21) * S * open, side = town.i === 1 ? 1 : -1, a = t * .16 + n;
          engine(g, ex, ty + 8 * S, .42 * S, true); running(g, ex, ty + 8 * S, .42 * S, still ? 0 : t, n);
          if (!clashes.some(c => c.by === town.name) && !trips.some(trip => flies(trip) && (trip.from === town.name || trip.home && trip.to === town.name))) airship(g, tx + side * 6 * S + (still ? 0 : Math.sin(a) * 15 * S), ty - 38 * S, .4 * S, still || Math.cos(a) > 0 ? 1 : -1, still ? 0 : t, { lights: false });
        }
        if (!town.alive) { disc(g, tx, ty, 3.6 * S, "rgba(34,20,44,.85)"); disc(g, tx, ty, 1.7 * S, "#7A6C82"); } // nobody left to light a lamp
      }
      if (fogs.includes(n)) for (let i = 0; i < 18; i++) oval(g, x + (hash(i, 11) - .5) * 92 * S * open + (still ? 0 : Math.sin(t * .4 + i) * 6 * S), y + (hash(i, 12) - .5) * 48 * S, (16 + hash(i, 13) * 12) * S, 6 * S, "rgba(232,234,244,.26)");
      if (news.includes(n)) { // something happened here, and you haven't looked
        const nx = x + 14 * S * open, ny = y - 20 * S, beat = still ? .5 : .5 + .5 * Math.sin(t * 3.2);
        disc(g, nx, ny, (8 + 4 * beat) * S, "rgba(255,210,122,.3)"); disc(g, nx, ny, 4.6 * S, "#FFD27A"); disc(g, nx - S, ny - S, 1.6 * S, "#FFF6DC");
      }
      const people = live.reduce((sum, town) => sum + town.alive, 0), name = v.name, wants = live.find(town => town.alive && town.asks)?.faith, note = people ? `${people} people${live.some(town => town.begging) ? ", hungry" : ""}${wants ? `, ${{ "the Giver": "asking for rain", "the Angry One": "leaving you bread", "the Sleeper": "ringing for you" }[wants]}` : ""}` : "empty";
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
      const wet = [-.02, 0, .02].filter(o => { const p = at3(clamp(w + o, 0, 1)); return this.height(p) < 0 && Math.abs(p[1]) < .85; }).length > 1; // are they at sea, and not on the ice?
      const fly = flies(trip), color = { army: "240,120,120", messenger: "150,240,208" }[trip.kind];
      if (color) line(v => { const p = way(v); return { ...p, x: p.x - dy / d * side, y: p.y + dx / d * side }; }, trip.begins, w, (trip.kind === "army" ? 2.6 : 1.8) * S, i => `rgba(${color},${.55 * i})`); // the way they've come
      const facing = dx < 0 ? -1 : 1, now = still ? 0 : t;
      if (fly) { oval(g, x, y + 4 * S, 15 * S, 3.4 * S, "rgba(24,14,40,.34)"); airship(g, x, y - 24 * S, .66 * S, facing, now, shipOf(trip)); }
      else if (wet && trip.by === "ship") ship(g, x, y, S * .72, facing, now + trip.event);
      else if (!wet) this.walker(g, trip, x, y, facing, S * 1.15, now);
      else for (let i = trip.kind === "army" && trip.count > 3 ? 1 : 0; i >= 0; i--) boat(g, x - facing * i * 15 * S, y - i * 7 * S, S, facing, trip.kind === "builders" ? "traders" : trip.kind, now + trip.event + i * 2); // a big army needs two
      this.walkers.push({ says: trip.says, x, y: y - (fly ? 20 : 6) * S, r: (fly ? 24 : 17) * S });
    });
    for (const c of clashes) { const q = path(home(c.from), home(c.to), 0)(c.at); if (!q.seen) continue; const now = still ? 1.3 : t, v = still ? .5 : clamp(u * 1.4 - .4, 0, 1); clash(g, q.x, q.y, S * 1.3, v, now); if (v < 1 || c.won) airship(g, q.x + (1 - v) * 26 * S, q.y - (30 + (1 - v) * 12) * S, .6 * S, -1, still ? 0 : t); }
    for (const letter of letters) {
      const a = home(letter.from), b = home(letter.to), way = path(a, b), w = clamp((letter.gone - 1 + u) / letter.takes, 0, 1), q = way(w), tail = Math.max(0, w - .16);
      const left = letter.lost ? Math.max(0, 1 - u * 1.4) : 1; // the light of a lost letter goes out on the way
      line(way, tail, w, 2 * S, i => `rgba(255,246,214,${.75 * i * left})`);
      if (q.seen && left) { disc(g, q.x, q.y, 7 * S, `rgba(150,240,208,${.28 * left})`); disc(g, q.x, q.y, 3.1 * S, `rgba(239,255,244,${left})`); }
      if (!letter.lost && letter.gone === letter.takes && u > .8 && at[b].seen) { const v = (u - .8) * 5; g.strokeStyle = `rgba(150,240,208,${(1 - v) * fade})`; g.lineWidth = 2.4 * S; g.beginPath(); g.arc(at[b].x, at[b].y, (8 + 30 * v) * S, 0, 7); g.stroke(); }
    }
    for (const label of labels) label();
  }
  // Which parts of the way between two valleys are water. It never changes, so it's only worked out once.
  wetBetween(a, b) {
    const seas = this.seas ??= {}, p = this.valleys[a].at, q = this.valleys[b].at, angle = Math.acos(clamp(dot(p, q), -1, 1)), steps = Math.max(24, Math.round(angle * 60));
    return seas[[a, b]] ??= Array.from({ length: steps + 1 }, (_, i) => { const w = mix(.035, .965, i / steps); return this.height(p.map((c, j) => (c * Math.sin((1 - w) * angle) + q[j] * Math.sin(w * angle)) / Math.sin(angle))) < 0; });
  }
  // Your fever: the ground around a tapped valley glows, in the same strokes as the rest of you.
  fever(g, v, hot, t, still) {
    const R = this.R, [cx, cy] = this.middle(), beat = still ? 1 : .86 + .14 * Math.sin(t * 1.3 + v.n), wide = (6 + hot * 11) * RAD;
    for (const s of this.whole) {
      const far = Math.acos(clamp(dot(s.at, v.at), -1, 1)) / wide; if (far > 1) continue;
      const [x, y, z] = this.turned(s.at); if (z < .04) continue;
      const [dx, dy] = this.turned(s.along), l = .015 * R * s.len, a = hash(s.at[0] * 99, s.at[1] * 99), k = (1 - far) ** .8 * (.4 + hot * .6) * beat;
      if (a > .35 + hot * .6) continue;
      dab(g, cx + (x - dx * l / R) * R, cy - (y - dy * l / R) * R, cx + (x + dx * l / R) * R, cy - (y + dy * l / R) * R, .017 * R * s.w * (.45 + .55 * z), `rgba(${a > .3 ? "255,150,72" : a > .15 ? "214,84,58" : "158,54,60"},${k * .85})`);
    }
  }
  // The line they walk to measure you, with a stake every few valleys. It closes when they get it right.
  survey(g, v, done, S) {
    const e = v.east * RAD, n = v.north * RAD, h = .3 + v.n * .8, c = Math.cos(h), s = Math.sin(h);
    const way = [Math.cos(e) * c - Math.sin(n) * Math.sin(e) * s, Math.cos(n) * s, -Math.sin(e) * c - Math.sin(n) * Math.cos(e) * s];
    const at = a => this.place(v.at.map((q, i) => q * Math.cos(a) + way[i] * Math.sin(a)), 1.004), end = Math.PI * done, steps = Math.max(2, Math.round(110 * done));
    for (const side of [-1, 1]) for (let i = 0; i < steps; i++) {
      const p = at(side * end * i / steps), q = at(side * end * (i + .62) / steps); if (p.z < .03 || q.z < .03) continue;
      const fade = .35 + .6 * p.z, wob = (hash(i, v.n + 5) - .5) * 1.6 * S;
      dab(g, p.x, p.y + wob + 1.4 * S, q.x, q.y + wob + 1.4 * S, 2.6 * S, `rgba(74,42,48,${.4 * fade})`); dab(g, p.x, p.y + wob, q.x, q.y + wob, 2.1 * S, `rgba(${i % 3 ? "255,218,138" : "240,184,92"},${fade})`);
      if (i % 9 === 4) { dab(g, p.x, p.y + 1.5 * S, p.x, p.y - 8 * S, 1.6 * S, `rgba(90,58,50,${fade})`); dab(g, p.x, p.y - 7 * S, p.x + 4.4 * S, p.y - 5.6 * S, 2.8 * S, `rgba(184,80,106,${fade})`); }
    }
  }
  // Whoever is on the way, where they really are this year. A war is red, a family carries a lantern, and
  // someone running after an army is the same green as a letter.
  // They're painted by the same strokes as the people down in the valleys.
  walker(g, trip, x, y, way, S, t) {
    const s = S * .8, people = party(trip).slice(0, 6), long = trip.kind === "traders" ? 24 : 0, mid = people.reduce((sum, p) => sum + p.along, 0) / people.length;
    if (trip.kind === "traders") pack(g, x - way * long * .8 * s, y + 1, s, way, t * 5);
    if (trip.kind === "traders" && trip.by === "road") cart(g, x - way * (long * .8 + 16) * s, y + 1, s, way, t * 2 * way);
    people.map(who => ({ who, y: y + who.across * .7 * s })).sort((a, b) => a.y - b.y).forEach(({ who, y: py }) => traveler(this.p, g, who, { x: x + way * (who.along - mid + long * .5) * .85 * s, z: py, s, step: t * 5 + who.seed, gait: t ? 1 : 0 }, way, t));
  }
  deed(g, what, { x, y }, u, t, S, still) {
    const swell = still ? .8 : Math.sin(Math.PI * clamp(u, 0, 1));
    if (/^(shook|raised)/.test(what)) for (let i = 0; i < 3; i++) { const v = still ? (i + 1) / 3 : clamp(u * 1.5 - i * .2, 0, 1); g.strokeStyle = `rgba(240,138,160,${(still ? .7 : 1 - v) * .95})`; g.lineWidth = (4 - i) * S; g.beginPath(); g.ellipse(x, y, (12 + v * 62) * S, (10 + v * 50) * S, 0, 0, 7); g.stroke(); }
    if (/^melted/.test(what)) for (let i = 0; i < 9; i++) dab(g, x - (26 - i * 2) * S, y - (12 - i * 4) * S, x + (22 - i) * S, y - (15 - i * 4) * S, 4 * S, `rgba(90,186,204,${.75 * swell})`);
    if (/^grew/.test(what)) for (let i = 0; i < 24; i++) { const a = i * 2.4, r = (24 + hash(i, 3) * 20) * S; dab(g, x + Math.cos(a) * r, y + Math.sin(a) * r * .7 + 3 * S, x + Math.cos(a) * r, y + Math.sin(a) * r * .7 - (3 + 7 * swell) * S, 5 * S, `rgba(116,214,146,${.85 * swell})`); }
    if (/^(left|sent a dream)/.test(what)) { const soft = /dream/.test(what) ? "185,178,255" : "255,210,122"; for (let i = 3; i > 0; i--) disc(g, x, y - 26 * S, i * 9 * S * (.6 + .4 * swell), `rgba(${soft},${.26 * swell})`); disc(g, x, y - 26 * S, 4 * S, `rgba(255,250,232,${swell})`); }
    if (/^offered/.test(what)) for (let i = 0; i < 22; i++) { const v = still ? hash(i, 2) : (u * 2 + hash(i, 2)) % 1; dab(g, x + (hash(i, 1) - .5) * 40 * S, y - v * 40 * S, x + (hash(i, 1) - .5) * 40 * S, y - (v * 40 + 6) * S, 2.6 * S, `rgba(226,234,255,${swell * (1 - v)})`); }
    if (/^went numb/.test(what)) for (let i = 4; i > 0; i--) oval(g, x, y, i * 15 * S, i * 10 * S, `rgba(16,10,38,${.24 * swell})`);
    if (/^answered/.test(what)) for (let i = 0; i < 3; i++) { const v = still ? (i + 1) / 3 : clamp(u * 1.5 - i * .2, 0, 1); g.strokeStyle = `rgba(255,232,168,${still ? .7 : 1 - v})`; g.lineWidth = 2.4 * S; g.beginPath(); g.ellipse(x, y, (8 + v * 46) * S, (6 + v * 34) * S, 0, 0, 7); g.stroke(); }
    if (/^sent a sickness/.test(what)) for (let i = 0; i < 18; i++) oval(g, x + (hash(i, 1) - .5) * 70 * S, y + (hash(i, 2) - .5) * 30 * S, 15 * S, 6 * S, `rgba(176,194,92,${.3 * swell})`);
    if (/^sent (rain|a storm)/.test(what)) { const dark = /storm/.test(what); for (let i = 0; i < 26; i++) oval(g, x + (hash(i, 1) - .5) * 88 * S + (still ? 0 : Math.sin(t + i) * 3), y - 6 * S + (hash(i, 2) - .5) * 46 * S, 17 * S, 9 * S, dark ? `rgba(48,46,78,${.6 * swell})` : `rgba(196,214,230,${.42 * swell})`); }
  }
}
