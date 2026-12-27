// What your quieter acts look like: the forests, fogs, sicknesses, dreams and signs from whispers.py.
import { clamp, dab, disc, hash, lamp, mix, oval, poly, smooth } from "./paint.js";

// A tree you grew. It's greener than the others, and it glows a little, so that you know which ones are yours.
export function yourTree(g, x, z, s, i, dusk) {
  const [low, mid, top] = dusk > .5 ? ["#1C3C46", "#2C5A58", "#4A8272"] : ["#1F5A50", "#2F7F66", i % 3 ? "#6FBF8E" : "#A6DDA0"];
  oval(g, x + 2, z + 1, s * .8, s * .24, "rgba(30,30,50,.28)");
  dab(g, x, z, x, z - s, 2.8 * Math.min(1, s / 6), "#3A2A3E");
  dab(g, x - s * .42, z - s * 1.05, x + s * .46, z - s * 1.1, s * 1.2, low);
  dab(g, x - s * .36, z - s * 1.6, x + s * .3, z - s * 1.68, s, mid);
  dab(g, x - s * .26, z - s * 2.15, x + s * .1, z - s * 2.25, s * .66, top);
  dab(g, x - s * .5, z - s * 1.6, x - s * .28, z - s * 1.8, s * .2, "rgba(214,255,214,.6)");
}

// The strange thing you left. reading is what they've decided it means: they leave bowls for a promise, and put stakes around a warning.
export function sign(g, x, z, s, kind, reading, still = true) {
  const X = u => x + u * s, Z = v => z - v * s;
  oval(g, x, z + 1, 24 * s, 8 * s, "rgba(40,24,50,.25)");
  if (kind === "stone") {
    oval(g, x, Z(3), 25 * s, 11 * s, "rgba(255,170,96,.3)");
    poly(g, [[X(-13), Z(0)], [X(-15), Z(10)], [X(-7), Z(20)], [X(6), Z(21)], [X(14), Z(11)], [X(12), Z(0)]], "#8E5A52");
    poly(g, [[X(-10), Z(2)], [X(-12), Z(10)], [X(-5), Z(18)], [X(3), Z(18)], [X(4), Z(3)]], "#D8875A");
    dab(g, X(-7), Z(9), X(-2), Z(15), 3.4 * s, "#FFCF8E");
  }
  if (kind === "flowers") for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, r = 1 + (hash(i, 3) - .5) * .16, u = X(Math.cos(a) * 23 * r), v = z + Math.sin(a) * 9 * s * r; dab(g, u, v, u, v - 7 * s, 1.5 * s, "#4F8F62"); disc(g, u, v - 8 * s, 2.7 * s, ["#F6B9CE", "#FFF1BE", "#D8B4F0", "#FFFFFF"][i % 4]); }
  if (kind === "spring") {
    oval(g, x, Z(2), 22 * s, 9 * s, "#6F6478"); oval(g, x, Z(3), 18 * s, 6.6 * s, "#2F8FA0"); oval(g, X(-2), Z(3.6), 11 * s, 3.6 * s, "#7FE8C6");
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3; oval(g, X(Math.cos(a) * 21), Z(2 - Math.sin(a) * 8), 4 * s, 3 * s, i % 2 ? "#8E8298" : "#B8AABC"); }
  }
  if (kind === "tree") {
    dab(g, x, z, X(1), Z(26), 4.6 * s, "#4A3A52"); dab(g, X(1), Z(18), X(11), Z(29), 2.4 * s, "#4A3A52"); dab(g, X(1), Z(16), X(-10), Z(27), 2.4 * s, "#4A3A52");
    for (let i = 0; i < 46; i++) { const a = hash(i, 5) * 6.283, r = Math.sqrt(hash(i, 6)), u = X(Math.cos(a) * r * 19), v = Z(34 + Math.sin(a) * r * 14); dab(g, u, v, u + 3 * s, v - 2 * s, 3.8 * s, ["#9AA4C0", "#C9CEE4", "#F2F4FF"][i % 3]); }
  }
  if (reading === "kind") for (const d of [-1, 0, 1]) { const u = X(d * 13), v = z + (11 - Math.abs(d) * 3) * s; oval(g, u, v, 4 * s, 2 * s, "#8A5A44"); oval(g, u, v - 1.4 * s, 3.3 * s, 1.3 * s, "#FFE0A0"); }
  if (reading === "cruel") for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, u = X(Math.cos(a) * 31), v = z + Math.sin(a) * 13 * s; dab(g, u, v, u + (hash(i, 2) - .5) * 4 * s, v - 13 * s, 2.6 * s, "#5A3A32"); dab(g, u - 2.4 * s, v - 9 * s, u + 2.4 * s, v - 10 * s, 1.8 * s, "#B8322E"); }
}
const GLOW = { stone: "255,170,96", flowers: "255,190,226", spring: "127,232,198", tree: "226,232,255" };
// It never quite looks like an ordinary thing.
export function signGlow(g, x, z, s, kind, t) {
  const color = GLOW[kind], high = kind === "tree" ? 32 : 8;
  disc(g, x, z - high * s, (24 + 3 * Math.sin(t * 1.3)) * s, `rgba(${color},.13)`);
  for (let i = 0; i < 7; i++) { const u = (t * .13 + i / 7) % 1; disc(g, x + (hash(i, 7) - .5) * 40 * s + Math.sin(t + i) * 3, z - (high * .4 + u * 34) * s, 1.4 * s, `rgba(${color},${.9 * Math.sin(u * 3.14)})`); }
}

