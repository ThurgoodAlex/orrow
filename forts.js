// What war looks like once the ages change it: horses, forts, torn-up ground, and an army caught in the hills.
// The planet and the valleys both use this. arms.py decides who has what.
import { mix, hash, dab, disc, oval, poly, lamp } from "./paint.js";
import { cannon, weeds } from "./works.js";

const COATS = [["#7A4A34", "#A06A48", "#3A2430"], ["#4E3A40", "#74545A", "#241A2C"], ["#B98A62", "#DDB88C", "#F0E4CC"], ["#8E8298", "#C9BCC8", "#4A3E52"]]; // each has a dark side, a light side and a mane
const WOOD = ["#6A4640", "#7E5648", "#5A3A32", "#8A6250"], STONE = ["#A898AC", "#8E809A", "#C4B6C2", "#9C8CA2"], GRASS = ["#5E8A5A", "#7FA866", "#A9BC6E"], MUD = ["#5C3E44", "#7A5048", "#4A303C", "#8E6250"];

// A horse. way is 1 when it's facing right, and step and gait are the same as for people. low is for grazing.
export function horse(g, x, z, s, way, { step = 0, gait = 0, seed = 0, low = false, shade = true } = {}) {
  const X = u => x + way * u * s, bob = Math.abs(Math.sin(step)) * 1.2 * gait, Y = v => z - (v + bob) * s, [dark, light, mane] = COATS[Math.floor(hash(seed, 61) * COATS.length)];
  if (shade) oval(g, x, z + 1, 14 * s, 3 * s, "rgba(30,16,40,.35)");
  for (const [i, u] of [-7.4, 6.4, -5, 8.4].entries()) { // the two legs on the far side go on first
    const swing = Math.sin(step + [0, 3.1, 2.4, 5.5][i]) * 4.4 * gait, up = Math.max(0, Math.cos(step + [0, 3.1, 2.4, 5.5][i])) * 2.6 * gait, c = i < 2 ? mane === "#F0E4CC" ? "#8A6250" : "#33222E" : dark;
    dab(g, X(u), Y(9), X(u + swing * .4 + .8), z - (4.6 + up * .5) * s, 2.7 * s, c); dab(g, X(u + swing * .4 + .8), z - (4.6 + up * .5) * s, X(u + swing), z - up * s, 1.9 * s, c);
  }
  const blow = Math.sin(step * .5) * 2 * gait;
  dab(g, X(-9), Y(14.5), X(-13 - gait * 2.4), Y(9 + blow + gait * 3), 2.6 * s, mane); dab(g, X(-10), Y(14), X(-12.6 - gait * 3), Y(6.6 + blow + gait * 4), 1.7 * s, mane);
  for (let i = 0; i < 5; i++) dab(g, X(-8.6 + i * 3.4), Y(11.4 + (i % 4 ? 0 : .7)), X(-5.4 + i * 3.4), Y(11.4 + (i > 2 ? .8 : 0)), 7 * s, i % 2 ? dark : light);
  dab(g, X(-7), Y(14.2), X(6), Y(14.4), 1.8 * s, light); dab(g, X(-4), Y(8.4), X(5), Y(8.6), 1.7 * s, "rgba(40,20,44,.35)");
  const [hx, hy] = low ? [14.5, 3.4] : [14.4, 21.4]; // where its head is
  dab(g, X(8), Y(12.6), X(low ? 13 : 12), Y(low ? 6 : 19.4), 5 * s, dark); dab(g, X(8.6), Y(13.4), X(low ? 13 : 12.4), Y(low ? 7 : 20), 2.4 * s, light);
  dab(g, X(hx - 1), Y(hy), X(hx + (low ? 1.6 : 3.8)), Y(hy - (low ? 2.4 : 2.6)), 3.6 * s, dark); dab(g, X(hx - .6), Y(hy + .8), X(hx + (low ? 1.6 : 3)), Y(hy - 1.4), 1.4 * s, light);
  for (let i = 0; i < 4; i++) { const u = i / 3; dab(g, X(mix(6.4, low ? 11.4 : 10.6, u)), Y(mix(15.6, low ? 8.6 : 22.4, u)), X(mix(5, low ? 10.6 : 8.4, u) - gait), Y(mix(13.4, low ? 6.4 : 19.6, u)), 1.9 * s, mane); }
  dab(g, X(hx - .8), Y(hy + 1.6), X(hx - 1.2), Y(hy + 4), 1.4 * s, dark);
}
// Where someone who's riding sits, above the ground.
export const SADDLE = 9.4;

