// What the Awakening looks like: your silver lighting up under the ground, what Listeners and Drillers build, and what you
// can do once they know you're there. The rules are in awakening.py.
// Technology is light. Listeners build curved, in stone and mint. Drillers build straight and sharp, in pink.
import { clamp, dab, disc, hash, mix, oval, poly, smooth } from "./paint.js";

const MINT = "127,240,200", PINK = "255,86,160", SILVER = "214,226,255";
const color = listeners => MINT.split(",").map((c, i) => Math.round(mix(+PINK.split(",")[i], +c, listeners))).join(",");
const glow = g => { g.save(); g.globalCompositeOperation = "lighter"; };

// --- the silver under one valley ---
// Your nerves come down from the mountain, run under every village, and branch until they're too thin to see.
// Each point is [x, y, how thick, the nearest village, how far away that is].
function nerves(p) {
  if (p.nerves) return p.nerves;
  const { W, depth: D, mountain: m } = p, lines = [], small = p.wide ? 1 : .7;
  const near = (x, y) => { const far = p.towns.map(([a, b]) => Math.hypot(a - x, (b - y) * 1.5)), n = far.indexOf(Math.min(...far)); return [n, far[n]]; };
  const grow = (x, y, to, thick, seed, deep) => {
    const points = []; let turn = Math.atan2(to[1] - y, to[0] - x);
    for (let i = 0; i < 90 && thick > .5; i++) {
      points.push([x, y, thick, ...near(x, y)]);
      const left = Math.hypot(to[0] - x, to[1] - y); if (left < 16) break;
      const want = Math.atan2(to[1] - y, to[0] - x); turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * .34 + (hash(i, seed) - .5) * .95;
      x += Math.cos(turn) * 15 * small; y += Math.sin(turn) * 10 * small; thick *= deep ? .93 : .988;
      if (x < 4 || x > W - 4 || y < 6 || y > D - 4) { points.push([x, y, thick, ...near(x, y)]); break; }
      if (deep < 2 && i % (deep ? 5 : 3) === 2) { const a = turn + (hash(i, seed + 1) > .5 ? 1 : -1) * (.6 + hash(i, seed + 2) * .7), far = (70 + hash(i, seed + 3) * 150) * small; grow(x, y, [x + Math.cos(a) * far, y + Math.sin(a) * far * .7], thick * .62, seed * 7 + i, deep + 1); }
    }
    if (points.length > 1) lines.push(points);
  };
  p.towns.forEach((town, n) => {
    grow(m[0] - 20 + n * 16, m[1] + 16, town, 4.6, 11 + n, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + n, far = (n === 2 ? 120 : 210) * small; grow(...town, [town[0] + Math.cos(a) * far * 1.3, town[1] + Math.sin(a) * far * .7], 3.2, 31 + n * 9 + i, 1); }
  });
  grow(W * .5, D * .4, [W * .1, D * .9], 4, 71, 0); grow(W * .6, D * .3, [W * .92, D * .9], 4, 83, 0);
  return p.nerves = lines;
}
// Nothing glows through a house.
const covered = (houses, x, y) => houses.some(h => h.fallen === null && Math.abs(h.x - x) < 23 && y < h.y + 3 && h.y - y < 40);
// Draw the silver. light says how bright it is at one point, from 0 to 1, and which color it is there.
function draw(p, g, houses, light) {
  for (const line of nerves(p)) for (let i = 1; i < line.length; i++) {
    const [x, y, thick, n, far] = line[i], found = light(x, y, n, far); if (!found || found[0] < .02 || covered(houses, x, y)) continue;
    const [a, c, core = "240,255,250"] = found, [u, v] = line[i - 1], z = p.ground(x, y), w = p.ground(u, v), s = thick * p.size(y) * .72;
    if (Math.abs(z - w) > 60) continue;
    dab(g, u, w, x, z, s * 4.6, `rgba(${c},${.13 * a})`); dab(g, u, w, x, z, s * 2, `rgba(${c},${.42 * a})`); dab(g, u, w, x, z, s * .7, `rgba(${core},${.9 * a})`);
  }
}

