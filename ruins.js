// What comes out of the ground: the pits people dig, and the cracks you open, with whatever was down there.
// digs.py decides who finds what. It's all made of the same short strokes as the rest of the world.
import { hash, dab, disc, oval, poly, lamp } from "./paint.js";
import { weeds } from "./works.js";

const EARTH = ["#6A4A3E", "#83604A", "#56392F", "#9A7654"], BONE = ["#EDE2CC", "#D6C6AA", "#FFF7E4"];

// kind is what was found, split is true if you opened the ground, and age is how many years ago that was.
export function pit(g, x, z, s, { kind, split, age, seed = 0 }) {
  const old = Math.min(1, age / 30), line = (a, b, c, d, w, col) => dab(g, x + a * s, z - b * s, x + c * s, z - d * s, w * s, col);
  if (split) for (const way of [-1, 1]) { // a crack that runs off to both sides, and glows while it's new
    let a = way * 22, b = 0;
    for (let i = 0; i < 6; i++) { const c = a + way * 9, d = (hash(i, seed + way) - .5) * 13, w = 6.4 - i; line(a, b, c, d, w, "#241420"); if (old < .5) line(a, b, c, d, w * .4, `rgba(255,${150 + i * 14},90,${.85 - old * 1.7})`); a = c; b = d; }
  }
  for (let i = 0; i < 22; i++) { const u = hash(i, seed + 1) - .5, h = (1 - Math.abs(u) * 2) * 13 * hash(i, seed + 2) * (1 - old * .5); line(-43 + u * 30, h - 3, -38 + u * 30, h - 4, 5, EARTH[i % 4]); } // the earth they threw out
  oval(g, x, z, 30 * s, 12 * s, EARTH[1]);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; line(Math.cos(a) * 28, -Math.sin(a) * 11, Math.cos(a + .2) * 28, -Math.sin(a + .2) * 11, 4.4, EARTH[(i * 3 + seed) % 4]); }
  oval(g, x, z, 25 * s, 9.4 * s, "#2B1A20");
  for (const [j, c] of ["#7A5644", "#5C3E3A", "#46302F"].entries()) for (let i = 0; i < 7; i++) { const u = -20 + i * 6.2; line(u, 7.4 - j * 2.7 - Math.abs(u) * .14, u + 5, 7.6 - j * 2.7 - Math.abs(u + 5) * .14, 2.8, c); } // years of ground, one on top of another
  oval(g, x, z + 2.6 * s, 18 * s, 5.4 * s, "#38242A");
  if (old < .8) FOUND[kind]?.(g, x, z, s, line, seed);
  if (!split && age < 14) { // pegs and string, and a ladder down
    const pegs = [[-31, 9], [-3, 14], [30, 9], [33, -8], [2, -15], [-32, -9]];
    pegs.forEach(([a, b], i) => { const [c, d] = pegs[(i + 1) % pegs.length]; line(a, b + 5, c, d + 5, .8, "#F2E2BC"); });
    for (const [a, b] of pegs) line(a, b, a, b + 7, 1.8, "#5A3A32");
    line(17, -4, 25, 17, 1.8, "#A87850"); line(22, -5, 30, 16, 1.8, "#8A5A3C"); for (let i = 0; i < 5; i++) line(18.6 + i * 1.5, i * 4 - 1, 23.4 + i * 1.5, i * 4 - 2, 1.4, "#D8A47C");
    lamp(g, x - 25 * s, z - 9 * s, 1.8 * s, .9);
  }
  if (age > 4) weeds(g, x, z, s, 70 * (.6 + old * .4), seed + 5);
}