// Horses behind a rail fence. out is when their riders have taken most of them.
export function paddock(g, x, z, s, { seed, out }) {
  for (let i = 0; i < 26; i++) { const u = hash(i, 301) * 60 - 30, v = hash(i, 302) * 15 - 5; dab(g, x + u * s, z + v * s, x + (u + 5) * s, z + (v - .6) * s, 4.4 * s, ["#B89460", "#A9A062", "#C8A870", "#8FA45E"][i % 4]); }
  const rail = (a, b, y) => { for (let u = a; u <= b; u += 10) { dab(g, x + u * s, z + (y + 1) * s, x + u * s, z + (y - 9) * s, 2.4 * s, WOOD[Math.abs(u) % 3]); if (u < b) for (const v of [4, 7.6]) dab(g, x + u * s, z + (y - v) * s, x + (u + 10) * s, z + (y - v + hash(u + 40, v) - .5) * s, 1.6 * s, v > 5 ? "#C89A72" : "#8A6250"); } };
  rail(-34, 36, -8);
  const herd = [[-15, 0, 1, true], [14, -2, -1, false], [2, 6, 1, true]].slice(0, out ? 1 : 3);
  for (const [i, [u, v, way, low]] of herd.entries()) horse(g, x + u * s, z + v * s, s * .92, way, { seed: seed * 7 + i, low });
  rail(-34, 6, 12);
}

