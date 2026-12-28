// Everything that draws. It is handed a plain description of one year (a "scene", made in world.js)
// and paints it. It never sees Python or the log, so painting can't change history.

import { onTheRoad } from "./travelers.js";
import { airship, cannon, engine, musket, observatory, running, smoke, strider, sulfur, well } from "./works.js";
import { home } from "./homes.js";
import { bucket, holyPlace, torch } from "./temples.js";
import { market, road as paintRoad, ship } from "./ways.js";
import { dream, fallingLight, fog, mist, remember, sign, signGlow, sprouting, staff, yourTree } from "./wonders.js";
import { WHOLE, flowingOut, pencil, wearOf, wornColor } from "./drained.js";
import { answering, asking, badge, gift, goingNumb, houseSign, lightUp, numbGround, pulses, recall, restingNerves, risingSilver, spire, spireLight, tower, towerLight } from "./nerves.js";
import { SADDLE, TORN, battleground, clash, fallenFort, fort, horse, paddock, torn } from "./forts.js";
import { bread, openDoor, pit, sack, shovel } from "./ruins.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
// Scatter that is always the same for the same spot, so the land doesn't flicker or move.
const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const a = Math.floor(x), b = Math.floor(y);
  let u = x - a, v = y - b;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v);
};
const mixC = (a, b, k) => a.map((x, i) => mix(x, b[i], clamp(k, 0, 1)));
const rgb = c => `rgb(${c.map(v => clamp(v, 0, 255) | 0)})`;

const dab = (g, x, y, a, b, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); };
const disc = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
const oval = (g, x, y, a, b, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, 7); g.fill(); };
const poly = (g, points, color) => { g.fillStyle = color; g.beginPath(); points.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); };
const lamp = (g, x, y, r, a = 1) => { disc(g, x, y, r * 4.5, `rgba(255,206,110,${.16 * a})`); disc(g, x, y, r * 2.2, `rgba(255,214,130,${.35 * a})`); disc(g, x, y, r, `rgba(255,243,196,${a})`); };

// What makes each valley look like itself, in the order planet.py lists them. shift moves the hills and woods,
// river is how wide it runs, peak is how tall the mountain is, and snow is how much of the ground it covers.
export const LANDS = [
  { shift: 0, river: 1, peak: 1, snow: 0, grass: [124, 162, 94], wood: [64, 120, 98], water: [54, 130, 154], leaves: null, sky: null, stones: true },
  { shift: 41, river: 1.75, peak: .62, snow: 0, grass: [138, 176, 122], wood: [70, 138, 124], water: [70, 158, 168], leaves: ["#2F6E6E", "#4A9284", "#9CCBA0"], sky: [150, 206, 204] },
  { shift: 83, river: .8, peak: 1.3, snow: 1, grass: [150, 164, 150], wood: [66, 104, 118], water: [92, 142, 178], leaves: ["#28485A", "#3E6674", "#B9CCD2"], sky: [178, 176, 214] },
  { shift: 127, river: .9, peak: 1.05, snow: 0, grass: [196, 158, 88], wood: [134, 112, 74], water: [70, 124, 132], leaves: ["#8A4A30", "#B4682F", "#E2A548"], sky: [236, 176, 128] },
  { shift: 171, river: 1.1, peak: .72, snow: 0, grass: [146, 160, 108], wood: [116, 112, 122], water: [74, 116, 158], leaves: ["#7A4866", "#B26C8C", "#EFBACB"], sky: [206, 162, 190] },
];

const CLOTHES = ["#B8506A", "#3F8A9A", "#D8963F", "#6A5A9A", "#5E8A5A", "#C46A4A", "#4A6A9A", "#A8788A"];
// Villages by number: 0 on the west bank (Low Tansy), 1 on the east bank (Cutter's Rest), 2 on the plains (Ninefold).
export const east = town => town === 1;

const STRIDE = 3; // how far each foot swings
// A musket goes off now and then. 1 is the flash, and it's gone in under half a second.
export const shotAt = (seed, t) => clamp(1 - ((t + hash(seed, 9) * 4) % 4) * 2.4, 0, 1);

