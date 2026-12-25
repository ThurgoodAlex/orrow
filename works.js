// What the Renaissance and Steampunk ages build: observatories, sulfur pits, wells into your heat, engines,
// walking factories and airships. The planet and the valleys both use this, so they look the same from
// far away and from up close. Everything is made of the same short strokes as the rest of the world.
import { clamp, hash, mixC, rgb, dab, disc, oval, lamp } from "./paint.js";

const STONE = ["#A898AC", "#C4B6C2", "#8E809A", "#D2C4C6"], BRICK = ["#9A5A44", "#7E4238", "#B8704E", "#8A4A3C"], COPPER = ["#C8783E", "#A85A32", "#E09A5A", "#8A4630"], VERDIGRIS = ["#4F9E8C", "#7CC4A8", "#3A7E78", "#A4DCC0"], RUST = ["#7A4A3A", "#5E3A36", "#8E5E48", "#4A3034"], GREY = ["#7C7280", "#665C6C", "#8E8490", "#5A5060"];
const GRASS = ["#5E8A5A", "#7FA866", "#A9BC6E"];

// Grass comes up around things that nobody uses anymore.
export function weeds(g, x, z, s, wide, seed) { for (let i = 0; i < 16; i++) { const u = (hash(i, seed) - .5) * wide * s; dab(g, x + u, z + 3 * s, x + u + 2, z - (3 + hash(i, seed + 1) * 9) * s, 2.8 * s, GRASS[i % 3]); } }

// A round stone tower with a copper dome that's gone green. The long brass eye in it is looking at the sky,
// and the ring beside it is how they measure you.
export function observatory(g, x, z, s, lit) {
  oval(g, x + 5 * s, z + 2 * s, 25 * s, 7 * s, "rgba(40,24,50,.35)");
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { // courses of stone, darker on the side away from the light
    const w = 15 - j * .45, u = -w + (i + .5) * w / 2 + (j % 2) * 1.6, c = (lit ? STONE : GREY)[(i * 2 + j) % 4];
    dab(g, x + (u - 2.4) * s, z - (2 + j * 4.7) * s, x + (u + 2.4) * s, z - (2.5 + j * 4.7) * s, 5.2 * s, i === 3 ? "#6E607E" : c);
  }
  dab(g, x - 14 * s, z - 44 * s, x + 14 * s, z - 44 * s, 4 * s, "#6A4650"); dab(g, x - 14 * s, z - 45.4 * s, x + 10 * s, z - 45.4 * s, 1.5 * s, "#E8D8C8");
  for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) { // the dome, in strokes that climb toward the top of it
    const h = j / 5, up = (j + 1.2) / 5, r = 15.5 * Math.sqrt(1 - h * h), q = 15.5 * Math.sqrt(Math.max(0, 1 - up * up)), side = i / 3 - 1;
    if (i === 4 && j > 0 && j < 4) { dab(g, x + side * r * s, z - (47 + h * 16) * s, x + side * q * s, z - (47 + up * 16) * s, 3.6 * s, "#2E2438"); continue; } // the slot it looks out of
    dab(g, x + side * r * s, z - (47 + h * 16) * s, x + side * q * s, z - (47 + up * 16) * s, 5 * s, i > 4 ? lit ? ["#2E6A6C", "#3A7E78"][j % 2] : "#4A4456" : (lit ? VERDIGRIS : GREY)[(i * 3 + j) % 4]);
  }
  dab(g, x + 5 * s, z - 56 * s, x + 25 * s, z - 71 * s, 5.4 * s, lit ? "#8A5A2C" : "#4A3A44"); dab(g, x + 5 * s, z - 57.4 * s, x + 24 * s, z - 71.8 * s, 2 * s, lit ? "#F4D27E" : "#7A6A70"); // the eye
  dab(g, x + 23 * s, z - 66.4 * s, x + 28 * s, z - 73 * s, 2.6 * s, lit ? "#FFF0C0" : "#8E8490");
  dab(g, x - 9 * s, z - 54 * s, x - 4 * s, z - 60 * s, 2 * s, lit ? "rgba(236,255,232,.75)" : "rgba(214,206,220,.35)");
  dab(g, x - 1 * s, z - 62 * s, x - 1 * s, z - 68 * s, 1.6 * s, "#5A3A32"); disc(g, x - 1 * s, z - 69 * s, 2 * s, lit ? "#FFD27A" : "#7A6A70");
  dab(g, x - 5 * s, z, x - 5 * s, z - 9 * s, 6.4 * s, "#3A2430");
  for (const [u, v] of [[6, 17], [-4, 30]]) if (lit) { lamp(g, x + u * s, z - v * s, 2 * s, .85); dab(g, x + u * s, z - (v - 2) * s, x + u * s, z - (v + 2) * s, 3.4 * s, "#FFE39A"); } else dab(g, x + u * s, z - (v - 2) * s, x + u * s, z - (v + 2) * s, 3.6 * s, "#2E2438");
  const a = x - 25 * s, b = z - 13 * s; // the ring
  dab(g, a, z, a, b + 8 * s, 2.4 * s, "#5A3A32"); dab(g, a - 5 * s, z + s, a + 5 * s, z + s, 2.4 * s, "#5A3A32");
  if (lit) for (const [rx, ry, c, w] of [[9, 9, "#8A5A2C", 2.6], [9, 9, "#F0C468", 1.1], [3.4, 9, "#D8963F", 1.6], [9, 3, "#B87C34", 1.6]]) { g.strokeStyle = c; g.lineWidth = w * s; g.beginPath(); g.ellipse(a, b, rx * s, ry * s, -.4, 0, 7); g.stroke(); }
  else weeds(g, x, z, s, 62, 103);
}