// A fort. In the Iron Age it's logs around a tower. Later it's stone, and it gets guns. way is where strangers come from.
export function fort(g, x, z, s, { stone, guns, lit }, way) {
  const X = u => x + way * u * s;
  oval(g, x, z + 4 * s, 46 * s, 11 * s, "rgba(40,24,50,.36)");
  for (let i = 0; i < 24; i++) { const u = hash(i, 311) * 84 - 42; dab(g, x + u * s, z + (hash(i, 312) * 12 - 2) * s, x + (u + 6) * s, z + (hash(i, 312) * 12 - 2.4) * s, 4 * s, ["#B88C60", "#C8A070", "#A87C56"][i % 3]); }
  if (!stone) {
    logs(g, X, z - 9 * s, s, -30, 30, 15, 1); // the back wall
    for (const u of [-6, 14]) dab(g, X(u), z - 2 * s, X(u + (u < 0 ? 3 : -3)), z - 38 * s, 3.4 * s, "#5A3A32");
    dab(g, X(-4), z - 12 * s, X(12), z - 26 * s, 1.8 * s, "#7E5648"); dab(g, X(12), z - 12 * s, X(-3), z - 26 * s, 1.8 * s, "#7E5648");
    for (let i = 0; i < 5; i++) dab(g, X(-5 + i * 4.4), z - 39 * s, X(-3 + i * 4.4), z - 39.4 * s, 7 * s, WOOD[i % 4]);
    dab(g, X(-8), z - 43 * s, X(17), z - 43 * s, 1.8 * s, "#D8A47C");
    for (const u of [-6, 15]) dab(g, X(u), z - 40 * s, X(u), z - 54 * s, 1.8 * s, "#5A3A32");
    for (let i = 0; i < 7; i++) { const v = i / 6; dab(g, X(-10 + v * 27), z - (54 + Math.sin(v * Math.PI) * 6) * s, X(-7 + v * 27), z - (52 + Math.sin(v * Math.PI) * 9) * s, 5.4 * s, ["#C89A4A", "#A87838", "#DDB866"][i % 3]); } // thatch
    if (lit) lamp(g, X(4), z - 47 * s, 1.9 * s, .9);
    flag(g, X, z - 58 * s, 4, s);
    logs(g, X, z + 3 * s, s, -38, 40, 18, 2);
    return;
  }
  const block = (a, b, base, rows, seed) => { // courses of stone, darker on the side away from the light
    for (let j = 0; j < rows; j++) for (let u = a, i = 0; u < b; u += 6.4, i++) dab(g, X(u + (j % 2) * 1.6), z - (base + j * 4.6) * s, X(Math.min(b, u + 4.6 + (j % 2) * 1.6)), z - (base + .4 + j * 4.6) * s, 5 * s, u > b - 7 ? "#6E607E" : STONE[(i * 2 + j + seed) % 4]);
    const top = base + rows * 4.6; for (let u = a; u <= b; u += 8) dab(g, X(u), z - top * s, X(u + 2.4), z - top * s, 5 * s, "#D2C4C6"); // and teeth along the top
    dab(g, X(a), z - (top - 3) * s, X(b), z - (top - 3) * s, 1.3 * s, "#EADCD8");
  };
  block(-13, 13, 6, 10, 1);
  for (const u of [-4, 6]) { dab(g, X(u), z - 34 * s, X(u), z - 40 * s, 2.6 * s, "#2A1C30"); if (lit) dab(g, X(u), z - 35 * s, X(u), z - 38 * s, 1.5 * s, "#FFD27A"); }
  flag(g, X, z - 54 * s, 0, s);
  block(-41, -27, 0, 6, 2); block(27, 41, 0, 6, 0); block(-27, 27, -3, 4, 3);
  dab(g, X(0), z + 2 * s, X(0), z - 9 * s, 10 * s, "#3A2430"); for (const u of [-3, 0, 3]) dab(g, X(u), z + 2 * s, X(u), z - 9 * s, 1.5 * s, "#7E5648"); dab(g, X(-5), z - 12.6 * s, X(5), z - 12.6 * s, 2.2 * s, "#EADCD8");
  if (lit) for (const u of [-9, 9]) lamp(g, X(u), z - 10 * s, 1.6 * s, .9);
  if (guns) for (const [u, v] of [[34, 30], [-34, 30], [18, -2]]) cannon(g, X(u), z - v * s, s * .95, way);
}
function logs(g, X, z, s, a, b, tall, seed) {
  for (let u = a, i = 0; u <= b; u += 4.4, i++) { const h = tall + hash(i, seed + 320) * 3; dab(g, X(u), z, X(u + hash(i, seed + 321) - .5), z - h * s, 4.6 * s, WOOD[(i * 3 + seed) % 4]); dab(g, X(u - 1), z - s, X(u - 1), z - h * s, 1.2 * s, "#B98A6A"); dab(g, X(u), z - h * s, X(u), z - (h + 4) * s, 1.9 * s, "#E0C0A0"); }
  for (const v of [6, tall - 4]) dab(g, X(a), z - v * s, X(b), z - v * s, 1.7 * s, "#4A3034");
}
function flag(g, X, z, u, s) {
  dab(g, X(u), z + 6 * s, X(u), z - 15 * s, 1.8 * s, "#3A2430");
  poly(g, [[X(u), z - 15 * s], [X(u - 15), z - 12 * s], [X(u - 9), z - 8.6 * s], [X(u - 15), z - 5 * s], [X(u), z - 4 * s]], "#D8963F"); dab(g, X(u - 1), z - 13 * s, X(u - 10), z - 11 * s, 1.6 * s, "rgba(255,240,206,.6)");
}
// What's left of one. age is how many years ago it came down.
export function fallenFort(g, x, z, s, stone, age, seed) {
  oval(g, x, z + 3 * s, 44 * s, 10 * s, "rgba(40,24,50,.32)");
  for (let i = 0; i < 20; i++) { const u = hash(i, 331) * 78 - 39; dab(g, x + u * s, z + (hash(i, 332) * 12 - 3) * s, x + (u + 6) * s, z + (hash(i, 332) * 12 - 3) * s, 4 * s, MUD[i % 4]); }
  if (stone) for (let i = 0; i < 40; i++) { const u = hash(i, 333 + seed) * 70 - 35, tall = Math.max(0, 22 - Math.abs(Math.abs(u) - 22) * 2.2), v = hash(i, 334) * tall; dab(g, x + u * s, z - v * s + 4 * s, x + (u + 4 + hash(i, 335) * 2) * s, z - (v + hash(i, 336) * 3 - 1) * s + 4 * s, 4.8 * s, STONE[i % 4]); }
  else for (let i = 0; i < 17; i++) { const u = -38 + i * 4.7, up = hash(i, 337 + seed); if (up > .45) { dab(g, x + u * s, z + 4 * s, x + (u + up * 3) * s, z - (3 + up * 11) * s, 4.4 * s, WOOD[i % 4]); dab(g, x + (u + up * 3) * s, z - (3 + up * 11) * s, x + (u + up * 3.4) * s, z - (5 + up * 11) * s, 1.8 * s, "#2E2030"); } else dab(g, x + u * s, z + (3 + up * 12) * s, x + (u + 15) * s, z + (up * 14) * s, 4 * s, WOOD[(i + 1) % 4]); }
  if (age < 3) for (let i = 0; i < 4; i++) lamp(g, x + (hash(i, 338) * 56 - 28) * s, z - (2 + hash(i, 339) * 5) * s, 1.3 * s, .5 - age * .15); // still burning
  if (age > 5) weeds(g, x, z + 4 * s, s, Math.min(84, 20 + age * 4), 341 + seed);
}