export class Painter {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.base = document.createElement("canvas");
    this.old = document.createElement("canvas"); // the base before the newest one, for cross-fades
    this.mask = document.createElement("canvas");
    this.cam = { x: 0, y: 0, z: 1 };
    this.land = LANDS[0];
    this.resize();
  }

  // Which valley to paint, by its number. Houses, fields and graves are placed again to suit it.
  setLand(n) { if (this.land !== LANDS[n]) { this.land = LANDS[n]; this.resize(); } }

  resize() {
    const cw = Math.max(280, this.canvas.clientWidth), ch = Math.max(280, this.canvas.clientHeight), aspect = cw / ch;
    this.W = aspect >= 1.15 ? 640 * aspect : 600;
    this.H = aspect >= 1.15 ? 640 : 600 / aspect;
    const pixels = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (cw * ch)));
    this.Q = pixels * cw / this.W;
    for (const c of [this.canvas, this.base, this.old, this.mask]) { c.width = Math.round(cw * pixels); c.height = Math.round(ch * pixels); }
    this.TOP = this.H * .235;
    this.depth = this.H - this.TOP;
    const { W, depth: D } = this, wide = W > 760;
    this.wide = wide;
    this.towns = wide ? [[W * .3, D * .31], [W * .775, D * .33], [W * .095, D * .2]] : [[W * .33, D * .47], [W * .78, D * .27], [W * .25, D * .17]];
    this.mountain = [W * .8, D * .05];
    this.stones = wide ? [W * .452, D * .53] : [W * .3, D * .7];
    this.graveyard = wide ? [[W * .06, D * .42], [W * .925, D * .47], [W * .045, D * .62]] : [[W * .08, D * .68], [W * .74, D * .47], [W * .08, D * .29]];
    this.fields = wide ? [[W * .235, D * .57], [W * .76, D * .59], [W * .16, D * .335]] : [[W * .62, D * .7], [W * .84, D * .42], [W * .4, D * .255]];
    this.grids = {};
    this.slots = [[], [], []];
    this.trees = this.greens = this.forges = this.roads = this.works = this.groves = this.signs = this.sides = this.nerves = null;
    this.home();
  }

  home() { this.cam = { x: this.W / 2, y: this.H / 2, z: 1 }; }

  // --- the shape of the land ---
  river(y) { const D = this.depth; const turn = this.land.shift * .7; return this.wide ? this.W * .56 + Math.sin(y * .013 + turn) * 26 - (y - D * .4) * .1 : this.W * .6 + Math.sin(y * .011 + turn) * 24 - (y - D * .4) * .16; }
  bump(x, y, p, a, b) { return Math.exp(-((x - p[0]) ** 2) / (a * a) - ((y - p[1]) ** 2) / (b * b)); }
  height(x, y) {
    const { W, towns, mountain: m } = this;
    const flat = 1 - .88 * Math.max(this.bump(x, y, towns[0], 190, 105), this.bump(x, y, towns[1], 150, 95), .8 * this.bump(x, y, towns[2], 105, 62));
    const bank = Math.abs(x - this.river(y));
    let h = (noise(x * .012 + 3 + this.land.shift, y * .019 + 8) * .5 + noise(x * .04 + this.land.shift, y * .055 + 2) * .22) * flat + .1 * (1 - flat);
    const up = Math.max(0, 1 - Math.hypot((x - m[0]) / 175, (y - m[1]) / 78)); // one tall silver mountain
    h += 2.35 * this.land.peak * up ** 1.35 * (.82 + .36 * noise(x * .05, y * .07));
    h += .7 * this.bump(x, y, [m[0] - 150, 6], 80, 30) * (.7 + .5 * noise(x * .05, y * .07));
    h += .55 * this.bump(x, y, [W * .34, 0], 210, 30) * (.6 + .7 * noise(x * .04, y * .08));
    return h * clamp((bank - 8) / 42, .02, 1);
  }
  ground(x, y) { return this.TOP + y - this.height(x, y) * 56; }
  size(y) { return .82 + y / this.depth * .55; }

  // House number n always stands in the same place, in every year and every run.
  housePos(town, n) {
    const slots = this.slots[town];
    if (!slots.length) {
      const [cx, cy] = this.towns[town], squash = this.wide ? .66 : .8, reach = this.wide ? 1.32 : 1, camp = town === 2, plains = this.towns[2];
      for (let i = 0; slots.length < 40 && i < 900; i++) {
        const a = i * 2.39996 + 2.6 + town, r = camp ? 15 * Math.sqrt(i) : 24 + 25 * Math.sqrt(i);
        const x = cx + Math.cos(a) * r * reach, y = cy + Math.sin(a) * r * squash;
        if (x < 40 || x > this.W - 44 || y < this.depth * .13 || y > this.depth * (this.wide ? .5 : .62)) continue;
        const side = x - this.river(y);
        if (east(town) ? side < 52 : side > -52) continue;
        if (camp ? Math.abs(x - cx) > 94 || Math.abs(y - cy) > 60 : Math.abs(x - plains[0]) < 112 && Math.abs(y - plains[1]) < 66) continue; // Ninefold's tents stand close together
        if (Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 70 || this.nearGraves(x, y, 14)) continue;
        if ([0, 1, 2].some(t => { const [mx, my] = this.minePos(t); return Math.abs(x - mx) < 54 && y > my - 10 && y < my + 60; })) continue; // keep the mines in sight
        if (slots.some(s => Math.abs(s[0] - x) < (camp ? 40 : 68) && Math.abs(s[1] - y) < (camp ? 30 : 54))) continue;
        slots.push([x, y]);
      }
      if (!slots.length) slots.push([cx, cy]);
    }
    return slots[(n - 1) % slots.length];
  }
  // Open ground in each village, clear of houses, for weddings and customs.
  greenPos(town, n) {
    this.greens ??= [0, 1, 2].map(t => {
      this.housePos(t, 1);
      const [cx, cy] = this.towns[t], taken = this.slots[t].slice(0, 9), spots = [];
      for (let i = 0; i < 700 && spots.length < 5; i++) {
        const a = i * 2.39996, d = 7 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.3, y = cy + 26 + Math.sin(a) * d * .8, f = this.fields[t];
        if (x < 50 || x > this.W - 50 || y < this.depth * .16 || y > this.depth * .66 || Math.abs(x - this.river(y)) < 62 || (x > this.river(y)) !== east(t)) continue;
        if (taken.some(s => Math.abs(s[0] - x) < 52 && y - s[1] > -58 && y - s[1] < 40) || (Math.abs(x - f[0]) < 105 && Math.abs(y - f[1]) < 42)) continue;
        if (Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 80 || this.nearGraves(x, y, 20) || spots.some(s => Math.hypot(s[0] - x, (s[1] - y) * 1.5) < 70)) continue;
        spots.push([x, y]);
      }
      return spots.length ? spots : [[cx, cy + 40]];
    });
    return this.greens[town][n % this.greens[town].length];
  }
  // Each village's forge stands at the edge, out of the way of everything else.
  forgePos(town) {
    this.forges ??= [];
    if (this.forges[town]) return this.forges[town];
    this.greenPos(town, 0); this.housePos(town, 1);
    const [cx, cy] = this.towns[town], f = this.fields[town], houses = this.slots[town].slice(0, 10);
    for (let i = 60; i < 900; i++) {
      const a = i * 2.39996, d = 5.5 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.3, y = cy + 10 + Math.sin(a) * d * .8;
      if (x < 46 || x > this.W - 46 || y < this.depth * .13 || y > this.depth * .7 || Math.abs(x - this.river(y)) < 66 || (x > this.river(y)) !== east(town)) continue;
      if (houses.some(s => Math.abs(s[0] - x) < 48 && s[1] - y < 66 && y - s[1] < 40) || this.greens[town].some(s => Math.hypot(s[0] - x, (s[1] - y) * 1.5) < 52)) continue;
      if (Math.abs(x - f[0]) < 108 && Math.abs(y - f[1]) < 48 || this.nearGraves(x, y, 24) || Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 84 || this.height(x, y) > .6) continue;
      if (town === 2 && Math.hypot((x - this.towns[0][0]) / 185, (y - this.towns[0][1]) / 115) < 1) continue; // not inside Low Tansy's walls
      return this.forges[town] = [x, y];
    }
    return this.forges[town] = [cx + (east(town) ? 60 : -60), cy + 60];
  }
  // Where the later ages build, at the edge of each village like the forge: 0 is the observatory, as far back
  // as it can stand, 1 is the engine house, 2 is the sulfur pit, 3 to 5 are wells, 6 is for a shrine, statue or temple,
  // 7 is the market, 8 is the fort, close to where strangers come in, and 9 is where they keep horses.
  worksPos(town, k) {
    this.works ??= [];
    if (!this.works[town]) {
      const { W, depth: D } = this, [cx, cy] = this.towns[town], f = this.fields[town], road = this.road(town), forge = this.forgePos(town), small = this.wide ? 1 : .74, found = [];
      const houses = this.slots[town].slice(0, 11), others = [0, 1, 2].filter(t => t !== town).flatMap(t => [...this.slots[t].slice(0, 8), this.forges[t]]);
      const room = (x, y, r, k) => {
        if (x < 40 || x > W - 40 || y < D * .07 || y > D * .74 || Math.abs(x - this.river(y)) < 34 + r || (x > this.river(y)) !== east(town) || this.height(x, y) > .8) return false;
        if (houses.some(h => Math.abs(h[0] - x) < 24 + r && h[1] - y < 34 + r && y - h[1] < 26) || others.some(h => Math.hypot(h[0] - x, h[1] - y) < 40 + r) || this.greens[town].some(h => Math.hypot(h[0] - x, (h[1] - y) * 1.5) < 26 + r)) return false;
        if (Math.abs(x - f[0]) < 88 + r && Math.abs(y - f[1]) < 34 + r * .4 || this.nearGraves(x, y, r * .8) || Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 60 + r || Math.hypot(x - forge[0], y - forge[1]) < 30 + r) return false;
        if (k > 7 && town === 0 && [0, 1, 2, 3, 4, 5, 6, 7, 8].some(n => { const [a, b] = this.worksPos(2, n); return Math.hypot(a - x, (b - y) * 1.3) < 40 + r; })) return false;
        if (k > 7 && [0, 1, 2].some(t => Math.abs(x - this.fields[t][0]) < 80 + r && Math.abs(y - this.fields[t][1]) < 30 + r * .4)) return false; // or on anyone's field
        if (this.minePos(town) && [0, 1, 2].some(t => Math.hypot(x - this.minePos(t)[0], y - this.minePos(t)[1]) < 24 + r)) return false;
        if (Math.hypot(x - road.to[0], (y - road.to[1]) * 1.4) < (k > 7 ? 30 : 54) * small + r * .5) return false; // strangers come in here
        return !found.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < 34 + r);
      };
      // Ninefold is so close to Low Tansy that they could mix up whose temple is whose
      const mixedUp = (x, y) => town === 2 ? Math.max(0, 230 * small - Math.hypot(x - this.towns[0][0], y - this.towns[0][1])) * 2 : town === 0 ? Math.max(0, 170 * small - Math.hypot(x - this.worksPos(2, 6)[0], y - this.worksPos(2, 6)[1])) * 6 : 0;
      const wants = [[26, y => y * .8], [40, y => Math.abs(y - cy) * .3], [26, () => 0], [18, () => 0], [18, () => 0], [18, () => 0], [38, (y, x) => Math.max(0, y - D * (town === 2 ? .5 : .4)) * 6 + Math.max(0, 118 * small - Math.abs(x - this.river(y))) * 4 + mixedUp(x, y)], [38, () => 0], [36, (y, x) => Math.hypot(x - road.to[0], y - road.to[1]) * 2.4 + Math.max(0, y - D * .56) * 4], [30, () => 0]]; // clear of the crossing, the words at the bottom and the other villages
      const placed = [], order = town === 2 ? [6, 0, 1, 2, 3, 4, 5, 7, 8, 9] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; // there's so little room in Ninefold that the biggest goes first
      for (const k of order) {
        const [r, cost] = wants[k];
        let best = null, least = Infinity;
        for (const tight of k > 7 ? [1, .7, .45, .25, .1] : [1, .7, .45]) { // if there's no room, stand closer
          for (let i = 40; i < 1300; i++) { const a = i * 2.39996, d = 7 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.35, y = cy + Math.sin(a) * d * .85, c = d + cost(y, x) + (1 - tight) * 120; if (c < least && room(x, y, r * small * tight, k)) { least = c; best = [x, y]; } }
          if (best && k !== 6 && town !== 2) break; // but it's worth it for a better place to build a temple
        }
        found.push(placed[k] = best ?? [clamp(cx + (east(town) ? 1 : -1) * (60 + found.length * 14), 40, W - 40), cy + 56 + found.length * 8]);
      }
      this.works[town] = placed;
    }
    return this.works[town][k];
  }
  // Everything of that kind that's standing in a scene: [x, y, size, which one].
  worksIn({ dome, engine: engines, powder, shut, wells = 0, holy, market: stalls, fort: walls, ruin, horses, alive }, n) {
    const small = this.wide ? 1 : .86, at = (k, big) => { const [x, y] = this.worksPos(n, k); return [x, y, this.size(y) * big * small, k]; };
    return [...(dome ? [at(0, 1.2)] : []), ...(engines ? [at(1, 1.15)] : []), ...(powder || shut ? [at(2, 1)] : []), ...[3, 4, 5].slice(0, wells).map(k => at(k, 1)), ...(stalls && alive ? [at(7, .85)] : []), ...(walls || ruin ? [at(8, n === 2 ? .8 : .95)] : []), ...(horses && alive && n < 2 ? [at(9, .92)] : []), // Ninefold's horses walk around with its other animals
       ...(holy ? [at(6, { shrine: 1.3, statue: 1.1, temple: n === 2 ? .8 : 1 }[holy])] : [])]; // Ninefold's is smaller, like its tents
  }
  // How strangers come into each village: over the hills, by the clearest way there is, to open ground at its edge.
  road(town) {
    this.roads ??= [];
    if (this.roads[town]) return this.roads[town];
    [0, 1, 2].forEach(t => { this.housePos(t, 1); this.forgePos(t); });
    const { W, depth: D } = this, [cx, cy] = this.towns[town], small = this.wide ? 1 : .72;
    const things = [0, 1, 2].flatMap(t => [...this.slots[t].slice(0, 11).map(([x, y]) => [x, y - 12, 48, 34]), [...this.fields[t], 105, 40], [this.graveyard[t][0] + 18, this.graveyard[t][1] + 20, 56, 42], [...this.forges[t], 34, 28]]);
    if (this.land.stones) things.push([...this.stones, 60, 42]);
    const room = (x, y) => Math.min(...things.map(([a, b, w, h]) => Math.hypot((x - a) / w, (y - b) / h) / small));
    const ok = (x, y) => (x > this.river(y)) === east(town) && Math.abs(x - this.river(y)) > 30;
    let to = [cx, cy + 40], best = -9;
    for (let i = 0; i < 1400; i++) {
      const a = i * 2.39996, d = 7 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.3, y = cy + Math.sin(a) * d;
      if (x < 60 * small || x > W - 60 * small || y < D * .1 || y > D * (this.wide ? .5 : .44) || !ok(x, y) || Math.abs(x - this.river(y)) < 72 * small || this.height(x, y) > .55) continue;
      const good = Math.min(1.7, room(x, y), room(x - 34 * small, y), room(x + 34 * small, y)) - d / 420;
      if (good > best) { best = good; to = [x, y]; }
    }
    let from = [east(town) ? W : 0, to[1]], clear = -9;
    for (const [x, y] of [...[.1, .2, .3, .42, .55].map(v => [east(town) ? W + 10 : -10, D * v]), ...[.04, .12, .2, .28, .36, .44, .6, .68, .76, .84, .92].map(u => [W * u, 6])]) {
      const long = Math.hypot(to[0] - x, to[1] - y);
      if ((x > this.river(y)) !== east(town) || long < 110) continue;
      let least = 2, sum = 0;
      for (let i = 0; i < 24; i++) { const u = i / 24, a = mix(x, to[0], u), b = mix(y, to[1], u), r = ok(a, b) ? Math.min(1.4, room(a, b)) * (this.height(a, b) > .6 ? .4 : 1) : 0; least = Math.min(least, r); sum += r; }
      const good = least + sum / 24 - long / 900;
      if (good > clear) { clear = good; from = [x, y]; }
    }
    return this.roads[town] = { from, to, long: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  }
  side(town) { const { from, to } = this.road(town); return Math.abs(from[0] - to[0]) > 12 ? Math.sign(from[0] - to[0]) : east(town) ? 1 : -1; } // which side they come from
  // Where each village ties up its ships: below the bridge, above it, or further up the river.
  shipPos(town) { const y = this.towns[0][1] + (this.wide ? [92, -58, -112] : [18, -112, -150])[town]; return [this.river(y), Math.max(y, 20)]; }
  minePos(town) { const m = this.mountain; return [m[0] + [-78, 34, -22][town] * (this.wide ? 1 : .6), m[1] + [34, 32, 24][town]]; }
  nearGraves(x, y, pad) { return this.graveyard.some(([gx, gy]) => x > gx - 34 - pad && x < gx + 74 + pad && y > gy - 22 - pad && y < gy + 74 + pad); }
  gravePos(town, i) { const [x, y] = this.graveyard[town], per = 6; return [x - 22 + (i % per) * 14 + (Math.floor(i / per) % 2) * 5, y - 10 + (Math.floor(i / per) % 8) * 11]; }
  screen(x, y) { const { cam: c, W, H } = this; return [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2]; }
  world(sx, sy) { const { cam: c, W, H } = this; return [(sx - W / 2) / c.z + c.x, (sy - H / 2) / c.z + c.y]; }
  frame(x, y, z) { // a camera that looks at a spot without going past the edge of the painting
    const { W, H } = this;
    return { x: clamp(x, W / 2 / z, W - W / 2 / z), y: clamp(y, H / 2 / z, H - H / 2 / z), z };
  }
  look(g, cam = this.cam, dx = 0, dy = 0) {
    const q = this.Q, z = cam.z;
    g.setTransform(q * z, 0, 0, q * z, q * (this.W / 2 - cam.x * z + dx), q * (this.H / 2 - cam.y * z + dy));
    g.lineCap = "round"; g.lineJoin = "round";
  }

  cells(fine) {
    const key = fine ? "fine" : "plain";
    if (this.grids[key]) return this.grids[key];
    const { W, H, TOP } = this, k = fine ? .62 : 1, sx = 11 * k, sy = 8 * k, list = [];
    for (let j = -1; j < (H - TOP) / sy + 7 / k; j++) for (let i = -1; i < W / sx + 2; i++) {
      const a = hash(i, j), b = hash(i + .5, j), x = i * sx + (a - .5) * 9 * k, y = j * sy + (b - .5) * 6 * k;
      const h = this.height(x, y), slope = (h - this.height(x - 9, y)) * 5;
      const far = this.towns.map(p => Math.hypot(x - p[0], (y - p[1]) * 1.5)), town = Math.min(far[0], far[1]);
      const patch = noise(x * .013 + 70, y * .021 + 20) * .68 + noise(x * .05 + 9, y * .08) * .2 + hash(i, j + 90) * .12;
      list.push({ patch, x, y, h, slope, town, camp: far[2], side: x < this.river(y) ? 0 : 1, bank: Math.abs(x - this.river(y)), a, k: hash(i, j + 9),
        light: (hash(i, j + .5) - .5) * 30, w: (9 + a * 5) * k * 1.08, len: (7 + b * 8) * k, turn: (noise(x * .02, y * .03) - .5) * 1.4, wood: noise(x * .018 + 30 + this.land.shift, y * .025) });
    }
    [...list].sort((a, b) => a.patch - b.patch).forEach((k, i, all) => { k.rank = i / all.length; }); // the order they come off in, if you're drained
    return this.grids[key] = list;
  }

  treeList() {
    if (this.trees) return this.trees;
    const list = [], { W, depth: D } = this;
    for (const t of [0, 1, 2]) this.housePos(t, 1);
    for (let i = 0; i < 620; i++) {
      const x = hash(i, 11 + this.land.shift) * W, y = 14 + hash(i, 12 + this.land.shift) * (D + 10);
      if (Math.abs(x - this.river(y)) < 30 || noise(x * .018 + 30 + this.land.shift, y * .025) < .42 || this.height(x, y) > .85) continue;
      if (this.towns.some((p, n) => Math.hypot((x - p[0]) / (n && !this.wide ? .75 : 1), (y - p[1]) * 1.5) < (n === 2 ? 105 : 150))) continue;
      if (Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 62 || this.nearGraves(x, y, 18)) continue;
      if ([0, 1, 2].some(t => { const [mx, my] = this.minePos(t); return Math.abs(x - mx) < 34 && y > my - 12 && y < my + 34; })) continue;
      if (this.fields.some(f => Math.abs(x - f[0]) < 100 && Math.abs(y - f[1]) < 44)) continue;
      const near = [0, 1, 2].filter(t => east(t) === x > this.river(y)).reduce((a, b) => Math.hypot(x - this.towns[b][0], y - this.towns[b][1]) < Math.hypot(x - this.towns[a][0], y - this.towns[a][1]) ? b : a);
      list.push([x, y, .85 + hash(i, 14) * .7, i, near]); // near is the village that would cut it down
    }
    return this.trees = list;
  }

  // Where the trees go if you grow a forest around a village: a wide ring, open where the road comes in.
  groveList(town) {
    this.groves ??= [];
    if (this.groves[town]) return this.groves[town];
    const { W, depth: D } = this, [cx, cy] = this.towns[town], { from, to } = this.road(town), small = this.wide ? 1 : .66, list = [];
    const houses = [0, 1, 2].flatMap(t => { this.housePos(t, 1); return this.slots[t].slice(0, 14); }), spots = [this.forgePos(town), this.signPos(town), ...[0, 1, 2, 3, 4].map(n => this.greenPos(town, n))];
    for (let i = 0; i < 900 && list.length < (town === 2 ? 46 : 84); i++) {
      const a = i * 2.39996, d = ((town === 2 ? 74 : 112) + hash(i, 61 + town) * (town === 2 ? 44 : 78)) * small, x = cx + Math.cos(a) * d * 1.35, y = cy + Math.sin(a) * d * .8;
      if (x < 10 || x > W - 10 || y < 10 || y > D * .8 || Math.abs(x - this.river(y)) < 34 || (x > this.river(y)) !== east(town) || this.height(x, y) > .85) continue;
      if (houses.some(h => Math.abs(h[0] - x) < 34 && y - h[1] > -12 && y - h[1] < 46) || spots.some(s => Math.abs(s[0] - x) < 40 && y - s[1] > -16 && y - s[1] < 40)) continue;
      if (this.fields.some(f => Math.abs(x - f[0]) < 96 && Math.abs(y - f[1]) < 42) || this.nearGraves(x, y, 14) || Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 62) continue;
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, u = clamp(((x - from[0]) * (to[0] - from[0]) + (y - from[1]) * (to[1] - from[1])) / long ** 2, 0, 1.1);
      if (Math.hypot(x - mix(from[0], to[0], u), y - mix(from[1], to[1], u)) < 26 || list.some(o => Math.abs(o[0] - x) < 13 && Math.abs(o[1] - y) < 7)) continue;
      list.push([x, y, 1.1 + hash(i, 62) * .8, i]);
    }
    return this.groves[town] = list;
  }
  // Where you leave something strange: open ground at the edge of the village.
  signPos(town) {
    this.signs ??= [];
    if (this.signs[town]) return this.signs[town];
    const [cx, cy] = this.towns[town], road = this.road(town), taken = [...[0, 1, 2, 3, 4].map(n => this.greenPos(town, n)), this.forgePos(town), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => this.worksPos(town, k)), road.to, ...[0, 1, 2].map(t => this.minePos(t))], houses = [0, 1, 2].flatMap(t => this.slots[t].slice(0, 12));
    let best = [cx, cy + 50], most = -99;
    for (let i = 30; i < 900; i++) {
      const a = i * 2.39996, d = 6 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.35, y = cy + Math.sin(a) * d * .85;
      if (x < 40 || x > this.W - 40 || y < this.depth * .1 || y > this.depth * .66 || Math.abs(x - this.river(y)) < 58 || (x > this.river(y)) !== east(town) || this.height(x, y) > .55 || this.nearGraves(x, y, 22)) continue;
      if (this.fields.some(f => Math.abs(x - f[0]) < 104 && Math.abs(y - f[1]) < 42) || Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 80) continue;
      if (houses.some(h => Math.abs(h[0] - x) < 42 && y - h[1] > -22 && y - h[1] < (i < 600 ? 80 : 40))) continue; // tall things would cover the roofs behind them
      const free = Math.min(60, ...taken.map(s => Math.hypot(s[0] - x, (s[1] - y) * 1.4)), ...houses.map(h => Math.hypot(h[0] - x, (h[1] - 10 - y) * 1.2))) - d * .05;
      if (free > most) { most = free; best = [x, y]; }
    }
    return this.signs[town] = best;
  }

  // Where Listeners and Drillers build, behind the houses, where you can see how tall they are: 0 is the first spire, 1 is the
  // first tower, and 2 is for a second one of either. 3 is where you push silver up out of the ground.
  sidePos(town, k) {
    this.sides ??= [];
    if (this.sides[town]) return this.sides[town][k];
    const { W, depth: D } = this, [cx, cy] = this.towns[town], small = this.wide ? 1 : .72, road = this.road(town), houses = [0, 1, 2].flatMap(t => { this.housePos(t, 1); return this.slots[t].slice(0, 13); }), found = [];
    const taken = [this.forgePos(town), this.signPos(town), road.to, ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => this.worksPos(town, n)), ...[0, 1, 2].map(t => this.minePos(t)), ...[0, 1, 2].filter(t => t < town).flatMap(t => [0, 1, 2, 3].map(n => this.sidePos(t, n)))];
    for (const k of [0, 1, 2, 3]) {
      let best = [cx + [-70, 70, 0, 20][k] * small, cy + (k === 3 ? 40 : -40) * small], least = Infinity;
      for (let i = 8; i < 1100; i++) {
        const a = i * 2.39996, d = 6 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.45, y = cy + Math.sin(a) * d * .8;
        if (x < 34 || x > W - 34 || y < D * .05 || y > D * .66 || Math.abs(x - this.river(y)) < 40 || (x > this.river(y)) !== east(town) || this.height(x, y) > .8 || this.nearGraves(x, y, 18)) continue;
        const crowd = Math.max(0, ...houses.map(h => 34 * small - Math.abs(h[0] - x) > 0 && y - h[1] > (k === 3 ? -66 : -26) && y - h[1] < (k === 3 ? 30 : 92) ? 60 : 0), ...taken.map(s => 44 * small - Math.hypot(s[0] - x, (s[1] - y) * 1.3)), ...found.map(s => 66 * small - Math.hypot(s[0] - x, s[1] - y)), ...this.fields.map(f => Math.abs(x - f[0]) < 90 && Math.abs(y - f[1]) < 36 ? 50 : 0));
        const cost = d + crowd * 6 + (k === 3 ? Math.max(0, cy - y) * 2 : Math.max(0, y - cy) * 3) + (k < 2 ? Math.max(0, (k ? cx - x : x - cx) + 24 * small) * .8 : 0); // spires to the left, towers to the right
        if (cost < least) { least = cost; best = [x, y]; }
      }
      found.push(best);
    }
    return (this.sides[town] = found)[k];
  }
  // The spires and towers standing in a village: [which side, where, how big, how tall]. They're as tall as their side is strong.
  sidesIn(town, n) {
    if (!town.awake || !town.alive) return [];
    const grown = smooth((town.knew + 2) / 14), at = (side, k, share) => { const [x, y] = this.sidePos(n, k); return { side, x, y, s: this.size(y) * (this.wide ? 1 : .72) * (n === 2 ? .8 : 1), tall: clamp(share * 1.15, .12, 1) * grown }; }, { listeners: l } = town;
    return [...(l > .12 ? [at("Listener", 0, l)] : []), ...(l < .88 ? [at("Driller", 1, 1 - l)] : []), ...(town.leans && town.knew > 8 ? [at(town.leans, 2, town.leans === "Listener" ? l * .6 : (1 - l) * .6)] : [])];
  }

  // --- the still part of a year ---
  paint(scene, cam = this.cam) {
    [this.base, this.old] = [this.old, this.base];
    this.oldCam = this.baseCam || cam; this.baseCam = { ...cam };
    this.paintOn(this.base.getContext("2d"), scene, cam);
  }

  paintOn(g, scene, cam) {
    const { W, H, TOP } = this;
    this.look(g, cam);
    g.fillStyle = "#3a4258"; g.fillRect(0, 0, W, H);
    const [x0, y0] = [cam.x - W / 2 / cam.z - 24, cam.y - H / 2 / cam.z - 24], [x1, y1] = [cam.x + W / 2 / cam.z + 24, cam.y + H / 2 / cam.z + 24];
    const seen = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
    const { land } = this, bed = 15 * land.river;
    const dry = scene.dry, dryAll = (dry[0] + dry[1]) / 2, dusk = scene.dusk || 0;
    const wild = scene.towns.map(t => t.left === null ? 0 : smooth(t.left / 45)); // how far each empty village has grown over
    const camp = scene.towns[2]?.settled ? 1 - wild[2] : 0; // ground worn bare by Ninefold's tents

    const haze = Math.min(1, scene.towns.reduce((sum, t) => sum + t.heat, 0) / 10); // a fever colors the sky
    const built = scene.towns.flatMap((t, n) => this.worksIn(t, n)), clear = (x, y) => !built.some(([a, b, s, k]) => Math.abs(x - a) < (k === 1 || k > 5 ? 52 : 30) && y > b - 14 && y - b < 40);

    for (let j = 0; j < TOP / 11 + 5; j++) for (let i = -1; i < W / 20 + 1; i++) {
      const x = i * 20 + hash(i, j) * 17, y = j * 11 + hash(i, j + 30) * 8;
      if (!seen(x, y)) continue;
      const n = noise(x * .008, y * .024), u = y / (TOP * 1.12) + (n - .5) * .32, a = (n - .5) * 1.4 - .08, len = 12 + hash(i, j + 5) * 14;
      let c = u < .45 ? mixC([84, 132, 166], [168, 176, 190], u / .45) : mixC([168, 176, 190], [250, 206, 160], (u - .45) / .55);
      if (land.sky) c = mixC(c, land.sky, .42);
      if (haze) c = mixC(c, u < .5 ? [186, 128, 112] : [240, 142, 92], haze * .6);
      c = mixC(c, u < .5 ? [176, 160, 150] : [236, 184, 128], dryAll * .55);
      c = mixC(c, u < .6 ? [44, 34, 84] : [196, 96, 92], dusk * .85).map(v => v + (hash(i, j + 60) - .5) * 18);
      dab(g, x - Math.cos(a) * len, y - Math.sin(a) * len, x + Math.cos(a) * len, y + Math.sin(a) * len, 14, rgb(c));
    }

    const lines = []; // from before you were painted
    for (const k of this.cells(cam.z > 1.4)) {
      const y = TOP + k.y - k.h * 56;
      if (!seen(k.x, y)) continue;
      const d = dry[k.side], water = k.bank < bed - d * 6 + (scene.flood ? 40 + 34 * noise(k.x * .03, k.y * .05) : 0) * (k.h < .5 ? 1 : 0);
      let r, G, b, w = k.w;
      if (water) { [r, G, b] = k.a > .8 ? mixC(land.water, [240, 255, 240], .36) : land.water; }
      else if (k.bank < bed + 2) { [r, G, b] = [176, 150, 116]; }
      else {
        const wood = k.wood > .42 && k.h < .8;
        [r, G, b] = wood ? land.wood : land.grass;
        [r, G, b] = mixC([r, G, b], wood ? [112, 116, 82] : [188, 158, 96], d * .75);
        const bare = 1 - scene.towns[k.side ? 1 : k.camp < k.town ? 2 : 0].woods / 10; // forests cut down for iron
        if (bare) [r, G, b] = mixC([r, G, b], [164, 128, 96], bare * (wood ? .75 : .3));
        if (k.town < 170 && scene.towns[k.side].settled) [r, G, b] = mixC([r, G, b], [204, 170, 116], .5 * (1 - k.town / 170) + .06).map((v, i) => mix(v, [92, 142, 88][i], wild[k.side] * .6 * (1 - k.town / 170))); // grass takes back an empty village
        if (camp && k.camp < 105) [r, G, b] = mixC([r, G, b], [204, 170, 116], camp * .5 * (1 - k.camp / 105));
        [r, G, b] = mixC([r, G, b], [120, 86, 134], smooth((k.h - .55) / .34));
        [r, G, b] = mixC([r, G, b], [238, 232, 247], smooth((k.h - 1.3) / .3));
        if (land.snow) [r, G, b] = mixC([r, G, b], [232, 236, 248], smooth((k.h * .9 + noise(k.x * .03, k.y * .05 + 7) - .52) / .34) * .82 * Math.min(1, k.town / 150));
        const hot = scene.towns[k.side].heat * (1 - k.town / 260) / 10, hotCamp = scene.towns[2].heat * (1 - k.camp / 150) / 10, fever = Math.max(0, hot, k.side ? 0 : hotCamp); // the ground over a tapped heart
        if (fever > 0) [r, G, b] = mixC([r, G, b], k.a > .72 ? [240, 122, 66] : [176, 84, 62], fever * (.45 + .5 * noise(k.x * .03 + 60, k.y * .05)));
        const s = k.slope;
        if (s > 0) { r += s * 140; G += s * 84; b += s * 50; } else { r += s * 70; G += s * 74; b += s * 34; }
        w *= 1 - d * .34; // worn land is thin and scratchy
      }
      // a shake leaves a smear that takes decades to fade
      for (const scar of scene.scars) {
        const far = Math.hypot(k.x - scar.x, (k.y - scar.y) * 1.6);
        if (far < 92) [r, G, b] = mixC([r, G, b], [112, 56, 84], (1 - far / 92) * scar.fresh * .75);
      }
      if (!water && k.h < .8) for (const field of scene.torn || []) { const deep = torn(field, k.x, k.y, this.wide ? 1 : .72); if (deep > 0) [r, G, b] = mixC([r, G, b], TORN, deep * (.55 + .4 * noise(k.x * .05, k.y * .08 + 40))); } // where armies fought
      [r, G, b] = mixC([r, G, b], [r * .42 + 22, G * .42 + 16, b * .55 + 44], dusk * .8);
      const a = water ? 1.62 : k.turn - clamp(k.slope * .8, -.9, .9), dx = Math.cos(a) * k.len, dy = Math.sin(a) * k.len * .7;
      const wear = wearOf(water ? .35 + k.rank * .65 : k.rank, scene.life ?? WHOLE);
      if (wear) { [r, G, b] = wornColor([r, G, b], wear, k.a); if (wear === "bare") w *= 1.05; }
      const color = rgb([r + k.light * (wear === "bare" ? .25 : 1), G + k.light * (wear === "bare" ? .25 : 1), b + k.light * (wear === "bare" ? .25 : .8)]);
      if (k.h > .55) dab(g, k.x - dx * .8, y + k.h * 9, k.x + dx * .8, y + k.h * 9 + 3, w * 1.25, rgb([r * .9, G * .88, b * .93])); // steep ground needs filling in
      dab(g, k.x - dx, y - dy, k.x + dx, y + dy, w, color);
      if (wear === "bare" && k.k > .93) lines.push([k.x, y, k.a, k.turn]);
    }
    for (const line of lines) pencil(g, ...line);

    // the silver, high on the mountain
    for (let i = 0; i < 16; i++) {
      const x = this.mountain[0] + (hash(i, 31) - .5) * 130, y = this.mountain[1] + 12 + hash(i, 32) * 44, z = this.ground(x, y);
      dab(g, x, z, x + 5 + hash(i, 33) * 9, z - 4 - hash(i, 34) * 6, 2.4, i % 3 ? "#C9CEE4" : "#F2F4FF");
    }
    for (const scar of scene.scars) this.crack(g, scar);
    scene.towns.forEach((town, n) => { if (town.roads?.length) paintRoad(this, g, this.road(n), { broken: town.roads.some(r => r.broken), paved: ["Renaissance", "Steampunk"].includes(town.age) }); });
    this.crossing(g, scene);
    scene.towns.forEach((town, n) => { if (town.numb !== null && town.settled) numbGround(this, g, n, 1); });
    restingNerves(this, g, scene);

    const items = [];
    scene.towns.forEach((town, n) => {
      for (const { side, x, y, s, tall } of this.sidesIn(town, n)) items.push([y, () => (side === "Listener" ? spire : tower)(g, x, this.ground(x, y), s, tall, town.numb === null)]);
      if (town.given !== null && town.given <= 10 && town.settled) { const [x, y] = this.sidePos(n, 3); items.push([y, () => gift(g, x, this.ground(x, y), this.size(y) * (this.wide ? 1 : .8), town.given)]); }
    });
    for (const ridge of scene.ridges || []) { const at = this.ridgePos(ridge); items.push([at[1], () => this.ridge(g, at, dusk)]); }
    scene.towns.forEach((town, n) => { if (!town.settled) return; if (n === 2) this.herd(items, g, town); else this.field(g, n, town); if (town.alive && town.habit) this.habit(items, g, n, scene); });
    this.saplings(scene).filter(([x, y]) => clear(x, y)).forEach(([x, y, z, i]) => items.push([y, () => this.tree(g, x, this.ground(x, y), z * 7, i, 0, dusk)]));
    for (const [x, y, z, i, near] of this.treeList()) if (!clear(x, y)) continue; else if (hash(i, 77) * 10 >= scene.towns[near].woods) items.push([y, () => this.stump(g, x, this.ground(x, y), z * 7)]); else items.push([y, () => this.tree(g, x, this.ground(x, y), z * 7, i, dry[x < this.river(y) ? 0 : 1], dusk)]);
    scene.towns.forEach((town, n) => {
      if (town.grove != null) for (const [x, y, z, i] of this.groveList(n)) {
        if (!clear(x, y)) continue;
        if (town.grove > 20 && hash(i, 63) * 6 > town.woods + .5) { items.push([y, () => this.stump(g, x, this.ground(x, y), z * 7)]); continue; } // they've cut it down
        const tall = z * (1.6 + 7.4 * smooth((town.grove + hash(i, 64)) / 6)) * (this.wide ? 1 : .85);
        items.push([y, () => town.grove < 40 ? yourTree(g, x, this.ground(x, y), tall, i, dusk) : this.tree(g, x, this.ground(x, y), tall, i, 0, dusk)]);
      }
      if (town.sign) { const [x, y] = this.signPos(n); items.push([y, () => sign(g, x, this.ground(x, y), this.size(y) * (this.wide ? 1.45 : 1.15), town.sign.kind, town.alive ? town.reading : null)]); }
    });
    for (const house of scene.houses) {
      const left = scene.towns[house.town].left, stands = 38 + hash(house.n, 21) * 45; // empty houses give way one by one
      items.push([house.y, () => {
        if (house.fallen !== null) this.rubble(g, house);
        else if (left !== null && left > stands) this.rubble(g, { ...house, fallen: 12 + left - stands });
        else { this.house(g, house, scene); if (left) this.overgrow(g, house, smooth(left / 40)); if (house.side && scene.towns[house.town].numb === null) houseSign(g, house.x, this.ground(house.x, house.y), this.size(house.y), house.side); }
      }]);
    }
    (scene.wars || []).flat().forEach((town, i, all) => { if (all.indexOf(town) === i && scene.towns[town].alive) { const [x, y] = this.bannerPos(town); items.push([y, () => this.banner(g, x, y, town)]); } });
    scene.towns.forEach((town, n) => { if (town.depth || town.mine) items.push([this.minePos(n)[1], () => this.mine(g, n, town)]); });
    scene.towns.forEach((town, n) => {
      if (town.forge) { const [x, y] = this.forgePos(n); items.push([y, () => this.forge(g, x, y, town.forge === "lit" && town.alive > 0, town.age)]); }
      if (["Iron", "Renaissance", "Steampunk"].includes(town.age) && town.alive) this.walls(items, g, n, scene);
      for (const [x, y, s, k] of this.worksIn(town, n)) items.push([y, () => {
        const z = this.ground(x, y);
        if (k === 0) observatory(g, x, z, s, town.dome === "lit" && town.alive > 0);
        else if (k === 1) engine(g, x, z, s, town.engine === "lit" && town.alive > 0);
        else if (k === 2) sulfur(g, x, z, s, town.powder);
        else if (k === 6) holyPlace(g, x, z, s, { holy: town.holy, faith: town.alive ? town.faith : null }, n);
        else if (k === 7) market(g, x, z, s);
        else if (k === 8 && town.fort) fort(g, x, z, s, { stone: town.masons, guns: town.powder || town.age === "Steampunk", lit: town.alive > 0 }, this.side(n));
        else if (k === 8) fallenFort(g, x, z, s, town.ruin.stone, town.ruin.age, n);
        else if (k === 9) paddock(g, x, z, s, { seed: n, out: town.ridden });
        else well(g, x, z, s, town.engine === "lit" && town.alive > 0, town.heat / 10, k * 7 + n);
      }]);
      if (town.digs && n < 2) this.pits(items, g, n, town.digs);
    });
    for (const field of scene.torn || []) battleground((y, draw) => items.push([y, draw]), g, field, this);
    for (const grave of scene.graves) items.push([grave.y, () => this.grave(g, grave)]);
    if (land.stones) for (let i = 0; i < 7; i++) { // the singing stones only stand by Low Tansy
      const a = i / 7 * 6.283, x = this.stones[0] + Math.cos(a) * 34, y = this.stones[1] + Math.sin(a) * 19, z = this.ground(x, y), h = 17 + hash(i, 3) * 8;
      const up = scene.stoneUp && i === 5 ? 22 : 0;
      items.push([y, () => {
        if (up) oval(g, x, z, 12, 5, "rgba(110,255,208,.4)");
        oval(g, x, z + 1, 8, 3, "rgba(40,24,50,.35)");
        dab(g, x, z - up, x + hash(i, 5) * 3, z - h - up, 9, "#8E8298"); dab(g, x - 2.4, z - 1 - up, x - 2, z - h + 1 - up, 2.8, "#DDD2DE");
      }]);
    }
    for (const mark of scene.marks) items.push([mark.y + 1, () => this.mark(g, mark)]);
    for (const h of scene.houses) if (h.fallen === null && h.people && scene.nights?.some(n => n.night === "Open Door Night" && n.town === h.town)) items.push([h.y + .5, () => openDoor(g, h.x, this.ground(h.x, h.y), this.size(h.y))]);
    for (const n of scene.nights || []) if (n.night !== "Open Door Night") items.push([n.y - 4, () => bread(g, n.x, this.ground(n.x, n.y), this.size(n.y) * 1.1)]);
    for (const dig of scene.digs || []) items.push([dig.y - 8, () => pit(g, dig.x, this.ground(dig.x, dig.y), this.size(dig.y) * (this.wide ? 1 : .8), dig)]); // everyone stands in front of it
    items.sort((a, b) => a[0] - b[0]).forEach(k => k[1]());
  }

  // Where two villages meet to fight: at the river, or on the plains between the two on the west bank.
  battlefield(pair) {
    if (pair.includes(1)) { const y = this.towns[0][1] + (this.wide ? 88 : 30); return [this.river(y), y]; }
    const [a, b] = [this.towns[0], this.towns[2]]; return [mix(a[0], b[0], this.wide ? .8 : .5), mix(a[1], b[1], .5) + (this.wide ? 88 : 40)];
  }
  bannerPos(town) { const [x, y] = this.towns[town]; return [x + (town === 1 ? -22 : 22), y + 12]; }
  banner(g, x, y, town) { // up for as long as the village is at war
    const z = this.ground(x, y), s = this.size(y) * 1.3;
    oval(g, x, z + 1, 6 * s, 2.2 * s, "rgba(40,24,50,.35)"); dab(g, x, z, x, z - 52 * s, 2.6 * s, "#3A2430");
    poly(g, [[x, z - 52 * s], [x + 24 * s, z - 47 * s], [x + 15 * s, z - 40 * s], [x + 25 * s, z - 32 * s], [x, z - 30 * s]], ["#B8322E", "#2E4F8C", "#1F7A78"][town]);
    dab(g, x + 2 * s, z - 48 * s, x + 17 * s, z - 45 * s, 2.4 * s, "rgba(255,232,200,.4)"); disc(g, x, z - 53 * s, 2.2 * s, "#E8C878");
  }

  // What the villages feel about each other shows on the river: a bridge for trust, stakes for fear.
  // Where a mountain goes when you raise it between two villages: on the side that loses its rain.
  ridgePos([dry, other]) {
    const { W, depth: D, wide } = this, y = wide ? D * .2 : D * .36, pair = [dry, other].sort().join();
    if (pair === "0,2") return wide ? [W * .2, D * .16, .62] : [W * .27, D * .33, .7];
    return [this.river(y) + (east(dry) ? 1 : -1) * (wide ? 62 : 48), y, wide ? .9 : .7, pair === "1,2" ? 1 : 0];
  }
  ridge(g, [x0, y, s, back], dusk) {
    const x = x0 - back * 46, z = this.ground(x, y);
    oval(g, x + 6 * s, z + 3, 66 * s, 11 * s, "rgba(40,24,50,.3)");
    const peaks = [[-34, 62], [26, 74], [-6, 112]]; // the tallest is painted last, in front
    for (const [dx, h] of peaks) for (let i = 0; i < 46; i++) {
      const v = hash(i, h) ** .8, side = hash(i, h + 1) * 2 - 1, wide = (1 - v) * h * .5, px = x + (dx + side * wide) * s, pz = z - v * h * s, snow = v > .74, lit = side < .1;
      const c = snow ? lit ? [246, 240, 250] : [188, 180, 220] : lit ? [168, 118, 150] : [86, 62, 112];
      dab(g, px, pz - 6 * s, px + (lit ? -7 : 7) * s, pz + 7 * s, 9 * s, rgb(mixC(c.map(q => q + (hash(i, h + 2) - .5) * 26), [52, 34, 74], dusk * .5)));
    }
  }

  crossing(g, { met, trust, fear, washed }) {
    const y = this.towns[0][1] + (this.wide ? 34 : -44), x = this.river(y), z = this.ground(x, y);
    if (washed) { for (const d of [-30, 30]) { dab(g, x + d, z + 6, x + d * .96, z - 9, 3, "#4A3038"); dab(g, x + d * 1.1, z - 3, x + d * .8, z - 7, 4, "#7A5044"); } } // the flood took the way across
    else if (met && trust >= 10) {
      for (const d of [-20, -7, 7, 20]) dab(g, x + d, z + 9, x + d, z - 6, 3, "#4A3038");
      dab(g, x - 34, z - 3, x + 34, z - 3, 9, "#5E4040"); dab(g, x - 34, z - 6, x + 34, z - 6, 4.5, "#C89A72");
      for (let i = 0; i < 9; i++) dab(g, x - 32 + i * 8, z - 8, x - 33 + i * 8, z - 2, 1.2, "rgba(74,48,56,.7)");
      dab(g, x - 34, z - 17, x + 34, z - 17, 1.8, "#E0B98A"); for (const d of [-33, 0, 33]) dab(g, x + d, z - 5, x + d, z - 18, 2.2, "#7A5044");
    } else if (met) for (let i = -2; i < 3; i++) { oval(g, x + i * 10, z + (i % 2) * 3 + 1, 5, 2.6, "#4C4258"); oval(g, x + i * 10, z + (i % 2) * 3 - 1, 4.6, 2.2, "#B9AEBE"); }
    fear.forEach((f, town) => {
      if (f < 3) return;
      for (let i = 0; i < 3 + f; i++) {
        const v = y - 92 + i * 19, u = this.river(v) + (town ? 34 : -34), w = this.ground(u, v), lean = town ? -9 : 9;
        dab(g, u + lean, w + 2, u, w - 15, 3, "#3A2430"); dab(g, u, w + 2, u + lean, w - 17, 3.4, i % 2 ? "#4A2F38" : "#6A4640"); dab(g, u + lean, w - 17, u + lean * 1.3, w - 20, 1.6, "#E0C0A0");
      }
    });
  }

  crack(g, { x, y, fresh }) {
    if (fresh < .05) return;
    let px = x - 120, py = y - 34;
    for (let i = 0; i < 17; i++) {
      const u = px + 15, v = y - 34 + i * 4.4 + (hash(i, Math.round(x)) - .5) * 17;
      if (Math.abs(u - this.river(v)) > 18) dab(g, px, this.ground(px, py), u, this.ground(u, v), (5 - Math.abs(i - 8) * .45) * (.4 + fresh * .6), `rgba(44,20,44,${.25 + fresh * .65})`);
      px = u; py = v;
    }
  }

  tree(g, x, y, z, i, dry, dusk) {
    const green = dry > .6 ? ["#7A7550", "#8E8656", "#BBA766"] : this.land.leaves ? this.land.leaves : dry > .3 ? ["#4C6E54", "#637E54", "#A3AA68"] : ["#2F6656", "#3F7A58", i % 4 ? "#80AE72" : "#C9B45A"];
    const [low, mid, top, shine] = dusk > .5 ? ["#1E3444", "#2A4A54", "#3F6A6A", "#5A8478"] : [green[0], green[1], green[2], "rgba(238,232,170,.55)"];
    oval(g, x + 2, y + 1, z * .8, z * .24, "rgba(30,30,50,.28)");
    dab(g, x, y, x, y - z, 2.8, "#3A2A3E");
    dab(g, x - z * .42, y - z * 1.02, x + z * .46, y - z * 1.08, z * 1.15, low);
    dab(g, x - z * .34, y - z * 1.45, x + z * .3, y - z * 1.52, z * .95, mid);
    dab(g, x - z * .3, y - z * 1.86, x + z * .08, y - z * 1.94, z * .62, top);
    dab(g, x - z * .52, y - z * 1.5, x - z * .3, y - z * 1.68, z * .2, shine);
  }

  stump(g, x, y, z) { oval(g, x + 1, y + 1, z * .5, z * .18, "rgba(30,30,50,.25)"); dab(g, x, y, x, y - z * .3, z * .5, "#5A3A32"); oval(g, x, y - z * .42, z * .27, z * .13, "#E0B98A"); }

  // A clay furnace, with charcoal beside it. A cold one stays where it was, and grass grows on it.
  forge(g, x, y, lit, age) {
    const z = this.ground(x, y), s = this.size(y) * 1.15, iron = age === "Iron";
    oval(g, x + 3 * s, z + 2, 24 * s, 7 * s, "rgba(40,24,50,.35)");
    for (let i = 0; i < 10; i++) disc(g, x + (15 + hash(i, 81) * 14) * s, z - hash(i, 82) * 8 * s, 3.2 * s, i % 3 ? "#2A2030" : "#4A3A4A");
    poly(g, [[x - 14 * s, z + 2], [x - 8 * s, z - 27 * s], [x + 6 * s, z - 27 * s], [x + 12 * s, z + 2]], lit ? "#9A5A44" : "#6E5E62");
    for (let i = 0; i < 9; i++) dab(g, x + (hash(i, 83) - .55) * 18 * s, z - (3 + i * 2.6) * s, x + (hash(i, 83) - .2) * 18 * s, z - (4 + i * 2.6) * s, 3 * s, lit ? ["#B8704E", "#7E4238", "#D08A5E"][i % 3] : ["#83757A", "#564A54", "#948890"][i % 3]);
    oval(g, x - 1 * s, z - 27 * s, 7 * s, 2.4 * s, "#1C1228");
    if (lit) {
      disc(g, x - 1 * s, z - 6 * s, 15 * s, "rgba(255,140,60,.2)"); oval(g, x - 1 * s, z - 6 * s, 5 * s, 5.6 * s, "#F58A2C"); oval(g, x - 1 * s, z - 5 * s, 2.8 * s, 3.6 * s, "#FFF0B0");
      dab(g, x - 26 * s, z - 2 * s, x - 17 * s, z - 2 * s, 5 * s, "#4A3038"); dab(g, x - 27 * s, z - 6 * s, x - 16 * s, z - 6 * s, 3 * s, iron ? "#AEB6C8" : "#E0A04C");
      for (let i = 0; i < (iron ? 9 : 5); i++) disc(g, x + (4 + i * 5 + hash(i, 84) * 5) * s, z - (36 + i * 9) * s, (4 + i * 1.7) * s, iron ? `rgba(70,58,80,${.34 - i * .03})` : `rgba(226,214,214,${.3 - i * .05})`);
    } else for (let i = 0; i < 14; i++) dab(g, x + (hash(i, 85) - .5) * 34 * s, z + 3, x + (hash(i, 85) - .5) * 34 * s + 2, z - (4 + hash(i, 86) * 7) * s, 2.8 * s, ["#5E8A5A", "#7FA866", "#A9BC6E"][i % 3]);
  }

  // Sharpened logs around a village with iron, and cut stone in the ages after. There are gaps for the gates.
  walls(items, g, town, scene) {
    const homes = scene.houses.filter(h => h.fallen === null), [cx, cy] = this.towns[town], [rx, ry] = town === 2 ? [108, 62] : this.wide ? [165, 100] : [118, 92], { age, powder } = scene.towns[town], stone = age !== "Iron", built = this.worksIn(scene.towns[town], town);
    for (let i = 0; i < 110; i++) {
      const a = i / 110 * 6.283, x = cx + Math.cos(a) * rx, y = cy + 6 + Math.sin(a) * ry;
      if (i % 28 < 4 || x < 8 || x > this.W - 8 || y < 10 || Math.abs(x - this.river(y)) < 24 || (x > this.river(y)) !== east(town) || this.nearGraves(x, y, 0)) continue;
      if (homes.some(h => Math.abs(h.x - x) < 30 && y - h.y > -46 && y - h.y < 22)) continue; // the wall runs up to a house and goes on behind it
      if (built.some(([a, b, , k]) => Math.abs(a - x) < (k > 5 ? 50 : 34) && y - b > -30 && y - b < 26)) continue;
      if (stone) {
        items.push([y, () => {
          const z = this.ground(x, y), s = this.size(y);
          for (let j = 0; j < 3; j++) dab(g, x - 4 * s, z - (1 + j * 4.4) * s, x + 4 * s, z - (1.4 + j * 4.4) * s, 5 * s, ["#A898AC", "#8E809A", "#C4B6C2", "#9C8CA2"][(i + j * 3) % 4]);
          if (i % 2) dab(g, x - 1.6 * s, z - 15 * s, x + 1.6 * s, z - 15 * s, 4.4 * s, "#D2C4C6"); else dab(g, x - 4 * s, z - 12.6 * s, x + 4 * s, z - 12.6 * s, 1.4 * s, "#EADCD8");
          if (powder && i % 14 === 9) cannon(g, x, z + 5 * s, s * 1.1, x < cx ? -1 : 1);
          if (age === "Steampunk" && i % 14 === 9) { dab(g, x, z - 15 * s, x, z - 26 * s, 1.8 * s, "#4A3038"); lamp(g, x, z - 28 * s, 2.1 * s, .9); }
        }]);
        continue;
      }
      items.push([y, () => { const z = this.ground(x, y), s = this.size(y), h = (17 + hash(i, 88) * 4) * s; dab(g, x, z + 2, x, z - h, 5 * s, i % 3 ? "#6A4640" : "#7E5648"); dab(g, x - 1.4 * s, z, x - 1.4 * s, z - h, 1.5 * s, "#B98A6A"); dab(g, x, z - h, x, z - h - 5 * s, 2 * s, "#E0C0A0"); }]);
    }
  }

  // Where they dig for bronze: copper at the foot of the mountain, tin in the gravel by the river.
  pits(items, g, town, digs) {
    const m = this.mountain, [bx, by] = town ? [m[0] + (this.wide ? 96 : 52), m[1] + (this.wide ? 50 : 40)] : [0, this.towns[0][1] - (this.wide ? 24 : 84)];
    for (let i = 0; i < Math.min(digs, 7); i++) {
      const y = by + (town ? (i % 3) * 13 : -i * 15), x = town ? bx + (i - 2) * 15 + (i % 2) * 6 : this.river(y) - 30 - (i % 2) * 13;
      if (x > this.W - 10 || y < 8) continue;
      items.push([y, () => {
        const z = this.ground(x, y), s = this.size(y), ore = town ? ["#4FA08A", "#8FD0B4", "#6E4A44"] : ["#A9A4B4", "#DAD6E2", "#6E5648"];
        oval(g, x, z, 11 * s, 4.6 * s, "#7A5A4C"); oval(g, x, z + .8 * s, 8 * s, 3 * s, "#2C1C2C");
        for (let j = 0; j < 7; j++) dab(g, x + (hash(j, i + 91) - .2) * 20 * s, z + (2 + hash(j, i + 92) * 5) * s, x + (hash(j, i + 91) - .2) * 20 * s + 3, z + (1 + hash(j, i + 92) * 5) * s, 3 * s, ore[j % 3]);
      }]);
    }
  }

  // Trees that seed themselves in a village once nobody is there to clear them.
  saplings(scene) {
    const list = [];
    scene.towns.forEach(({ left, settled }, t) => {
      if (left === null || !settled) return;
      const [cx, cy] = this.towns[t];
      for (let i = 0; i < 34; i++) {
        const age = left - 8 - hash(i, 51 + t) * 55, a = i * 2.39996, d = (t === 2 ? 13 : 24) * Math.sqrt(i + 1), x = cx + Math.cos(a) * d * 1.15, y = cy + 40 + Math.sin(a) * d * .75;
        if (age <= 0 || x < 12 || x > this.W - 12 || y < 14 || y > this.depth || Math.abs(x - this.river(y)) < 34 || this.nearGraves(x, y, 14)) continue;
        if (Math.hypot(x - this.stones[0], (y - this.stones[1]) * 1.4) < 62 || scene.houses.some(h => Math.abs(h.x - x) < 24 && y > h.y - 8 && y - h.y < 34)) continue;
        list.push([x, y, (.25 + .75 * smooth(age / 30)) * (.85 + hash(i, 14) * .6), i]);
      }
    });
    return list;
  }

  // Holes in the roof first, then vines up the walls.
  overgrow(g, { x, y, n, town }, u) {
    const z = this.ground(x, y), s = this.size(y);
    for (let i = 0; i < Math.round(5 * u); i++) { const a = x + (hash(i, n + 31) - .5) * 26 * s, b = z - (29 + hash(i, n + 32) * 7) * s; dab(g, a, b, a + 4 * s, b - 1.5 * s, 4 * s, "#2C2032"); }
    for (let i = 0; i < Math.round(26 * u); i++) {
      const a = x + (hash(i, n + 33) - .5) * 42 * s, b = z - hash(i, n + 34) ** 1.6 * (town ? 32 : 36) * s * u;
      dab(g, a, b + 3 * s, a + 2 * s, b - 3 * s, 3.8 * s, ["#4E7A54", "#6B975E", "#8DAF68"][i % 3]);
    }
  }

  // Ninefold follows its goats instead of sowing a field. A good year brings more of them.
  herd(items, g, { harvest, alive, horses, ridden }) {
    if (!alive) return;
    const [cx, cy] = this.fields[2];
    if (horses) for (let i = 0; i < (ridden ? 1 : 4); i++) { const x = cx + (i - 1.5) * (this.wide ? 34 : 26) + hash(i, 74) * 10, y = cy + (i % 2 ? 17 : -15); items.push([y, () => horse(g, x, this.ground(x, y), this.size(y) * .92, i % 2 ? 1 : -1, { seed: i + 3, low: i % 3 > 0 })]); }
    for (let i = 0; i < (harvest === "good" ? 12 : 6); i++) {
      const x = cx + (hash(i, 71) - .5) * (this.wide ? 120 : 90), y = cy + (hash(i, 72) - .5) * 44, z = this.ground(x, y), s = this.size(y), d = hash(i, 73) > .5 ? 1 : -1, coat = ["#EFE6DC", "#C9A27C", "#6A5048"][i % 3];
      items.push([y, () => {
        oval(g, x, z + 1, 8 * s, 2.4 * s, "rgba(40,24,50,.3)");
        for (const l of [-4, -2, 3, 5]) dab(g, x + l * s, z - 4 * s, x + l * s, z, 1.4 * s, "#3A2A3E");
        dab(g, x - 4 * s, z - 6 * s, x + 4 * s, z - 6 * s, 5.5 * s, coat); dab(g, x + d * 6 * s, z - 8 * s, x + d * 8.5 * s, z - 7 * s, 3.4 * s, coat);
        dab(g, x + d * 6 * s, z - 10 * s, x + d * 4 * s, z - 12.5 * s, 1.2 * s, "#4A3A44");
      }]);
    }
  }

  // What a village does differently now, because of something that happened to it.
  habit(items, g, town, scene) {
    const { habit } = scene.towns[town];
    if (/well/.test(habit)) {
      const [x, y] = this.greenPos(town, 1), z = this.ground(x, y), s = this.size(y);
      items.push([y, () => {
        oval(g, x + 2, z + 2, 17 * s, 6 * s, "rgba(40,24,50,.35)");
        dab(g, x - 9 * s, z - 5 * s, x - 9 * s, z - 27 * s, 2.6 * s, "#5A3A32"); dab(g, x + 9 * s, z - 5 * s, x + 9 * s, z - 27 * s, 2.6 * s, "#5A3A32");
        for (let i = 0; i < 7; i++) dab(g, x + (-10 + i * 3.4) * s, z - 2 * s, x + (-10 + i * 3.4) * s, z - 6 * s, 4 * s, ["#A898AC", "#8E809A", "#C4B6C2"][i % 3]);
        oval(g, x, z - 9 * s, 10 * s, 3 * s, "#2A3A58"); dab(g, x, z - 25 * s, x, z - 13 * s, 1.1 * s, "#E0C088"); dab(g, x, z - 13 * s, x, z - 11 * s, 4 * s, "#8A5A44");
        poly(g, [[x - 15 * s, z - 25 * s], [x, z - 37 * s], [x + 15 * s, z - 25 * s]], "#A85A48"); dab(g, x - 14 * s, z - 26 * s, x, z - 37 * s, 2 * s, "#E09A7E");
      }]);
      return;
    }
    for (const h of scene.houses) {
      if (h.town !== town || h.fallen !== null || !h.people) continue;
      const x = h.x + 34 * this.size(h.y) * (town === 2 ? .72 : 1), y = h.y + 7, z = this.ground(x, y), s = this.size(y);
      items.push([y, () => {
        if (/outdoors/.test(habit)) for (let i = 0; i < Math.min(h.people, 3); i++) { // beds in the open, away from the roof
          const a = x + (i - .6) * 4 * s, b = z + (i - 1) * 7 * s;
          oval(g, a, b + 2 * s, 11 * s, 3 * s, "rgba(40,24,50,.3)"); dab(g, a - 8 * s, b, a + 8 * s, b, 4.6 * s, "#EADBC2"); dab(g, a - 2 * s, b - .6 * s, a + 8 * s, b - .6 * s, 4.4 * s, CLOTHES[(h.n + i * 3) % 8]); dab(g, a - 7.5 * s, b - 1.4 * s, a - 6 * s, b - 1.4 * s, 3 * s, "#FFF6E6");
        }
        else if (/store/.test(habit)) { // a little barn on legs, with sacks under it
          oval(g, x, z + 1, 12 * s, 3.6 * s, "rgba(40,24,50,.35)");
          for (const d of [-7, 7]) dab(g, x + d * s, z, x + d * s, z - 8 * s, 2.2 * s, "#4A3038");
          for (let i = 0; i < 3; i++) dab(g, x - 7 * s, z - (9 + i * 3.4) * s, x + 7 * s, z - (9 + i * 3.4) * s, 3.8 * s, i % 2 ? "#C98F5E" : "#B87C50");
          poly(g, [[x - 12 * s, z - 17 * s], [x, z - 27 * s], [x + 12 * s, z - 17 * s]], "#7E3548"); dab(g, x - 11 * s, z - 17.5 * s, x, z - 27 * s, 1.8 * s, "#E09A7E");
          oval(g, x - 2 * s, z - 2 * s, 3.4 * s, 3.4 * s, "#D2AC72"); oval(g, x + 3 * s, z - 2 * s, 3 * s, 3 * s, "#B08A54");
        }
        else if (/their own/.test(habit)) { // a fence, and a gate that's shut
          const w = 27 * s * (town === 2 ? .8 : 1), v = this.ground(h.x, h.y + 15);
          for (let i = 0; i <= 8; i++) dab(g, h.x - w + i * w / 4, v + 2 * s, h.x - w + i * w / 4, v - 7 * s, 2.4 * s, "#5A3A32");
          for (const u of [-2, -5.5]) dab(g, h.x - w, v + u * s, h.x + w, v + u * s, 1.7 * s, "#A87850");
        }
      }]);
    }
  }

  // A hole in the mountain, with more spoil under it the deeper it goes. It stays when they leave.
  mine(g, town, { mine, depth = 0, caved }) {
    const [x, y] = this.minePos(town), z = this.ground(x, y), s = .8 + Math.min(depth, 10) * .05;
    for (let i = 0; i < 6 + depth * 4; i++) { const a = hash(i, town + 61), d = hash(i, town + 62) ** .7 * (10 + depth * 2.6); dab(g, x + (a - .5) * (16 + d * 1.6), z + 3 + d * .8, x + (a - .5) * (16 + d * 1.6) + 4, z + 4 + d * .8, 4.4, ["#5A4A66", "#76658A", "#8E8298", "#C9CEE4"][i % 4]); }
    poly(g, [[x - 11 * s, z + 3], [x - 9 * s, z - 14 * s], [x, z - 20 * s], [x + 9 * s, z - 14 * s], [x + 11 * s, z + 3]], "#1C1228");
    for (const [a, b, c, d] of [[-11, 3, -9, -15], [11, 3, 9, -15], [-12, -15, 12, -16]]) dab(g, x + a * s, z + b * s, x + c * s, z + d * s, 3.2 * s, mine ? "#A87850" : "#5E4A50");
    if (caved) for (let i = 0; i < 12; i++) dab(g, x + (hash(i, 63) - .5) * 20 * s, z - hash(i, 64) * 13 * s, x + (hash(i, 63) - .5) * 20 * s + 4, z + 2 - hash(i, 64) * 13 * s, 6 * s, ["#76658A", "#5A4A66", "#A092AE"][i % 3]);
    else if (mine) { lamp(g, x - 14 * s, z - 11 * s, 2); dab(g, x + 13 * s, z + 5, x + 22 * s, z + 5, 7 * s, "#7A5044"); for (let i = 0; i < 3; i++) disc(g, x + (15 + i * 3) * s, z, 2.2 * s, "#E4E8F6"); disc(g, x + 14 * s, z + 9, 2 * s, "#3A2A3E"); disc(g, x + 21 * s, z + 9, 2 * s, "#3A2A3E"); }
  }

  field(g, town, { harvest, alive, left, soil }) {
    if (left !== null) harvest = "bad"; // nobody sows it
    if (left > 30) return;
    const [cx, cy] = this.fields[town], rows = clamp(3 + Math.ceil(alive / 5), 3, 7), wide = this.wide ? 82 : 58;
    for (let r = 0; r < rows; r++) {
      const y = cy - rows * 5 + r * 11;
      for (let i = 0; i < 15; i++) {
        const x = cx - wide + i * wide / 7 + r * 5;
        if (Math.abs(x - this.river(y)) < 34 || x < 12 || x > this.W - 12) continue;
        const z = this.ground(x, y);
        if (left !== null && hash(i + 40, r + town) < left / 30) { dab(g, x, z + 2, x + 3, z - 6, 3.4, ["#7FA866", "#A9BC6E", "#5E8A5A"][(i + r) % 3]); continue; } // weeds, then grass
        dab(g, x - 6, z + 2, x + 7, z, soil ? 6 : 5, soil ? r % 2 ? "#4E3636" : "#5E4240" : r % 2 ? "#8A6450" : "#9C7456"); // a flood leaves dark, rich soil
        if (soil) dab(g, x + 2, z + 1, x + 4, z - 5, 2.6, "#8DBB62");
        if (harvest === "good") for (let j = 0; j < 2; j++) dab(g, x - 4 + j * 6, z + 1, x + j * 6 + hash(i, j) * 3, z - 5 - hash(i + r, j) * 5, 4.2, ["#E9BC54", "#F4D582", "#A9A84C"][(i + j) % 3]);
        else if (hash(i, r) > .55) dab(g, x, z, x + 2, z - 5, 1.8, "#C2A46A");
      }
    }
  }

  house(g, house, scene) {
    const { x, y, n, people, town } = house, z = this.ground(x, y), s = this.size(y), dusk = scene.dusk || 0, empty = !people;
    if (house.style && house.style !== "Stone") {
      const color = c => { const own = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), grey = empty ? mixC(own, [104, 92, 108], .62) : own; return rgb(mixC(grey, [52, 34, 74], dusk * .5)); };
      oval(g, x + 4 * s, z + 2, 32 * s, 8 * s, "rgba(40,24,50,.28)");
      home(g, x, z, s, { town, n, age: house.style, empty, dusk, color, running: scene.towns[town].age === "Steampunk" });
      return;
    }
    const dim = c => dusk ? rgb(mixC([1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), [52, 34, 74], dusk * .5)) : c;
    oval(g, x + 4 * s, z + 2, 30 * s, 8 * s, "rgba(40,24,50,.28)");
    if (town === 0) { // Low Tansy: timber on stilts
      for (const d of [-17, -6, 6, 17]) dab(g, x + d * s, z + 3 * s, x + d * s, z - 9 * s, 3 * s, dim("#4A3038"));
      dab(g, x - 21 * s, z - 9 * s, x + 21 * s, z - 9 * s, 4.5 * s, dim("#7A5044"));
      const wall = empty ? ["#8E7C78", "#665660"] : [["#D9AE84", "#A87860"], ["#E0BC90", "#AE8468"], ["#CFA07C", "#9C6E5C"]][n % 3];
      for (let j = 0; j < 4; j++) dab(g, x - 14 * s, z - (13 + j * 4.4) * s, x + 13 * s, z - (13.5 + j * 4.4) * s, 5 * s, dim(j % 2 ? wall[0] : wall[1]));
      dab(g, x + 13 * s, z - 12 * s, x + 13 * s, z - 27 * s, 5 * s, dim("#6A4650"));
      const roof = empty ? ["#75616A", "#564650"] : [["#B4485A", "#7E3548"], ["#C4603E", "#8E3E3A"], ["#B8803E", "#7E5236"]][(n * 7) % 3];
      poly(g, [[x - 25 * s, z - 27 * s], [x - 3 * s, z - 49 * s], [x + 6 * s, z - 27 * s]], dim(roof[0]));
      poly(g, [[x - 3 * s, z - 49 * s], [x + 25 * s, z - 28 * s], [x + 5 * s, z - 27 * s]], dim(roof[1]));
      for (let i = 0; i < 6; i++) dab(g, x + (-22 + i * 4) * s, z - 28.5 * s, x + (-15 + i * 2.7) * s, z - (34 + i * 2) * s, 2.2 * s, i % 2 ? "rgba(255,214,170,.35)" : "rgba(60,20,40,.22)");
      dab(g, x - 25 * s, z - 27 * s, x - 3 * s, z - 49 * s, 2.4 * s, dim(empty ? "#94808A" : "#E09A7E"));
      dab(g, x + 4 * s, z - 11 * s, x + 4 * s, z - 20 * s, 6 * s, dim("#4A2C34"));
    } else if (town === 2) { // Ninefold: hide tents that can be gone by morning
      const [light, dark, band] = empty ? ["#8E7C78", "#665660", "#75616A"] : [["#E6C99A", "#B98E66", "#B8506A"], ["#DDB98C", "#AA7C5C", "#3F8A9A"], ["#EBD7B4", "#BE9A74", "#D8963F"]][n % 3];
      for (const d of [-4, 0, 5]) dab(g, x + d * .4 * s, z - 34 * s, x - d * s, z - 44 * s, 1.8 * s, dim("#4A3038"));
      poly(g, [[x - 19 * s, z + 2 * s], [x, z - 38 * s], [x + 5 * s, z + 4 * s]], dim(light)); poly(g, [[x + 5 * s, z + 4 * s], [x, z - 38 * s], [x + 19 * s, z]], dim(dark));
      for (const u of [.3, .55]) dab(g, x - 19 * (1 - u) * s, z + 2 * s - 40 * u * s, x + 19 * (1 - u) * s, z - 38 * u * s, 2.8 * s, dim(band));
      dab(g, x - 19 * s, z + 2 * s, x, z - 38 * s, 2 * s, dim(empty ? "#94808A" : "#FFF0CC")); poly(g, [[x - 11 * s, z + 3 * s], [x - 4 * s, z - 15 * s], [x + 1 * s, z + 4 * s]], dim("#3A2430"));
      if (!empty) lamp(g, x - 5 * s, z - 3 * s, 2.2 * s, .7 + dusk * .3);
      return;
    } else { // Cutter's Rest: cut stone under slate
      for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) dab(g, x + (-16 + i * 9 + (j % 2) * 2) * s, z - (2 + j * 5) * s, x + (-10 + i * 9 + (j % 2) * 2) * s, z - (2.4 + j * 5) * s, 5.2 * s, dim(empty ? ["#77707E", "#676070"][(i + j) % 2] : ["#A898AC", "#BBAAB4", "#8E809A"][(i * 2 + j) % 3]));
      dab(g, x + 18 * s, z, x + 18 * s, z - 21 * s, 5 * s, dim("#62526E"));
      poly(g, [[x - 24 * s, z - 24 * s], [x - 14 * s, z - 38 * s], [x + 14 * s, z - 38 * s], [x + 25 * s, z - 24 * s]], dim(empty ? "#554F60" : "#4C5C7C"));
      poly(g, [[x + 4 * s, z - 24 * s], [x + 3 * s, z - 38 * s], [x + 14 * s, z - 38 * s], [x + 25 * s, z - 24 * s]], dim("#38425E"));
      dab(g, x - 23 * s, z - 25 * s, x - 14 * s, z - 38 * s, 2.4 * s, dim("#8EA0BC"));
      dab(g, x + 4 * s, z - 1 * s, x + 4 * s, z - 9 * s, 8 * s, dim("#33263E"));
    }
    const [wx, wy] = [x - 7 * s, z - (town ? 13 : 19) * s];
    if (empty) dab(g, wx - 2, wy, wx + 2, wy, 5 * s, "#3A2E3E");
    else { lamp(g, wx, wy, 3 * s, .8 + dusk * .2); dab(g, wx, wy + 2 * s, wx, wy - 2 * s, 4.4 * s, "#FFE39A"); dab(g, wx - 3 * s, wy, wx + 3 * s, wy, .9 * s, "#A8683E"); }
  }

  // The engines running, the wells steaming, and the airship tied up over the roofs.
  machines(g, scene, t, still) {
    scene.towns.forEach((town, n) => {
      if (town.engine !== "lit" || !town.alive) { if (town.heat) for (const [x, y, s, k] of this.worksIn(town, n)) if (k > 2 && k < 6) smoke(g, x, this.ground(x, y) - 2 * s, s * .8, t, k, 4, "246,232,226", town.heat / 10); return; }
      const all = this.worksIn(town, n);
      for (const [x, y, s, k] of all) { const z = this.ground(x, y); if (k === 1) running(g, x, z, s, t, n); else if (k > 2 && k < 6) smoke(g, x, z - 2 * s, s, t * 1.2, k, 6, "250,238,232", .5 + town.heat / 20); }
      if (town.away) return; // it's gone to war
      const [cx, cy] = this.towns[n], s = this.wide ? 1.45 : 1.1, a = t * .07 + n * 2, way = still || Math.cos(a) > 0 ? 1 : -1, x = clamp(cx + (still ? 0 : Math.sin(a) * 70), 60 * s, this.W - 60 * s); // slowly there and back, over the roofs
      oval(g, x, this.ground(x, cy - 18), 34 * s, 7 * s, "rgba(40,24,50,.16)");
      airship(g, x, this.TOP * (n === 2 ? .62 : .84), s, way, still ? 0 : t);
    });
    for (const m of scene.striders || []) { const a = still ? .6 : t * 1.1, x = m.x + m.way * Math.sin(a * .5) * 7; strider(g, x, this.ground(x, m.y), this.size(m.y) * 1.1, m.way, still ? .6 : a); }
  }

  rubble(g, { x, y, n, town, fallen }) {
    const z = this.ground(x, y), s = this.size(y), grown = smooth(fallen / 45);
    oval(g, x, z + 1, 30 * s, 10 * s, `rgba(70,40,60,${.45 - grown * .25})`);
    for (let i = 0; i < 20; i++) {
      const u = (hash(i, n + 3) - .5) * 48 * s, up = hash(i, n + 5) * 13 * s * (1 - Math.abs(u) / 34 / s) * (1 - grown * .4), a = (hash(i, n + 7) - .5) * 1.9, len = (4 + hash(i, n + 9) * 8) * s;
      dab(g, x + u - Math.cos(a) * len, z - up - Math.sin(a) * len * .6, x + u + Math.cos(a) * len, z - up + Math.sin(a) * len * .6, 3.6 * s, rgb(mixC([[[122, 76, 66], [168, 74, 80], [84, 54, 62]], [[142, 128, 150], [98, 86, 112]], [[214, 184, 140], [90, 60, 58]]][town][i % (town ? 2 : 3)], [104, 110, 92], grown * .7)));
    }
    for (let i = 0; i < 24 * grown; i++) {
      const u = (hash(i, n + 11) - .5) * 52 * s, v = hash(i, n + 12) * 10 * s;
      dab(g, x + u, z + 4 - v, x + u + 2, z - 3 - v, 3.4 * s, ["#5E8A5A", "#7FA866", "#A9BC6E"][i % 3]);
      if (i % 5 === 0) disc(g, x + u, z - 5 - v, 1.9 * s, ["#F2B8C8", "#F6E3A0", "#FFFFFF"][i % 3]);
    }
  }

  grave(g, { x, y, age, how }) {
    const z = this.ground(x, y), old = smooth(age / 60), h = 9 - old * 2.5;
    dab(g, x + 1.4, z + 1, x + 1.4, z - h + 1, 5, "#5C5068");
    dab(g, x, z, x + (hash(x, y) - .5) * 2.4 * old, z - h, 4.6, rgb(mixC([206, 194, 212], [138, 142, 134], old)));
    if (age < 12) { disc(g, x - 3, z + 2, 1.7, "#F6E3A0"); disc(g, x + 2, z + 3, 1.7, how === "starved" ? "#F2B8C8" : "#E9F0F4"); }
  }

  // Small things left in the world where something happened. Tapping one opens its story.
  mark(g, { x, y, kind }) {
    const z = this.ground(x, y), s = this.size(y);
    if (kind === "bowl") { oval(g, x, z + 1, 9 * s, 3.4 * s, "rgba(40,24,50,.35)"); poly(g, [[x - 7 * s, z - 5 * s], [x + 7 * s, z - 5 * s], [x + 4 * s, z], [x - 4 * s, z]], "#8A5A44"); oval(g, x, z - 5 * s, 7 * s, 2.4 * s, "#3A2430"); dab(g, x - 7 * s, z - 5.5 * s, x - 1 * s, z - 3.6 * s, 1.2, "#D8A47C"); }
    if (kind === "flowers") for (let i = 0; i < 15; i++) { const a = hash(i, 5) * 6.28, r = Math.sqrt(hash(i, 6)) * 20, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r * .4; dab(g, u, v, u, v - 6, 1.5, "#5F8F62"); disc(g, u, v - 7, 2.3, ["#F6B9CE", "#FFF1BE", "#A9D9E9"][i % 3]); }
    if (kind === "post") { dab(g, x, z, x, z - 20 * s, 3.4 * s, "#5A3A32"); dab(g, x - 6 * s, z - 15 * s, x + 6 * s, z - 16 * s, 3 * s, "#7A5044"); for (let i = 0; i < 3; i++) dab(g, x + (-5 + i * 5) * s, z - 14 * s, x + (-6 + i * 5) * s, z - 7 * s, 2.4 * s, CLOTHES[i * 2]); }
    if (kind === "spears") for (let i = 0; i < 6; i++) { const u = x - 26 + i * 10 + hash(i, 7) * 5, v = this.ground(u, y) + (hash(i, 8) - .5) * 14, lean = (hash(i, 9) - .5) * 20, tall = (i % 3 === 1 ? 11 : 22) * s; dab(g, u, v, u + lean, v - tall, 2 * s, "#5A3A32"); if (i % 3 !== 1) dab(g, u + lean, v - tall, u + lean * 1.25, v - tall - 5 * s, 2.6 * s, "#D8DCE8"); }
    if (kind === "burnt") for (let i = 0; i < 12; i++) dab(g, x + (hash(i, 3) - .5) * 34, z + (hash(i, 4) - .5) * 9, x + (hash(i, 3) - .5) * 34 + 5, z + (hash(i, 4) - .5) * 9 - hash(i, 5) * 9, 3.4, i % 3 ? "#3A2434" : "#7A4438");
  }

  // --- people ---
  // step is how far through a stride they are, gait is 0 standing still to 1 walking, hop is for dancing.
  person(g, x, z, s, look, { step = 0, gait = 0, hop = 0, shot = 0 } = {}) {
    const { cloth, age = 30, hungry, kind, sick, hears, spear, shield, kneel, holds, rides, prophet, side } = look;
    if (rides) { const way = look.way || Math.sign(spear) || 1; horse(g, x, z, s, way, { step: step * .8, gait, seed: look.seed }); z -= (SADDLE + Math.abs(Math.sin(step * .8)) * 1.2 * gait) * s; x -= way * s; gait = 0; }
    const k = s * (.5 + .5 * Math.min(age, 16) / 16), swing = Math.cos(step) * gait, bob = (kneel ? -4.6 : swing * swing * .5 + hop) * k, leg = Math.sin(step) * STRIDE * gait * k, bend = kneel ? kneel * 3 * k : hungry || sick || age > 62 ? 2.6 * k : .4 * k;
    if (hears) for (const u of [1, 1.7]) { g.strokeStyle = `rgba(150,240,208,${.85 / u})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, z + 1, 8 * u * k, 3 * u * k, 0, 0, 7); g.stroke(); } // you answer them
    if (!rides) oval(g, x, z + 1, 6 * k, 2 * k, "rgba(30,16,40,.35)");
    if (rides) { const way = look.way || Math.sign(spear) || 1; dab(g, x, z - 6.4 * k, x + way * 2.4 * k, z - 2 * k, 2.8 * k, "#33283E"); dab(g, x + way * 2.4 * k, z - 2 * k, x + way * 1.4 * k, z + 1.6 * k, 2.3 * k, "#33283E"); }
    else if (kneel) dab(g, x + kneel * 2 * k, z - 1.4 * k, x - kneel * 4.6 * k, z - .8 * k, 3 * k, "#33283E");
    else { dab(g, x, z - 7 * k - bob, x - leg, z - (Math.max(0, -swing) * 1.3 + hop * .6) * k, 2.5 * k, "#33283E"); dab(g, x, z - 7 * k - bob, x + leg, z - (Math.max(0, swing) * 1.3 + hop * .6) * k, 2.5 * k, "#33283E"); }
    dab(g, x, z - 7 * k - bob, x + bend, z - 14.5 * k - bob, 5.6 * k, cloth);
    dab(g, x - 1.7 * k, z - 7 * k - bob, x - 1.7 * k + bend, z - 14 * k - bob, 1.4 * k, "rgba(255,236,206,.45)");
    disc(g, x + bend * 1.3, z - 19 * k - bob, 3.1 * k, sick ? "#C3D0A0" : "#E8B894");
    if (side && !sick) badge(g, x + bend * .7, z - 11.5 * k - bob, k, side);
    if (sick) { dab(g, x + bend * .1, z - 6 * k - bob, x + bend, z - 14 * k - bob, 7.4 * k, "#D9D3DE"); dab(g, x - 2 * k, z - 9 * k - bob, x + 3 * k, z - 8 * k - bob, 1.4 * k, "#A897B4"); } // wrapped in a blanket
    dab(g, x + bend * 1.3 - 2 * k, z - 21.2 * k - bob, x + bend * 1.3 + 1.6 * k, z - 21.6 * k - bob, 2.4 * k, age > 58 ? "#D9D3DE" : ["#3A2430", "#6A4030", "#8A5A34", "#2A2230"][kind % 4]);
    const guns = shield === "Gunpowder" || shield === "Steampunk";
    if (spear && shield === "Steampunk") { dab(g, x + bend * 1.3 - 3 * k, z - 21.4 * k - bob, x + bend * 1.3 + 3 * k, z - 21.4 * k - bob, 3 * k, "#C8783E"); disc(g, x + bend * 1.3 + spear * 1.6 * k, z - 19.2 * k - bob, 1.3 * k, "#FFE39A"); } // a brass cap, and goggles
    if (spear && guns) musket(g, x + spear * 3 * k, z - 12 * k - bob, k, spear, shot);
    else if (spear) { dab(g, x - spear * 5 * k, z - 8 * k - bob, x + spear * 15 * k, z - 17 * k - bob, 1.5 * k, "#5A3A32"); dab(g, x + spear * 15 * k, z - 17 * k - bob, x + spear * 19 * k, z - 18.8 * k - bob, 2.4 * k, "#E4E8F2"); }
    if (spear && !guns && shield && shield !== "Stone") { const u = x + spear * 5 * k, v = z - 10.5 * k - bob; disc(g, u, v, 4.6 * k, shield !== "Bronze" ? "#566078" : "#9A5A2C"); disc(g, u - .6 * k, v - .6 * k, 3.4 * k, shield !== "Bronze" ? "#AEB6C8" : "#E0A04C"); disc(g, u, v, 1.2 * k, "#FFF0CC"); }
    if (kneel) dab(g, x + bend * .8, z - 12.4 * k - bob, x + bend + kneel * 5 * k, z - 13.6 * k - bob, 1.8 * k, "#E8B894"); // hands out
    if (prophet && !holds && !spear && !kneel && age >= 16) staff(g, x, z, k, look.seed % 2 ? 1 : -1);
    if (holds) ({ bucket, torch, shovel, sack })[holds](g, x, z - 9 * k, k, look.way);
    if (age > 62 && !kneel) dab(g, x + 6 * k, z, x + 5 * k, z - 11 * k, 1.3 * k, "#5A3A32");
  }

  // Where a villager is standing at this moment. Only for show: the log doesn't record footsteps.
  whereIs(p, t) {
    const a = hash(p.seed, 1) * 6.28, pace = .1 + hash(p.seed, 2) * .16, home = p.house;
    const u = Math.sin(t * pace + a), v = Math.sin(t * pace * .7 + a * 2);
    let x = home.x + (p.spot - 1.5) * 15 + u * 20, y = home.y + 13 + (p.spot % 2) * 8 + v * 5;
    const away = this.river(y) - x;
    if (Math.abs(away) < 26) x = this.river(y) - Math.sign(away || 1) * 26;
    // The stride follows the ground they cover, so a planted foot stays put, and they stand still at each end.
    const size = this.size(home.y) * 1.05 * (.5 + .5 * Math.min(p.age ?? 30, 16) / 16), step = (x - home.x) * Math.PI / (2 * STRIDE * size);
    return { x, y, z: this.ground(x, y), step, gait: smooth(clamp(Math.abs(Math.cos(t * pace + a)) * 2.5, 0, 1)), s: this.size(y) * 1.05 };
  }

  // In a battle, both lines keep stepping in and falling back.
  charge(p, t) {
    const { at } = p, a = t * 1.5 + hash(p.seed, 3) * 2, off = at.charge * (3 + 6 * Math.sin(a)), x = at.x + off;
    return { ...at, x, z: this.ground(x, at.y), step: off * Math.PI / (2 * STRIDE * at.s), gait: smooth(clamp(Math.abs(Math.cos(a)) * 2.5, 0, 1)), shot: shotAt(p.seed, t) };
  }

  // --- the moving part, drawn every frame ---
  live(scene, t, fx = {}) {
    const g = this.g, { W, H } = this, cam = this.cam;
    const quake = fx.quake ? [Math.sin(t * 61) * 6 * fx.quake, Math.cos(t * 47) * 3 * fx.quake] : [0, 0];
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    const put = (image, bc = cam) => { // each painting stays where it was painted, whatever the camera does
      const q = this.Q, k = cam.z / bc.z, w = this.canvas.width, h = this.canvas.height;
      const x = ((bc.x - cam.x) * cam.z + W / 2 + quake[0]) * q - w * k / 2, y = ((bc.y - cam.y) * cam.z + H / 2 + quake[1]) * q - h * k / 2;
      g.drawImage(image, x, y, w * k, h * k);
    };
    if (quake[0] || fx.moving) { g.fillStyle = "#3a3048"; g.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    if (fx.fade < 1 || fx.moving) { put(this.old, this.oldCam); g.globalAlpha = smooth(clamp(fx.fade, 0, 1)); }
    put(this.base, this.baseCam); g.globalAlpha = 1;
    this.look(g, cam, ...quake);

    for (let i = 0; i < 26; i++) { // light on the river
      const y = (hash(i, 41) * this.depth + t * 14) % this.depth, x = this.river(y) + (hash(i, 42) - .5) * 18 * this.land.river, z = this.ground(x, y);
      dab(g, x, z, x + 1, z + 6, 2, `rgba(214,240,236,${.5 * Math.sin((t * .5 + hash(i, 43)) % 1 * 3.14)})`);
    }
    const dusk = scene.dusk || 0, slow = fx.still ? 1 : t;
    pulses(this, g, scene, slow);
    flowingOut(this, g, scene, slow);
    for (const house of scene.houses) {
      if (!house.people || house.fallen !== null) continue;
      const z = this.ground(house.x, house.y), s = this.size(house.y);
      for (let i = 0; i < 4; i++) { const u = (t * .11 + i / 4 + hash(house.n, 4)) % 1; disc(g, house.x + 10 * s + u * 20, z - (40 + u * 40) * s, 2.4 + u * 7, `rgba(246,234,232,${.3 * (1 - u) * (1 - dusk * .6)})`); }
      if (dusk) disc(g, house.x - 7 * s, z - 16 * s, (30 + Math.sin(t * 3 + house.n) * 2) * s, `rgba(255,190,90,${.13 * dusk})`);
    }
    this.machines(g, scene, t, fx.still);
    scene.towns.forEach((town, n) => { if (town.ships && town.alive) { const [x, y] = this.shipPos(n); ship(g, x, this.ground(x, y), this.size(y) * (this.wide ? 1.05 : .9), east(n) ? -1 : 1, fx.still ? 0 : t, false); } });
    scene.towns.forEach((town, n) => {
      if (town.numb === null) for (const { side, x, y, s, tall } of this.sidesIn(town, n)) (side === "Listener" ? spireLight : towerLight)(g, x, this.ground(x, y), s, tall, slow);
      if (town.asking && town.alive) { const [x, y] = this.greenPos(n, 0); asking(g, x, this.ground(x, y), this.size(y) * (this.wide ? 1.1 : .8), slow); }
    });
    if (scene.clash) { // an airship catching an army, out in the hills
      const { from, to } = this.road(scene.clash.town), x = clamp(mix(from[0], to[0], .1), 70, W - 70), y = this.depth * .1, z = this.ground(x, y), s = this.wide ? 1.1 : .9, now = fx.still ? 1.3 : t;
      clash(g, x, z, s * 2.3, .5, now); airship(g, x + 14 * s, Math.max(46 * s, z - 96 * s), s * .95, x < W / 2 ? -1 : 1, fx.still ? 0 : t);
    }
    this.targets = [];
    const crowd = scene.people.map(p => ({ p, at: p.at?.charge && !fx.still ? this.charge(p, t) : p.at || this.whereIs(p, t) }));
    for (const v of scene.visitors || []) for (const one of onTheRoad(this, v, t, fx.since ?? 9, fx.still)) crowd.push({ ...one, v });
    crowd.sort((a, b) => a.at.y - b.at.y);
    for (const { p, at, v, draw } of crowd) {
      if (v) { draw(g); this.targets.push({ type: "visitor", says: v.says, x: at.x, y: at.z - 10 * at.s, r: 13 }); continue; }
      this.person(g, at.x, at.z, at.s, p, fx.still ? {} : at);
      if (p.name === scene.chosen) { g.strokeStyle = "#FFD27A"; g.lineWidth = 2; g.beginPath(); g.ellipse(at.x, at.z + 1, 11, 4.5, 0, 0, 7); g.stroke(); }
      this.targets.push({ type: "person", name: p.name, x: at.x, y: at.z - 10 * at.s, r: 13 });
    }
    for (const spot of scene.spots) {
      const z = this.ground(spot.x, spot.y) - 6, on = scene.hover === spot.id, a = on ? 1 : .5 + .25 * Math.sin(t * 2 + spot.x);
      if (!fx.quiet) {
        g.strokeStyle = `rgba(255,210,122,${a})`; g.lineWidth = on ? 2.6 : 1.7; g.setLineDash([5, 6]); g.lineDashOffset = -t * 5;
        g.beginPath(); g.ellipse(spot.x, z + 4, spot.r, spot.r * .42, 0, 0, 7); g.stroke(); g.setLineDash([]);
      }
      this.targets.push({ type: "spot", id: spot.id, x: spot.x, y: z, r: spot.r });
    }
    for (const grave of scene.graves) this.targets.push({ type: "grave", name: grave.name, x: grave.x, y: this.ground(grave.x, grave.y) - 4, r: 6 });

    scene.towns.forEach((town, n) => { if (town.sign) { const [x, y] = this.signPos(n); signGlow(g, x, this.ground(x, y), this.size(y) * (this.wide ? 1.45 : 1.15), town.sign.kind, fx.still ? 2 : t); } });
    if (fx.signOn) for (const n of fx.signOn) if (scene.towns[n].sign) { const [x, y] = this.signPos(n); fallingLight(g, x, this.ground(x, y), scene.towns[n].sign.kind, clamp((fx.since ?? 9) / 3.6, 0, 1), t); }
    if (fx.growOn && fx.since < 3.6) for (const n of fx.growOn) { const [x, y] = this.towns[n]; sprouting(g, x, this.ground(x, y), (n === 2 ? 95 : 150) * (this.wide ? 1 : .7), fx.since / 3.6, t); }
    if (fx.growOn) for (const n of fx.growOn) for (const [x, y, , i] of this.groveList(n)) { const u = clamp(fx.u * 1.5 - hash(i, 65) * .5, 0, 1), z = this.ground(x, y); if (u > 0 && u < 1) { oval(g, x, z, 9 * u, 4 * u, `rgba(150,240,170,${.5 * (1 - u)})`); disc(g, x, z - 20 * u, 1.8, `rgba(200,255,200,${1 - u})`); } }
    scene.towns.forEach((town, n) => { const a = Math.max(Math.min(.75, town.sick * .15), fx.sickOn?.includes(n) ? .85 * fx.whisper : 0); if (a > 0) { const [x, y] = this.towns[n]; mist(g, x, this.ground(x, y) + 6, (n === 2 ? 95 : 165) * (this.wide ? 1 : .7), a, fx.still ? 0 : t); } });
    if (scene.fog != null || fx.lifting) fog(this, g, scene.fog != null ? fx.fog ?? 1 : 1 - smooth((fx.since ?? 9) / 2.6), fx.still ? 0 : t, scene.houses.filter(h => h.people && h.fallen === null).map(h => [h.x - 7 * this.size(h.y), this.ground(h.x, h.y) - 14 * this.size(h.y), h.n]));
    const run = clamp((fx.since ?? 9) / 4.4, 0, 1); // how far along these are
    if (fx.giveOn && run < 1) for (const n of fx.giveOn) risingSilver(this, g, n, this.sidePos(n, 3), run, t);
    if (fx.numbOn && run < 1) for (const n of fx.numbOn) goingNumb(this, g, n, run, scene.towns[n].listeners);
    if (fx.answerOn && run < 1) for (const n of fx.answerOn) answering(this, g, n, fx.said, run, t);
    if (scene.current !== undefined && (fx.still || run < 1)) lightUp(this, g, scene, scene.current, run, t, fx.still);
    if (fx.dream && fx.whisper) { const { x, y, topic } = fx.dream; dream(this, g, x, this.ground(x, y), topic, fx.whisper, fx.still ? 3 : t); }
    for (const n of scene.watch || []) for (const [x, y] of this.watchPos(n)) this.watchFire(g, x, y, fx.still ? 0 : t);
    if (fx.lamps) this.lamps(g, fx.lamps, t);
    if (fx.souls) for (const s of fx.souls) { const u = clamp(fx.u, 0, 1); lamp(g, s.x + Math.sin(u * 8 + s.x) * 5, this.ground(s.x, s.y) - 16 - u * 74, 2.6, 1 - u); }
    if (fx.births) for (const s of fx.births) { const u = clamp(fx.u, 0, 1), z = this.ground(s.x, s.y); g.strokeStyle = `rgba(255,226,150,${1 - u})`; g.lineWidth = 3 * (1 - u) + .5; g.beginPath(); g.ellipse(s.x, z - 8, 12 + u * 32, 6 + u * 15, 0, 0, 7); g.stroke(); }
    if (fx.dust) for (const s of fx.dust) for (let i = 0; i < 26; i++) { const u = clamp(fx.u * 1.1 + hash(i, 4) * .25, 0, 1); disc(g, s.x + (hash(i, 1) - .5) * (60 + u * 90), this.ground(s.x, s.y) - hash(i, 2) * 50 * u, 5 + u * 16, `rgba(196,162,140,${.5 * (1 - u)})`); }
    if (fx.torches) for (let i = 0; i < 14; i++) { const from = this.towns[fx.torches.from], to = this.towns[fx.torches.to], u = clamp(fx.u * 1.5 - hash(i, 7) * .4, 0, 1), x = mix(from[0], to[0], u) + (hash(i, 8) - .5) * 60, y = mix(from[1], to[1], u) + (hash(i, 9) - .5) * 60; lamp(g, x, this.ground(x, y) - 16, 2.4, 1 - Math.max(0, fx.u * 3 - 2)); }

    g.setTransform(this.Q, 0, 0, this.Q, 0, 0); g.lineCap = "round"; // from here on, screen space
    if (fx.rain) {
      const a = fx.rain;
      for (let i = 0; i < 26; i++) oval(g, i / 25 * W + Math.sin(t * .3 + i) * 12, 18 + hash(i, 3) * 44, 62, 24, `rgba(70,82,108,${.42 * a})`);
      for (let i = 0; i < W / 3.2; i++) { const x = hash(i, 1) * W * 1.1, y = (hash(i, 2) * H + t * (560 + hash(i, 5) * 180)) % H; dab(g, x, y, x - 4, y + 17, 1.5, `rgba(204,226,242,${.5 * a})`); }
    }
    if (fx.storm) for (const town of fx.stormOn) { // it stays over the village you picked
      const a = fx.storm, [sx, sy] = this.screen(this.towns[town][0], this.ground(...this.towns[town])), r = (town === 2 ? 105 : 190) * cam.z;
      for (let i = 0; i < 34; i++) oval(g, sx + (hash(i, 1) - .5) * r * 2.1 + Math.sin(t * .8 + i) * 14, sy - 150 + hash(i, 2) * 52, 54, 22, `rgba(${40 + hash(i, 3) * 34 | 0},${42 + hash(i, 3) * 30 | 0},70,${.62 * a})`);
      for (let i = 0; i < 150; i++) { const x = sx + (hash(i, 4) - .5) * r * 2, y = sy - 130 + (hash(i, 5) * 240 + t * 760) % 240; dab(g, x, y, x - 15, y + 20, 1.6, `rgba(210,226,244,${.5 * a})`); }
      const beat = Math.floor(t * 1.1), u = t * 1.1 % 1;
      if (!fx.still && u < .16) { let x = sx + (hash(beat, town) - .5) * r, y = sy - 120; for (let i = 0; i < 7; i++) { const nx = x + (hash(beat, i) - .5) * 34, ny = y + 20; dab(g, x, y, nx, ny, 3.4, `rgba(255,246,206,${a})`); x = nx; y = ny; } }
    }
    if (fx.silence) { g.fillStyle = `rgba(28,20,52,${.34 * fx.silence})`; g.fillRect(0, 0, W, H); }
    if (fx.dark) { g.fillStyle = `rgba(18,10,26,${fx.dark})`; g.fillRect(0, 0, W, H); }
    if (fx.hold) { const [x, y] = fx.hold.at; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,210,122,${.8 - i * .22})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, (24 + i * 16) * fx.hold.u + 6, (12 + i * 8) * fx.hold.u + 3, 0, 0, 7); g.stroke(); } }
  }

  // Three fires around the edge of a village that's watching for a war.
  watchPos(n) {
    const [x, y] = this.towns[n], [a, b] = this.wide ? [150, 84] : [84, 78], bank = this.river(y) + (east(n) ? 34 : -34) * this.land.river;
    return [-2.5, -.6, 1.75].map(turn => { const px = x + Math.cos(turn) * a; return [clamp(east(n) ? Math.max(px, bank) : Math.min(px, bank), 16, this.W - 16), y + Math.sin(turn) * b]; });
  }
  watchFire(g, x, y, t) {
    const z = this.ground(x, y), s = this.size(y), beat = i => Math.sin(t * (7 + i * 2.3) + x + i * 2);
    disc(g, x, z - 8 * s, (24 + beat(0) * 2) * s, "rgba(255,170,80,.16)"); disc(g, x, z - 8 * s, 13 * s, "rgba(255,190,90,.22)");
    for (const lean of [-1, 1]) dab(g, x - lean * 7 * s, z, x + lean * 5 * s, z - 4 * s, 3 * s, "#5A3420");
    oval(g, x + beat(1) * s, z - 10 * s, 5 * s, (9 + beat(2)) * s, "#F58A2C"); oval(g, x + beat(2) * .6 * s, z - 7 * s, 2.8 * s, 5 * s, "#FFF0B0");
    for (let i = 0; i < 3; i++) { const u = (t * .25 + i / 3 + hash(i, x | 0)) % 1; disc(g, x + beat(3) * 2 + u * 8, z - (18 + u * 34) * s, 1.4 * s, `rgba(255,200,120,${.8 * (1 - u)})`); }
  }
  lamps(g, { x, y, lit, of }, t) {
    const z = this.ground(x, y);
    for (const d of [-58, 0, 58]) dab(g, x + d, z + 26, x + d, z - 44 + Math.abs(d) * .1, 2.2, "#4A3038");
    for (let i = 0; i < of; i++) {
      const u = i / (of - 1), px = x - 58 + u * 116, sag = Math.sin((u * 2 % 1) * 3.14) * 11, pz = z - 38 + sag + Math.sin(t * 1.6 + i) * 1.2;
      if (i) { const v = (i - .5) / (of - 1); dab(g, px - 116 / (of - 1), z - 38 + Math.sin(((i - 1) / (of - 1) * 2 % 1) * 3.14) * 11, px, pz, .8, "rgba(74,48,56,.8)"); }
      if (i < lit) lamp(g, px, pz, 2.5); else disc(g, px, pz, 2.1, "#6A5058");
    }
  }

  // --- the Understory: the same valley, as it was that year, in old oil paint ---
  // Builds itself a little at a time so the page never freezes. Returns a function to call each frame.
  oldPainting(scene, moment, age) {
    const { W, H, TOP, cam } = this, small = document.createElement("canvas");
    small.width = Math.round(W); small.height = Math.round(H);
    const full = document.createElement("canvas");
    full.width = this.canvas.width; full.height = this.canvas.height;
    const fg = full.getContext("2d");
    this.paintOn(fg, scene, cam);
    this.past(fg, moment);
    const sg = small.getContext("2d", { willReadFrequently: true });
    sg.drawImage(full, 0, 0, small.width, small.height);
    const w0 = small.width, h0 = small.height, d = sg.getImageData(0, 0, w0, h0).data;

    const image = document.createElement("canvas");
    image.width = full.width; image.height = full.height;
    const p = image.getContext("2d");
    p.setTransform(this.Q, 0, 0, this.Q, 0, 0); p.lineCap = "round";
    p.fillStyle = "#4A3030"; p.fillRect(0, 0, W, H);
    let seed = 77;
    const r = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
    const at = (x, y) => (clamp(y | 0, 0, h0 - 1) * w0 + clamp(x | 0, 0, w0 - 1)) * 4;
    const f = smooth((age - 20) / 130); // 0 is fresh oil, 1 has faded to fresco
    const area = W * H / 500000, layers = [[34, 15, 4200, 0], [18, 8, 15000, 0], [10, 4.2, 38000, 20], [5.4, 2.1, 80000, 36], [3, 1.1, 110000, 60]];
    let l = 0, i = 0;
    const stroke = ([L, w, , detail]) => {
      const x = r() * W, y = r() * H, k = at(x, y), u = at(x + 2, y), v = at(x, y + 2);
      const gx = d[u] + d[u + 1] + d[u + 2] - d[k] - d[k + 1] - d[k + 2], gy = d[v] + d[v + 1] + d[v + 2] - d[k] - d[k + 1] - d[k + 2], edge = Math.abs(gx) + Math.abs(gy);
      if (detail && edge < detail && r() > .05) return;
      const a = (edge > 30 ? Math.atan2(gy, gx) + 1.57 : (noise(x * .008, y * .013) - .5) * 2.4) + (r() - .5) * .3, h = L * (.6 + r() * .7) / 2, j = (r() - .5) * (l < 2 ? 22 : 12), X = Math.cos(a) * h, Z = Math.sin(a) * h, z = w * (.7 + r() * .5);
      const c = [d[k], d[k + 1], d[k + 2]], lum = c[0] * .33 + c[1] * .5 + c[2] * .17;
      const fresh = c.map((q, n) => (lum + (q - lum) * 1.24) * [1.05, 1.02, .95][n] + (n ? 0 : 5));
      const faded = mixC(mixC(c, [lum * 1.04, lum, lum * .93], .18).map(q => q * .98 + 52), [236, 212, 172], .24);
      dab(p, x - X, y - Z, x + X, y + Z, z, rgb(mixC(fresh, faded, f).map(q => q + j)));
      if (l && l < 4 && r() > .45 + f * .5) {
        const o = z * .3; p.lineWidth = Math.max(.5, z * .2);
        if (lum > 84) { p.strokeStyle = `rgba(255,244,214,${.1 + clamp((lum - 84) / 170, 0, 1) * .36})`; p.beginPath(); p.moveTo(x - X, y - Z - o); p.lineTo(x + X * .8, y + Z - o); p.stroke(); }
        p.strokeStyle = "rgba(38,16,24,.16)"; p.beginPath(); p.moveTo(x - X, y - Z + o); p.lineTo(x + X, y + Z + o); p.stroke();
      }
    };

    const work = (budget = 11) => {
      const end = performance.now() + budget;
      while (l < layers.length) {
        const n = layers[l][2] * area;
        for (; i < n; i++) { if (i % 200 === 0 && performance.now() > end) return false; stroke(layers[l]); }
        l++; i = 0;
      }
      return true;
    };
    return { image, work, get ready() { return l > 1; } };
  }

  past(g, { kind, x, y, cast = 6, variant = "", storm = false, holy, faith }) {
    const { W, H } = this, z = this.ground(x, y), s = 1.25;
    const mood = { sign: variant === "cruel" ? ["#2A1424", "#C85A3A", "255,170,120"] : ["#2A2440", "#E8B878", "255,226,160"], dream: ["#141432", "#5A5490", "190,190,255"], vein: variant === "cruel" ? ["#1E0E24", "#8A3A6A", "255,150,190"] : ["#0E1430", "#4A6A9C", "190,240,230"], ore: ["#1A1E38", "#7A86B4", "226,234,255"], parting: ["#1A1430", "#8A6A8C", "255,214,170"], call: ["#10142E", "#5A6A9A", "255,236,190"], sickbed: ["#1E2420", "#7A8450", "214,220,130"], hidden: ["#1C2434", "#8A94A8", "226,230,240"], fall: ["#2A1C2A", "#D89A5A", "255,190,120"], door: ["#1C1830", "#A8623A", "255,204,130"], hunger: ["#4A2A1C", "#ECC07A", "255,214,150"], gift: ["#3A2A24", "#F0C878", "255,214,130"], rain: ["#1A2230", "#8A9A98", "226,234,226"], quiet: ["#101A2C", "#4A5A7C", "180,200,230"], mine: ["#15101E", "#5A4A66", "255,196,110"], study: variant === "cold" ? ["#1C2230", "#6A7084", "190,200,214"] : ["#0E1836", "#4A5A9C", "255,226,160"], engine: variant === "cold" ? ["#20202C", "#8A7478", "226,220,220"] : ["#1A1018", "#C8622E", "255,150,70"], forge: variant === "cold" ? ["#1C2230", "#6A7084", "190,200,214"] : ["#1A1018", "#B8502A", "255,160,80"], raid: variant === "left" ? ["#15101E", "#8A5A5C", "255,206,140"] : ["#0E0A18", "#C8502E", "255,150,70"], carry: ["#101A2C", "#6A5A7C", "255,214,150"], doors: ["#101A2C", "#8A6A5C", "255,210,130"], battle: ["#1C1420", "#B85A3A", "255,170,110"], wedding: ["#3A2438", "#F0B878", "255,214,130"], song: ["#101A2C", "#5AA898", "150,240,204"], rite: variant === "cold" ? ["#1C2230", "#6A7084", "190,200,214"] : { "the Giver": ["#12283A", "#5AA898", "180,244,214"], "the Angry One": ["#1E0E18", "#B8402E", "255,140,70"], "the Sleeper": ["#121636", "#5A64A8", "200,206,255"] }[faith], fever: ["#1E121C", "#C85A34", "255,150,80"] }[kind] || ["#2A1C2A", "#D89A5A", "255,204,130"];
    const [sx, sy] = this.screen(x, z), q = this.Q, zoom = this.cam.z;
    g.setTransform(q, 0, 0, q, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = kind === "raid" || kind === "quiet" || kind === "door" ? "#8A7C9C" : "#DDB294"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    const sky = g.createLinearGradient(0, 0, 0, H * .5);
    sky.addColorStop(0, mood[0] + "D8"); sky.addColorStop(.7, mood[1] + "50"); sky.addColorStop(1, mood[1] + "00");
    g.fillStyle = sky; g.fillRect(0, 0, W, H * .5);
    const glow = g.createRadialGradient(sx, sy - 12 * zoom, 8, sx, sy - 12 * zoom, 150 * zoom);
    glow.addColorStop(0, `rgba(${mood[2]},.62)`); glow.addColorStop(.5, `rgba(${mood[2]},.2)`); glow.addColorStop(1, `rgba(${mood[2]},0)`);
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    this.look(g);

    const fig = (px, py, i, pose = "", d = 1, big = s) => {
      const pz = this.ground(px, py), k = big * this.size(py), cloth = ["#A8383C", "#3D6480", "#C8893A", "#74506E", "#5F7A52", "#D9C3A0"][i % 6];
      const kneel = pose === "kneel" ? 6 * k : 0;
      oval(g, px, pz + 1, 8 * k, 2.4 * k, "rgba(10,5,8,.45)");
      poly(g, [[px - 3.4 * k, pz - 10 * k + kneel], [px - 5 * k, pz], [px + 5.4 * k, pz], [px + 3.4 * k, pz - 10 * k + kneel]], "#1A1016");
      poly(g, [[px - 3.4 * k, pz - 18 * k + kneel], [px + 3.4 * k, pz - 18 * k + kneel], [px + 4.6 * k, pz - 7 * k + kneel], [px - 4.6 * k, pz - 7 * k + kneel]], cloth);
      dab(g, px + d * 2.8 * k, pz - 17 * k + kneel, px + d * 3.6 * k, pz - 9 * k + kneel, 1.1 * k, "rgba(255,232,186,.6)");
      disc(g, px + d * .7 * k, pz - 21 * k + kneel, 3.1 * k, "#D8966A"); oval(g, px - d * .5 * k, pz - 22.6 * k + kneel, 3 * k, 2.2 * k, "#2A1818");
      if (pose === "up") for (const e of [-1, 1]) dab(g, px + e * 3 * k, pz - 17 * k, px + e * 6 * k, pz - 26 * k, 2 * k, "#D8966A");
      if (pose === "kneel" || pose === "out") dab(g, px + d * 3 * k, pz - 15 * k + kneel, px + d * 10 * k, pz - 14 * k + kneel, 2.1 * k, "#D8966A");
      if (pose === "bread") { dab(g, px + d * 3 * k, pz - 15 * k, px + d * 8 * k, pz - 14 * k, 2.1 * k, "#D8966A"); oval(g, px + d * 11 * k, pz - 15 * k, 4.4 * k, 2.8 * k, "#E0A858"); }
      if (pose === "sack") { oval(g, px - d * 5 * k, pz - 16 * k, 5.4 * k, 6 * k, "#9A7448"); oval(g, px - d * 6 * k, pz - 18 * k, 2.6 * k, 2.4 * k, "#E0B478"); }
      if (pose === "spear") { dab(g, px + d * 3 * k, pz - 15 * k, px + d * 8 * k, pz - 13 * k, 2.1 * k, "#D8966A"); dab(g, px - d * 6 * k, pz - 9 * k, px + d * 20 * k, pz - 19 * k, 1.7 * k, "#5A3420"); dab(g, px + d * 20 * k, pz - 19 * k, px + d * 25 * k, pz - 21 * k, 2.8 * k, "#F0E6D0"); }
      if (pose === "bucket") { dab(g, px + d * 3 * k, pz - 15 * k, px + d * 8 * k, pz - 12 * k, 2.1 * k, "#D8966A"); poly(g, [[px + d * 5 * k, pz - 11 * k], [px + d * 12 * k, pz - 11 * k], [px + d * 11 * k, pz - 3 * k], [px + d * 6 * k, pz - 3 * k]], "#3D6480"); oval(g, px + d * 8.5 * k, pz - 11 * k, 3.6 * k, 1.3 * k, "#A9E0EC"); }
      if (pose === "torch") { dab(g, px + d * 3 * k, pz - 14 * k, px + d * 7 * k, pz - 26 * k, 1.8 * k, "#5A3420"); oval(g, px + d * 7.6 * k, pz - 30 * k, 3.6 * k, 5.6 * k, "#F58A2C"); oval(g, px + d * 7.6 * k, pz - 29 * k, 1.9 * k, 3.2 * k, "#FFF0B0"); }
    };
    const around = (n, rx, ry, pose) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .4; fig(x + Math.cos(a) * rx, y + 14 + Math.sin(a) * ry, i, typeof pose === "function" ? pose(i) : pose, Math.cos(a) > 0 ? -1 : 1); } };
    const sacks = (px, py, n) => { for (let i = 0; i < n; i++) { const pz = this.ground(px, py); oval(g, px + (i % 3) * 9, pz - 5 - Math.floor(i / 3) * 8, 6, 6.5, i % 2 ? "#B08A54" : "#9A7448"); dab(g, px + (i % 3) * 9 - 2, pz - 10 - Math.floor(i / 3) * 8, px + (i % 3) * 9 + 2, pz - 11 - Math.floor(i / 3) * 8, 2, "#E0C088"); } };

    if (["vein", "ore", "parting", "call"].includes(kind)) recall(this, g, { kind, x, y, z, variant, cast }, fig, around);
    if (["sign", "dream", "sickbed", "hidden"].includes(kind)) remember(this, g, { kind, x, y, z, variant, holy, cast }, fig, around);
    if (kind === "fall") {
      if (variant === "cruel") { // the way a frightened villager remembers it: something in the sky chose that roof
        for (const e of [-1, 1]) { oval(g, x + e * 26, z - 118, 15, 6, "#E8503A"); oval(g, x + e * 26, z - 118, 5, 5, "#FFE6A6"); }
        for (let i = 0; i < 5; i++) dab(g, x - 40 + i * 20, z - 96, x - 26 + i * 13, z - 42, 7 - Math.abs(i - 2), "rgba(40,14,30,.75)");
      }
      poly(g, [[x - 38, z - 12], [x - 6, z - 30], [x + 4, z], [x - 30, z + 5]], "#A84438"); poly(g, [[x + 4, z - 2], [x + 12, z - 34], [x + 42, z - 18], [x + 34, z + 5]], "#6E2C30");
      for (let i = 0; i < 14; i++) dab(g, x - 34 + i * 5, z + 5, x - 30 + i * 5 + hash(i, 3) * 9, z - 6 - hash(i, 4) * 26, 3, i % 2 ? "#4A2C22" : "#7A5038");
      for (let i = 0; i < 8; i++) oval(g, x - 42 + i * 12, z - 8 - hash(i, 6) * 30, 15, 9, "rgba(222,186,146,.32)");
      if (variant === "wedding") { // the lamps were still lit
        for (const d of [-54, 54]) dab(g, x + d, z + 22, x + d * .92, z - 34, 2.4, "#4A2C22");
        for (let i = 0; i < 13; i++) lamp(g, x - 50 + i * 8.3, z - 32 + Math.sin(i / 12 * 3.14) * 26, 1.8);
        fig(x + 52, y + 24, 5, "kneel", -1, 1.45);
      }
      if (storm) for (let i = 0; i < 120; i++) { const px = x + (hash(i, 21) - .5) * 330, py = z - 180 + hash(i, 22) * 220; dab(g, px, py, px - 18, py + 20, 1.6, "rgba(206,220,236,.5)"); }
      else if (variant !== "rotten") { let a = x - 100, b = z + 28; for (let i = 0; i < 14; i++) { const u = a + 15, v = b + (hash(i, 7) - .5) * 13; dab(g, a, b, u, v, 5.5 - Math.abs(i - 7) * .6, "#120A10"); a = u; b = v; } }
      around(Math.max(5, cast), 68, 25, i => i % 3 ? "up" : "kneel");
    }
    if (kind === "mine") {
      poly(g, [[x - 58, z + 6], [x - 48, z - 46], [x, z - 66], [x + 48, z - 46], [x + 58, z + 6]], "#120A16");
      for (const [a, b, c, d] of [[-56, 6, -46, -46], [56, 6, 46, -46], [-52, -46, 52, -50]]) dab(g, x + a, z + b, x + c, z + d, 7, "#6A4630");
      for (let i = 0; i < 34; i++) oval(g, x + (hash(i, 3) - .5) * 88, z + 2 - hash(i, 4) ** 2 * 44, 6 + hash(i, 5) * 9, 5 + hash(i, 6) * 5, ["#6A5A78", "#4A3C58", "#8E8298"][i % 3]);
      for (let i = 0; i < 6; i++) oval(g, x - 50 + i * 20, z - 14 - hash(i, 7) * 34, 16, 9, "rgba(214,190,170,.28)");
      lamp(g, x - 62, z - 26, 4); around(Math.max(5, cast), 74, 20, i => i % 2 ? "out" : "kneel");
    }
    if (kind === "door") {
      const hx = x + 6;
      if (variant === "empty") { fig(hx - 2, y + 9, 2, "out", -1); fig(hx - 26, y + 13, 1, "kneel", 1); }
      else {
        dab(g, hx, z - 8, hx, z - 21, 9, "#2A1418"); dab(g, hx - 4, z - 14, hx + 4, z - 14, 1.8, "#8A5A40");
        lamp(g, x - 9, z - 23, 5); sacks(x + 27, y + 6, 6);
        fig(x + 24, y + 13, 2, "", -1); fig(x - 26, y + 17, 1, "kneel", 1); fig(x - 44, y + 21, 4, "", 1, .8);
      }
    }
    if (kind === "hunger") { for (let i = 0; i < 24; i++) dab(g, x - 90 + hash(i, 3) * 180, z + 6 + hash(i, 4) * 40, x - 82 + hash(i, 3) * 180, z + 4 + hash(i, 4) * 40, 2.6, "#5A3418"); around(Math.max(3, Math.min(8, cast)), 46, 17, i => i % 2 ? "kneel" : ""); }
    if (kind === "gift") { fig(x - 14, y + 14, 0, "bread", 1); fig(x + 15, y + 14, 3, "out", -1); if (variant !== "alone") fig(x + 32, y + 19, 4, "", -1, .8); lamp(g, x, z - 34, 3); }
    if (kind === "rain") { for (let i = 0; i < 150; i++) { const px = x + (hash(i, 3) - .5) * 330, py = z - 190 + hash(i, 4) * 240; dab(g, px, py, px - 6, py + 22, 1.4, variant === "gold" ? "rgba(255,220,140,.6)" : "rgba(214,228,236,.45)"); } around(Math.max(6, cast), 62, 24, i => i % 3 ? "up" : ""); }
    if (kind === "quiet") { for (let i = 0; i < 46; i++) disc(g, x + (hash(i, 1) - .5) * 460, z - 70 - hash(i, 2) * 150, .8 + hash(i, 3), "rgba(240,238,255,.8)"); around(Math.max(4, Math.min(9, cast)), 52, 19, i => i % 2 ? "up" : "kneel"); lamp(g, x, z + 8, 3); }
    if (kind === "wedding") { for (const d of [-60, 0, 60]) dab(g, x + d, z + 28, x + d, z - 40, 2.4, "#4A2C22"); for (let i = 0; i < 15; i++) lamp(g, x - 60 + i * 8.6, z - 38 + Math.sin((i / 7 % 1) * 3.14) * 12, 1.9); fig(x - 6, y + 17, 5, "", 1); fig(x + 7, y + 17, 0, "", -1); around(Math.max(7, cast), 58, 24, i => i % 2 ? "up" : ""); }
    if (kind === "song") { oval(g, x, z, 60, 24, "rgba(140,240,200,.3)"); around(Math.max(8, cast), 52, 24, "up"); if (variant !== "still") { oval(g, x, z - 58, 26, 30, "rgba(150,240,200,.35)"); poly(g, [[x - 9, z - 42], [x - 11, z - 66], [x - 4, z - 78], [x + 8, z - 75], [x + 11, z - 50], [x + 5, z - 40]], "#B8AABC"); } }
    if (kind === "forge") {
      const cold = variant === "cold";
      poly(g, [[x - 30, z + 4], [x - 17, z - 58], [x + 13, z - 58], [x + 26, z + 4]], cold ? "#5A4C50" : "#7E4230");
      for (let i = 0; i < 18; i++) dab(g, x - 20 + hash(i, 3) * 26, z - 2 - i * 3, x - 8 + hash(i, 3) * 26, z - 4 - i * 3, 5, cold ? i % 2 ? "#6E6064" : "#463A42" : i % 2 ? "#A8603E" : "#5E2C28");
      if (cold) { oval(g, x - 2, z - 12, 11, 13, "#120A10"); for (let i = 0; i < 5; i++) dab(g, x + 44 + i * 13, z + 6, x + 44 + i * 13, z - 3, 8, "#5A3A32"); }
      else {
        oval(g, x - 2, z - 12, 11, 13, "#F58A2C"); oval(g, x - 2, z - 9, 6, 8, "#FFF0B0"); dab(g, x - 4, z + 2, x - 34, z + 14, 5, "#FFC25A"); dab(g, x - 34, z + 14, x - 48, z + 15, 7, "#F58A2C");
        for (let i = 0; i < 26; i++) disc(g, x + (hash(i, 5) - .5) * 80, z - 40 - hash(i, 6) * 90, 1.5, "#FFD27A");
        for (let i = 0; i < 9; i++) oval(g, x + i * 9, z - 72 - i * 13, 13 + i * 3, 9 + i * 2, "rgba(40,28,40,.3)");
      }
      around(cold ? 4 : 8, 74, 26, i => cold ? "kneel" : i % 3 ? "" : "up");
    }
    if (kind === "study") {
      const cold = variant === "cold";
      for (let i = 0; i < (cold ? 14 : 70); i++) disc(g, x + (hash(i, 1) - .5) * 520, z - 90 - hash(i, 2) * 170, .8 + hash(i, 3) * 1.3, "rgba(255,246,214,.85)");
      observatory(g, x, z, this.size(y) * 1.5, !cold);
      if (!cold) {
        for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, b = a + .13; dab(g, x + 58 + Math.cos(a) * 20, z - 22 + Math.sin(a) * 20, x + 58 + Math.cos(b) * 20, z - 22 + Math.sin(b) * 20, 3, i % 5 ? "#E0B060" : "#FFF0C0"); } // the ring they measure you with
        dab(g, x + 40, z - 34, x + 76, z - 10, 2.6, "#8A5A2C"); dab(g, x + 58, z - 2, x + 58, z + 14, 4, "#5A3420"); lamp(g, x + 30, z + 2, 4);
        for (let i = 0; i < 18; i++) dab(g, x - 130 + i * 9, z + 32 + Math.sin(i * .5) * 2, x - 124 + i * 9, z + 32 + Math.sin(i * .5 + .3) * 2, 1.6, "#F4DFA8"); // and the string
        fig(x - 128, y + 34, 2, "out", 1); fig(x + 34, y + 30, 0, "out", -1);
      }
      around(cold ? 2 : 6, 78, 24, i => cold ? "" : i % 2 ? "up" : "");
    }
    if (kind === "engine") {
      const cold = variant === "cold", white = cold ? "rgba(232,226,226,.3)" : "rgba(255,232,206,.24)";
      if (cold) { // pieces of it, all over the grass
        for (let i = 0; i < 30; i++) { const px = x + (hash(i, 3) - .5) * 190, py = z + 4 - hash(i, 4) * 74 * (1 - Math.abs(px - x) / 110); dab(g, px, py, px + 5 + hash(i, 5) * 8, py - 4 + hash(i, 6) * 9, 3 + hash(i, 7) * 3, ["#8A4630", "#C8783E", "#4A3034"][i % 3]); }
        poly(g, [[x - 26, z + 4], [x - 34, z - 16], [x - 12, z - 34], [x - 6, z - 12], [x + 10, z - 30], [x + 30, z - 8], [x + 24, z + 6]], "#2A181C");
      } else engine(g, x + 10, z, this.size(y) * 1.4, true);
      if (!cold) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; dab(g, x - 58, z + 8, x - 58 + Math.cos(a) * 34, z + 8 + Math.sin(a) * 11, 3.4, i % 2 ? "#F58A2C" : "#FFC25A"); } // the well, breaking through
      for (let i = 0; i < 26; i++) { const u = i / 26; oval(g, x + (cold ? 0 : -58) + (hash(i, 5) - .5) * (20 + u * 90), z - 12 - u * 130, 12 + u * 24, 8 + u * 15, white); }
      if (!cold) { oval(g, x - 58, z + 8, 13, 5, "#FFF0B0"); for (let i = 0; i < 30; i++) disc(g, x - 58 + (hash(i, 5) - .5) * 90, z - hash(i, 6) * 96, 1.6, "#FFD27A"); }
      around(cold ? 5 : 9, 88, 28, i => cold ? i % 2 ? "kneel" : "out" : i % 3 ? "up" : "");
    }
    if (kind === "rite") {
      const cold = variant === "cold", big = { shrine: 2.4, statue: 1.8, temple: 1.35 }[holy];
      holyPlace(g, x, z, this.size(y) * big, { holy, faith });
      if (faith === "the Angry One" && !cold) for (const e of [-1, 1]) { oval(g, x + e * 30, z - 160, 17, 6, "#E8503A"); oval(g, x + e * 30, z - 160, 5, 5, "#FFE6A6"); } // it's watching
      if (cold) for (let i = 0; i < 4; i++) { const e = i % 2 ? 1 : -1; fig(x + e * (74 + i * 16), y + 18 + i * 4, i, "", e); } // walking away from it
      else for (let i = 0; i < Math.max(8, cast); i++) { const a = i / Math.max(7, cast - 1) * 3.14, e = Math.cos(a) > 0 ? -1 : 1; fig(x + Math.cos(a) * (holy === "temple" ? 92 : 74), y + 12 + Math.sin(a) * 28, i, faith === "the Angry One" && i % 3 === 1 ? "bread" : i % 3 ? "kneel" : "up", e); }
    }
    if (kind === "fever") { // the ones with water on one side, and the ones with fire on the other
      engine(g, x, z, this.size(y) * 1.4, variant !== "cold");
      for (const d of [-1, 1]) for (let i = 0; i < 8; i++) fig(x + d * (34 + (i % 4) * 16 + (i > 3 ? 8 : 0)), y + 16 + (i % 4) * 6 + (i > 3 ? 13 : 0), d > 0 ? [0, 2][i % 2] : [1, 4][i % 2], d > 0 ? "torch" : i % 3 === 2 ? "up" : "bucket", -d);
    }
    if (kind === "battle") {
      for (let i = 0; i < 10; i++) oval(g, x - 70 + i * 16, z + 10 - hash(i, 5) * 16, 22, 9, "rgba(214,176,140,.22)"); // dust
      for (const d of [-1, 1]) for (let i = 0; i < 8; i++) fig(x + d * (24 + (i % 4) * 15 + (i > 3 ? 8 : 0)), y + 2 + (i % 4) * 7 + (i > 3 ? 14 : 0), d > 0 ? 1 : 0, "spear", -d);
      for (const d of [-1, 1]) { const px = x + d * 66, pz = this.ground(px, y); dab(g, px, pz + 8, px, pz - 66, 3, "#2A1818"); poly(g, [[px, pz - 66], [px + 28, pz - 60], [px + 17, pz - 52], [px + 29, pz - 43], [px, pz - 40]], d > 0 ? "#2E4F8C" : "#B8322E"); }
    }
    if (kind === "carry") { // the way they tell it: the food was theirs, and they were saving it
      for (let i = 0; i < 46; i++) disc(g, x + (hash(i, 1) - .5) * 460, z - 70 - hash(i, 2) * 150, .8 + hash(i, 3), "rgba(240,238,255,.8)");
      for (let i = 0; i < Math.max(9, cast); i++) fig(x + 74 - i * 17, y + 14 + (i * 11 % 24), i, i % 4 === 0 ? "torch" : "sack", 1);
    }
    if (kind === "doors") { // every door open, and people on their way in
      for (const [a, b] of [[-62, -4], [0, -16], [62, -4]]) { const px = x + a, pz = this.ground(px, y + b); poly(g, [[px - 24, pz], [px - 24, pz - 24], [px, pz - 44], [px + 24, pz - 24], [px + 24, pz]], "#6E4632"); poly(g, [[px - 30, pz - 22], [px, pz - 50], [px + 30, pz - 22]], "#A84438"); openDoor(g, px, pz, 1.4); }
      around(Math.max(6, cast), 74, 22, i => i % 3 ? "" : "out");
    }
    if (kind === "raid" && variant === "left") { // what it was really like: one fire, and hungry people waiting at home for the sacks
      for (let i = 0; i < Math.max(7, cast); i++) fig(x - 26 + i * 16, y + 10 + (i * 11 % 24), i, i % 4 === 1 ? "torch" : "sack", -1);
      for (let i = 0; i < 6; i++) fig(x - 58 - (i % 3) * 17, y + 6 + i * 6, i + 2, i % 3 === 1 ? "" : "kneel", 1, i % 3 === 1 ? .8 : s);
      lamp(g, x - 50, z - 6, 4);
    }
    if (kind === "raid" && variant !== "left") {
      for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const px = x - 14 + i * 6, h = 34 * (1 - Math.abs(i - 2.5) / 3.4) * (1 - k * .28); poly(g, [[px - 5, z - 24], [px + 2, z - 24 - h], [px + 5, z - 24]], ["#BE371C", "#F58A2C", "#FFE08A"][k]); }
      for (let i = 0; i < Math.max(9, cast); i++) fig(x - 74 + i * 17, y + 14 + (i * 11 % 24), i, i % 3 === 0 ? "torch" : "sack", variant === "left" ? -1 : 1);
    }

  }

  // Shows the old painting wherever the player has rubbed. Rubbed places slowly paint over again.
  uncover(image, rubs, t, open, life) {
    const g = this.g, m = this.mask.getContext("2d");
    const blobs = (c, grow, color) => {
      c.fillStyle = color; c.beginPath();
      for (const d of rubs) {
        const u = (t - d.t) / life, r = d.r * Math.sqrt(u < .55 ? 1 : Math.max(0, 1 - (u - .55) / .45)) + grow;
        if (u >= 1 || r < 1.5) continue;
        c.moveTo(d.x + r, d.y); c.ellipse(d.x, d.y, r, r * .76, d.a, 0, 6.284);
      }
      if (open) for (let i = 0; i <= 44; i++) { const a = i / 44 * 6.283, r = open.r * (.94 + .08 * Math.sin(a * 7 + 2)) + grow; c[i ? "lineTo" : "moveTo"](open.x + Math.cos(a) * r, open.y + Math.sin(a) * r); }
      c.fill();
    };
    g.setTransform(this.Q, 0, 0, this.Q, 0, 0);
    blobs(g, 3, "rgba(255,240,214,.85)"); blobs(g, 1.4, "#2A1712");
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "source-over"; m.clearRect(0, 0, this.mask.width, this.mask.height);
    m.setTransform(this.Q, 0, 0, this.Q, 0, 0); blobs(m, 0, "#000");
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "source-in"; m.drawImage(image, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.mask, 0, 0);
  }

  clothes(seed) { return CLOTHES[Math.floor(hash(seed, 3) * CLOTHES.length)]; }
}

export { clamp, mix, smooth, hash, mixC, rgb, dab, disc, oval, poly, lamp };
