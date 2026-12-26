// People from other valleys, once they're close enough to see, and your own people as they set out.
// The planet and the valleys both use this, so an army looks the same from far away and from up close.
import { clamp, mix, hash, dab, disc, oval, lamp, shotAt } from "./paint.js";
import { airship } from "./works.js";
import { cart } from "./ways.js";

const REDS = ["#B8322E", "#A32A36", "#C6483A", "#96263A"], PALE = ["#EAD9B8", "#D9BE94", "#F0E4CC"], WARM = ["#D8963F", "#C46A4A", "#A8788A", "#E0B060"];
const SOON = 1; // you can see an army on the hills this many years before it gets here

// Who is walking, and where in the line. along is forward, and across is to the side.
export function party({ kind, event, count = 1, suitor, arms, riders }) {
  const n = kind === "messenger" || suitor ? 1 : kind === "traders" ? 2 : kind === "builders" ? 4 : clamp(count, 1, 10), rows = kind === "army" ? 2 : 1;
  return Array.from({ length: n }, (_, i) => {
    const seed = event * 7 + i * 13, cloth = { army: REDS, traders: PALE, family: WARM, messenger: ["#6FC8AE"], builders: WARM }[kind];
    return { seed, kind: seed, cloth: cloth[Math.floor(hash(seed, 5) * cloth.length)], age: kind === "family" && i > 1 ? 6 + hash(seed, 6) * 9 : 22 + hash(seed, 7) * 26,
      armed: kind === "army", shield: arms, flag: kind === "army" && i === 0, rides: riders && (kind === "army" || kind === "messenger"), bundle: kind === "family" && i < 2, lantern: kind === "family" && i === 0, holds: kind === "builders" && i % 2 === 0 ? "shovel" : undefined,
      along: -Math.floor(i / rows) * (riders ? 27 : 13) - (i % rows) * (riders ? 11 : 5) - (hash(seed, 8) - .5) * 3, across: (i % rows) * 8 + (hash(seed, 9) - .5) * 4 };
  });
}
// One of them. way is 1 when they're walking right, and -1 when they're walking left.
export function traveler(p, g, who, { x, z, s, step = 0, gait = 0, shot = 0 }, way, t) {
  if (who.flag) flag(g, x - way * (who.rides ? 9 : 4) * s, z - (who.rides ? 7 * s : 0), s, way, t);
  if (who.bundle) { dab(g, x - way * 4.6 * s, z - 12 * s, x - way * 5.6 * s, z - 15 * s, 6 * s, "#7A5240"); dab(g, x - way * 5 * s, z - 15 * s, x - way * 6 * s, z - 16.5 * s, 3 * s, "#C89A6A"); }
  p.person(g, x, z, s, { ...who, spear: who.armed ? way : 0, way }, { step, gait, shot });
  if (who.lantern) lamp(g, x + way * 6 * s, z - 10 * s, 1.8 * s);
}
function flag(g, x, z, s, way, t) {
  dab(g, x, z, x, z - 38 * s, 2 * s, "#3A2430");
  for (let i = 0; i < 7; i++) { // a few strokes of cloth, moving in the wind
    const u = i / 6, sway = Math.sin(t * 3 - u * 3) * 2 * u * s, y = z - (36 - u * 2) * s + sway;
    dab(g, x - way * (2 + u * 15) * s, y, x - way * (3 + u * 15) * s, y + (11 - u * 5) * s, 3.6 * s, REDS[(i * 3) % 4]);
  }
  dab(g, x - way * 3 * s, z - 35 * s, x - way * 11 * s, z - 34 * s, 1.5 * s, "rgba(255,214,180,.45)");
}
// An ox with sacks on its back.
export function pack(g, x, z, s, way, step) {
  oval(g, x, z + 1, 14 * s, 3 * s, "rgba(30,16,40,.35)");
  for (const [i, u] of [-8, -4, 5, 9].entries()) dab(g, x + way * u * s, z - 7 * s, x + way * u * s + Math.sin(step + i * 1.7) * 2.4 * s, z, 2.6 * s, "#4A3034");
  for (let i = 0; i < 6; i++) dab(g, x + way * (-9 + i * 3) * s, z - (9 + hash(i, 3) * 3) * s, x + way * (-5 + i * 3) * s, z - (10 + hash(i, 4) * 3) * s, 6.5 * s, ["#7E5648", "#946450", "#6A4640"][i % 3]);
  dab(g, x + way * 11 * s, z - 12 * s, x + way * 15 * s, z - 11 * s, 5 * s, "#6A4640"); dab(g, x + way * 13 * s, z - 15 * s, x + way * 15 * s, z - 18 * s, 1.5 * s, "#EAD9B8");
  for (const [u, v, c] of [[-5, 15, "#C89A4A"], [1, 16, "#E0B860"], [5, 14, "#B8803E"], [-2, 19, "#EFD08A"]]) dab(g, x + way * u * s, z - v * s, x + way * (u + 2) * s, z - (v + 1) * s, 5.5 * s, c);
}
// A boat, in the same short strokes as the sea around it.
export function boat(g, x, y, s, way, kind, t) {
  const roll = Math.sin(t * 1.8) * .8 * s, sail = { army: REDS, messenger: ["#6FC8AE", "#9CE6CE", "#57AE98"], family: WARM, traders: PALE }[kind];
  for (let i = 0; i < 6; i++) { const u = -14 + i * 5; dab(g, x + u * s, y + (5 + hash(i, 1) * 2) * s, x + (u + 5) * s, y + (5 + hash(i, 2) * 2) * s, 2.2 * s, `rgba(206,234,232,${.3 + hash(i, 3) * .35})`); }
  y += roll;
  for (let i = 0; i < 5; i++) dab(g, x + (-9 + i * 3.4) * s, y + (i % 4 ? 2 : .6) * s, x + (-5.6 + i * 3.4) * s, y + (i % 4 ? 2.2 : .8) * s, 4.6 * s, ["#5A3A32", "#6A4640", "#4A3034"][i % 3]);
  dab(g, x - 10 * s, y - 1 * s, x + 10 * s, y - 1 * s, 1.6 * s, "#B07A54");
  dab(g, x - way * s, y - 1 * s, x - way * s, y - 21 * s, 1.5 * s, "#4A3034");
  for (let i = 0; i < 7; i++) { const u = i / 6, wide = 1.5 + u * 8; dab(g, x + way * 1.6 * s, y - (19 - u * 14) * s, x + way * (1.6 + wide) * s, y - (17.6 - u * 13) * s, 3.4 * s, sail[i % sail.length]); }
  dab(g, x + way * 2 * s, y - 15 * s, x + way * 5 * s, y - 9 * s, 1.4 * s, "rgba(255,246,224,.55)");
  if (kind === "family") lamp(g, x - way * 7 * s, y - 3 * s, 1.6 * s);
}