// Something strange comes down out of the sky. u goes from 0 to 1.
export function fallingLight(g, x, z, kind, u, t) {
  const color = GLOW[kind], down = clamp(u * 2.2, 0, 1), gone = 1 - clamp((u - .55) / .45, 0, 1), top = z - 620;
  for (let i = 0; i < 46; i++) { const v = i / 46; if (v > down) break; const y = mix(top, z, v), w = (3 + 15 * v) * (1 + .3 * Math.sin(t * 5 + i)); dab(g, x + Math.sin(i * 1.7 + t) * 3, y, x + Math.sin(i * 1.7 + t) * 3, y + 17, w, `rgba(${color},${.34 * gone * v})`); dab(g, x, y, x, y + 14, w * .3, `rgba(255,252,236,${.7 * gone * v})`); }
  if (down < 1) return;
  const v = clamp((u - .45) / .55, 0, 1);
  for (let i = 0; i < 3; i++) { const r = clamp(v * 1.4 - i * .2, 0, 1); g.strokeStyle = `rgba(${color},${.9 * (1 - r) * (r > 0)})`; g.lineWidth = 4 - i; g.beginPath(); g.ellipse(x, z, 12 + r * 120, 5 + r * 48, 0, 0, 7); g.stroke(); }
  for (let i = 0; i < 40; i++) { const a = hash(i, 3) * 6.283, r = v * (30 + hash(i, 4) * 110); disc(g, x + Math.cos(a) * r, z - Math.sin(v * 3.14) * (20 + hash(i, 5) * 70) + Math.sin(a) * r * .4, 2.2 * (1 - v), `rgba(${color},${1 - v})`); }
}

// Fog in the whole valley, in long slow strokes. thick is 0 to 1: it pours in over both edges and meets in the middle.
// The mountain stands out of it, and so do the lamps, which are houses with somebody in them.
export function fog(p, g, thick, t, lamps) {
  const { W, H, TOP } = p, low = TOP * .92;
  const reach = x => smooth(clamp((thick * 1.7 - (1 - Math.abs(x / W - .5) * 2)) / .6, 0, 1));
  if (thick > .4) { const veil = g.createLinearGradient(0, low - 30, 0, H * .62), a = .6 * smooth((thick - .4) / .6); veil.addColorStop(0, "rgba(206,208,228,0)"); veil.addColorStop(.35, `rgba(206,208,228,${a})`); veil.addColorStop(1, `rgba(190,196,220,${a * .8})`); g.fillStyle = veil; g.fillRect(-W, low - 30, W * 3, H * 2); }
  for (let i = 0; i < 250; i++) {
    const v = i / 250, speed = 3 + hash(i, 5) * 9, x = (hash(i, 6) * (W + 400) + t * speed * (i % 2 ? 1 : .6)) % (W + 400) - 200, y = low + v * (H - low) + Math.sin(x * .011 + i + t * .12) * 13, long = 34 + hash(i, 4) * 74, a = reach(x) * (.13 + .2 * hash(i, 8)) * (.55 + .45 * Math.sin(t * .22 + i * 2.1));
    if (a < .01) continue;
    const c = i % 5 === 0 ? "178,184,214" : i % 3 ? "234,234,246" : "250,240,234", bend = Math.sin(i * 3 + t * .1) * 7;
    g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = 13 + v * 17; g.beginPath(); g.moveTo(x - long, y); g.quadraticCurveTo(x, y - bend, x + long, y + bend * .5); g.stroke();
  }
  for (const [x, y, n] of lamps) { const a = reach(x), beat = 1 + .06 * Math.sin(t * 2 + n); disc(g, x, y, 30 * beat, `rgba(255,206,120,${.17 * a})`); disc(g, x, y, 15 * beat, `rgba(255,214,140,${.32 * a})`); disc(g, x, y, 4, `rgba(255,244,204,${.95 * a})`); }
}