// In a village that knows, you can always see a little of it. This is the part that doesn't move, painted onto the ground.
export function restingNerves(p, g, scene) {
  if (!scene.towns.some(t => t.awake && t.alive)) return;
  const small = p.wide ? 1 : .62;
  draw(p, g, [], (x, y, n, far) => { const t = scene.towns[n]; if (!t.awake || !t.alive || t.numb !== null) return null; return [(.3 + .6 * (scene.life?.left ?? 100) / 100) * (1 - smooth(far / ((n === 2 ? 130 : 235) * small))), color(t.listeners)]; });
}
// A village that you've stopped feeling. The color goes out of the ground, and the silver under it is dead.
export function numbGround(p, g, n, a) {
  const [x, y] = p.towns[n], z = p.ground(x, y) + 8, r = (n === 2 ? 105 : 185) * (p.wide ? 1 : .66);
  for (let i = 6; i > 0; i--) oval(g, x, z, r * 1.3 * i / 6, r * .62 * i / 6, `rgba(22,18,44,${.1 * a})`);
  draw(p, g, [], (u, v, near, far) => near === n && far < r * 1.15 ? [.5 * a * (1 - far / r / 1.2), "26,20,48", "70,66,96"] : null);
}

// The year somebody runs a current through you: everything goes dark, and then all of it lights up. from is where the
// current went in: a village number, or null if it was in another valley and came in through the mountain. u goes from 0 to 1.
export function lightUp(p, g, scene, from, u, t, still) {
  const { W, H } = p, a = still ? .85 : smooth(u * 5) * (1 - smooth((u - .82) / .18)), start = from === null ? p.mountain : p.worksPos(from, 1), reach = still ? 9999 : smooth(u * 1.55) * W * 1.25;
  g.fillStyle = `rgba(14,8,40,${.62 * a})`; g.fillRect(-W, -H, W * 3, H * 3);
  glow(g);
  draw(p, g, scene.houses, (x, y) => {
    const far = Math.hypot(x - start[0], (y - start[1]) * 1.4); if (far > reach) return null;
    const front = Math.max(0, 1 - (reach - far) / 90), pulse = still ? .5 : .5 + .5 * Math.sin(far * .03 - t * 5);
    return [a * clamp(.55 + .35 * pulse + front, 0, 1), front > .3 ? "255,255,255" : SILVER];
  });
  const [mx, my] = p.mountain, top = p.ground(mx, my + 6); // the mountain is where most of the silver is
  for (let i = 4; i > 0; i--) disc(g, mx, top, i * 46, `rgba(${SILVER},${.07 * a * (reach > Math.hypot(mx - start[0], my - start[1]) ? 1 : .2)})`);
  for (let i = 0; i < 70; i++) { // sparks come up out of the ground
    const line = nerves(p)[i * 7 % p.nerves.length], [x, y] = line[i * 5 % line.length], v = still ? hash(i, 2) : (t * .35 + hash(i, 1)) % 1; if (Math.hypot(x - start[0], (y - start[1]) * 1.4) > reach) continue;
    disc(g, x + Math.sin(t * 2 + i) * 4, p.ground(x, y) - v * 70, 1.9 * (1 - v), `rgba(${SILVER},${a * (1 - v)})`);
  }
  if (from !== null) { // where it went in
    const z = p.ground(...start) - 12, beat = still ? .7 : .7 + .3 * Math.sin(t * 23);
    for (let i = 4; i > 0; i--) disc(g, start[0], z, i * 17 * beat, `rgba(255,255,255,${.12 * a})`);
    for (let i = 0; i < 9; i++) { let x = start[0], y = z; const turn = i / 9 * 6.283 + Math.floor(t * 9) * 1.7; for (let j = 1; j < 6; j++) { const q = x + Math.cos(turn + (hash(i + j, Math.floor(t * 11)) - .5) * 1.8) * 13, r = y + Math.sin(turn + (hash(j, i + Math.floor(t * 11)) - .5) * 1.8) * 9; dab(g, x, y, q, r, 3 - j * .4, `rgba(236,242,255,${a})`); x = q; y = r; } }
  }
  g.restore();
}
// Every other year, light runs along it from the village out to where it ends.
export function pulses(p, g, scene, t) {
  if (!scene.towns.some(town => town.awake && town.alive && town.numb === null)) return;
  glow(g);
  const small = p.wide ? 1 : .62;
  draw(p, g, scene.houses, (x, y, n, far) => { const town = scene.towns[n]; if (!town.awake || !town.alive || town.numb !== null) return null; const wave = Math.max(0, Math.sin(far * .035 + (town.drilling ? 2.6 : -1.6) * t + n)) ** 8; // toward the village, if they're drilling
    return [.8 * wave * (1 - smooth(far / ((n === 2 ? 130 : 235) * small))), color(town.listeners)]; });
  g.restore();
}

