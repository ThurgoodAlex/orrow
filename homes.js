// What people live in once they have metal. Everyone starts in the huts that paint.js draws, and every age after
// that builds something new: a west bank village in wood and plaster, an east bank one in stone, and Ninefold in
// whatever it can carry. Nobody pulls a good house down, so a village that loses an age keeps the houses.
import { hash, dab, disc, lamp, oval, poly } from "./paint.js";

const LIT = "#FFE39A";

// One house. color darkens things at dusk, and greys them when nobody lives there. running is true if the engines are.
export function home(g, x, z, s, { town, n, age, empty, dusk, color, running }) {
  const X = u => x + u * s, Z = v => z - v * s; // everything here is measured from the foot of the house
  const line = (a, b, c, d, w, c1) => dab(g, X(a), Z(b), X(c), Z(d), w * s, color(c1));
  const shape = (points, c) => poly(g, points.map(([u, v]) => [X(u), Z(v)]), color(c));
  // A wall in short strokes, darker toward the right, away from the light.
  const wall = (left, right, low, high, colors, shade, thick = 5) => {
    const rows = Math.max(1, Math.round((high - low) / 4.4)), long = (right - left) / 4;
    for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) { const v = low + 2 + j * (high - low - 3) / Math.max(1, rows - 1), u = left + (i + .5) * long; line(u - long * .36, v, u + long * .36, v + (hash(i + n, j) - .5), thick, i === 3 ? shade : colors[(i * 2 + j + n) % colors.length]); }
  };
  const glass = (u, v, w, h, frame) => { // a window, lit if somebody's home
    line(u, v - h / 2, u, v + h / 2, w + 2, frame);
    if (empty) return line(u, v - h / 2 + .6, u, v + h / 2 - .6, w, "#3A2E3E");
    if (dusk > .3) lamp(g, X(u), Z(v), 2 * s, dusk * .5);
    dab(g, X(u), Z(v - h / 2 + .6), X(u), Z(v + h / 2 - .6), w * s, LIT); line(u, v - h / 2, u, v + h / 2, .7, frame); line(u - w / 2, v, u + w / 2, v, .7, frame);
  };
  const tiles = (points, light, dark, glint) => { // a roof: [left foot, left top, right top, right foot], with the shaded side on the right
    const [[a, b], [c, d], [e, f], [h, i]] = points, mid = a + (h - a) * .6, top = c + (e - c) * .6;
    shape([[a, b], [c, d], [top, d], [mid, b]], light); shape([[mid, b], [top, d], [e, f], [h, i]], dark);
    for (let k = 1; k < 4; k++) { const t = k / 4; line(a + (c - a) * t + 2, b + (d - b) * t, mid + (top - mid) * t - 2, b + (d - b) * t, 1.5, k % 2 ? glint : dark); }
    line(a, b, c, d, 2, glint); line(a, b - .6, h, i - .6, 1.8, dark);
  };
  const puff = (u, v, many = 5) => { if (!empty) for (let i = 0; i < many; i++) oval(g, X(u + i * 2.6 + hash(n, i) * 2), Z(v + 3 + i * 5), (2.6 + i * 1.1) * s, (2 + i * .8) * s, `rgba(236,224,226,${.4 - i * .065})`); };

  if (town === 2) return tent();
  if (age === "Bronze") return town ? stoneHall() : longhouse();
  if (age === "Iron") return town ? towerHouse() : timbered();
  if (age === "Renaissance") return town ? palazzo() : townhouse();
  return town ? foundryHouse() : brickHouse();

  // --- Bronze: bigger halls, painted walls, and metal wherever a neighbor might see it ---
  function longhouse() {
    const clay = [["#E2B27C", "#D49C68"], ["#D98E62", "#C67A54"], ["#E8C48E", "#D8AC76"]][n % 3];
    line(-22, 1.5, 21, 1.5, 4, "#7A5044"); wall(-20, 20, 3, 21, clay, "#94604E");
    for (let i = 0; i < 9; i++) line(-18 + i * 4.4, 14 + i % 2 * 2.4, -15.6 + i * 4.4, 16.4 - i % 2 * 2.4, 1.6, "#8E3E3A"); // a painted zigzag
    tiles([[-28, 20], [-15, 42], [16, 42], [28, 20]], "#D8A850", "#9A6A3C", "#F4D280"); // thatch
    for (const d of [-1, 1]) { line(d * 15, 41, d * 20, 49, 2.4, "#9A5A2C"); disc(g, X(d * 20.4), Z(49.6), 2 * s, color("#F0B45C")); } // bronze horns on the gable
    line(3, 2, 3, 11, 7.5, "#5A2C30"); line(-.8, 2, -.8, 12, 1.3, "#E0A04C"); line(6.8, 2, 6.8, 12, 1.3, "#E0A04C"); glass(-11, 9.6, 4, 5, "#7A4A34"); glass(14, 9.6, 3.4, 5, "#7A4A34");
  }
  function stoneHall() {
    wall(-20, 20, 0, 23, ["#C0AEB8", "#A898AC", "#D0C0C2"], "#6A5A74", 5.4);
    line(-20, 14.5, 18, 14.5, 2, "#C46A44"); for (let i = 0; i < 8; i++) disc(g, X(-17 + i * 4.8), Z(14.5), 1.1 * s, color("#F0B45C")); // a red band with bronze studs
    tiles([[-26, 22], [-12, 38], [13, 38], [26, 22]], "#A8604A", "#74404A", "#D89470");
    line(0, 38, 0, 46, 1.8, "#8A5A2C"); disc(g, X(0), Z(47), 3.4 * s, color("#C87E38")); disc(g, X(-.8), Z(47.6), 1.8 * s, color("#FFD27A")); // a bronze sun
    for (const u of [-1.5, 9.5]) line(u, 1, u, 11, 2.6, "#E4D6D2"); line(-3, 12, 11, 12, 2.6, "#E4D6D2"); line(4, 1, 4, 9.5, 7, "#33263E"); glass(-12, 8, 4, 5, "#5E4A5A");
  }
  // --- Iron: tall, dark and heavy. They're worried about somebody ---
  function timbered() {
    wall(-19, 19, 0, 8, ["#8E7E8C", "#A6949C"], "#5C4E62"); wall(-19, 19, 8, 32, [["#F0DDB8", "#E4CCA2"], ["#E8D0B0", "#DCC09A"], ["#EED8C0", "#E0C2A6"]][n % 3], "#A88A74");
    for (const u of [-19, -7, 6, 19]) line(u, 7, u, 32, 2.4, "#4A3038"); for (const v of [8, 20, 32]) line(-20, v, 20, v, 2.4, "#4A3038"); // black beams
    line(-18, 21, -8, 31, 1.8, "#4A3038"); line(18, 21, 8, 31, 1.8, "#4A3038");
    tiles([[-26, 31], [-3, 59], [3, 59], [26, 31]], ...[["#74505E", "#4A3448", "#A27A7E"], ["#8A5444", "#5A343A", "#C08A6A"], ["#5A5C74", "#3A3A54", "#8E94AC"]][n % 3]);
    line(13, 44, 13, 58, 5, "#7E6E7C"); line(10.4, 59, 15.6, 59, 2.4, "#5A4A5E"); if (!empty) puff(13, 60, 4);
    line(-.5, 1, -.5, 11, 7, "#3A2430"); for (const v of [4, 8]) line(-3.6, v, 2.6, v, 1.2, "#AEB6C8"); // iron straps
    glass(-13, 14, 4, 5, "#4A3038"); glass(12.5, 14, 4, 5, "#4A3038"); glass(0, 26, 4.4, 5, "#4A3038");
  }
  function towerHouse() {
    wall(-19, 19, 0, 22, ["#8E8298", "#A294A6", "#7C7088"], "#4E4460", 5.4); wall(-15, 15, 22, 44, ["#9A8CA2", "#AE9EAE", "#867A92"], "#544A66", 5.4);
    for (let i = 0; i < 5; i++) line(-14.5 + i * 7, 46, -14.5 + i * 7, 49, 4.4, i > 3 ? "#4E4460" : "#8E8298"); line(-17, 44, 17, 44, 2.6, "#5A4E6A"); // battlements
    tiles([[-13, 47], [-2, 61], [3, 61], [14, 47]], "#4C5C7C", "#303A56", "#8EA0BC");
    line(2, 1, 2, 11, 8, "#241A2C"); for (const v of [4, 8]) line(-1.6, v, 5.6, v, 1.3, "#AEB6C8"); line(-19, 22, 19, 22, 2, "#C4B6C2");
    glass(-11, 11, 3, 6, "#33263E"); glass(12, 11, 3, 6, "#33263E"); glass(-6, 33, 3.4, 6, "#33263E"); glass(6, 33, 3.4, 6, "#33263E");
  }
  // --- Renaissance: tall windows, bright plaster, and clay tiles ---
  function townhouse() {
    const [a, b, c] = [["#F2C27A", "#E8B068", "#A8704C"], ["#EE9E88", "#E08C78", "#9E5458"], ["#A8CCB4", "#94BCA4", "#5C8480"], ["#F4DCAC", "#EACB96", "#AC8866"]][n % 4];
    wall(-17, 17, 0, 42, [a, b, a], c, 5.4); line(-18, 21, 18, 21, 2, "#FBF0DD"); line(-19, 42, 19, 42, 2.6, "#FBF0DD");
    tiles([[-23, 42], [-11, 56], [12, 56], [23, 42]], "#D8704A", "#9A443E", "#F4A678");
    line(12, 52, 12, 62, 4.6, "#B8604A"); line(9.4, 63, 14.6, 63, 2.2, "#F0D8B8"); puff(12, 63, 3);
    for (const u of [-10.5, 0, 10.5]) glass(u, 31, 4, 9, "#FBF0DD"); for (const u of [-10.5, 10.5]) glass(u, 11, 4, 8, "#FBF0DD");
    line(0, 1, 0, 11, 7.4, "#FBF0DD"); disc(g, X(0), Z(11), 3.7 * s, color("#FBF0DD")); line(0, 1, 0, 11, 5, "#3F6A78"); disc(g, X(0), Z(11), 2.5 * s, color("#3F6A78")); // an arched door
    if (!empty) for (const u of [-13, -10.5, -8, 8, 10.5, 13]) disc(g, X(u), Z(24.4), 1.5 * s, color(["#E8503A", "#5E8A5A", "#F0C468"][Math.abs(u | 0) % 3])); // flowers under the windows
  }
  function palazzo() {
    wall(-20, 20, 0, 38, ["#EADBD2", "#DCCAC8", "#F4E8DC"], "#A08CA0", 5.4); for (const u of [-19, -7, 6, 18]) { line(u, 2, u, 36, 2.4, "#FFF6E8"); line(u + 1.4, 2, u + 1.4, 36, .8, "#A08CA0"); } // pillars
    line(-22, 19, 21, 19, 2.2, "#FFF6E8"); line(-23, 38, 23, 38, 3, "#FFF6E8"); line(-23, 36, 23, 36, 1, "#A08CA0");
    if (n % 3 === 0) { shape([[-13, 39], [-11, 49], [-5, 55], [5, 55], [11, 49], [13, 39]], "#5C8EA8"); shape([[3, 39], [3, 55], [5, 55], [11, 49], [13, 39]], "#3E6484"); line(-10, 45, -5, 53, 2, "#BCE0E4"); line(0, 55, 0, 61, 2, "#FFF6E8"); disc(g, X(0), Z(62), 1.8 * s, color("#FFD27A")); }
    else tiles([[-24, 38], [-13, 51], [13, 51], [24, 38]], "#6484A4", "#44587C", "#A8C8D8");
    for (const u of [-13, 0, 12]) { glass(u, 28, 4.6, 8, "#8A6A78"); disc(g, X(u), Z(32.6), 2.6 * s, color(empty ? "#3A2E3E" : LIT)); } for (const u of [-13, 12]) glass(u, 10, 4.6, 7, "#8A6A78");
    line(0, 1, 0, 12, 6.6, "#5E3A4A"); disc(g, X(0), Z(12), 3.3 * s, color("#5E3A4A"));
  }
  // --- Steampunk: brick and copper, pipes up every wall, and something always turning ---
  function wheel(u, v, r, c) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + n; line(u + Math.cos(a) * r * .6, v + Math.sin(a) * r * .6, u + Math.cos(a) * r * 1.25, v + Math.sin(a) * r * 1.25, r * .36, c); } disc(g, X(u), Z(v), r * s, color(c)); disc(g, X(u), Z(v), r * .55 * s, color("#5E3440")); disc(g, X(u - .3), Z(v + .3), r * .28 * s, color("#FFD27A")); }
  function pipe(u, low, high, w = 3) { line(u, low, u, high, w, "#9A5230"); line(u - w * .22, low + 1, u - w * .22, high - 1, w * .32, "#F4B47C"); for (let v = low + 5; v < high; v += 11) line(u - w * .7, v, u + w * .7, v, 1.8, "#5E3440"); }
  function brickHouse() {
    wall(-17, 17, 0, 50, [["#A85A48", "#94483E", "#BC6E54"], ["#9A5E50", "#844A44", "#AE7460"]][n % 2], "#5E3040", 4.8); for (const v of [17, 34]) line(-18, v, 18, v, 1.8, "#E0A462");
    tiles([[-22, 50], [-14, 63], [10, 63], [22, 50]], "#5FAE98", "#33706E", "#A4DCC0"); // copper that's gone green
    line(12, 58, 12, 77, 5.4, "#6E3A40"); line(10.6, 58, 10.6, 76, 1.4, "#B8704E"); line(8.6, 78, 15.4, 78, 2.6, "#E0A462"); if (running) puff(12, 79);
    disc(g, X(-3), Z(42), 6.4 * s, color("#C8783E")); disc(g, X(-3), Z(42), 4.8 * s, color(empty ? "#3A2E3E" : LIT)); line(-3, 37.6, -3, 46.4, .8, "#5E3440"); line(-7.4, 42, 1.4, 42, .8, "#5E3440"); // the round window
    for (const u of [-10, 0, 9]) glass(u, 25.5, 4.2, 8, "#5E3440"); glass(-10, 9, 4.2, 7, "#5E3440"); line(1, 1, 1, 11, 7, "#3A2430"); disc(g, X(3), Z(6), .9 * s, color("#FFD27A"));
    pipe(18.4, 2, 48); wheel(11, 10, 3.8, "#C8783E");
  }
  function foundryHouse() {
    wall(-20, 20, 0, 34, ["#9A8CA2", "#847890", "#AC9CAC"], "#4E4460", 5.4); wall(-14, 14, 34, 48, ["#C8783E", "#B06438", "#DC9458"], "#7E4238", 5);
    line(-21, 34, 21, 34, 3, "#B06A3C"); for (let i = 0; i < 9; i++) disc(g, X(-19 + i * 4.7), Z(34.2), .9 * s, color("#FFD8A0")); // rivets
    shape([[-16, 48], [-13, 57], [-5, 64], [5, 64], [13, 57], [16, 48]], "#D08848"); shape([[4, 48], [4, 64], [5, 64], [13, 57], [16, 48]], "#8A4A34"); line(-13, 51, -5, 62, 2.4, "#FFD8A0"); line(-1, 49, -1, 63, 1, "#8A4A34"); line(-17, 48, 17, 48, 2.4, "#5E3440"); // a copper dome
    line(0, 64, 0, 73, 1.6, "#5E3440"); if (!empty) lamp(g, X(0), Z(74), 2 * s, .7 + dusk * .3);
    for (const u of [-12, 1, 13]) glass(u, 24, 5, 8, "#4A3440"); glass(-6, 41, 4.4, 6, "#5E3440"); glass(6, 41, 4.4, 6, "#5E3440");
    line(3, 1, 3, 12, 8.4, "#33263E"); wheel(-11, 9, 4.8, "#D08848"); pipe(-22, 1, 44, 3.4); line(-22, 45, -14, 45, 3, "#9A5230"); pipe(20, 1, 58, 3.4); if (running) puff(20, 60, 4);
  }
  // --- Ninefold still won't stay in one place, whatever it knows ---
  function tent() {
    const cloth = [["#B8506A", "#7E3548"], ["#3F8A9A", "#2C5E74"], ["#D8963F", "#9A6230"]][n % 3];
    if (age === "Bronze") {
      for (const d of [-5, 0, 6]) { line(d * .5, 42, -d, 53, 1.8, "#6A4630"); disc(g, X(-d), Z(54), 1.6 * s, color("#F0B45C")); }
      shape([[-23, -1], [0, 45], [6, -3]], "#EBCF9E"); shape([[6, -3], [0, 45], [23, 0]], "#BE925E"); for (const [u, c] of [[.12, 0], [.34, 1], [.56, 0]]) line(-22 * (1 - u), 45 * u - 1, 22 * (1 - u), 45 * u, 3.6, cloth[c]);
      for (let i = 0; i < 7; i++) disc(g, X(-17 + i * 5.6), Z(10.6), 1.2 * s, color("#F0B45C")); line(-23, -1, 0, 45, 2, "#FFF0CC"); shape([[-11, -2], [-4, 17], [2, -3]], "#3A2430"); if (!empty) lamp(g, X(-4), Z(4), 2.4 * s, .7 + dusk * .3);
    } else if (age === "Iron") { // a round felt house with a stove in it
      wall(-22, 22, 0, 18, ["#E4D2BC", "#D2BCA6", "#F0E2CC"], "#96808A", 5.4); line(-22, 13, 22, 13, 2.8, cloth[0]); line(-22, 4, 22, 4, 1.8, cloth[1]);
      shape([[-25, 18], [-8, 32], [8, 32], [25, 18]], "#D8C2A8"); shape([[6, 18], [3, 32], [8, 32], [25, 18]], "#9A8288"); line(-24, 18.6, -8, 32, 2.4, "#FFF0DC"); line(-8, 32, 8, 32, 3, cloth[1]);
      line(9, 27, 9, 44, 3, "#566078"); line(8.2, 28, 8.2, 43, 1, "#AEB6C8"); if (!empty) puff(9, 44, 4); line(-3, 1, -3, 13, 8, cloth[1]); line(-3, 2, -3, 12, 5, "#E09A4E"); glass(12, 8.6, 4, 4, "#5E4A5A");
    } else if (age === "Renaissance") { // a silk pavilion
      for (let i = 0; i < 8; i++) line(-19 + i * 5.3, 0, -18.4 + i * 5.2, 22, 5.8, i % 2 ? i > 5 ? "#C8AE98" : "#FBF0DD" : i > 5 ? cloth[1] : cloth[0]);
      shape([[-26, 21], [-6, 36], [0, 52], [6, 36], [26, 21]], cloth[0]); shape([[5, 21], [0, 52], [6, 36], [26, 21]], cloth[1]); line(-12, 22, -2, 44, 3, "#FBF0DD"); line(-25, 21.6, -5, 37, 1.6, "#FFE6C0");
      for (let i = 0; i < 9; i++) disc(g, X(-24 + i * 6), Z(20), 2.3 * s, color(i % 2 ? "#FBF0DD" : "#F0C468")); line(0, 52, 0, 62, 1.5, "#6A4630"); shape([[0, 62], [13, 59], [0, 55]], "#F0C468"); shape([[-7, 0], [-2, 18], [3, 0]], "#3A2430"); if (!empty) lamp(g, X(-2), Z(6), 2.4 * s, .7 + dusk * .3);
    } else { // a wagon that drives itself
      wall(-21, 15, 9, 32, cloth, "#5E3440", 5.2); line(-22, 9, 22, 9, 3, "#C8783E"); line(-22, 32, 17, 32, 2.4, "#E0A462"); shape([[-25, 32], [-17, 42], [10, 42], [19, 32]], "#5FAE98"); shape([[4, 32], [2, 42], [10, 42], [19, 32]], "#33706E"); line(-24, 32.4, -17, 42, 2, "#A4DCC0");
      disc(g, X(20), Z(18), 7 * s, color("#A85A32")); disc(g, X(19), Z(19.4), 4.4 * s, color("#E09A5A")); line(20, 24, 20, 44, 3.6, "#6E3A40"); line(17, 45, 23, 45, 2.4, "#E0A462"); if (running) puff(20, 46, 5);
      for (const u of [-14, 0, 14]) wheel(u, 4.6, 4.6, "#C8783E"); glass(-13, 22, 5, 7, "#5E3440"); glass(4, 22, 5, 7, "#5E3440"); line(-4.6, 11, -4.6, 25, 5, "#3A2430");
    }
  }
}