const bone = (line, a, b, turn, i) => { const u = Math.cos(turn) * 4, v = Math.sin(turn) * 1.6; line(a - u, b - v, a + u, b + v, 1.8, BONE[i % 3]); };
const skull = (g, x, z, s, a, b) => { disc(g, x + a * s, z - b * s, 2.7 * s, BONE[0]); disc(g, x + (a - .8) * s, z - (b + .2) * s, .7 * s, "#38242A"); disc(g, x + (a + 1) * s, z - (b + .2) * s, .7 * s, "#38242A"); };
const FOUND = {
  house(g, x, z, s, line) { for (const [a, b, c, d, w, col] of [[-15, -3, 4, 3, 4, "#8A5A3C"], [-6, 4, 13, -4, 3.6, "#6E4632"], [-14, -4.2, 3, 1.4, 1.2, "#D8A47C"], [2, -5, 9, 2, 3, "#A8704A"], [-12, 1, -5, -5, 3, "#B4485A"]]) line(a, b, c, d, w, col); disc(g, x + 9 * s, z + 3 * s, 2.2 * s, "#FFD98A"); },
  raid(g, x, z, s, line, seed) { for (let i = 0; i < 15; i++) { const a = (hash(i, seed + 7) - .5) * 30, b = (hash(i, seed + 8) - .6) * 7; line(a, b, a + 4, b + 1, 3, ["#1C1218", "#3A2A2E", "#C8562E"][i % 7 === 0 ? 2 : i % 2]); } oval(g, x + 5 * s, z + 1 * s, 4.6 * s, 4 * s, "#A07A4C"); line(3, 3, 7, 3.4, 1.6, "#E0C088"); },
  theft(g, x, z, s, line) { for (let i = 0; i < 4; i++) line(-12 + i * 3.4, -5, -10 + i * 3.4, 4, 3, i % 2 ? "#8A5A3C" : "#A8704A"); line(-13, 1, 0, 2.6, 1.4, "#3A2430"); for (const [a, b] of [[6, -1], [12, 0], [9, 3]]) { oval(g, x + a * s, z - b * s, 3.4 * s, 3.2 * s, "#B08A54"); line(a - 1, b + 3, a + 1.4, b + 3.2, 1.2, "#EBD09A"); } },
  battle(g, x, z, s, line, seed) { for (let i = 0; i < 9; i++) bone(line, (hash(i, seed + 7) - .5) * 27, (hash(i, seed + 8) - .6) * 8, hash(i, seed + 9) * 3.1, i); skull(g, x, z, s, -8, 1); skull(g, x, z, s, 7, -1); line(-3, -5, 14, 4, 1.5, "#5A3A32"); line(14, 4, 17, 5.6, 2.6, "#B9C0D0"); line(-16, -1, -9, -4, 2, "#C46A4A"); line(1, 3, 7, 2, 2, "#4A6A9A"); },
  hunger(g, x, z, s, line, seed) { for (let i = 0; i < 6; i++) bone(line, -9 + (hash(i, seed + 7) - .5) * 18, (hash(i, seed + 8) - .6) * 7, hash(i, seed + 9) * 3.1, i); skull(g, x, z, s, -9, 1); oval(g, x + 9 * s, z + 1 * s, 5.4 * s, 3.4 * s, "#8A5A44"); oval(g, x + 9 * s, z - .2 * s, 4.6 * s, 1.7 * s, "#2A1820"); },
  diary(g, x, z, s, line) { oval(g, x, z, 12 * s, 5 * s, "rgba(255,226,150,.25)"); line(-7, -2, -1, 0, 6, "#7E3548"); line(1, 0, 7, -2, 6, "#7E3548"); line(-6, -1, -1.4, .8, 4.4, "#F6E8C8"); line(1.4, .8, 6, -1, 4.4, "#FFF6E0"); for (const i of [0, 1]) { line(-5, -1.4 + i * 1.8, -2, -.2 + i * 1.8, .6, "#6A4A5A"); line(2.4, -.2 + i * 1.8, 5.4, -1.4 + i * 1.8, .6, "#6A4A5A"); } },
  sacks(g, x, z, s, line) { for (const [a, b] of [[-11, 0], [-3, -2], [6, 0], [13, -2], [-6, 4], [3, 4]]) { oval(g, x + a * s, z - b * s, 5.4 * s, 3.4 * s, "#A88452"); line(a - 3, b + 1.4, a + 2, b + 1.6, 1.3, "#E0C088"); line(a - 1.4, b - .8, a + 1.4, b - .8, 1.8, "#B4485A"); } },
  holy(g, x, z, s, line) { oval(g, x, z, 14 * s, 6 * s, "rgba(150,240,208,.22)"); for (const [a, b] of [[-11, 0], [-4, -3], [4, 1], [11, -2]]) { line(a - 2.6, b, a + 2.6, b, 3.4, "#9A5A3C"); line(a - 2, b + 1.2, a + 1.6, b + 1.2, 1, "#E8B480"); } line(-7, 3.4, -5, 3.4, 1.6, "#F0C468"); line(7, 3.4, 9, 3.2, 1.6, "#F0C468"); },
};

export function sack(g, x, y, k, way) {
  oval(g, x - way * 4.6 * k, y - 2 * k, 4.4 * k, 5 * k, "#9A7448"); oval(g, x - way * 5.4 * k, y - 3.6 * k, 2 * k, 2 * k, "#E0B478"); dab(g, x - way * 3.4 * k, y - 7 * k, x + way * 2.4 * k, y - 2 * k, 1.3 * k, "#6E4632");
}
// Every door in the village, wide open, with the light coming out.
export function openDoor(g, x, z, s) {
  poly(g, [[x - 4 * s, z - 4 * s], [x + 4 * s, z - 4 * s], [x + 15 * s, z + 13 * s], [x - 15 * s, z + 13 * s]], "rgba(255,214,130,.4)");
  dab(g, x, z - 5 * s, x, z - 13 * s, 7 * s, "#FFE6A0"); dab(g, x + 6 * s, z - 3 * s, x + 6 * s, z - 14 * s, 3 * s, "#5A3428"); lamp(g, x - 7 * s, z - 12 * s, 2.4 * s, .9);
}
// Bread, left where the neighbors will find it.
export function bread(g, x, z, s) {
  for (let i = 0; i < 5; i++) { const a = x + (i % 3 - 1) * 9 * s + (i > 2 ? 4 : 0) * s, b = z - Math.floor(i / 3) * 5 * s; oval(g, a, b, 5.4 * s, 3.4 * s, "#C8843E"); dab(g, a - 2.6 * s, b - 1.4 * s, a + 2.2 * s, b - 1.6 * s, 1.6 * s, "#F6D08A"); }
  lamp(g, x - 17 * s, z - 6 * s, 2 * s, .9);
}

export function shovel(g, x, y, k, way) {
  dab(g, x + way * 3 * k, y - 5 * k, x + way * 7 * k, y + 7 * k, 1.5 * k, "#8A5A3C"); dab(g, x + way * 7 * k, y + 6 * k, x + way * 7.8 * k, y + 9 * k, 3.6 * k, "#AEB6C8");
}