// --- what each side builds ---
// A Listener spire: courses of pale stone that lean and curl like something that grew. tall is 0 to 1.
export function spire(g, x, z, s, tall, lit) {
  const high = (48 + 74 * tall) * s, rows = Math.round(high / (4.4 * s)), bend = v => Math.sin(v * 3.3) * 9 * s - v * v * 7 * s, wide = v => (13 * (1 - v) ** .72 + 1.6) * s;
  oval(g, x + 5 * s, z + 2 * s, 23 * s, 7 * s, "rgba(40,24,50,.35)");
  for (const way of [-1, 1]) for (let i = 0; i < 9; i++) { const v = i / 9, q = (i + 1) / 9; dab(g, x + way * (24 - 21 * Math.sin(v * 1.57)) * s, z - v * high * .42, x + way * (24 - 21 * Math.sin(q * 1.57)) * s, z - q * high * .42, (5 - v * 2) * s, way < 0 ? "#B9B2C4" : "#83788F"); } // two arches hold it up
  for (let j = 0; j < rows; j++) { const v = j / rows, w = wide(v), c = x + bend(v), y = z - v * high; dab(g, c - w * .8, y, c + w * .15, y - 1.4 * s, 5.4 * s, ["#D5CFDA", "#C2BACB", "#E4DFE4"][j % 3]); dab(g, c + w * .15, y - 1 * s, c + w * .85, y, 5.4 * s, ["#8B8098", "#7C718B"][j % 2]); }
  const seam = lit ? `rgb(${MINT})` : "#5C5470"; // a line of light that winds all the way up
  for (let j = 0; j < rows * 2; j++) { const at = v => [x + bend(v) + Math.sin(v * 15) * wide(v) * .8, z - v * high]; const v = j / rows / 2, q = (j + 1) / rows / 2; if (Math.cos(v * 15) < -.25) continue; if (lit) dab(g, ...at(v), ...at(q), 5 * s, `rgba(${MINT},.25)`); dab(g, ...at(v), ...at(q), 1.9 * s, seam); }
  dab(g, x, z, x, z - 9 * s, 7.6 * s, "#3A3148"); disc(g, x, z - 11 * s, 3.8 * s, "#3A3148"); if (lit) dab(g, x, z - 1 * s, x, z - 9 * s, 3.4 * s, "#D6FFF0");
  const tx = x + bend(1), ty = z - high; // it holds a light at the top, like an open hand
  for (const way of [-1, 1]) for (let i = 0; i < 5; i++) { const q = i / 5 * 2.2, r = (i + 1) / 5 * 2.2; dab(g, tx + way * Math.sin(q) * 6 * s, ty - (1 - Math.cos(q)) * 5 * s, tx + way * Math.sin(r) * 6 * s, ty - (1 - Math.cos(r)) * 5 * s, 2 * s, "#D5CFDA"); }
  disc(g, tx, ty - 6 * s, 3.2 * s, lit ? "#E4FFF6" : "#6F6680");
}
const spireTop = (x, z, s, tall) => [x + (Math.sin(3.3) * 9 - 7) * s, z - (54 + 74 * tall) * s], towerTop = (x, z, s, tall) => [x, z - (74 + 84 * tall) * s];
// A Driller tower: straight up, straight down into you, and sharp at both ends.
export function tower(g, x, z, s, tall, lit) {
  const high = (56 + 84 * tall) * s, X = u => x + u * s, neon = lit ? `rgb(${PINK})` : "#4C3A54";
  oval(g, x + 5 * s, z + 2 * s, 23 * s, 6 * s, "rgba(30,14,40,.45)");
  poly(g, [[X(12), z], [X(12), z - high * .52], [X(21), z - high * .44], [X(21), z]], "#2C2140"); poly(g, [[X(-20), z], [X(-20), z - high * .3], [X(-9), z - high * .38], [X(-9), z]], "#44345A");
  poly(g, [[X(-11), z], [X(-7), z - high * .86], [x, z - high], [x, z]], "#54426C"); poly(g, [[x, z], [x, z - high], [X(7), z - high * .86], [X(13), z]], "#2A1F3C");
  for (let j = 1; j < 9; j++) { const v = j / 9 * .84; dab(g, X(-9 + v * 3), z - v * high, X(-1.5), z - v * high, 1.8 * s, j % 3 ? "#6B5788" : "#7E6AA0"); if (hash(j, 4) > .35) dab(g, X(2), z - v * high, X(9.5 - v * 3), z - v * high, 1.6 * s, lit ? (j % 2 ? "#FFC2DE" : "#FF8ABF") : "#3C2F4C"); }
  const edges = [[-11, 0, -7, .86], [-7, .86, 0, 1], [0, 1, 7, .86], [7, .86, 13, 0], [-20, 0, -20, .3], [-20, .3, -9, .38], [21, 0, 21, .44], [21, .44, 12, .52]];
  for (const [a, b, c, d] of edges) { if (lit) dab(g, X(a), z - b * high, X(c), z - d * high, 5 * s, `rgba(${PINK},.24)`); dab(g, X(a), z - b * high, X(c), z - d * high, 1.6 * s, neon); }
  dab(g, x, z - high, x, z - high - 17 * s, 1.6 * s, neon); dab(g, x, z + 1 * s, x, z - high * .2, 4 * s, lit ? "#FFD6E9" : "#241A30");
}
// The part of them that moves.
export function spireLight(g, u, z, s, tall, t) { const [x, y] = spireTop(u, z, s, tall); glow(g); const beat = .5 + .5 * Math.sin(t * 1.1); disc(g, x, y, (15 + 5 * beat) * s, `rgba(${MINT},.16)`); disc(g, x, y, 7 * s, `rgba(${MINT},.35)`); for (let i = 0; i < 3; i++) { const v = (t * .16 + i / 3) % 1; g.strokeStyle = `rgba(${MINT},${.5 * (1 - v)})`; g.lineWidth = 1.5 * s; g.beginPath(); g.ellipse(x, y, (6 + v * 34) * s, (3 + v * 15) * s, 0, 0, 7); g.stroke(); } g.restore(); }
export function towerLight(g, u, z, s, tall, t) { const [x, y] = towerTop(u, z, s, tall); glow(g); const on = t % 2.4 < .3 ? 1 : .35; disc(g, x, y, 11 * s, `rgba(${PINK},${.4 * on})`); disc(g, x, y, 2.6 * s, `rgba(255,226,240,${on})`); const v = (t * .55) % 1, h = mix(y, z, v); dab(g, x, h, x, h + 13 * s, 3.4 * s, `rgba(255,190,220,${.85 * Math.sin(v * 3.14)})`); g.restore(); } // light runs down it, into the ground