// Where they dig the yellow out of you for gunpowder. After you shake it down, there's only a yellow hollow.
export function sulfur(g, x, z, s, open) {
  oval(g, x, z, 21 * s, 8 * s, "#7A5A4C");
  for (let i = 0; i < 26; i++) { const a = hash(i, 111) * 6.283, d = .55 + hash(i, 112) * .6, u = Math.cos(a) * 19 * d, v = Math.sin(a) * 7.4 * d; dab(g, x + (u - 2) * s, z + v * s, x + (u + 3) * s, z + (v - 1) * s, 4 * s, open ? ["#E8CC4A", "#C8A034", "#F4E58A", "#8A6A3C"][i % 4] : ["#A8985A", "#7A6A58", "#8E8064"][i % 3]); }
  if (!open) { for (let i = 0; i < 10; i++) dab(g, x + (hash(i, 113) - .5) * 22 * s, z - hash(i, 114) * 6 * s, x + (hash(i, 113) - .5) * 22 * s + 5 * s, z - hash(i, 114) * 6 * s + 2, 5 * s, GREY[i % 4]); return; }
  oval(g, x, z + s, 11 * s, 4 * s, "#2C1C2C"); oval(g, x + 1 * s, z + 2 * s, 7 * s, 2 * s, "#6A5A2C");
  for (const d of [-13, 13]) dab(g, x + d * s, z + s, x + d * .15 * s, z - 23 * s, 2.4 * s, "#6A4640"); dab(g, x, z - 22 * s, x, z - 5 * s, 1.1 * s, "#E0C088"); dab(g, x - 3 * s, z - 5 * s, x + 3 * s, z - 5 * s, 5 * s, "#7A5044"); dab(g, x - 2 * s, z - 8 * s, x + 2 * s, z - 8 * s, 2.6 * s, "#F4E58A");
  for (const [u, c] of [[22, "#5A3A32"], [29, "#6A4640"]]) { dab(g, x + u * s, z + 3 * s, x + u * s, z - 3 * s, 6.4 * s, c); dab(g, x + (u - 3) * s, z + .4 * s, x + (u + 3) * s, z + .4 * s, 1.1 * s, "#C89A5A"); } // barrels
}

