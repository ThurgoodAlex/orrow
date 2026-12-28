// What it looks like when people drill you empty, and how to say it. The rules are in draining.py and life.py.
// You're a painting, so the paint goes: strokes come off in patches, down to the bare canvas. When you heal, they get
// painted in again, but the new paint doesn't quite match, and you can always see where it was.
import { dab, disc, hash, mix, mixC, smooth } from "./paint.js";

const CANVAS = [219, 203, 176], MOST = .9; // even with nothing left, a few strokes still hold
const SILVER = "214,226,255";
export const WHOLE = { left: 100, low: 100, drilling: {} };

// Every stroke has a number from 0 to 1, in patches, and the low ones come off first. Water goes last. This says what has happened to one:
// "bare", "mended" or null. life.left is what you have now, and life.low is the least you've ever had.
export const wearOf = (rank, { left, low }) => rank < (1 - left / 100) * MOST ? "bare" : rank < (1 - low / 100) * MOST ? "mended" : null;
// Its new color. A little of the old one stays in the canvas.
export function wornColor(c, wear, a) {
  if (!wear) return c;
  if (wear === "mended") return mixC(c, [c[2] * .5 + 92, c[1] * .55 + 62, c[0] * .5 + 98], .5);
  return mixC(CANVAS, c, .14).map(v => v + (a - .5) * 22);
}
// The pencil lines from before you were painted.
export function pencil(g, x, y, a, b) { dab(g, x - 11 - b * 9, y + (a - .5) * 8, x + 11 + a * 9, y - (b - .5) * 8, 1.1, "rgba(92,78,88,.55)"); }

// Silver on its way out of the mine and into the village, in every village that's drilling.
export function flowingOut(p, g, scene, t) {
  scene.towns.forEach((town, n) => {
    if (!town.drilling) return;
    const from = p.minePos(n), to = p.sidePos(n, 1), many = Math.min(34, 8 + town.drilling);
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < many; i++) {
      const u = (t * .09 + hash(i, 51)) % 1, x = mix(from[0], to[0], u) + Math.sin(u * 9 + i) * 9 * Math.sin(u * 3.14), y = mix(from[1], to[1], u) + Math.cos(u * 7 + i) * 4, s = p.size(y), a = smooth(u * 6) * smooth((1 - u) * 6), z = p.ground(x, y) - 5 * s;
      disc(g, x, z, 6.5 * s, `rgba(${SILVER},${.2 * a})`); disc(g, x, z, 2 * s, `rgba(255,255,255,${.95 * a})`);
    }
    const [mx, my] = from, z = p.ground(mx, my), beat = .6 + .4 * Math.sin(t * 2.6 + n);
    for (let i = 3; i > 0; i--) disc(g, mx, z - 6, i * 13, `rgba(${SILVER},${.13 * beat})`);
    g.restore();
  });
}

// --- the words ---
const AND = new Intl.ListFormat("en"), sum = drilling => Object.values(drilling).reduce((a, b) => a + b, 0);
export const acts = e => e.what.replace(/^was too thin to |^was thick enough to | again$/g, "");
// One line about something that happened to your silver.
export function silverLine(e, drilling = {}) {
  const d = e.details, places = Object.keys(drilling);
  if (d.draining) return `${places.length ? `People are drilling into your silver in ${AND.format(places)}, and` : "They're drilling into your silver, and"} you're starting to run out.`;
  if (d.cannot) return `They've taken too much of you. You can't ${acts(e)} anymore.`;
  if (d.can) return `Some of your silver has grown back. You can ${acts(e)} again.`;
  return "All of your silver has grown back. The new paint doesn't quite match.";
}
// Next to the number, while you're choosing.
export function lifeLine({ left, low, drilling }) {
  const many = sum(drilling), lose = Math.min(left, Math.floor(many / 5));
  if (left === 100 && low === 100 && !many) return "";
  const why = many >= 5 && !left ? `nothing left for ${AND.format(Object.keys(drilling))} to take` : lose ? `losing ${lose} a year to ${AND.format(Object.keys(drilling))}` : many ? `${many} Driller${many === 1 ? "" : "s"} in ${AND.format(Object.keys(drilling))}, too few to take any` : left < 100 ? "growing back" : "";
  return `Life ${left} of 100${why ? `, ${why}` : ""}`;
}