// A house shows whose it is: a curl of mint over the door, or a sharp pink mast on the roof.
export function houseSign(g, x, z, s, side) {
  if (side === "Listener") for (const [w, c] of [[4.6, `rgba(${MINT},.28)`], [1.7, `rgb(${MINT})`]]) { g.strokeStyle = c; g.lineWidth = w * s; g.beginPath(); g.arc(x + 17 * s, z - 25 * s, 5 * s, 2.4, 7.4); g.stroke(); }
  else for (const [w, c] of [[4.6, `rgba(${PINK},.28)`], [1.7, `rgb(${PINK})`]]) { dab(g, x + 17 * s, z - 24 * s, x + 17 * s, z - 52 * s, w * s, c); dab(g, x + 13 * s, z - 44 * s, x + 21 * s, z - 44 * s, w * s, c); }
}
// And so does everyone in it: a small light on their chest.
export function badge(g, x, y, k, side) { const c = side === "Listener" ? MINT : PINK; disc(g, x, y, 3.2 * k, `rgba(${c},.28)`); disc(g, x, y, 1.3 * k, `rgb(${c})`); }

// --- what you do ---
// Silver you've pushed up out of the ground. It stays there while they're still using it.
export function gift(g, x, z, s, age) {
  const left = 1 - clamp(age / 12, 0, .7);
  oval(g, x, z + 2 * s, 27 * s, 9 * s, "rgba(40,24,50,.3)"); oval(g, x, z, 24 * s, 8 * s, "#7A6A80");
  for (const [u, h, lean, w] of [[-14, 17, -6, 7], [12, 22, 7, 8], [-5, 34, -3, 9], [5, 27, 3, 8], [-1, 13, -1, 8], [18, 10, 6, 5]]) {
    const a = x + u * s, b = a + lean * s, top = z - h * s * left, r = w * .5 * s;
    poly(g, [[a - r, z + 2 * s], [b - r * .7, top + 5 * s], [b, top], [a, z + 3 * s]], "#EEF2FF"); poly(g, [[a, z + 3 * s], [b, top], [b + r * .7, top + 5 * s], [a + r, z + 2 * s]], "#98A2C4"); dab(g, a, z, b, top + 3 * s, 1.1 * s, "#FFFFFF");
  }
}
// It comes up shining, with everything around it lit from below. u goes from 0 to 1.
export function risingSilver(p, g, n, [x, y], u, t) {
  const z = p.ground(x, y), s = p.size(y) * (p.wide ? 1.4 : 1), a = Math.sin(clamp(u, 0, 1) * 3.14);
  glow(g);
  draw(p, g, [], (q, r, near, far) => near === n ? [a * Math.max(0, 1 - Math.abs(far - (1 - u) * 260) / 120), SILVER] : null); // it gathers from all around
  for (let i = 0; i < 26; i++) { const lean = (hash(i, 3) - .5) * 130 * s; poly(g, [[x + (hash(i, 4) - .5) * 26 * s - 2, z], [x + lean - 5 * s, z - (90 + hash(i, 5) * 150) * s * a], [x + lean + 5 * s, z - (90 + hash(i, 5) * 150) * s * a]], `rgba(${SILVER},${.09 * a})`); }
  for (let i = 0; i < 60; i++) { const v = (t * .4 + hash(i, 6)) % 1; disc(g, x + (hash(i, 7) - .5) * 90 * s, z - v * 130 * s, 2.2 * s * (1 - v), `rgba(${SILVER},${a * (1 - v)})`); }
  for (let i = 4; i > 0; i--) oval(g, x, z, 17 * i * s, 7 * i * s, `rgba(${SILVER},${.13 * a})`);
  g.restore();
}
// Going numb: the light runs out of the ground toward you, and leaves the village in the dark. u goes from 0 to 1.
export function goingNumb(p, g, n, u, listeners) {
  const r = (n === 2 ? 150 : 260) * (p.wide ? 1 : .66), edge = r * (1 - smooth(u * 1.25));
  numbGround(p, g, n, 1.6 * smooth(u * 1.6));
  glow(g); draw(p, g, [], (x, y, near, far) => near === n ? [far < edge ? .9 : Math.max(0, 1 - (far - edge) / 40) * .7 * (1 - u), color(listeners)] : null); g.restore();
}
// Yes goes out from them in rings of light, and lights every vein it passes. No closes in, and they go dark.
export function answering(p, g, n, said, u, t) {
  const [x, y] = p.towns[n], z = p.ground(x, y) + 4, big = (n === 2 ? 190 : 330) * (p.wide ? 1 : .66), yes = said === "yes", c = yes ? "160,255,214" : "255,120,150", a = Math.sin(clamp(u, 0, 1) * 3.14);
  g.fillStyle = `rgba(14,8,40,${.44 * a})`; g.fillRect(-p.W, -p.H, p.W * 3, p.H * 3);
  glow(g);
  for (let i = 0; i < (yes ? 4 : 2); i++) { const v = clamp(u * 1.5 - i * (yes ? .16 : .3), 0, 1), r = big * (yes ? v : 1 - v), k = v > 0 && v < 1 ? Math.sin(v * 3.14) : 0; for (const [w, b] of [[yes ? 16 : 22, .16], [yes ? 5 : 8, .75]]) { g.strokeStyle = `rgba(${c},${b * k})`; g.lineWidth = w; g.beginPath(); g.ellipse(x, z, r * 1.3, r * .6, 0, 0, 7); g.stroke(); } }
  draw(p, g, [], (q, r, near, far) => near === n || yes ? [a * (yes ? Math.max(0, 1 - Math.abs(far - u * 1.4 * big) / 130) : Math.max(0, 1 - Math.abs(far - (1 - u) * big) / 60)), c] : null);
  if (yes) for (let i = 0; i < 12; i++) dab(g, x + (i - 5.5) * 5, z, x + (i - 5.5) * 13, z - 330 * a, 9, `rgba(${c},${.07 * a})`);
  g.restore();
}
// Somebody has asked you something, and they're waiting. A thread of light goes up and comes back with nothing.
export function asking(g, x, z, s, t) {
  glow(g);
  for (let i = 0; i < 26; i++) { const v = i / 26, at = q => [x + Math.sin(q * 7 - t * 1.7) * 7 * q * s, z - q * 120 * s]; dab(g, ...at(v), ...at(v + 1 / 26), (3.4 - v * 2.6) * s, `rgba(255,232,168,${(1 - v) * (.35 + .45 * Math.max(0, Math.sin(v * 9 - t * 3)))})`); }
  for (let i = 0; i < 3; i++) { const v = 1 - (t * .22 + i / 3) % 1; g.strokeStyle = `rgba(255,232,168,${.7 * (1 - v)})`; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(x, z, (6 + v * 46) * s, (3 + v * 19) * s, 0, 0, 7); g.stroke(); }
  g.restore();
}