// Everyone from the atlas's trips who can be seen from one valley this year, and what they're doing there.
export function visitors(trips, year, towns) {
  const found = [], add = (trip, name, what) => { if (towns.includes(name)) found.push({ ...trip, town: towns.indexOf(name), what }); };
  for (const trip of trips) {
    const army = trip.kind === "army", back = army && trip.home; // an army on its way home, which may never have got there
    if (trip.sent === year && !back) add(trip, trip.from, "leaving");
    if (trip.kind === "messenger" || trip.until) continue; // these never get to a village
    if (trip.arrives === year) add(trip, trip.ends === 0 ? trip.from : trip.to, "arriving");
    else if (army && !back && trip.arrives - SOON === year && trip.sent < year) add(trip, trip.to, "coming");
  }
  return found;
}

// An army with engines comes and goes by air, under red cloth.
export const RED_SHIP = { cloth: ["#B8322E", "#D05A42", "#96263A", "#E08A5C"], stripe: "#3A2434" };
export const flies = trip => trip.by === "airship" || trip.kind === "army" && trip.arms === "Steampunk";
// Everyone else flies under plain cloth, with a blue stripe.
export const shipOf = trip => trip.kind === "army" ? RED_SHIP : { cloth: ["#EAD9B8", "#D9BE94", "#F0E4CC", "#C8A878"], stripe: "#3F6A8A" };