// A sickness hanging over one village. a is how thick it is, and it creeps around the houses.
export function mist(g, x, z, r, a, t) {
  for (let i = 5; i > 0; i--) oval(g, x, z, r * 1.25 * i / 5, r * .6 * i / 5, `rgba(66,58,40,${.085 * a})`); // it takes the color out of everything under it
  for (let i = 0; i < 110; i++) {
    const u = hash(i, 1) * 6.283 + t * (.05 + hash(i, 5) * .08), d = Math.sqrt(hash(i, 2)) * r, px = x + Math.cos(u) * d, py = z + Math.sin(u) * d * .46, l = 15 + hash(i, 3) * 30;
    g.strokeStyle = `rgba(${["206,212,70", "150,150,48", "232,222,120", "92,78,86"][i % 4]},${(.17 + .2 * hash(i, 6)) * a})`; g.lineWidth = 9 + hash(i, 4) * 10; g.beginPath(); g.moveTo(px - l, py); g.quadraticCurveTo(px, py - 9 * Math.sin(t * .5 + i), px + l, py + 3); g.stroke();
  }
  for (let i = 0; i < 26; i++) { const u = (t * .1 + hash(i, 7)) % 1; disc(g, x + (hash(i, 8) - .5) * r * 1.8 + Math.sin(t * .8 + i) * 9, z + (hash(i, 9) - .5) * r * .8 - u * 46, 1.7, `rgba(226,232,130,${.85 * a * Math.sin(u * 3.14)})`); }
}

// The forest coming up: a ring of green light runs out from the village, and seeds blow around in it.
export function sprouting(g, x, z, r, u, t) {
  for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283, v = clamp(u * 1.5, 0, 1), d = r * (.25 + .85 * v) * (1 + (hash(i, 3) - .5) * .12); dab(g, x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d * .62, x + Math.cos(a + .09) * d * 1.3, z + Math.sin(a + .09) * d * .62 - 5, 5 + 7 * (1 - v), `rgba(${i % 3 ? "124,232,150" : "222,255,186"},${.75 * (1 - v)})`); }
  for (let i = 0; i < 90; i++) { const a = hash(i, 5) * 6.283 + t * .5, d = r * (.35 + hash(i, 6) * .75), h = Math.sin(u * 3.14) * (14 + hash(i, 7) * 70); dab(g, x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d * .62 - h, x + Math.cos(a) * d * 1.3 + 4, z + Math.sin(a) * d * .62 - h - 3, 2.6, `rgba(${i % 2 ? "190,255,180" : "255,240,170"},${Math.sin(u * 3.14)})`); }
}