// Ground that armies fought on. depth is how bad it still is, from 1 to 8, and worst is how bad it was.
// What's left of one that has healed is flowers.
export function battleground(put, g, { x, y, depth, worst, seed }, p) {
  const small = p.wide ? 1 : .72, wide = (44 + depth * 9) * small, bank = X => Math.abs(X - p.river(y)), on = (u, v) => { const a = x + u * wide, b = y + v * wide * .42; return bank(a) < 24 || a < 14 || a > p.W - 14 || p.nearGraves(a, b, 0) ? null : [a, b, p.ground(a, b), p.size(b) * small]; };
  const each = (n, k, draw) => { for (let i = 0; i < n; i++) { const a = hash(i, k + seed) * 6.283, r = Math.sqrt(hash(i, k + seed + 1)), at = on(Math.cos(a) * r, Math.sin(a) * r); if (at) put(at[1], () => draw(at[0], at[2], at[3], i)); } };
  if (depth >= 4) each(depth + 2, 351, crater(g));
  if (depth >= 2) {
    each(4 + depth, 361, (a, z, s, i) => { const u = hash(i, 362) - .5; dab(g, a, z + s, a + u * 14 * s, z - (9 + hash(i, 363) * 6) * s, 1.5 * s, "#5A3A32"); if (i % 2) dab(g, a + u * 14 * s, z - 14 * s, a + u * 17 * s, z - 17 * s, 2 * s, "#C4CAD8"); }); // broken spears
    each(2 + (depth >> 1), 371, (a, z, s, i) => { disc(g, a, z, 4 * s, i % 2 ? "#566078" : "#7A4A34"); disc(g, a - .6 * s, z - .7 * s, 2.7 * s, i % 2 ? "#8E96AC" : "#A8703E"); });
  }
  if (worst >= 4 && depth >= 2) each(2, 381, (a, z, s) => { // a gun carriage that nobody came back for
    dab(g, a - 11 * s, z, a + 9 * s, z - 7 * s, 3 * s, "#4A3034"); g.strokeStyle = "#5A3A32"; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(a + 5 * s, z - 5 * s, 6 * s, 7 * s, .4, .6, 6); g.stroke(); for (let i = 0; i < 3; i++) dab(g, a + 5 * s, z - 5 * s, a + (5 + Math.cos(i * 2.1) * 6) * s, z - (5 + Math.sin(i * 2.1) * 6) * s, 1.2 * s, "#8A6250");
  });
  if (worst >= 6 && depth >= 2) each(1, 391, (a, z, s) => { for (const [u, v, b, c] of [[-14, 0, -4, 15], [12, 0, 5, 17], [-4, 15, 5, 17]]) dab(g, a + u * s, z - v * s, a + b * s, z - c * s, 4 * s, "#4A3038"); for (let i = 0; i < 6; i++) dab(g, a + (-9 + (i % 3) * 7) * s, z - (17 + (i >> 1) * 4) * s, a + (-4 + (i % 3) * 7) * s, z - (18 + (i >> 1) * 4) * s, 4.8 * s, ["#7A4A3A", "#5E3A36", "#8E5E48"][i % 3]); dab(g, a - 5 * s, z - 13 * s, a - 1 * s, z - 13 * s, 4 * s, "#241A2C"); }); // a walking boiler that stopped here
  if (depth < 5) each(30 - depth * 5, 401, (a, z, s, i) => { dab(g, a, z + s, a + (hash(i, 402) - .5) * 3 * s, z - (5 + hash(i, 403) * 4) * s, 1.5 * s, GRASS[i % 3]); if (depth < 3) { disc(g, a, z - (7 + hash(i, 403) * 4) * s, 2.3 * s, i % 4 ? "#D8483E" : "#F0E4CC"); disc(g, a, z - (6.8 + hash(i, 403) * 4) * s, .9 * s, "#3A1E2C"); } });
}
const crater = g => (a, z, s, i) => {
  const r = (8 + hash(i, 352) * 7) * s;
  for (let k = 0; k < 9; k++) { const b = k / 9 * 6.283; dab(g, a + Math.cos(b) * r * 1.1, z + Math.sin(b) * r * .48, a + Math.cos(b + .6) * r * 1.1, z + Math.sin(b + .6) * r * .48, 4 * s, Math.sin(b) < 0 ? "#9A705A" : "#6E4A48"); }
  oval(g, a, z, r * .92, r * .4, "#3A2632"); oval(g, a, z + r * .12, r * .6, r * .22, i % 2 ? "#5A6A82" : "#4A303C"); if (i % 2) dab(g, a - r * .3, z + r * .1, a + r * .2, z + r * .08, 1.2 * s, "rgba(214,232,240,.6)"); // rain stands in some of them
};
// How torn up the ground is at one place, for the strokes of the land itself.
export const torn = ({ x, y, depth }, a, b, small) => Math.max(0, 1 - Math.hypot(a - x, (b - y) * 2) / ((52 + depth * 11) * small)) * Math.min(1, depth / 5);
export const TORN = [104, 72, 70];

