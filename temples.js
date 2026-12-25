// What people build for you once they've made up their minds about you: shrines, statues and temples, and the
// old ones that nobody visits anymore. The planet and the valleys both use this. It's all made of the same
// short strokes as the rest of the world.
import { hash, dab, disc, oval, lamp } from "./paint.js";
import { weeds } from "./works.js";

const STONE = ["#A898AC", "#C4B6C2", "#8E809A", "#D2C4C6"], GREY = ["#7C7280", "#665C6C", "#8E8490", "#5A5060"];
// The colors of each faith: the cloth and roofs, light to dark, then the metal, and what glows.
const LOOKS = {
  "the Giver": { cloth: ["#6FC8AE", "#4F9E8C", "#357A78", "#A4DCC0"], metal: ["#E0A04C", "#C27C36", "#F4D27E", "#8A5630"], glow: "150,240,208" },
  "the Angry One": { cloth: ["#B8433A", "#963038", "#6A2436", "#DC7050"], metal: ["#9A5A3C", "#74402F", "#D88A54", "#4E2C2C"], glow: "255,140,60" },
  "the Sleeper": { cloth: ["#6E78B8", "#525A98", "#3A3E74", "#A4AEDC"], metal: ["#A8A0C0", "#847CA0", "#DAD4EA", "#5A5478"], glow: "190,200,255" },
};
const lookOf = faith => faith ? LOOKS[faith] : { cloth: GREY, metal: ["#7A8A7C", "#5E6E66", "#98A892", "#4A5650"], glow: null };

// Whatever this village has, at (x, z). faith is null once nobody believes in it, and it's left to you.
export function holyPlace(g, x, z, s, { holy, faith }, n = 0) {
  ({ shrine, statue, temple })[holy](g, x, z, s, faith, n);
  if (!faith) weeds(g, x, z + 2 * s, s, { shrine: 40, statue: 38, temple: 88 }[holy], n + 211);
}

// A few stones on top of each other, with a bowl. What's in it is what they think you want.
function shrine(g, x, z, s, faith, n) {
  const { cloth, glow } = lookOf(faith), rock = faith ? STONE : GREY;
  oval(g, x + 2 * s, z + 2 * s, 21 * s, 6 * s, "rgba(40,24,50,.35)");
  for (const [u, v, w] of [[-15, 0, 5], [15, 1, 5.4], [-10, 3, 4], [9, 4, 4.4]]) { dab(g, x + (u - 2) * s, z + (v - 2) * s, x + (u + 2) * s, z + (v - 2.4) * s, w * s, rock[(u + 20) % 4]); dab(g, x + (u - 2) * s, z + (v - 3.4) * s, x + u * s, z + (v - 3.6) * s, 1.4 * s, "#E8DCE2"); }
  for (const [j, w] of [11, 8.6, 6.4].entries()) { const lean = faith ? 0 : j * 1.6; for (let i = 0; i < 3; i++) dab(g, x + (-w + i * w * .72 + lean) * s, z - (3 + j * 5.4) * s, x + (-w * .5 + i * w * .72 + lean) * s, z - (3.4 + j * 5.4) * s, 5.8 * s, i === 2 ? "#6E607E" : rock[(i + j * 2 + n) % 4]); }
  if (!faith) { dab(g, x + 10 * s, z + 3 * s, x + 14 * s, z + 2 * s, 3 * s, "#6E5A58"); return; } // the bowl fell off
  dab(g, x - 9 * s, z - 19 * s, x + 9 * s, z - 19 * s, 3.4 * s, rock[1]);
  bowl(g, x, z - 21 * s, s, faith, glow);
  for (let i = 0; i < 5; i++) dab(g, x + (-8 + i * 4) * s, z - 17 * s, x + (-8.6 + i * 4) * s, z - (10 - i % 2 * 3) * s, 2.2 * s, cloth[i % 4]); // strips of cloth
}
function bowl(g, x, z, s, faith, glow) {
  disc(g, x, z - 2 * s, 11 * s, `rgba(${glow},.2)`);
  dab(g, x - 5 * s, z, x + 5 * s, z, 4 * s, "#7A4A3A"); dab(g, x - 5 * s, z - 1.4 * s, x + 3 * s, z - 1.4 * s, 1.2 * s, "#D8A47C");
  if (faith === "the Giver") { oval(g, x, z - 2.4 * s, 5 * s, 1.7 * s, "#7CD0D8"); dab(g, x - 2.6 * s, z - 2.8 * s, x + .6 * s, z - 2.8 * s, .9 * s, "#F0FFFA"); }
  if (faith === "the Angry One") for (const [u, v] of [[-3, 3], [2, 3.4], [-.4, 6]]) { dab(g, x + (u - 1.4) * s, z - v * s, x + (u + 1.6) * s, z - v * s, 3.6 * s, "#C8823E"); dab(g, x + (u - 1) * s, z - (v + 1) * s, x + (u + .8) * s, z - (v + 1) * s, 1 * s, "#F4CE8A"); } // bread
  if (faith === "the Sleeper") bell(g, x, z - 3 * s, s * .8);
}
function bell(g, x, z, s) {
  for (const [v, w] of [[8, 2.4], [6, 3.8], [4, 4.6], [2, 5.8]]) dab(g, x - w * .5 * s, z - v * s, x + w * .5 * s, z - v * s, 2.8 * s, v > 5 ? "#F0C468" : v > 3 ? "#D8963F" : "#B87C34");
  dab(g, x - 1.8 * s, z - 7 * s, x - 2.4 * s, z - 2.4 * s, 1.1 * s, "#FFF0C0"); disc(g, x, z, 1.3 * s, "#6A3E2C");
}