// A dream takes over the whole valley: it gets dark, and what you're showing them is as big as the sky. (x, z) is the house where
// somebody is asleep, and a is how much of the dream you can see.
export function dream(p, g, x, z, topic, a, t) {
  const { W, H, TOP } = p, light = (c, k) => `rgba(${c},${clamp(k * a, 0, 1)})`, main = { planet: "140,242,206", neighbors: "255,206,136", hills: "196,182,255" }[topic];
  g.fillStyle = light("20,13,50", .66); g.fillRect(-W, -H, W * 3, H * 3);
  for (let i = 0; i < 90; i++) disc(g, hash(i, 1) * W, hash(i, 2) * TOP * 1.02, .7 + hash(i, 3) * 1.3, light("240,238,255", .35 + .5 * Math.sin(t * (.6 + hash(i, 4)) + i) ** 2));
  if (topic === "planet") { // something breathing under the floor, and it's bigger than the village
    const breath = .5 + .5 * Math.sin(t * 1.5);
    for (let ring = 0; ring < 7; ring++) {
      const v = (t * .11 + ring / 7) % 1, r = 24 + v * 330;
      for (let i = 0; i < 64; i++) { const q = i / 64 * 6.283, w = 1 + (hash(i, ring) - .5) * .09, k = q + .085; dab(g, x + Math.cos(q) * r * w, z + 6 + Math.sin(q) * r * .4 * w, x + Math.cos(k) * r * w, z + 6 + Math.sin(k) * r * .4 * w, 2 + 6 * (1 - v), light(i % 4 ? main : "226,255,240", .62 * (1 - v) * (.5 + .5 * breath))); }
    }
    for (let i = 3; i > 0; i--) oval(g, x, z + 6, (40 + breath * 14) * i, (16 + breath * 6) * i, light(main, .13));
    for (let i = 0; i < 40; i++) { const u = (t * .12 + hash(i, 5)) % 1, q = hash(i, 6) * 6.283, r = hash(i, 7) * 210; disc(g, x + Math.cos(q) * r, z + Math.sin(q) * r * .4 - u * 80, 1.9, light("190,255,226", Math.sin(u * 3.14))); }
  } else {
    const sx = W * (x < W / 2 ? .44 : .5), sy = TOP * .74; // a ribbon of light, up from the roof and into the sky
    for (let band = 0; band < 4; band++) for (let i = 0; i < 40; i++) {
      const v = i / 40, k = (i + 1.3) / 40, at = u => [mix(x, sx, smooth(u)) + Math.sin(u * 5 + t * .7 + band) * 16 * u + (band - 1.5) * 7 * u, mix(z - 30, sy + 26, u)], [ax, ay] = at(v), [bx, by] = at(k);
      dab(g, ax, ay, bx, by, 2 + 7 * v, light(band % 2 ? main : "236,226,255", (.2 + .3 * Math.sin(v * 9 - t * 2.4 + band) ** 2) * (1 - v * .5)));
    }
    for (let i = 0; i < 4; i++) oval(g, sx, sy, W * (.42 - i * .07), TOP * (.44 - i * .08), light(main, .075));
  }
  if (topic === "neighbors") for (let i = 0; i < 6; i++) { // their houses, drawn in stars, with everyone asleep inside
    const s = 1.5 + (i % 3) * .22, hx = W * (.16 + i * .135), hy = TOP * (.82 + .1 * Math.sin(i * 2.3)) + Math.sin(t * .8 + i) * 3, points = [[-17, 0], [-17, -18], [-24, -18], [0, -38], [24, -18], [17, -18], [17, 0]].map(([u, v]) => [hx + u * s, hy + v * s]);
    poly(g, points, light("48,36,92", .5)); for (let j = 0; j < 7; j++) dab(g, ...points[j], ...points[(j + 1) % 7], 1.6, light("255,226,176", .75));
    for (const q of points) disc(g, ...q, 2.8, light("255,250,226", .95));
    dab(g, hx - 8 * s, hy - 5 * s, hx + 8 * s, hy - 5 * s, 5 * s, light("120,132,190", .7)); disc(g, hx - 9 * s, hy - 7.5 * s, 3 * s, light("232,184,148", 1)); // someone's head on a pillow
    disc(g, hx, hy - 12 * s, 16 * s, light("255,206,120", .17));
  }
  if (topic === "hills") for (let row = 3; row >= 0; row--) {
    const top = u => TOP * (1.02 - row * .19) - Math.sin(u * 9 + row * 2) * 13 - Math.sin(u * 23 + row) * 5, edge = Array.from({ length: 41 }, (_, i) => [W * i / 40, top(i / 40) + 9]);
    const color = ["62,50,116", "54,44,100", "46,37,86", "38,31,72"][row], foot = TOP * (1.42 - row * .19), haze = g.createLinearGradient(0, TOP * (1.04 - row * .19), 0, foot);
    haze.addColorStop(0, light(color, .9)); haze.addColorStop(1, light(color, 0));
    poly(g, [...edge, [W, foot], [0, foot]], haze); // the bottom of each ridge fades into the dark
    for (let i = 0; i < 60; i++) { const u = i / 59; dab(g, W * u - 11, top(u) + 10, W * u + 11, top(u) + 11 + (hash(i, row) - .5) * 9, 6, light(["112,96,178", "92,78,154", "74,62,130", "60,50,110"][row], .6)); }
  }
  if (topic === "hills") for (let i = 0; i < 120; i++) { // more lamps than they can count, one ridge behind another
    const row = i % 4, u = (i * .618) % 1, px = W * (.03 + u * .94), py = TOP * (1.02 - row * .19) - Math.sin(u * 9 + row * 2) * 13 - Math.sin(u * 23 + row) * 5 + 6, on = .55 + .45 * Math.sin(t * (.7 + hash(i, 8)) + i);
    disc(g, px, py, (9 - row) * .9, light("255,206,120", .26 * on)); disc(g, px, py, (3.1 - row * .4), light("255,240,194", on));
  }
  disc(g, x, z - 16, 34, light("255,210,130", .22)); disc(g, x, z - 16, 12, light("255,224,160", .5)); // the only lamp still lit
}