// --- from far away ---
export function farFort(g, x, y, S, stone) {
  oval(g, x, y + S, 10 * S, 2.8 * S, "rgba(24,14,40,.4)");
  if (stone) { for (const [u, h] of [[-7, 9], [7, 9], [0, 14]]) { dab(g, x + u * S, y, x + u * S, y - h * S, 4.6 * S, u ? "#A898AC" : "#C4B6C2"); dab(g, x + (u - 1.4) * S, y - S, x + (u - 1.4) * S, y - h * S, 1.2 * S, "#EADCD8"); } dab(g, x - 7 * S, y - 3 * S, x + 7 * S, y - 3 * S, 5 * S, "#8E809A"); }
  else { for (let i = 0; i < 7; i++) dab(g, x + (-8 + i * 2.7) * S, y, x + (-8 + i * 2.7) * S, y - (7 + (i % 2)) * S, 2.4 * S, WOOD[i % 4]); dab(g, x, y - 5 * S, x, y - 13 * S, 3.4 * S, "#5A3A32"); dab(g, x - 4 * S, y - 14 * S, x + 4 * S, y - 14 * S, 3 * S, "#C89A4A"); }
  dab(g, x, y - 14 * S, x, y - 21 * S, 1.1 * S, "#3A2430"); poly(g, [[x, y - 21 * S], [x + 6 * S, y - 19 * S], [x, y - 17 * S]], "#D8963F");
}
export function farScar(g, x, y, S, depth) {
  for (let i = 0; i < 6 + depth * 3; i++) { const a = hash(i, 411) * 6.283, r = Math.sqrt(hash(i, 412)) * (8 + depth * 2) * S; dab(g, x + Math.cos(a) * r - 2 * S, y + Math.sin(a) * r * .5, x + Math.cos(a) * r + 2.4 * S, y + Math.sin(a) * r * .5 + (hash(i, 413) - .5) * 2 * S, 2.8 * S, MUD[i % 4]); }
}
// Smoke and sparks over the hills, where an airship has caught an army. u is how much of the year has gone by.
export function clash(g, x, y, S, u, t) {
  const a = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) || 0;
  for (let i = 0; i < 14; i++) { const v = (hash(i, 421) + t * .22) % 1, b = hash(i, 422) * 6.283; disc(g, x + Math.cos(b) * (4 + v * 15) * S, y - (v * 15 - Math.sin(b) * 5) * S, (2.4 + v * 5) * S, `rgba(${i % 3 ? "228,214,222" : "92,68,88"},${.5 * a * (1 - v)})`); }
  for (let i = 0; i < 5; i++) { const beat = Math.max(0, 1 - ((t * 1.6 + hash(i, 423)) % 1) * 3); disc(g, x + (hash(i, 424) * 26 - 13) * S, y - (hash(i, 425) * 10 - 3) * S, 4.4 * S * beat, `rgba(255,206,110,${.4 * a})`); disc(g, x + (hash(i, 424) * 26 - 13) * S, y - (hash(i, 425) * 10 - 3) * S, 1.9 * S * beat, `rgba(255,246,206,${a})`); }
}