// What they think you look like. The Giver holds out a bowl, the Angry One has fire for eyes, and the Sleeper is asleep.
function figure(g, x, z, s, faith) {
  const { metal, glow } = lookOf(faith), m = i => metal[i], line = (a, b, c, d, w, col) => dab(g, x + a * s, z - b * s, x + c * s, z - d * s, w * s, col);
  if (faith === "the Sleeper") { // curled up on one side
    for (let i = 0; i < 7; i++) line(-13 + i * 3.6, 3 + Math.sin(i / 6 * 3.1) * 5, -10 + i * 3.6, 3.4 + Math.sin((i + .6) / 6 * 3.1) * 5, 8.6 - Math.abs(i - 3) * .5, m(i > 4 ? 1 : 0));
    for (let i = 0; i < 5; i++) line(-9 + i * 3.6, 9 + Math.sin(i / 4 * 3.1) * 3, -7 + i * 3.6, 9.4 + Math.sin(i / 4 * 3.1) * 3, 1.8, m(2));
    disc(g, x - 14 * s, z - 9 * s, 5.4 * s, m(0)); line(-17, 12, -13, 13.6, 2, m(2)); line(-17.4, 8.6, -14.6, 8, 1.2, m(3)); line(-13, 3, -19, 5, 3.4, m(1)); // the shut eye, and a hand under the head
    return;
  }
  const angry = faith === "the Angry One", lean = faith ? 0 : 2;
  for (let j = 0; j < 6; j++) { const w = angry ? 5 + j * 1.7 : 11 - j * 1.1; for (const i of [-1, 0, 1]) line(i * w * .5 - 1, 2 + j * 4.4, i * w * .5 + 1.4, 3 + j * 4.4, 5, m(i === 1 ? 1 : i ? 2 : 0)); }
  if (angry) { // wide shoulders, and hands coming down
    line(-10, 27, 10, 27, 6, m(0)); line(-11, 28, -17, 38, 4.4, m(2)); line(-17, 38, -13, 47, 3.8, m(0)); line(11, 28, 17, 37, 4.4, m(1)); line(17, 37, 14, 46, 3.8, m(1));
    line(-3, 33, 3, 33, 9, m(0)); for (const u of [-6, -2, 2, 6]) line(u * .7, 38, u * 1.3, 45, 2.4, m(u > 0 ? 1 : 2));
    disc(g, x, z - 34 * s, 9 * s, `rgba(${glow},.3)`); for (const u of [-2.2, 2.2]) line(u, 34, u + .3, 34, 2, "#FFD27A"); line(-2.4, 30.4, 2.4, 30.4, 1.2, m(3));
  } else {
    disc(g, x + lean * s, z - 33 * s, 5.6 * s, m(0)); disc(g, x + (lean - 1.6) * s, z - 34.6 * s, 2.6 * s, m(2)); line(-6, 26, 6, 26, 5, m(0));
    if (!faith) { line(-7, 25, -11, 17, 3.6, m(1)); return; } // one of the arms is gone
    line(-7, 26, -12, 20, 3.8, m(2)); line(-12, 20, -4, 18, 3.4, m(0)); line(7, 26, 12, 20, 3.8, m(1)); line(12, 20, 4, 18, 3.4, m(1));
    line(-5, 20.6, 5, 20.6, 3.4, m(3)); disc(g, x, z - 23 * s, 8 * s, `rgba(${glow},.3)`); line(-4, 22.4, 4, 22.4, 1.8, "#BFF4EA");
    for (const u of [-1.6, 1.6]) line(u - .6, 33, u + .6, 33, 1, m(3));
  }
}
function statue(g, x, z, s, faith, n) {
  const { cloth, glow } = lookOf(faith), rock = faith ? STONE : GREY;
  oval(g, x + 4 * s, z + 2 * s, 24 * s, 7 * s, "rgba(40,24,50,.35)");
  for (const [j, w] of [19, 15].entries()) for (let i = 0; i < 5; i++) dab(g, x + (-w + i * w * .46) * s, z - (1.6 + j * 5.4) * s, x + (-w + (i + .8) * w * .46) * s, z - (2 + j * 5.4) * s, 5.6 * s, i === 4 ? "#6E607E" : rock[(i * 3 + j + n) % 4]);
  dab(g, x - 15 * s, z - 9.4 * s, x + 11 * s, z - 9.4 * s, 1.3 * s, "#EFE2DE");
  figure(g, x, z - 10 * s, s, faith);
  if (!faith) return;
  for (let i = 0; i < 6; i++) dab(g, x + (-13 + i * 4.6) * s, z - (8 - Math.sin(i / 5 * 3.1) * 3.4) * s, x + (-10 + i * 4.6) * s, z - (8 - Math.sin((i + .7) / 5 * 3.1) * 3.4) * s, 2.6 * s, cloth[i % 4]); // a garland
  bowl(g, x - 23 * s, z + 1 * s, s * .8, faith, glow); lamp(g, x + 21 * s, z - 2 * s, 1.8 * s, .9);
}