// Whoever has been believed carries a light around, even in the day.
export function staff(g, x, z, k, way = 1) { dab(g, x + way * 5 * k, z, x + way * 5 * k, z - 24 * k, 1.5 * k, "#5A3A32"); lamp(g, x + way * 5 * k, z - 26 * k, 1.9 * k, 1); }

// --- the old paintings of all this. p is the painter, fig draws one person, and around draws a circle of them ---
export function remember(p, g, { kind, x, y, z, variant, holy, cast }, fig, around) {
  const s = p.size(y);
  if (kind === "sign") { // holy is which strange thing it was, and variant is how they remember it
    if (variant === "cruel") for (const e of [-1, 1]) { oval(g, x + e * 28, z - 118, 16, 6, "#E8503A"); oval(g, x + e * 28, z - 118, 5, 5, "#FFE6A6"); }
    if (variant === "kind") for (let i = 0; i < 9; i++) dab(g, x - 60 + i * 15, z - 170, x - 20 + i * 5, z - 40, 7, "rgba(255,232,170,.2)");
    sign(g, x, z, s * 2, holy, variant || null); signGlow(g, x, z, s * 2, holy, 2);
    around(Math.max(8, cast), 82, 28, i => variant === "kind" ? i % 3 ? "up" : "kneel" : variant === "cruel" ? i % 2 ? "out" : "kneel" : i % 4 ? "" : "out");
  }
  if (kind === "dream" || kind === "sickbed") {
    for (let i = 0; i < 40; i++) disc(g, x + (hash(i, 1) - .5) * 460, z - 96 - hash(i, 2) * 150, .8 + hash(i, 3), "rgba(240,238,255,.8)");
    dab(g, x - 27, z + 8, x + 27, z + 8, 12, "#5A3420"); dab(g, x - 14, z, x + 24, z + 1, 14, kind === "dream" ? "#3D6480" : "#9AA468"); dab(g, x - 14, z - 5, x + 22, z - 4, 3, "rgba(255,232,186,.5)"); // under a blanket
    disc(g, x - 23, z - 3, 6.5, kind === "dream" ? "#D8966A" : "#C3D0A0"); oval(g, x - 26, z - 6, 5.5, 4, "#2A1818"); lamp(g, x + 44, z - 14, 4);
    if (kind === "dream") {
      for (let ring = 1; ring < 7; ring++) for (let i = 0; i < 40; i++) { const q = i / 40 * 6.283, r = ring * 27; dab(g, x + Math.cos(q) * r, z + 14 + Math.sin(q) * r * .38, x + Math.cos(q + .14) * r, z + 14 + Math.sin(q + .14) * r * .38, 6 - ring * .6, `rgba(140,242,206,${.8 - ring * .1})`); } // and what was under the floor
      if (cast > 3) for (let i = 0; i < 4; i++) fig(x + 66 + i * 17, y + 14 + (i % 2) * 9, i, i % 2 ? "" : "out", -1); }
    else { mist(g, x, z + 34, 120, .4, 2); for (let i = 0; i < clamp(cast, 3, 7); i++) fig(x + (i % 2 ? -1 : 1) * (52 + (i >> 1) * 20), y + 16 + (i >> 1) * 5, i, i > 2 ? "" : "kneel", i % 2 ? 1 : -1); }
  }
  if (kind === "hidden") { // an army going past, and the lamps it never saw
    const trees = variant === "forest";
    for (let i = 0; i < 6; i++) lamp(g, x - 60 + i * 24, z - 52 - hash(i, 3) * 14, 2);
    if (trees) for (let i = 0; i < 26; i++) { const u = x - 170 + i * 13.6, v = y - 14 + hash(i, 4) * 16; yourTree(g, u, p.ground(u, v), 13 + hash(i, 5) * 9, i, 0); }
    for (let i = 0; i < 9; i++) fig(x - 86 + i * 21, y + 20 + (i % 3) * 8, i % 2, "spear", 1);
    if (!trees) for (let i = 0; i < 34; i++) oval(g, x + (hash(i, 6) - .5) * 420, z - 40 + hash(i, 7) * 90, 50 + hash(i, 8) * 40, 11, "rgba(232,232,242,.2)");
  }
}