// --- from far away ---
// The silver over the whole planet, as lines of spots on a ball. Every valley's nerves reach all the others.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
export function planetNerves(valleys) {
  const lines = [], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const walk = (at, way, steps, thick, seed, to = null) => {
    const line = [];
    for (let i = 0; i < steps && thick > .3; i++) {
      line.push({ at, thick });
      if (to) { if (dot(at, to) > .998) break; const want = unit(to.map((c, k) => c - at[k] * dot(at, to))); way = unit(way.map((c, k) => c + want[k] * .5)); }
      const side = cross(at, way), turn = (hash(i, seed) - .5) * .95; way = unit(way.map((c, k) => c * Math.cos(turn) + side[k] * Math.sin(turn)));
      at = unit(at.map((c, k) => c * Math.cos(.045) + way[k] * Math.sin(.045))); way = unit(way.map((c, k) => c - at[k] * dot(at, way)));
      if (thick > .7 && i % 4 === 3) walk(at, unit(way.map((c, k) => c + cross(at, way)[k] * (hash(i, seed + 2) > .5 ? 1.1 : -1.1))), 14, thick * .6, seed * 5 + i);
      thick *= to ? .995 : .95;
    }
    lines.push(line);
  };
  valleys.forEach((v, n) => {
    const any = unit(cross(v.at, [.3, 1, .2])), other = cross(v.at, any);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + n; walk(v.at, any.map((c, k) => c * Math.cos(a) + other[k] * Math.sin(a)), 20, 1.3, 100 + n * 17 + i); }
    for (const w of valleys.slice(n + 1)) walk(v.at, unit(w.at.map((c, k) => c - v.at[k] * dot(v.at, w.at))), 80, 1.5, 300 + n * 7 + w.n, w.at);
  });
  for (const line of lines) for (const q of line) { const far = valleys.map(v => Math.acos(clamp(dot(v.at, q.at), -1, 1))); q.near = far.indexOf(Math.min(...far)); q.far = far[q.near]; }
  return lines;
}
// currents are the valleys where somebody ran a current this year, and it spreads from each of them. awake says, for each valley,
// null, or how many of the people who know are Listeners, from 0 to 1.
export function farNerves(globe, g, { currents, awake }, u, t, S, still) {
  if (!currents.length && awake.every(a => a === null)) return;
  globe.nerves ??= planetNerves(globe.valleys);
  const [cx, cy] = globe.middle(), R = globe.R, lit = currents.length ? still ? .9 : smooth(u * 4) * (1 - .75 * smooth((u - .8) / .2)) : 0, reach = still ? 9 : u * 4.2;
  if (lit) { g.fillStyle = `rgba(12,6,36,${.5 * lit})`; g.beginPath(); g.arc(cx, cy, R * 1.01, 0, 7); g.fill(); }
  glow(g);
  for (const line of globe.nerves) { let last = null; for (const q of line) {
    const at = globe.place(q.at, 1.002), side = awake[q.near], home = side === null ? 0 : .85 * (1 - smooth(q.far / .34)); let a = 0, front = 0;
    if (lit) for (const c of currents) { const far = Math.acos(clamp(dot(globe.valleys[c].at, q.at), -1, 1)); if (far < reach) { a = Math.max(a, lit * (.7 + .3 * Math.sin(far * 9 - t * 5))); front = Math.max(front, 1 - (reach - far) / .3); } }
    if (last?.z > .03 && at.z > .03 && Math.max(a, home) > .03) { const c = a > home ? front > 0 ? "255,255,255" : SILVER : color(side), k = Math.max(a, home) * (.4 + .6 * at.z), w = q.thick * S; dab(g, last.x, last.y, at.x, at.y, 6 * w, `rgba(${c},${.16 * k})`); dab(g, last.x, last.y, at.x, at.y, 1.7 * w, `rgba(${c},${.95 * k})`); }
    last = at;
  } }
  g.restore();
}