// A hole down to your heat, under a tripod of beams. hot is how hot the ground is, from 0 to 1.
export function well(g, x, z, s, lit, hot, seed) {
  for (let i = 0; i < 5; i++) { // the ground splits around it
    let a = x, b = z; const turn = i * 1.26 + hash(i, seed) * .8;
    for (let j = 0; j < 4; j++) { const u = a + Math.cos(turn + (hash(j, seed + i) - .5)) * (7 + hot * 5) * s, v = b + Math.sin(turn + (hash(j, seed + i) - .5)) * (2.6 + hot * 2) * s; dab(g, a, b, u, v, (4 - j * .8) * s, "#4A2430"); if (hot) dab(g, a, b, u, v, (2 - j * .4) * s, `rgba(255,${120 + j * 20},60,${.35 + hot * .6})`); a = u; b = v; }
  }
  oval(g, x, z, 11 * s, 4.4 * s, "#3A1C28"); if (hot) { disc(g, x, z - 2 * s, (15 + hot * 10) * s, `rgba(255,120,50,${.1 + hot * .16})`); oval(g, x, z, 8 * s, 3 * s, "#F0702C"); oval(g, x, z + .4 * s, 4.6 * s, 1.6 * s, "#FFE39A"); }
  const beam = lit ? "#5A3A38" : "#4E4048";
  dab(g, x - 11 * s, z + 3 * s, x - 1 * s, z - 34 * s, 2.8 * s, beam); dab(g, x + 12 * s, z + 2 * s, x + 1 * s, z - 34 * s, 2.8 * s, beam); dab(g, x + 2 * s, z - 6 * s, x, z - 34 * s, 2.2 * s, "#3A2430");
  dab(g, x - 7 * s, z - 12 * s, x + 7.6 * s, z - 12 * s, 1.8 * s, lit ? "#A87850" : beam); dab(g, x - 4 * s, z - 23 * s, x + 4 * s, z - 23 * s, 1.6 * s, lit ? "#A87850" : beam);
  dab(g, x, z - 32 * s, x, z - 1 * s, 2.6 * s, lit ? "#C8783E" : "#5E4A48"); disc(g, x, z - 35 * s, 3 * s, lit ? "#E0A04C" : "#6A5A60");
}