// Steps, pillars and a roof, with the statue moved inside where it's dark.
function temple(g, x, z, s, faith, n) {
  const { cloth, metal, glow } = lookOf(faith), rock = faith ? ["#D8C8CC", "#EADCD8", "#C0AEBA", "#F6EADF"] : GREY, line = (a, b, c, d, w, col) => dab(g, x + a * s, z - b * s, x + c * s, z - d * s, w * s, col);
  oval(g, x + 7 * s, z + 3 * s, 56 * s, 11 * s, "rgba(40,24,50,.38)");
  for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) line(-31 + i * 10.6, 12 + j * 4.4, -23 + i * 10.6, 12.2 + j * 4.4, 5.6, i > 4 ? "#33263E" : ["#5A4860", "#4E3E58", "#66526A"][(i + j) % 3]); // the back wall, in shadow
  if (faith) { for (const r of [21, 14]) disc(g, x, z - 28 * s, r * s, `rgba(${glow},.17)`); figure(g, x, z - 12 * s, s * .82, faith); }
  for (const [j, w] of [45, 41, 37].entries()) { for (let i = 0; i < 9; i++) line(-w + i * w * .222, 1 + j * 4, -w + (i + .85) * w * .222, 1.2 + j * 4, 4.6, i > 7 ? "#7E6C86" : rock[(i * 2 + j) % 3]); line(-w, 3 + j * 4, w * .75, 3 + j * 4, 1.1, faith ? "#FFF6EA" : "#A096A4"); } // steps
  for (const [i, u] of [-33, -20, 20, 33].entries()) {
    const high = !faith && i === 2 ? 26 : 51; // a pillar that broke
    for (let v = 13; v < high; v += 5) { line(u - 1.6, v, u - 1.4, v + 4, 4.8, rock[(i + v) % 2 ? 3 : 1]); line(u + 2, v, u + 2.2, v + 4, 2.4, faith ? "#A08CA0" : "#544A5A"); }
    line(u - 4, 13, u + 4, 13, 3, rock[0]); if (high > 30) line(u - 4.6, 51, u + 4.6, 51, 3.4, rock[3]);
  }
  if (!faith) line(24, 2, 40, -1, 5, rock[2]);
  line(-41, 55, 41, 55, 5.4, rock[0]); line(-41, 57, 34, 57, 1.4, faith ? "#FFF6EA" : "#A096A4");
  if (faith) for (let i = 0; i < 9; i++) disc(g, x + (-36 + i * 9) * s, z - 55 * s, 1.5 * s, i % 2 ? cloth[0] : metal[2]);
  for (let j = 0; j < 6; j++) { const w = 45 - j * 7.4, many = Math.max(3, 9 - j); for (let i = 0; i < many; i++) { if (!faith && hash(i, j + 90) < .24) continue; const u = -w + (i + .5) * 2 * w / many; line(u - w / many, 60 + j * 4, u + w / many, 60.4 + j * 4, 5.2, u > w * .3 ? cloth[2] : cloth[(i + j * 2) % 2 ? 0 : 1]); } } // the roof
  line(-46, 58.6, -4, 83, 2.4, cloth[3]); line(46, 58.6, 4, 83, 2.2, cloth[2]);
  if (!faith) return;
  if (faith === "the Sleeper") { for (const u of [-6, 6]) line(u, 82, u, 97, 2.6, rock[1]); line(-9, 98, 9, 98, 4, cloth[1]); line(-5, 101, 5, 101, 3.4, cloth[0]); bell(g, x, z - 85 * s, s * 1.1); } // a bell tower
  else { line(0, 82, 0, 90, 2, metal[1]); disc(g, x, z - 92 * s, 4 * s, metal[0]); disc(g, x - 1.2 * s, z - 93.4 * s, 1.6 * s, metal[2]); }
  if (faith === "the Angry One") for (const u of [-44, 44]) { line(u, 2, u, 15, 2.6, metal[3]); line(u - 4, 16, u + 4, 16, 3.4, metal[0]); disc(g, x + u * s, z - 22 * s, 12 * s, "rgba(255,140,60,.24)"); line(u, 19, u - .6, 26, 5, "#F0702C"); line(u, 19, u, 23, 2.6, "#FFE39A"); } // fires on both sides
  else for (const u of [-44, 44]) { line(u, 2, u, 14, 2.4, "#5A3A32"); lamp(g, x + u * s, z - 17 * s, 2.4 * s, .9); }
  if (faith === "the Giver") { oval(g, x, z + 6 * s, 19 * s, 4.6 * s, rock[2]); oval(g, x, z + 5.6 * s, 16 * s, 3.4 * s, "#5FB8C4"); line(-9, -5, 1, -5, 1.2, "#DFFBF4"); } // a pool
}

// What the two sides carry when they argue about your fever.
export function bucket(g, x, y, k, way) {
  dab(g, x + way * 5 * k, y - 1 * k, x + way * 5 * k, y + 4 * k, 5.4 * k, "#4A6A9A"); dab(g, x + way * 3.4 * k, y - 2 * k, x + way * 6.6 * k, y - 2 * k, 2 * k, "#A9E0EC"); dab(g, x + way * 5 * k, y - 7 * k, x + way * 5 * k, y - 3 * k, 1 * k, "#3A2430");
}
export function torch(g, x, y, k, way) {
  dab(g, x + way * 3 * k, y + 3 * k, x + way * 7 * k, y - 8 * k, 1.8 * k, "#5A3420"); disc(g, x + way * 7.4 * k, y - 11 * k, 6 * k, "rgba(255,150,70,.25)"); dab(g, x + way * 7.2 * k, y - 9 * k, x + way * 7.6 * k, y - 14 * k, 3.6 * k, "#F58A2C"); dab(g, x + way * 7.2 * k, y - 9.4 * k, x + way * 7.4 * k, y - 12 * k, 1.8 * k, "#FFF0B0");
}
