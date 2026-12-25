// What makes the planet smaller: roads, market towns, ships and airships. The planet and the valleys both use
// this, so a road looks the same from far away and from up close. roads.py decides who has what.
import { mix, hash, dab, oval, lamp } from "./paint.js";

const EARTH = ["#C8A070", "#B88C60", "#D8B484", "#A87C56"], PAVED = ["#C4B6C2", "#A898AC", "#D2C4C6", "#B4A4B4"], EDGE = "rgba(74,48,56,.5)";
const AWNINGS = [["#B8506A", "#F0E0C8"], ["#3F8A9A", "#F0E0C8"], ["#D8963F", "#F6EAD0"]];
const FLAGS = ["#D8963F", "#B8506A", "#3F8A9A", "#F0E0C8"];

// A road in a valley. from is where it comes over the hills, and to is the edge of the village.
// A shake leaves holes in it, and grass comes up in them.
export function road(p, g, { from, to, long }, { broken, paved }) {
  const n = Math.max(8, Math.round(long / 6)), colors = paved ? PAVED : EARTH, [ux, uy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const at = u => { const bend = Math.sin(u * Math.PI) * Math.sin(u * 5 + from[0]) * 9; return [mix(from[0], to[0], u) - uy * bend, mix(from[1], to[1], u) + ux * bend]; };
  const gone = i => broken && hash(Math.floor(i / 3), Math.round(from[1])) < .5;
  for (const layer of [0, 1]) for (let i = 0; i < n; i++) {
    const [x, y] = at(i / n), [a, b] = at((i + 1.3) / n), s = p.size(y), z = p.ground(x, y), c = p.ground(a, b), fade = i / n > .85 ? 1 - (i / n - .85) * 4 : 1; // it narrows into the village green
    if (gone(i)) { if (layer) { dab(g, x - 5 * s, z - 1, x + 4 * s, z + 2, 3 * s, "rgba(58,30,50,.55)"); if (i % 2) dab(g, x + 3 * s, z + 3 * s, x + 4 * s, z - 4 * s, 2.6 * s, "#7FA866"); } continue; }
    if (!layer) { dab(g, x, z + 1.5 * s, a, c + 1.5 * s, 14 * s * fade, EDGE); continue; }
    for (const side of [-1, 0, 1]) { const u = side * 3.4 * s * fade, k = hash(i, side + 4) * 3; dab(g, x - uy * u + k * ux, z + ux * u + k * uy, a - uy * u, c + ux * u, 4.4 * s * fade, colors[Math.floor(hash(i, side + 9) * 4)]); }
    if (paved && i % 2) dab(g, x + uy * 4 * s, z - ux * 4 * s, x - uy * 4 * s, z + ux * 4 * s, 1 * s, "rgba(74,48,66,.4)");
  }
}

// Three stalls under striped cloth, with flags between them. Nobody's there once the traders stop coming, so it's taken down.
export function market(g, x, z, s) {
  oval(g, x, z + 2 * s, 46 * s, 11 * s, "rgba(40,24,50,.3)");
  for (let i = 0; i < 22; i++) dab(g, x + (hash(i, 201) - .5) * 80 * s, z + (hash(i, 202) * 10 - 2) * s, x + (hash(i, 201) - .5) * 80 * s + 6 * s, z + (hash(i, 202) * 10 - 2) * s, 4 * s, EARTH[i % 4]);
  [[-27, -7], [25, -8], [0, 3]].forEach(([u, v], n) => stall(g, x + u * s, z + v * s, s, n));
  for (const u of [-45, 45]) { dab(g, x + u * s, z, x + u * s, z - 41 * s, 2 * s, "#5A3A32"); lamp(g, x + u * s, z - 42 * s, 2 * s, .85); }
  for (let i = 0; i <= 14; i++) { const u = i / 14, sag = Math.sin(u * Math.PI) * 7, a = x + (-45 + u * 90) * s, b = z - (40 - sag) * s; if (i < 14) dab(g, a, b, a + 6.4 * s, z - (40 - Math.sin((i + 1) / 14 * Math.PI) * 7) * s, .9 * s, "#4A3038"); if (i && i < 14) dab(g, a, b + 1 * s, a + 1 * s, b + 5 * s, 3.2 * s, FLAGS[i % 4]); }
}
function stall(g, x, z, s, n) {
  const cloth = AWNINGS[n];
  for (const u of [-12, 12]) dab(g, x + u * s, z, x + u * s, z - 22 * s, 1.8 * s, "#5A3A32");
  for (let i = 0; i < 5; i++) dab(g, x + (-10 + i * 5) * s, z - 5 * s, x + (-7 + i * 5) * s, z - 5 * s, 6 * s, ["#7A5044", "#6A4640"][i % 2]);
  dab(g, x - 13 * s, z - 9 * s, x + 13 * s, z - 9 * s, 2.4 * s, "#C89A72");
  for (let i = 0; i < 6; i++) dab(g, x + (-10 + i * 4) * s, z - 11.4 * s, x + (-9 + i * 4) * s, z - 12 * s, 3.4 * s, [["#D8963F", "#B8322E", "#A9BC6E"], ["#EAD9B8", "#C89A4A", "#EFD08A"], ["#C46A4A", "#7CC4A8", "#E0B060"]][n][i % 3]);
  for (let i = 0; i < 7; i++) { const u = -15 + i * 5; dab(g, x + u * .72 * s, z - 28 * s, x + u * s, z - 20 * s, 5 * s, cloth[i % 2]); }
  dab(g, x - 10 * s, z - 29 * s, x + 10 * s, z - 29 * s, 1.5 * s, "rgba(255,246,224,.6)");
}

// A ship for the open sea: a high wooden hull and three masts. way is 1 when it's sailing right.
export function ship(g, x, y, s, way, t, sails = true) {
  const roll = Math.sin(t * 1.2 + x * .1) * .9 * s, X = u => x + way * u * s, Y = v => y - v * s + roll, cloth = ["#EAD9B8", "#F6EAD0", "#D9BE94"];
  for (let i = 0; i < 9; i++) { const u = -24 + i * 5.4; dab(g, X(u), y + (4 + hash(i, 211) * 3) * s, X(u + 6), y + (4 + hash(i, 212) * 3) * s, 2.2 * s, `rgba(214,240,236,${.35 + hash(i, 213) * .35})`); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const w = 17 - (2 - j) * 2.4, u = -w + i * w / 3; dab(g, X(u), Y(j * 3.4 - 1 + (Math.abs(u) > 11 ? 1.6 : 0)), X(u + w / 3), Y(j * 3.4 - 1 + (Math.abs(u + w / 3) > 11 ? 1.6 : 0)), 4.6 * s, ["#5A3A32", "#7A5044", "#4A3034"][(i + j) % 3]); }
  dab(g, X(-17), Y(10), X(17), Y(10), 1.7 * s, "#D8A47C"); dab(g, X(-18), Y(11), X(-11), Y(12), 5 * s, "#7E5648"); dab(g, X(16), Y(9), X(26), Y(15), 1.7 * s, "#5A3A32");
  for (const [u, h] of [[-10, 32], [1, 41], [11, 33]]) {
    dab(g, X(u), Y(9), X(u), Y(h), 1.7 * s, "#4A3034");
    for (const [low, tall] of [[13, .52], [h * .62, .3]]) for (let i = 0; i < 4; i++) { const v = low + i * h * tall / 4; if (sails) dab(g, X(u - 4.4), Y(v), X(u + 5 + Math.sin(i) * 1.4), Y(v - .4), h * tall / 4 * 1.25 * s, cloth[(i + (u > 0)) % 3]); else if (!i) dab(g, X(u - 5), Y(v + 5), X(u + 5), Y(v + 5), 2.4 * s, cloth[2]); } // rolled up while it's tied to the bank
    dab(g, X(u), Y(h + 1), X(u - 6), Y(h - .4), 2 * s, "#B8506A");
  }
  lamp(g, X(-17), Y(15), 1.6 * s, .85);
}

// What traders bring once there's a road: an ox pulling a cart. turn is how far the wheels have gone round.
export function cart(g, x, z, s, way, turn) {
  const X = u => x - way * u * s;
  oval(g, X(8), z + 1, 14 * s, 3 * s, "rgba(30,16,40,.35)");
  dab(g, X(-8), z - 8 * s, X(4), z - 7 * s, 1.6 * s, "#5A3A32");
  for (let i = 0; i < 4; i++) dab(g, X(3 + i * 4), z - 8 * s, X(6 + i * 4), z - 8 * s, 5 * s, ["#7A5044", "#6A4640"][i % 2]);
  for (const [u, v, c] of [[5, 13, "#C89A4A"], [10, 14, "#EAD9B8"], [15, 13, "#B8506A"], [8, 17, "#E0B860"], [13, 17.6, "#C89A72"]]) dab(g, X(u), z - v * s, X(u + 2), z - v * s, 5 * s, c);
  const cy = z - 4.4 * s, r = 4.6 * s; g.strokeStyle = "#4A3034"; g.lineWidth = 1.7 * s; g.beginPath(); g.arc(X(10), cy, r, 0, 7); g.stroke();
  for (let i = 0; i < 3; i++) { const a = turn + i * Math.PI / 3; dab(g, X(10) - Math.cos(a) * r, cy - Math.sin(a) * r, X(10) + Math.cos(a) * r, cy + Math.sin(a) * r, 1 * s, "#C89A72"); }
}

// --- from far away ---
// A road over the planet. spots are places along it, each with x, y, seen and wet. done is how much has been built.
// broken has a 0 or a 1 in it if you've shaken that end.
export function farRoad(g, spots, S, { done, broken }) {
  const last = spots.length - 1;
  for (const [wide, dark] of [[4.6, true], [2.5, false]]) for (let i = 0; i < last * done; i++) {
    const p = spots[i], q = spots[i + 1], u = i / last;
    if (!p.seen || !q.seen) continue;
    if (broken.includes(0) && u < .3 && hash(i, 5) < .72 || broken.includes(1) && u > .7 && hash(i, 6) < .72) continue;
    if (p.wet) { if (!dark && i % 3 === 0) dab(g, p.x, p.y, mix(p.x, q.x, .7), mix(p.y, q.y, .7), 1.5 * S, "rgba(226,240,232,.6)"); continue; } // boats wait here
    dab(g, p.x, p.y + (dark ? .6 * S : 0), q.x, q.y + (dark ? .6 * S : 0), wide * S, dark ? "rgba(74,44,52,.62)" : EARTH[Math.floor(hash(i, 7) * 3)]);
  }
}
// Where the ships go: a wake that never quite closes.
export function seaLane(g, spots, S, t) {
  for (let i = 0; i < spots.length - 1; i++) { const p = spots[i], q = spots[i + 1]; if (p.seen && q.seen && p.wet) dab(g, p.x, p.y + Math.sin(i * 1.3) * 1.4 * S, mix(p.x, q.x, .6), mix(p.y, q.y, .6), 1.6 * S, `rgba(214,246,244,${.3 + .22 * Math.sin(i * .9 - t * 1.5)})`); }
}
// An airship route: a thread in the air above the clouds.
export function airRoute(g, spots, S) {
  for (let i = 0; i < spots.length - 1; i += 2) { const p = spots[i], q = spots[i + 1]; if (p.seen && q.seen) dab(g, p.x, p.y, q.x, q.y, 1.5 * S, "rgba(255,196,150,.6)"); }
}
// A market town, from up there: one striped roof.
export function farMarket(g, x, y, S) {
  oval(g, x, y + S, 9 * S, 2.6 * S, "rgba(24,14,40,.34)");
  for (const u of [-5, 5]) dab(g, x + u * S, y, x + u * S, y - 8 * S, 1.2 * S, "#5A3A32");
  dab(g, x - 5 * S, y - 3 * S, x + 5 * S, y - 3 * S, 3 * S, "#7A5044");
  for (let i = 0; i < 5; i++) dab(g, x + (-6 + i * 3) * .8 * S, y - 11 * S, x + (-6 + i * 3) * S, y - 7.6 * S, 3 * S, AWNINGS[0][i % 2]);
}