// The engine house. turn is how far the wheel has gone round. When it breaks, it stays, and rusts.
export function engine(g, x, z, s, lit) {
  oval(g, x + 4 * s, z + 3 * s, 42 * s, 9 * s, "rgba(40,24,50,.38)");
  const brick = lit ? BRICK : GREY, metal = lit ? COPPER : RUST;
  for (let j = 0; j < 12; j++) { const w = 5.2 - j * .16, lean = lit ? 0 : j * j * .06; if (!lit && j > 8) break; dab(g, x + (20 - w + lean) * s, z - (24 + j * 4.6) * s, x + (20 + w + lean) * s, z - (24 + j * 4.6) * s, 5 * s, brick[j % 4]); dab(g, x + (23 + lean) * s, z - (24 + j * 4.6) * s, x + (24 + lean) * s, z - (24 + j * 4.6) * s, 4.4 * s, "#4A2C34"); } // the chimney
  if (lit) { dab(g, x + 13 * s, z - 77 * s, x + 27 * s, z - 77 * s, 3.6 * s, "#4A3038"); dab(g, x + 13 * s, z - 78.4 * s, x + 24 * s, z - 78.4 * s, 1.3 * s, "#D08A5E"); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) dab(g, x + (-7 + i * 7.6 + (j % 2) * 2) * s, z - (2 + j * 4.6) * s, x + (-2 + i * 7.6 + (j % 2) * 2) * s, z - (2.4 + j * 4.6) * s, 4.9 * s, i === 4 ? "#5E3440" : brick[(i * 3 + j) % 4]);
  for (let i = 0; i < 9; i++) { const u = i / 8; if (!lit && i % 4 === 2) continue; dab(g, x + (-12 + u * 42) * s, z - 27 * s, x + (-7 + u * 34) * s, z - 38 * s, 5.4 * s, lit ? ["#4C5C7C", "#38425E", "#5E7090"][i % 3] : ["#554F60", "#443E50"][i % 2]); } // slates
  dab(g, x - 11 * s, z - 28 * s, x - 6 * s, z - 39 * s, 2 * s, lit ? "#8EA0BC" : "#7A7084"); dab(g, x - 6 * s, z - 39 * s, x + 26 * s, z - 39 * s, 2 * s, lit ? "#8EA0BC" : "#7A7084");
  for (const u of [15, 25]) { if (lit) { disc(g, x + u * s, z - 14 * s, 7 * s, "rgba(255,150,70,.24)"); dab(g, x + u * s, z - 11 * s, x + u * s, z - 17 * s, 4.4 * s, "#FFB454"); dab(g, x + u * s, z - 12 * s, x + u * s, z - 15 * s, 2 * s, "#FFF0B0"); } else dab(g, x + u * s, z - 11 * s, x + u * s, z - 17 * s, 4.6 * s, "#241A2C"); }
  for (let i = 0; i < 5; i++) { const v = 5 + i * 4.4, w = 17 - Math.abs(i - 2) * 2.4; dab(g, x + (-22 - w * .5) * s, z - v * s, x + (-22 + w * .5) * s, z - v * s, 5.6 * s, metal[[3, 1, 0, 0, 2][i]]); } // the boiler
  for (const u of [-28, -20, -13]) dab(g, x + u * s, z - 4 * s, x + u * s, z - 23 * s, 1.5 * s, lit ? "#6A3A2C" : "#3E2A30"); dab(g, x - 28 * s, z - 23.6 * s, x - 17 * s, z - 23.6 * s, 1.4 * s, lit ? "#FFD9A0" : "#8E6A5C");
  dab(g, x - 30 * s, z + s, x - 14 * s, z + s, 3 * s, "#3A2430"); disc(g, x - 22 * s, z - 9 * s, 3.8 * s, "#2A1420"); if (lit) { disc(g, x - 22 * s, z - 9 * s, 12 * s, "rgba(255,130,50,.24)"); disc(g, x - 22 * s, z - 9 * s, 2.8 * s, "#F58A2C"); disc(g, x - 22 * s, z - 8.6 * s, 1.5 * s, "#FFF0B0"); }
  dab(g, x - 22 * s, z - 24 * s, x - 22 * s, z - 33 * s, 3.2 * s, metal[1]); dab(g, x - 22 * s, z - 33 * s, x - 9 * s, z - 33 * s, 3.2 * s, metal[0]); dab(g, x - 21 * s, z - 34 * s, x - 10 * s, z - 34 * s, 1 * s, metal[2]);
  if (!lit) { wheel(g, x + 4 * s, z - 10 * s, 12 * s, .4, false); weeds(g, x - 4 * s, z, s, 84, 123); for (let i = 0; i < 9; i++) dab(g, x + (-29 + hash(i, 124) * 16) * s, z - (18 + hash(i, 125) * 9) * s, x + (-27 + hash(i, 124) * 16) * s, z - (12 + hash(i, 125) * 6) * s, 2.6 * s, GRASS[i % 3]); }
}
// The part of the engine house that moves.
export function running(g, x, z, s, t, seed = 0) {
  wheel(g, x + 4 * s, z - 11 * s, 12 * s, t * 1.4, true);
  const beat = Math.sin(t * 1.4) * 4; dab(g, x - 9 * s, z - 18 * s, x + (4 + beat) * s, z - 11 * s, 2.4 * s, "#E0B06A");
  smoke(g, x + 20 * s, z - 80 * s, s, t, seed, 9, "84,66,86", 1); smoke(g, x - 22 * s, z - 34 * s, s, t * 1.3, seed + 5, 4, "246,238,236", .55);
}
function wheel(g, x, y, r, turn, lit) {
  const [dark, light] = lit ? ["#6A3A2C", "#E0A04C"] : ["#4A3034", "#7E5848"];
  for (const [w, c] of [[r * .3, dark], [r * .13, light]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 12; i++) { const a = turn + i * Math.PI / 6, u = Math.cos(a), v = Math.sin(a); if (i % 2) dab(g, x + u * r * 1.06, y + v * r * 1.06, x + u * r * 1.2, y + v * r * 1.2, r * .2, dark); else if (i < 6) dab(g, x - u * r * .9, y - v * r * .9, x + u * r * .9, y + v * r * .9, r * .13, i ? dark : light); }
  disc(g, x, y, r * .2, light);
}
// Puffs that rise and spread, and lean with the wind.
export function smoke(g, x, y, s, t, seed, n, color, a = 1) {
  for (let i = 0; i < n; i++) { const u = (t * .09 + i / n + hash(i, seed)) % 1, b = u * u; disc(g, x + (b * 46 + Math.sin(t + i * 2) * 3 * u) * s, y - (u * 56) * s, (2.6 + u * 11) * s, `rgba(${color},${a * .5 * (1 - u) * Math.min(1, u * 8)})`); }
}

// An airship. way is 1 when it's flying right. Its cloth is laid on in long strokes that follow its belly.
export function airship(g, x, y, s, way, t, { cloth = ["#C8783E", "#E0A462", "#A85A3A", "#EBC58C"], stripe = "#7E3548", lights = true } = {}) {
  const X = u => x + way * u * s, bob = Math.sin(t * .9 + x * .01) * 1.6 * s, Y = v => y + v * s + bob;
  for (const [v, u] of [[-6, -39], [0, -42], [6, -39]]) for (let i = 0; i < 3; i++) dab(g, X(-29 - i * 2), Y(v * (.45 + i * .1)), X(u + i * 2), Y(v * (1.7 - i * .2)), 4.4 * s, ["#7E3548", "#9E4650", "#B85E58"][i]); // tail fins
  for (let j = 0; j < 9; j++) { // from the top of it to the bottom, light to dark
    const v = -1 + j / 4, half = 35 * Math.sqrt(Math.max(0, 1 - v * v * .93)), rows = Math.max(3, Math.round(half / 7));
    for (let i = 0; i < rows; i++) {
      const u = -half + (i + .5) * 2 * half / rows, l = half / rows * .95, bend = (1 - (u / 36) ** 2) * v * 12, end = (1 - ((u + l) / 36) ** 2) * v * 12, dark = clamp((v + .7) / 1.7, 0, 1), k = cloth[(i * 3 + j * 2) % cloth.length], c = [1, 3, 5].map(n => parseInt(k.slice(n, n + 2), 16) + (hash(i, j + 130) - .5) * 16);
      dab(g, X(u - l), Y(bend), X(u + l), Y(end), 4.7 * s, rgb(mixC(mixC(c, [70, 34, 62], dark * .62), [255, 240, 206], clamp(-v - .3, 0, 1) * .5)));
    }
  }
  for (const u of [-17, 0, 17]) for (let i = 0; i < 5; i++) { const v = -.86 + i * .4, w = (1 - (u / 36) ** 2); dab(g, X(u + (1 - v * v) * 2), Y(v * 12.4 * w), X(u + (1 - (v + .32) ** 2) * 2), Y((v + .32) * 12.4 * w), 1.7 * s, stripe); }
  dab(g, X(-20), Y(-8.6), X(14), Y(-9.6), 1.5 * s, "rgba(255,248,224,.6)");
  for (const [a, b] of [[-15, -8], [-5, -4], [6, 4], [15, 8]]) dab(g, X(a), Y(11), X(b), Y(21), .9 * s, "#4A3038");
  for (let i = 0; i < 6; i++) dab(g, X(-11 + i * 3.8), Y(23 + (i === 0 || i === 5 ? -1 : 1)), X(-7.4 + i * 3.8), Y(23 + (i === 0 || i === 5 ? -1 : 1)), 5 * s, ["#6A4640", "#5A3A32", "#7E5648"][i % 3]);
  dab(g, X(-12), Y(20.6), X(13), Y(20.6), 1.6 * s, "#D8A47C");
  const spin = Math.sin(t * 17); dab(g, X(-12), Y(24), X(-16), Y(24), 1.8 * s, "#3A2430"); dab(g, X(-16.5), Y(24 - spin * 6), X(-16.5), Y(24 + spin * 6), 1.9 * s, "rgba(240,210,150,.85)");
  if (lights) { lamp(g, X(14), Y(23), 1.7 * s, .9); lamp(g, X(0), Y(23), 1.2 * s, .75); }
  smoke(g, X(-9), Y(19), s * .5, t, 7, 4, "90,72,90", .8);
}

// A factory that walks: a boiler house on four long legs, with its fire showing. step is how far it has walked.
export function strider(g, x, z, s, way, step) {
  const X = u => x + way * u * s, lift = Math.abs(Math.sin(step)) * 1.5 * s, Y = v => z - v * s - lift;
  oval(g, x, z + s, 30 * s, 7 * s, "rgba(30,16,40,.4)");
  const leg = (hip, phase, c, w) => { const a = Math.sin(step + phase), foot = hip * 1.55 + a * 7, up = Math.max(0, Math.cos(step + phase)) * 5, knee = [(hip + foot) / 2 + 6, 21 + up * .6]; dab(g, X(hip), Y(33), X(knee[0]), Y(knee[1]), w * s, c); dab(g, X(knee[0]), Y(knee[1]), X(foot), z - up * s, w * .8 * s, c); disc(g, X(knee[0]), Y(knee[1]), w * .62 * s, "#E0A04C"); dab(g, X(foot - 3), z - up * s, X(foot + 4), z - up * s, 3.4 * s, "#3A2430"); };
  leg(-9, 1.6, "#4A3038", 4); leg(11, 4.7, "#4A3038", 4);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) dab(g, X(-15 + i * 6.6), Y(34 + j * 4.4), X(-11 + i * 6.6), Y(34.4 + j * 4.4), 5 * s, i === 0 ? "#6A3A34" : COPPER[(i * 2 + j) % 4]);
  dab(g, X(-18), Y(32), X(18), Y(32), 3.8 * s, "#4A3038"); dab(g, X(-17), Y(59), X(17), Y(59), 3.6 * s, "#38425E"); dab(g, X(-12), Y(62.4), X(12), Y(62.4), 4 * s, "#4C5C7C"); dab(g, X(-11), Y(64), X(10), Y(64), 1.4 * s, "#8EA0BC");
  for (const u of [-10, -3]) { dab(g, X(u), Y(63), X(u), Y(78), 4 * s, "#5E3440"); dab(g, X(u - 2), Y(78), X(u + 2), Y(78), 2.4 * s, "#C8783E"); }
  disc(g, X(8), Y(45), 13 * s, "rgba(255,130,50,.28)"); dab(g, X(4), Y(45), X(12), Y(45), 6.6 * s, "#F58A2C"); dab(g, X(5.5), Y(44.6), X(10.5), Y(44.6), 3 * s, "#FFF0B0"); for (const u of [5, 8, 11]) dab(g, X(u), Y(41), X(u), Y(49), 1.1 * s, "#4A2C34");
  dab(g, X(15), Y(40), X(28), Y(41), 4 * s, "#3A2A3E"); dab(g, X(16), Y(41.4), X(27), Y(42.4), 1.3 * s, "#AEB6C8");
  leg(-13, 0, "#6A4640", 4.6); leg(9, 3.14, "#6A4640", 4.6);
  smoke(g, X(-7), Y(80), s * .8, step * .7, 3, 6, "76,60,80", 1);
}