// --- the old paintings of all this. p is the painter, fig draws one person, and around draws a circle of them ---
export function recall(p, g, { kind, x, y, z, variant, cast }, fig, around) {
  const s = p.size(y), stars = () => { for (let i = 0; i < 50; i++) disc(g, x + (hash(i, 1) - .5) * 460, z - 90 - hash(i, 2) * 150, .8 + hash(i, 3), "rgba(240,238,255,.8)"); };
  const vein = (c, power) => { glow(g); for (let i = 0; i < 9; i++) { let u = x, v = z + 10; const turn = i / 9 * 6.283 + .3; for (let j = 0; j < 13; j++) { const a = turn + (hash(i, j) - .5) * 1.5, q = u + Math.cos(a) * 17, r = v + Math.sin(a) * 7; dab(g, u, v, q, r, (12 - j * .7), `rgba(${c},${.13 * power})`); dab(g, u, v, q, r, (3.6 - j * .22), `rgba(${c},${.9 * power})`); u = q; v = r; } } for (let i = 4; i > 0; i--) oval(g, x, z + 8, 24 * i, 9 * i, `rgba(${c},${.13 * power})`); g.restore(); };
  if (kind === "vein") { // variant is what they think happened that night: it flinched, it was kind, or it was only metal
    stars(); vein(variant === "cruel" ? PINK : variant === "cold" ? "150,156,180" : variant === "kind" ? MINT : SILVER, variant === "cold" ? .5 : 1);
    dab(g, x, z + 6, x, z - 52, 5, "#5A3A38"); dab(g, x - 17, z + 9, x, z - 50, 4, "#5A3A38"); dab(g, x + 17, z + 9, x, z - 50, 4, "#6A4640"); dab(g, x, z - 48, x, z + 2, 2.4, "#E0A04C"); // the drill, with copper wire on it
    around(Math.max(9, cast), 88, 30, i => variant === "cold" ? i % 2 ? "" : "out" : i % 3 ? "up" : "kneel");
  }
  if (kind === "ore") { if (variant === "cruel") vein(PINK, .7); else vein(SILVER, .8); gift(g, x, z + 6, s * 2.3, 0); around(Math.max(8, cast), 84, 28, i => variant === "cruel" ? i % 2 ? "out" : "" : i % 3 ? "up" : "kneel"); }
  if (kind === "parting") { // two crowds, and the ground between them
    spire(g, x - 128, z - 6, s * .9, .5, true); tower(g, x + 128, z - 6, s * .9, .5, true);
    for (let i = 0; i < 5; i++) { fig(x - 40 - (i % 3) * 17, y + 8 + (i >> 1) * 9, i, i ? "" : "out", 1); fig(x + 40 + (i % 3) * 17, y + 8 + (i >> 1) * 9, i + 5, i ? "" : "out", -1); }
    for (let i = 0; i < 14; i++) dab(g, x + (hash(i, 4) - .5) * 14, z - 12 + i * 5, x + (hash(i + 1, 4) - .5) * 14, z - 7 + i * 5, 3.4, "#2A1C34");
  }
  if (kind === "call") { stars(); asking(g, x, z, 1.6, variant === "cold" ? 1 : 2.2); if (variant === "kind") vein(MINT, .8); if (variant === "cruel") vein(PINK, .6); around(Math.max(8, cast), 74, 26, i => i % 2 ? "kneel" : "up"); }
}