const FROM = 95, PACE = 48; // how far out you first see them, and how far they walk in a second
// Where each of them is at this moment, for the painter to draw. since is how long this year has been on the screen.
export function onTheRoad(p, v, t, since, still) {
  const { from, to, long } = p.road(v.town), [ux, uy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long], leaving = v.what === "leaving", way = Math.sign(ux * (leaving ? -1 : 1)) || 1;
  const goal = v.what === "coming" ? long * .1 : leaving ? long * .35 : long - v.slot * 34, start = v.what === "coming" ? goal : leaving ? long - v.slot * 34 : Math.max(0, goal - FROM);
  const far = Math.abs(goal - start), walked = still ? far : Math.min(far, since * PACE), d = start + Math.sign(goal - start) * walked, moving = walked < far;
  const put = (x, y, who, way, step, gait, shot = 0) => { const s = p.size(y) * 1.05, at = { x, y, z: p.ground(x, y), s, step, gait, shot }; return { at, draw: g => traveler(p, g, who, at, way, still ? 0 : t) }; };
  const found = party(v).map((who, i) => {
    if (v.fight) { // they come in as a line, and then both lines keep stepping in and falling back
      const side = p.side(v.town), a = t * 1.5 + hash(who.seed, 3) * 2, off = moving || still ? 0 : -side * (3 + 6 * Math.sin(a)), left = far - walked;
      const [rows, high, deep] = v.riders ? [4, 18, 30] : [5, 13, 17]; // horses need more room
      const x = to[0] + side * (24 + Math.floor(i / rows) * deep + (i % 2) * deep * .3) - ux * left + off, y = to[1] - 26 + (i % rows) * high - uy * left, s = p.size(y);
      return put(x, y, who, -side, (moving ? walked : off) / s * .52, moving ? 1 : clamp(Math.abs(Math.cos(a)) * 2.5, 0, 1), moving || still ? 0 : shotAt(who.seed, t));
    }
    const turn = leaving ? -1 : 1, x = from[0] + ux * (d + turn * who.along) - uy * who.across * 2.2, y = from[1] + uy * (d + turn * who.along) + who.across, s = p.size(y);
    return put(x, y, who, way, walked / s * .52, moving ? 1 : 0);
  });
  if (flies(v)) { // it stays over their heads, and sorts in front so that nothing covers it
    if (v.what === "coming") found.length = 0; // from far off, you can only see the ship
    const side = v.fight ? p.side(v.town) * 46 : 0, x = clamp(from[0] + ux * d + side, 58, p.W - 58), y = from[1] + uy * d, s = p.size(y) * 1.25, up = p.ground(x, y) - (v.what === "coming" ? 70 : 96) * s;
    found.push({ at: { x, y: y + 60, z: Math.max(up + 10 * s, 50 * s), s }, draw: g => airship(g, x, Math.max(up, 40 * s), s, way, still ? 0 : t, shipOf(v)) });
  }
  if (v.kind === "traders" && !flies(v)) {
    const turn = leaving ? -1 : 1, x = from[0] + ux * (d - turn * 32), y = from[1] + uy * (d - turn * 32) + 3, s = p.size(y);
    found.push({ at: { x, y, z: p.ground(x, y), s }, draw: g => { pack(g, x, p.ground(x, y), s, way, moving ? walked * .3 : 0); if (v.by === "road") cart(g, x - way * 16 * s, p.ground(x, y), s, way, walked * .12 * way); } });
  }
  return found;
}