// What a soldier carries once there's gunpowder. way is which way they're facing, and lit is a shot going off.
export function musket(g, x, y, k, way, lit) {
  dab(g, x - way * 4 * k, y + 3 * k, x + way * 3 * k, y, 2.6 * k, "#6A3E2C"); dab(g, x + way * 2 * k, y, x + way * 15 * k, y - 4.4 * k, 1.7 * k, "#3E3A4A"); dab(g, x + way * 3 * k, y - .9 * k, x + way * 14 * k, y - 5 * k, .7 * k, "#C4CAD8");
  if (lit > 0) { disc(g, x + way * 18 * k, y - 5.6 * k, 3.4 * k * lit, `rgba(255,226,140,${lit})`); for (let i = 0; i < 4; i++) disc(g, x + way * (19 + i * 4 * (1.6 - lit)) * k, y - (6 + i * 1.6) * k, (2.4 + i) * (1.5 - lit * .6) * k, `rgba(236,226,226,${.34 * lit})`); }
}
export function cannon(g, x, z, s, way) {
  dab(g, x - way * 5 * s, z - 4 * s, x + way * 9 * s, z - 7 * s, 5 * s, "#3E3A4A"); dab(g, x - way * 4 * s, z - 5.6 * s, x + way * 8 * s, z - 8.4 * s, 1.5 * s, "#AEB6C8");
  for (const [r, c] of [[4.4, "#5A3A32"], [2.8, "#A87850"], [1.1, "#3A2430"]]) disc(g, x, z - 3 * s, r * s, c);
}
