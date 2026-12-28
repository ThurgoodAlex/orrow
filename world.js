// Runs the painted page: loads the simulation, turns each year into a scene for paint.js,
// and handles acting, letting years pass, looking back, diaries and the opening.
import { loadSim } from "./sim.js";
import { History, SIGNS, TOWNS, lookAt, short } from "./story.js";
import { Atlas } from "./atlas.js";
import { Globe } from "./globe.js";
import { asksLine, famineLine, waitingLine } from "./warning.js";
import { WHOLE, lifeLine } from "./drained.js";
import { findMoments } from "./moments.js";
import { Painter, east, clamp, mix, smooth, hash } from "./paint.js";

const $ = id => document.getElementById(id);
const OPENING_SEED = 8042; // a wedding in year 1, under a roof that a shake brings down, and two villages that usually last
const YEAR_MS = 2300, ACT_YEAR_MS = 5200, RUB_LIFE = 13;
const ACTS = { rain: ["Send rain", "sent rain"], shake: ["Shake", "shook"], silence: ["Stay silent", "stayed silent"], lift: ["Lift the stone", "lifted the stone"], storm: ["Send a storm", "sent a storm"], river: ["Melt the river", "melted the river"], mountain: ["Raise a mountain", "raised a mountain"],
  dream: ["Send a dream", "sent a dream"], sign: ["Leave a sign", "left a sign"], forest: ["Grow a forest", "grew a forest"], fog: ["Send fog", "sent fog"], sickness: ["Send a sickness", "sent a sickness"],
  offer: ["Offer silver", "offered silver"], numb: ["Go numb", "went numb"], answer: ["Answer", "answered"] }; // the last three only work on a village that knows you're alive
// The acts that go to one village, and what you're asked when you pick one.
const TO_ONE = { storm: ["Which village?", "The storm stays over the one you pick."], dream: ["Who should dream?", "One person will wake up with it. Everyone else decides whether to believe them."], sign: ["Who should find it?", "It'll be something strange, and it won't do anything. They'll have to decide what it means."],
  forest: ["Which village?", "The trees take five years to grow. After that they give a little food, and they can hide the village from an army."], sickness: ["Which village?", "It starts with three people, and travelers can carry it to other places. Rain washes it away."],
  offer: ["Who gets it?", "You push silver up out of the ground. It helps with the harvest for ten years, and it wins people over, but the Drillers might go looking for more."], numb: ["Under which village?", "You'll stop feeling it for twenty years. Their digging can't hurt you, their silver goes dark, and the Listeners there will think you've gone."] };
// How the acts are sorted when you pick one, and what each of them does, in a few words.
const GROUPS = { Sky: ["rain", "storm", "fog"], Ground: ["shake", "river", "mountain", "forest", "lift"], Whispers: ["dream", "sign", "sickness"], Silver: ["answer", "offer", "numb"] };
const DOES = { rain: "A good harvest for the whole valley", storm: "Ruins one village's food", fog: "Nobody can fight for three years", shake: "Knocks down houses, opens the ground", river: "A flood now, rich soil later",
  mountain: "Keeps two villages apart", forest: "Hides one village, feeds it a little", lift: "The big stone by Low Tansy", dream: "One person wakes up with an idea", sign: "Something odd for them to argue over", sickness: "Spreads with travelers",
  answer: "They asked you something", offer: "Helps their harvests, wins them over", numb: "Their digging can't hurt you" };
const DREAMS = { planet: ["You, breathing under the floor", "you"], neighbors: ["The people next door", "the people next door"], hills: ["Lamps, somewhere past the hills", "the hills"] };
const named = act => act.split(":")[0], targets = act => (act.split(":")[1] || "").split("/").filter(Boolean); // "storm:Low Tansy", "mountain:Cutter's Rest/Low Tansy"
const split = written => written.split(";").filter(Boolean); // a turn, as a list of acts
const ACT_COLOR = { rain: "#8cc8e8", shake: "#f08aa0", silence: "#b7a9cc", lift: "#7fe8c6", storm: "#6f86d6", river: "#4fb3bf", mountain: "#e0a0d8", dream: "#b9b2ff", sign: "#ffd27a", forest: "#74c98c", fog: "#d9dcea", sickness: "#bccb62", offer: "#d6e2ff", numb: "#8d7fc0", answer: "#ffe8a8" };
const AND = new Intl.ListFormat("en");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const canvas = $("paint");
let sim, paint, hist, seed = OPENING_SEED, acts = []; // acts has one string for each turn, like "rain;storm:Low Tansy"
let year = 0, scene = null, playing = false, clock = 0, yearStart = 0;
let choosing = null; // which turn you're choosing, or null while just watching
let group = null; // which group of acts is open
let turn = [], turnOf = null; // the acts you've picked for it so far, and which turn they're for
let looking = null, opening = null, hover = null, chosen = null, taught = false;
let fx = { fade: 1 }, camMove = null, broken = false;
let globe, atlas, here = 0, histories = []; // the planet, and which valley you're in or looking at
// Pulling out to the whole planet. k is how far out you are, from 0 in the valley to 1, and to is where it's going.
const far = { k: 0, to: 0, scene: null, turning: false, wheel: 0 };
// What you're told about the places you aren't looking at. since is where the newest turn began, reached is the last
// year you've got to, up is the moment in the corner, and trip is the one you're on your way to.
const news = { all: [], seen: new Set(), since: 0, reached: 0, up: null, at: 0, trip: null, back: null };
const isFar = () => far.to > 0 || far.k > 0;
const valley = () => sim.map.valleys[here], inValley = act => here === 0 || ["silence", "lift"].includes(act) ? act : `${act}:${valley().name}`; // "rain" on its own means the first valley

function el(tag, text, attrs = {}) { const node = Object.assign(document.createElement(tag), attrs); if (text !== undefined && text !== null) node.textContent = text; return node; }
const button = (text, onclick, className = "") => el("button", text, { type: "button", onclick: () => attempt(onclick), className });
function say(text, small = "") { $("line").replaceChildren(text, ...(small ? [el("small", small)] : [])); }
function choices(...nodes) { if (choosing === null) $("strength").hidden = true; $("bottom").classList.remove("picking"); $("choices").replaceChildren(...nodes.filter(Boolean)); }
function attempt(action) {
  try { return action(); } catch (error) { console.error(error); playing = false; say("Something broke in the simulation or the painting.", `${error.message}. The plain view may show more.`); }
}

// --- from a year in the log to a scene to paint ---
function place(at) {
  const p = paint, t = at.town ?? 0;
  if (at.house || at.door) { const h = hist.houses.get(at.house || at.door), [x, y] = p.housePos(h.town, h.slot); return at.door ? [x - 27, y + 9] : [x, y]; }
  if (at.field !== undefined) { const [x, y] = p.fields[at.field]; return [x - (at.field ? 30 : 54), y + (p.wide ? 44 : 38)]; }
  if (at.stones) return p.stones;
  if (at.sign !== undefined) return p.signPos(at.sign);
  if (at.gift !== undefined) return p.sidePos(at.gift, 3);
  if (at.forge !== undefined) return p.forgePos(at.forge);
  if (at.works) return p.worksPos(...at.works);
  if (at.mine !== undefined) { const [x, y] = p.minePos(at.mine); return [x + (at.beside ? 34 : 0), y + (at.beside ? 14 : 0)]; }
  if (at.graves !== undefined) { const [x, y] = p.graveyard[at.graves]; return [x + 18, y + 26]; }
  if (at.bank !== undefined) { const y = p.towns[at.bank][1] + (at.bank ? 62 : 84); return [p.river(y) + (east(at.bank) ? 50 : -50), y]; }
  if (at.green !== undefined) return p.greenPos(at.green, at.n);
  if (at.edge !== undefined) { const [x, y] = p.towns[at.edge], side = east(at.edge) ? -1 : 1; return [x + side * (p.wide ? 118 : 62), y + 24 - (at.n % 3) * 26]; }
  if (at.war) { const [x, y] = p.battlefield(at.war); return [x - (at.war.includes(1) ? 52 : 0), y]; } // on dry ground
  return p.towns[t];
}

function buildScene(at, extra = {}) {
  const state = hist.stateAt(at), living = state.people.filter(p => p.status === "alive"), rooms = new Map();
  for (const p of living) { if (!rooms.has(p.house)) rooms.set(p.house, []); rooms.get(p.house).push(p); }
  const houses = [...hist.houses.values()].filter(h => h.built <= at).map(h => { const [x, y] = paint.housePos(h.town, h.slot); return { ...h, x, y, style: hist.homeStyle(h, at), people: rooms.get(h.n)?.length || 0, fallen: h.fell && h.fell.year <= at ? at - h.fell.year : null }; });
  for (const h of [...houses]) if (h.fallen !== null && houses.some(o => o.n !== h.n && o.built > h.built && o.x === h.x && o.y === h.y)) houses.splice(houses.indexOf(h), 1); // built over
  const byNumber = new Map(houses.map(h => [h.n, h]));
  // Ninefold never sleeps ten nights in one place, so its tents shift a little each year
  for (const h of houses) if (h.town === 2 && h.fallen === null) { h.x += (hash(h.n, at) - .5) * 20; h.y += (hash(at, h.n) - .5) * 10; }
  const dry = TOWNS.map(town => { let bad = 0, n = 0; for (let y = Math.max(1, at - 4); y <= at; y++) for (const e of hist.inYear(y)) if (e.who === "the weather" && e.place === town) { n++; if (e.what === "was bad") bad += y > at - 2 ? 1.25 : .8; } return n ? clamp(bad / n - .22, 0, 1) : .1; });
  const left = town => { const e = hist.emptied(TOWNS.indexOf(town), at); return e && at - e.year; }; // years since the last person died
  const since = id => id == null ? null : at - hist.log[id].year;
  const awakened = v => { // what they know about you, which side they're on, and what you've done about it
    const sided = v ? living.filter(p => p.village === v.name && p.side) : [];
    return { awake: v?.awake != null, knew: since(v?.awake), lesson: v?.lesson ?? null, leans: v?.leans ?? null, listeners: sided.length ? sided.filter(p => p.side === "Listener").length / sided.length : .5, sided: sided.length, numb: since(v?.numb), given: since(v?.given), asking: v?.question != null, waiting: v?.current != null };
  };
  const village = town => { // the habit, and the mine if they have one
    const v = state.villages.find(v => v.name === town), caved = hist.stories.some(s => s.kind === "mine" && !s.sulfur && TOWNS[s.town] === town && s.year <= at && at - s.year < 12);
    return { habit: v?.habit || null, soil: v?.soil != null, shadow: v?.shadow != null, age: v?.age || "Stone", woods: v?.woods ?? 10, ...hist.metalIn(TOWNS.indexOf(town), at), holy: v?.holy ?? null, faith: v?.faith ?? null, rules: v?.rules ?? [], powder: v?.powder != null, shut: v?.shut != null, heat: v?.heat || 0, wrong: v?.wrong ?? null, horses: v?.horses != null, fort: v?.fort != null, ruin: v?.fort == null && v?.fort_lost != null ? hist.fortFell(v.fort_lost, at) : null, scar: v?.scar || 0, mine: v?.mine || false, depth: v?.depth || 0, caved: caved && !v?.mine, grove: hist.groveIn(town, at), sign: hist.signIn(town, at), reading: v?.reading ?? null, sick: state.people.filter(p => p.status === "alive" && p.village === town && p.sick != null).length, ...awakened(v) };
  };
  const towns = TOWNS.map(town => ({ settled: state.people.some(p => p.village === town) || hist.emptied(TOWNS.indexOf(town), at) !== null, ...village(town), left: left(town), alive: living.filter(p => p.village === town).length, harvest: hist.inYear(at).some(e => e.who === "the weather" && e.place === town && e.what === "was good") || at === 0 ? "good" : "bad" }));
  const washedOut = v => { const id = v?.cut_off?.[TOWNS[1]]; return id !== undefined && hist.log[id]?.what !== "raised a mountain"; }; // a flood took the crossing
  const buried = TOWNS.map(() => 0), graves = [];
  for (const p of hist.people.values()) if (p.died && p.died.year <= at) graves.push({ name: p.name, town: p.town, year: p.died.year, age: at - p.died.year, how: p.died.what });
  graves.sort((a, b) => a.year - b.year); // the yard holds 48, so the oldest stones wear away first
  const kept = TOWNS.flatMap((_, t) => graves.filter(g => g.town === t).slice(-48)).map(g => { const [x, y] = paint.gravePos(g.town, buried[g.town]++); return { ...g, x, y }; });
  const stories = hist.storiesIn(at, state), spots = stories.map(story => { const [x, y] = story.kind === "dig" ? digPos(story) : place(story.at); return { id: story.id, story, x, y, r: story.at.house || story.kind === "dig" ? 34 : story.custom ? 32 : 19 }; });
  const feels = (from, to) => state.villages.find(v => v.name === from)?.feelings[to] || { trust: 0, fear: 0, met: null };
  const low = feels(TOWNS[0], TOWNS[1]), cut = feels(TOWNS[1], TOWNS[0]), now = hist.scenesOf(at);
  [0, 1].forEach(t => { if (towns[t].shadow) dry[t] = Math.min(1, dry[t] + .35); }); // no rain gets past the mountain
  const people = living.map(p => { const mates = rooms.get(p.house), me = hist.people.get(p.name); return { name: p.name, age: p.age, hungry: p.food < 1, sick: Boolean(p.sick), hears: Boolean(p.hears), side: p.side, prophet: p.prophet != null, seed: me.seed, kind: me.seed, cloth: paint.clothes(me.seed), house: byNumber.get(p.house), spot: mates.indexOf(p) }; });
  for (const h of houses) { const sided = (rooms.get(h.n) || []).filter(p => p.side), l = sided.filter(p => p.side === "Listener").length; h.side = sided.length ? l * 2 >= sided.length ? "Listener" : "Driller" : null; }
  const life = opening || !atlas ? WHOLE : atlas.life(at);
  towns.forEach((t, n) => { t.drilling = life.drilling[TOWNS[n]] ?? 0; });
  const made = { year: at, life, state, houses, dry, towns, people, graves: kept, spots, now, stoneUp: now.act === "lifted the stone",
    scars: houses.filter(h => h.fallen !== null && hist.broughtBy(h.fell) === "shake" && h.fallen < 45).map(h => ({ x: h.x, y: h.y, fresh: 1 - h.fallen / 45 })),
    marks: spots.filter(s => s.story.mark).map(s => ({ x: s.x, y: s.y, kind: s.story.mark })),
    fog: hist.fogIn(at),
    flood: hist.here.findLast(e => e.who === "the river" && e.year <= at)?.what === "flooded", // until it goes back down
    ridges: hist.ridges.filter(r => r.year <= at).map(r => r.pair),
    washed: washedOut(state.villages.find(v => v.name === TOWNS[0])),
    met: low.met !== null, trust: Math.min(low.trust, cut.trust), fear: [low.fear, cut.fear], ...extra };
  const run = hist.inYear(at).find(e => e.details.current), lit = hist.inYear(at).some(e => e.details.lights);
  if (!opening && (run || lit)) made.current = run ? TOWNS.indexOf(run.place) : null; // the year your silver lights up, and where the current went in
  made.watch = [...new Set(hist.watchFires(at).map(f => TOWNS.indexOf(f.town)))];
  made.wars = hist.wars.filter(w => w.start.year <= at && (w.end === null || w.end > at)).map(w => w.pair);
  made.torn = opening ? [] : hist.battlefields(at, state).map(({ town, pair, ...field }) => { const [x, y] = pair ? paint.battlefield(pair) : paint.road(town).to; return { ...field, x, y }; });
  for (const t of towns) t.arms = t.powder ? "Gunpowder" : t.age;
  for (const battle of now.battles) lineUp(made, battle);
  const slots = [0, 0, 0]; // so that they don't all stand in the same place
  made.visitors = opening ? [] : atlas.visitors(here, at).sort((a, b) => (b.kind === "army") - (a.kind === "army")).map(v => ({ ...v, slot: v.what === "coming" ? 0 : slots[v.town]++ })).filter(v => v.slot < 5);
  for (const v of made.visitors) if (v.fight) defend(made, v);
  towns.forEach((t, n) => { t.away = atlas?.trips.some(trip => trip.kind === "army" && trip.arms === "Steampunk" && (trip.home ? trip.to : trip.from) === TOWNS[n] && trip.sent <= at && (trip.until ?? trip.arrives) > at); }); // is its airship somewhere else?
  towns.forEach((t, n) => { t.ridden = atlas?.trips.some(trip => trip.kind === "army" && trip.riders && (trip.home && trip.ends ? trip.to : trip.from) === TOWNS[n] && trip.sent <= at && (trip.until ?? trip.arrives) > at); }); // and have its riders gone?
  made.clash = opening ? null : hist.inYear(at).filter(e => e.details.caught && TOWNS.includes(e.place)).map(e => ({ town: TOWNS.indexOf(e.place), won: e.details.winner === e.place }))[0] ?? null;
  if (made.clash) towns[made.clash.town].away = true; // its airship is out there
  if (!opening) towns.forEach((t, n) => { if (TOWNS[n]) Object.assign(t, atlas.waysOf(TOWNS[n], at), { market: atlas.latest(TOWNS[n], at, "market") ?? false }); });
  if (now.party) gather(made, now.party);
  for (const e of now.quarrels) quarrel(made, e);
  for (const e of now.rites) kneel(made, e);
  made.nights = opening ? [] : now.nights.map(e => { const town = TOWNS.indexOf(e.place), [x, y] = place(e.details.keeps === "Winners' Supper" ? { green: town, n: 0 } : { edge: town, n: 0 }); return { night: e.details.keeps, town, x, y }; });
  for (const night of made.nights) keepNight(made, night);
  made.digs = opening ? [] : hist.stories.filter(s => s.kind === "dig" && s.year <= at && at - s.year < 40).map(s => { const [x, y] = digPos(s); return { x, y, kind: s.site, split: s.how === "shake", age: at - s.year, seed: s.event.id % 97, town: s.town }; });
  made.digs = made.digs.filter((d, i) => !made.digs.some((o, j) => j > i && Math.hypot(o.x - d.x, o.y - d.y) < 40)); // a new one goes over an old one
  for (const dig of made.digs) if (!dig.age) lookInto(made, dig);
  return made;
}

// Once a year, the whole village does the thing that nobody will explain.
function keepNight(made, { night, town, x, y }) {
  const [cx, cy] = paint.towns[town], side = Math.sign(x - cx) || 1, here = made.people.filter(p => !p.at && p.house?.town === town && p.age >= 6 && !p.sick).slice(0, 12), bank = paint.river(y);
  if (night === "Winners' Supper" && !made.party) made.party = { x, y, wedding: false };
  here.forEach((p, i) => {
    let px, py;
    if (night === "Carrying Night") { const u = i / Math.max(1, here.length - 1); px = x - side * (18 + u * (paint.wide ? 150 : 84)); py = y + 9 + Math.sin(u * 5) * 9; p.holds = i % 4 === 0 ? "torch" : "sack"; p.way = side; }
    else if (night === "Open Door Night") { if (p.spot > 1) return; px = p.house.x + (p.spot ? 15 : -15); py = p.house.y + 7; }
    else { const a = i / here.length * 6.283; px = x + Math.cos(a) * 42; py = y + 6 + Math.sin(a) * 19; }
    if (Math.abs(px - paint.river(py)) < 22 || (px > bank) !== (x > bank) || px < 8 || px > paint.W - 8) { p.holds = undefined; return; }
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0 };
  });
}

// Where they dug. A shrine or a temple is still standing, so that one is in front of it.
function digPos(story) { const [x, y] = place(story.at); return story.site === "holy" ? [x, y + 26] : [x, y]; }
// Everyone comes to see what was down there.
function lookInto(made, { x, y, town, split }) {
  const bank = paint.river(y), wide = paint.wide ? 50 : 40;
  made.people.filter(p => !p.at && p.house?.town === town && p.age >= 6 && !p.sick).slice(0, 9).forEach((p, i, all) => {
    const a = .15 + i / Math.max(1, all.length - 1) * 2.85, px = x + Math.cos(a) * wide, py = y + 4 + Math.sin(a) * wide * .5;
    if (Math.abs(px - bank) < 22 || px < 10 || px > paint.W - 10) return;
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0 };
    if (!split && p.age >= 16 && i % 3 === 0) { p.holds = "shovel"; p.way = Math.cos(a) > 0 ? -1 : 1; }
  });
}

// Two lines of people, facing each other across the river or the plains.
function lineUp(made, { pair, sides, fighters, riders = [] }) {
  const [x, y] = paint.battlefield(pair), river = pair.includes(1), village = name => TOWNS.indexOf(made.state.people.find(q => q.name === name).village);
  for (const army of sides) {
    const town = army[0], side = (town === 1 || (!river && town === 0)) ? 1 : -1, lines = army.map(t => made.people.filter(p => !p.at && village(p.name) === t && (Array.isArray(fighters) ? fighters.includes(p.name) : p.age >= 16 && p.age <= 60 && !p.sick)).slice(0, Math.ceil(10 / army.length)));
    const [rows, high, deep] = army.some(t => riders.includes(TOWNS[t])) ? [4, 18, 30] : [5, 13, 17]; // horses need more room
    lines.flat().forEach((p, i) => {
      const py = y - 26 + (i % rows) * high, px = (river ? paint.river(py) : x) + side * ((river ? 30 : 17) + Math.floor(i / rows) * deep + (i % 2) * deep * .3);
      p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0, charge: -side }; p.spear = -side; p.shield = made.towns[village(p.name)].arms; p.rides = riders.includes(TOWNS[village(p.name)]);
    });
    if (made.towns[town].arms === "Steampunk") { const [px, py] = [(river ? paint.river(y) : x) + side * (river ? 92 : 80), y - 6]; (made.striders ??= []).push({ x: px, y: py, way: -side }); }
  }
}

// The village an army came for. If they thought there was peace, only half of them have a spear in time.
function defend(made, { town, surprised }) {
  const { to: [x, y] } = paint.road(town), side = -paint.side(town);
  made.people.filter(p => !p.at && p.house?.town === town && p.age >= 16 && p.age <= 60 && !p.sick).slice(0, 10).forEach((p, i) => {
    const py = y - 26 + (i % 5) * 13, px = x + side * (24 + Math.floor(i / 5) * 17 + (i % 2) * 5);
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.05, step: 0, charge: -side };
    if (!surprised || i % 2) { p.spear = -side; p.shield = made.towns[town].arms; }
  });
  if (!surprised && made.towns[town].arms === "Steampunk") (made.striders ??= []).push({ x: x + side * 84, y: y - 4, way: -side });
}

// Weddings, feasts and songs happen out in the world, where the log says they were held.
function gather(made, event) {
  const d = event.details, town = TOWNS.indexOf(event.place), where = d.ways.where, sing = d.occasion === "sing to the stone";
  const [x, y] = sing ? paint.stones : where === "by the river" ? place({ bank: town }) : where === "indoors" && hist.houses.get(d.house) ? (([a, b]) => [a, b + 20])(place({ house: d.house })) : place({ green: town, n: 0 });
  const guests = made.people.filter(p => !p.at && TOWNS[town] === event.place && made.state.people.find(q => q.name === p.name).village === event.place && (sing ? made.state.people.find(q => q.name === p.name).customs.sing !== undefined : true));
  guests.sort((a, b) => d.hosts.includes(b.name) - d.hosts.includes(a.name));
  guests.slice(0, sing ? 9 : 10).forEach((p, i, all) => {
    const host = !sing && i < d.hosts.length && d.hosts.includes(p.name), a = i / all.length * 6.283;
    const px = host ? x - 7 + i * 14 : x + Math.cos(a) * (sing ? 50 : 42), py = host ? y + 8 : y + 6 + Math.sin(a) * (sing ? 27 : 19);
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0 };
  });
  if (!sing && !made.now.battles.some(b => Math.hypot(paint.battlefield(b.pair)[0] - x, paint.battlefield(b.pair)[1] - y) < 110)) made.party = { x, y, wedding: d.occasion === "marry" };
}

// Everyone at a village's shrine, statue or temple, in the last year of a turn when they ask you for something.
function kneel(made, { place: name }) {
  const town = TOWNS.indexOf(name), [x, y] = paint.worksPos(town, 6), wide = { shrine: 34, statue: 40, temple: 60 }[made.towns[town].holy], bank = paint.river(y);
  const here = made.people.filter(p => !p.at && p.house?.town === town && p.age >= 8 && !p.sick).slice(0, 11);
  here.forEach((p, i) => {
    const a = here.length > 1 ? i / (here.length - 1) * 3.14 : 1.57, px = x + Math.cos(a) * wide, py = y + 7 + Math.sin(a) * wide * .42;
    if (Math.abs(px - bank) < 22 || (px > bank) !== east(town)) return; // not in the river
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0 }; p.kneel = Math.cos(a) > 0 ? -1 : 1;
  });
}
// The Quenchers with their buckets on one side of the engine house, and the Stokers with their torches on the other.
function quarrel(made, { place: name }) {
  const town = TOWNS.indexOf(name), [x, y] = paint.worksPos(town, 1), sides = [[], []];
  for (const p of made.people) if (!p.at && p.house?.town === town && p.age >= 16 && !p.sick) { const q = made.state.people.find(q => q.name === p.name); sides[q.hears || q.belief === "kind" || q.belief === "unsure" && q.kind ? 0 : 1].push(p); }
  sides.forEach((side, n) => side.slice(0, 7).forEach((p, i) => {
    const way = n ? -1 : 1, px = x - way * (20 + (i % 4) * 13 + (i > 3 ? 7 : 0)), py = y + 12 + (i % 4) * 4 + (i > 3 ? 11 : 0);
    p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.08, step: 0 }; p.holds = n ? "torch" : "bucket"; p.way = way;
  }));
}

function show(to, { animate = false } = {}) {
  year = to;
  if (isFar()) return showFar();
  scene = buildScene(year);
  scene.chosen = chosen;
  paint.paint(scene);
  const lasting = { fade: animate && !calm ? 0 : 1 };
  const spot = n => { const h = scene.houses.find(h => h.n === n); return h && { x: h.x, y: h.y }; };
  if (animate) {
    const n = scene.now;
    Object.assign(lasting, { act: n.act, souls: n.died.map(spot).filter(Boolean), births: n.born.map(spot).filter(Boolean), dust: n.fell.map(spot).filter(Boolean) });
    const on = hist.inYear(year).find(e => e.who === "the planet")?.details.targets || [];
    if (n.act === "sent a sickness") lasting.sickOn = on.map(name => TOWNS.indexOf(name));
    if (n.act === "left a sign") lasting.signOn = on.map(name => TOWNS.indexOf(name));
    lasting.lifting = scene.fog === null && hist.fogIn(year - 1) !== null && !calm;
    if (n.act === "grew a forest") lasting.growOn = on.map(name => TOWNS.indexOf(name));
    if (n.act === "offered silver") lasting.giveOn = on.map(name => TOWNS.indexOf(name));
    if (n.act === "went numb") lasting.numbOn = on.map(name => TOWNS.indexOf(name));
    if (n.act === "answered") Object.assign(lasting, { answerOn: on.map(name => TOWNS.indexOf(name)), said: hist.inYear(year).find(e => e.who === "the planet").details.answer });
    const dreamt = n.act === "sent a dream" && hist.inYear(year).find(e => e.details.dream && e.who !== "the planet"), bed = dreamt && spot(hist.homeAt(dreamt.who, dreamt.id).house);
    if (bed) lasting.dream = { ...bed, topic: dreamt.details.dream };
    if (n.act === "sent a storm") lasting.stormOn = on.map(name => TOWNS.indexOf(name));
    if (n.act === "raised a mountain") { const [x, y] = paint.ridgePos(on.map(name => TOWNS.indexOf(name))); lasting.dust.push({ x, y }, { x: x - 40, y }, { x: x + 40, y }); }
    for (const battle of n.battles) { const [x, y] = paint.battlefield(battle.pair); for (let i = 0; i < battle.dead; i++) lasting.souls.push({ x: x + (hash(i, year) - .5) * 80, y: y + (hash(year, i) - .5) * 40 }); }
    for (const v of scene.visitors) if (v.fight) { const { to: [x, y] } = paint.road(v.town); hist.effects(v.id).filter(e => /^died (in battle|far from home)$/.test(e.what)).forEach((e, i) => lasting.souls.push({ x: x + (hash(i, year) - .5) * 80, y: y + (hash(year, i) - .5) * 40 })); }
    if (n.raid) { const from = TOWNS.indexOf(n.raid.who); lasting.torches = { from, to: TOWNS.indexOf(n.raid.what.slice(7)) }; }
  }
  fx = lasting; yearStart = clock;
  showYear(scene.people.length);
  if (!looking && !opening) say(hist.caption(year), atlas.elsewhere(here, year));
  warn(); notice();
}
function showYear(alive) {
  $("slider").value = year; $("year").textContent = `Year ${year}`;
  $("slider").setAttribute("aria-valuetext", `Year ${year}, ${alive} alive`);
}
// The same year, seen from far away. The valley isn't painted until you go back down.
function showFar() {
  far.scene = atlas.scene(year); globe.worn = 1 - sim.strength(year) / 10; globe.wear(far.scene.life);
  yearStart = clock; showYear(atlas.anyone(year)); say(atlas.caption(year)); warn(); notice();
}
const caption = () => isFar() ? atlas.caption(year) : hist.caption(year);

// Which villages are running out of food this year, and what they're asking you for. It stays up while you watch and while you choose.
function warn() {
  const text = looking || opening || isFar() ? "" : famineLine(scene.state.warnings);
  const asks = looking || opening || isFar() || year % 10 ? "" : asksLine(scene.state.villages, sim.patience); // they ask in the last year of a turn
  const waiting = looking || opening || isFar() ? "" : waitingLine(scene.state.villages.map(v => hist.sinceEvent(v.current ?? v.question, year) ? v : { ...v, current: null, question: null }), v => hist.asked(v.question)), wants = [waiting, asks].filter(Boolean).join(" ");
  if ($("asks").textContent !== wants) $("asks").textContent = wants;
  if ($("famine").textContent !== text) $("famine").textContent = text; // so it's only read out when it changes
}

function newHistory() {
  sim.run(seed, acts);
  histories = []; atlas = new Atlas(sim.map, sim.wholePlanet());
  news.all = findMoments(atlas);
  enter(here);
}
// Look at another valley: its villages, its stories and its part of the timeline.
function enter(n) {
  here = n;
  const { name } = valley();
  lookAt(valley());
  if (!histories[n]) { const cache = new Map(); histories[n] = new History(sim.valleyLog(name), sim.DEATHS, y => { if (!cache.has(y)) cache.set(y, sim.worldIn(y, name)); return cache.get(y); }); }
  hist = histories[n]; hist.drilling = y => atlas.life(y).drilling; chosen = hover = null;
  farButton(); drawTimeline();
}
function drawTimeline() {
  const last = acts.length * 10, log = hist.here;
  $("slider").max = last; $("slider").disabled = $("play").disabled = last === 0;
  const at = y => `${100 * y / Math.max(last, 1)}%`, deadly = new Set(log.filter(e => sim.DEATHS.includes(e.what) && e.what !== "died of old age").map(e => e.year));
  // a tall mark, with a name on it, for the year a village emptied
  const ends = hist.empties;
  const emptied = ends.map(({ year: y, town }, i) => { const u = el("u", `${TOWNS[town]} died out`); u.style.left = at(y); u.classList.toggle("left", y > last / 2); u.classList.toggle("up", i % 2 === 1 && y - ends[i - 1].year < last * .4); return u; });
  $("strip").className = ends.length ? emptied.some(u => u.classList.contains("up")) ? "ends two" : "ends" : "";
  $("marks").replaceChildren(...[...deadly].map(y => { const i = el("i"); i.style.left = at(y); return i; }), ...acts.flatMap((written, i) => split(written).map((act, j) => { const b = el("b"); b.style.left = at(i * 10 + 1); b.style.marginLeft = `${j * 10 - 4}px`; b.style.background = ACT_COLOR[named(act)]; return b; })), ...emptied);
  try { localStorage.setItem("orrow", JSON.stringify({ seed, acts, here })); } catch { /* private window: nothing is saved */ }
}

// --- acting, and letting years pass ---
function idle() { // what the buttons offer when nothing else is going on
  if (looking || opening) return;
  if (news.trip) return choices(); // you're on your way somewhere
  if (year === news.back) news.back = null;
  $("play").textContent = playing ? "Pause" : "Play";
  if (playing) return choices(button("Skip to the end", () => { stop(); show(acts.length * 10); choose(acts.length); }));
  if (choosing !== null) return choose(choosing);
  if (year >= acts.length * 10) return choose(acts.length);
  if (!atlas.anyone(year)) return over();
  const index = Math.max(0, Math.ceil(year / 10) - 1);
  choices(news.back !== null && button(`Return to year ${news.back}`, () => { show(news.back); idle(); }, "main"), button(`Go back and choose again in year ${index * 10 + 1}`, () => { show(index * 10); choose(index); }));
}

function choose(index) {
  stop(false);
  if (turnOf !== index) { turn = []; turnOf = index; group = null; }
  choosing = index;
  const back = index < acts.length, later = acts.length - index - 1, known = taught || acts.length > 2, how = known ? "" : turn.length ? "Pick something else too, or end your turn and let ten years go by." : "Pick as much as you have the strength for, then end your turn.";
  if (back) say(`Year ${index * 10 + 1} is about to begin. Last time you ${AND.format(split(acts[index]).map(act => did(act)))}. What do you do instead?`, later ? `This erases ${later === 1 ? "the turn" : `the ${later} turns`} after it.` : "");
  else if (!atlas.anyone(year)) return over();
  else if (isFar()) say(atlas.caption(year), `You're acting in ${valley().name}. Tap another valley to act there. ${how}`);
  else if (!atlas.aliveIn(here, year)) say(hist.caption(year), "There are still people in your other valleys. Pull out to see all of Orrow, or act here anyway.");
  else say(hist.caption(year), known || turn.length ? `${stirs()}${how}` : `${how} You can also swipe down for rain, or press and hold to shake.`);
  $("play").textContent = "Play";
  meter(left(), sim.took(index * 10), lifeLine(life()));
  // the stone is by Low Tansy, and the silver ones need a village that knows you're there
  const groups = Object.entries(GROUPS).map(([name, all]) => [name, all.filter(act => (act !== "lift" || here === 0) && (!(act in KNOWN) || whoKnows(act).length))]).filter(([, all]) => all.length);
  const open = groups.find(([name]) => name === group), tabs = el("div", null, { id: "groups" }), end = el("div", null, { id: "end" });
  if (!open) group = null;
  tabs.append(...groups.map(([name, all]) => {
    const b = button(name, () => openGroup(name === group ? null : name), all.includes("answer") ? "waiting" : "");
    b.setAttribute("aria-expanded", name === group);
    if (all.includes("answer")) b.setAttribute("aria-label", `${name}, someone asked you a question`);
    return b;
  }));
  end.append(...[back && button("Never mind", () => { choosing = null; show(acts.length * 10); idle(); }, "plain"), button(turn.length ? "End turn" : "Stay silent", endTurn, "main")].filter(Boolean));
  choices(picked(), open && actCards(...open), tabs, end);
  $("bottom").classList.toggle("picking", !!open); // on a small screen, the cards take the place of the words
}

function openGroup(name) {
  const was = group;
  group = name; choose(choosing);
  [...$("groups").children].find(b => b.firstChild.data === (name ?? was))?.focus({ preventScroll: true });
}
function actCards(name, known) {
  const cards = el("div", null, { id: "cards", role: "group", ariaLabel: name });
  cards.append(...known.map(act => {
    const b = button(act === "answer" && whoKnows(act).length === 1 ? `Answer ${whoKnows(act)[0]}` : ACTS[act][0], () => pickTarget(act)), cost = costOf(act);
    b.style.setProperty("--act", ACT_COLOR[act]);
    b.append(el("b", String(cost), { ariaHidden: "true" }), el("small", gone(act) ? `You've lost too much. Needs ${sim.needs[act]} life` : tired(act) ? `Needs ${cost} strength` : DOES[act]));
    b.classList.toggle("gone", gone(act));
    if (gone(act) || tired(act)) b.disabled = true; else b.setAttribute("aria-label", `${b.firstChild.data}, takes ${cost} strength. ${DOES[act]}`);
    return b;
  }));
  return cards;
}

// Some acts only work on a village that knows you're there. These are the villages here that you could do each of them to.
const KNOWN = { offer: v => v.awake !== null, numb: v => v.awake !== null && v.numb === null, answer: v => v.question !== null };
const whoKnows = act => hist.stateAt(choosing * 10).villages.filter(v => KNOWN[act](v) && atlas.alive[v.name][choosing * 10] && !(act !== "offer" && turn.some(done => named(done) === act && targets(done)[0] === v.name))).map(v => v.name);
// Each act costs a little more than it would have if you'd done nothing else this turn.
const costOf = (act, before = turn.length) => sim.costs[named(act)] + sim.extra * before;
const left = () => turn.reduce((strength, act, i) => strength - costOf(act, i), sim.strength(choosing * 10));
const tired = act => left() < costOf(act);
// How much of you is left as this turn begins. Without enough of it, you can't do some acts at all, however strong you are.
const life = () => atlas.life(choosing * 10), gone = act => life().left < sim.needs[named(act)];
// "storm:Low Tansy" turns into "sent a storm to Low Tansy", or "Send a storm to Low Tansy" if it hasn't happened yet
function did(act, tense = 1) {
  const kind = named(act), on = targets(act), where = on[0] || sim.map.valleys[0].name, verb = ACTS[kind][tense];
  if (kind === "mountain") return `${verb} between ${on[0]} and ${on[1]}`;
  if (kind === "answer") return `${tense ? "said" : "Say"} ${on[1]} to ${where}`;
  if (kind === "dream") return `${verb} to ${where} about ${DREAMS[on[1] ?? "planet"][1]}`;
  return ["silence", "lift"].includes(kind) ? verb : `${verb} ${{ shake: "", river: "in ", sign: "in ", forest: "around ", numb: "under " }[kind] ?? "to "}${where}`;
}
// What you've picked for this turn. Tap one to take it back.
function picked() {
  if (!turn.length) return null;
  const list = el("div", null, { id: "turn" });
  list.append(el("span", "This turn:"), ...turn.map((act, i) => { const todo = did(act, 0), b = button(`${todo} ×`, () => { turn.splice(i, 1); choose(choosing); }); b.setAttribute("aria-label", `Take back: ${todo}`); b.style.borderColor = ACT_COLOR[named(act)]; return b; }));
  return list;
}
function meter(strength, taken = 0, life = "") {
  $("strength").hidden = false;
  $("strength").replaceChildren(`Strength ${strength} of 10${taken ? `, digging took ${taken}` : ""}`, el("span"));
  $("strength").lastChild.append(...Array.from({ length: 10 }, (_, i) => el("i", null, { className: i < strength ? "full" : "" })));
  if (life) $("strength").append(el("em", life));
}

// Some acts need somewhere to go, and a dream needs to be about something.
function pickTarget(act) {
  if (gone(act) || tired(act)) return;
  const alive = TOWNS.filter(town => town && atlas.alive[town][choosing * 10]), back = button("Never mind", () => choose(choosing), "plain");
  const dry = pair => { say("Which side goes dry?", "The rain won't get past the mountain. The other side keeps it."); choices(...pair.map((name, i) => button(name, () => doAct(`mountain:${name}/${pair[1 - i]}`))), back); };
  if (act === "answer") {
    const names = whoKnows(act), reply = name => { say(`${name} asked you, “${hist.asked(hist.stateAt(choosing * 10).villages.find(v => v.name === name).question)}”`, "They'll believe you, whether it's true or not. You can also say nothing, and they'll notice that too."); choices(...["yes", "no"].map(word => button(word === "yes" ? "Yes" : "No", () => doAct(`answer:${name}/${word}`))), back); };
    if (names.length === 1) return reply(names[0]);
    say("Who do you answer?"); return choices(...names.map(name => button(name, () => reply(name))), back);
  }
  if (TO_ONE[act]) {
    if (!alive.length) { say("Nobody lives here.", `${{ storm: "A storm", dream: "A dream", sign: "A sign", forest: "A forest", sickness: "A sickness" }[act]} needs a village.`); return choices(back); }
    const about = name => { say(`What does someone in ${name} dream about?`, "If they already think you're cruel, they'll take any dream as a warning."); choices(...sim.dreams.map(topic => button(DREAMS[topic][0], () => doAct(`dream:${name}/${topic}`))), back); };
    say(...TO_ONE[act]);
    return choices(...(act in KNOWN ? whoKnows(act) : alive).map(name => button(name, () => act === "dream" ? about(name) : doAct(`${act}:${name}`))), back);
  }
  if (act === "mountain") {
    if (alive.length < 2) { say(alive.length ? `${alive[0]} is the only village here.` : "Nobody lives here.", "A mountain needs two, so it can stand between them."); return choices(back); }
    if (alive.length === 2) return dry(alive);
    say("Between which villages?");
    return choices(...alive.flatMap((a, i) => alive.slice(i + 1).map(b => button(`${a} and ${b}`, () => dry([a, b])))), back);
  }
  doAct(inValley(act));
}

// Nobody is left anywhere, so there's nothing left to act on.
function over() {
  stop(false); choosing = null;
  let end = year; while (end > 0 && !atlas.anyone(end - 1)) end--; // the year the last of them died
  const index = Math.max(0, Math.ceil(end / 10) - 1);
  say(year === end ? caption() : `Nobody lives on you now. The last light went out in year ${end}.`, "This world is empty. You can go back and choose differently, or start again somewhere new.");
  choices(button(`Go back to year ${index * 10 + 1}`, () => { show(index * 10); choose(index); }, "main"), button("Start a new world", () => beginWorld(Math.floor(Math.random() * 100000), [])));
}

// Add an act to this turn. Nothing happens until you end it.
function doAct(act) {
  if (choosing === null) return;
  if (gone(act)) return say("You've lost too much of your silver for that.", `It takes ${sim.needs[named(act)]} life, and you have ${life().left}.`);
  if (tired(act)) return say("You're too tired for that.", turn.length ? "Take something back, or end your turn." : "Do something smaller, or stay silent and rest.");
  turn.push(act); group = null; closeBook();
  choose(choosing);
}
function endTurn() {
  if (choosing === null) return;
  taught = true;
  const from = choosing * 10;
  acts = [...acts.slice(0, choosing), turn.join(";") || "silence"];
  choosing = turnOf = null; turn = []; closeBook();
  newHistory(); forget(from); show(from + 1, { animate: true }); play();
}
function play() { playing = true; choosing = news.back = null; yearStart = clock; idle(); }
function stop(refresh = true) { playing = false; $("play").textContent = "Play"; if (refresh) idle(); }

$("play").onclick = () => attempt(() => {
  if (looking) leaveLook();
  if (playing) return stop();
  if (year >= acts.length * 10) show(0);
  play();
});
$("slider").oninput = () => attempt(() => { if (looking) leaveLook(); playing = false; choosing = news.back = null; show(Number($("slider").value)); idle(); });

// --- looking back ---
function moveCamera(to, ms = 900, done) {
  if (calm) { paint.cam = to; paint.paint(scene); done?.(); return; }
  const from = { ...paint.cam }, out = to.z < from.z;
  // going out, the wide view waits underneath and the close one melts into it
  if (out) { paint.paint(scene, to); paint.paint(scene, from); }
  camMove = { from, to, out, u: 0, ms, done };
}

function lookBack(story, viewer = null) {
  stop(false); choosing = null; closeBook();
  const [x, y] = place(story.origin || story.at), state = scene.state;
  const seen = viewer ? hist.told(story, viewer, year, state) : { kind: story.kind, variant: story.variant || (story.alone ? "alone" : ""), text: hist.truthOf(story, year), holy: story.holy, faith: story.faith, ...story.paints };
  looking = { story, viewer, seen, x, y, rubs: [], near: 0, told: false, open: 0, want: 0, picture: null, level: 0, rest: 0, holes: [] };
  looking.stack = [...(viewer ? [] : hist.layers(story, year, state)), seen]; // what's under the paint, from the top down
  warn();
  fx = { fade: 1, quiet: true };
  $("line").classList.remove("truth");
  const they = viewer ? `You're looking as ${short(viewer)} now.` : `${story.custom ? `${story.title}. ` : ""}They say: “${hist.sayings(story, year, state)}”`;
  notice();
  say(they, looking.stack.length > 1 ? `Rub the painting where the circle is. There ${looking.stack.length > 2 ? "are two stories" : "is another story"} on top of the truth.` : "Rub the painting where the circle is.");
  lookChoices();
  const z = paint.wide ? 2.1 : 1.7;
  moveCamera(paint.frame(x, paint.ground(x, y) + 34, z), 900, () => {
    if (!looking || looking.story !== story) return;
    const shows = story.shows ?? story.year, then = buildScene(Math.max(0, shows), { spots: [], marks: [], digs: [] }); // a dig shows the year it was about
    if (story.kind === "fall") then.houses = then.houses.map(h => h.fell === story.event || (story.custom && h.fallen === 0) ? { ...h, fallen: h.n === hist.houses.get(story.origin?.house ?? story.house)?.n ? 0 : h.fallen } : h);
    for (const layer of looking.stack) layer.paint = () => { layer.picture = paint.oldPainting(then, { ...layer, x, y, cast: story.who.length + 3, storm: story.storm }, year - shows); };
    nextLayer();
    looking.picture.work(calm ? 1e5 : 30);
  });
}

// The painting you're rubbing toward now.
function nextLayer() { const layer = looking.stack[looking.level]; if (!layer.picture) layer.paint(); looking.picture = layer.picture; }
// How much rubbing it takes to get through what's on top. Bigger lies are painted on thicker.
const thickness = () => looking.level ? looking.stack[looking.level - 1].thick * 2.5 : 11;
// You're through one of the lies, and there's something else under it.
function peel() {
  const { stack, level } = looking, { who, text, thick } = stack[level];
  looking.holes.push({ picture: stack[level].picture, r: 40, to: Math.min(230, paint.W * .44) * (level ? .72 : 1) });
  looking.level++; looking.near = 0; looking.rubs = []; looking.rest = clock + 1.2; // time to read it
  nextLayer();
  say(`${who}: “${text}”`, thick > 20 ? "This lie is painted on thick. Keep rubbing, because there's more under it." : "There's more under it. Keep rubbing.");
  lookChoices();
}

function lookChoices() {
  const { story, viewer, want } = looking, more = looking.level < looking.stack.length - 1;
  choices(
    more ? button("Uncover the next layer", () => { if (looking.picture) peel(); }) :
    button(want ? "Cover it up" : "Uncover it all", () => { looking.want = want ? 0 : 1; if (!want) reveal(); else lookChoices(); }),
    looking.told && !viewer && story.event && button("Trace it back", () => traceBack(story)),
    viewer ? button("See what really happened", () => lookBack(story)) : button("See it as someone else", () => chooseEyes(story)),
    button("Return to the present", () => leaveLook(), "main"));
}

function reveal() {
  if (!looking.told) { looking.told = true; if (looking.level) looking.holes.push({ picture: looking.picture, r: 40, to: looking.holes.at(-1).to * .74 }); const { viewer, seen } = looking; say(viewer ? `${short(viewer)}: “${seen.text}”` : seen.text, viewer ? (seen.kind === "none" ? "There's nothing here for them to find." : "This is only what they were told.") : inTheGround(looking.story) || "The present paints itself back when you stop."); }
  lookChoices();
}

// Can they still find this out for themselves? It's up to you.
function inTheGround(story) {
  const secret = hist.secretOf(story, scene.state);
  if (!secret) return "";
  const wrong = story.custom || story.night ? "They have it wrong" : "They don't know the whole story";
  if (secret.under === "mountain") return `${wrong}, and it's under your mountain. Nobody will ever dig it up.`;
  if (secret.under === "mud") return `${wrong}, and it's deep under the mud. Only drills can reach it.`;
  return `${wrong}, and it's still in the ground. ${secret.next ? "If you shake here, they'll find it." : "One day they might dig it up."}${here || !["raid", "battle"].includes(secret.kind) ? " If you melt the river, the mud will hide it." : " A flood or a mountain could hide it."}`;
}
// Everything a village has wrong that the ground still remembers.
function buriedLines(town) {
  const found = scene.state.buried.filter(b => b.town === town);
  if (!found.length) return [];
  const list = el("ul", null, { className: "diary" });
  for (const b of found.slice(-5).reverse()) { const li = el("li"); li.append(el("span", `Year ${b.year}`), el("p", `${b.name[0].toUpperCase()}${b.name.slice(1)}.${b.under === "mud" ? " It's deep under the mud." : b.under === "mountain" ? " It's under your mountain." : b.next ? " A shake would open this up." : ""}`)); list.append(li); }
  return [el("p", `Still in the ground, where they've got it wrong${found.length > 5 ? ` (the newest 5 of ${found.length})` : ""}:`, { className: "soft" }), list];
}
// What the acts you've picked for this valley would do to what's buried here.
function stirs() {
  const mine = turn.filter(act => (targets(act).length ? targets(act).some(t => t === valley().name || valley().towns.includes(t)) : here === 0)).map(named), buried = scene.state?.buried ?? [], next = buried.filter(b => b.next);
  if (mine.includes("shake") && next.length) return `The ground will open over ${AND.format(next.slice(0, 2).map(b => `${b.name} in ${b.town}`))}. `;
  if (mine.includes("river") && buried.some(b => !b.under)) return "The mud will hide what's buried by the river. ";
  return "";
}

function leaveLook() {
  if (!looking) return;
  looking = null; closeBook();
  moveCamera({ x: paint.W / 2, y: paint.H / 2, z: 1 }, 700);
  say(caption()); warn(); notice(); idle();
}

function rub(x, y, n) {
  for (let i = 0; i < n; i++) looking.rubs.push({ x: x + (Math.random() - .5) * 26, y: y + (Math.random() - .5) * 22, r: 27 + Math.random() * 17, a: Math.random() * 3, t: clock + Math.random() * 1.4 });
  if (looking.rubs.length > 800) looking.rubs.splice(0, looking.rubs.length - 800);
  if (clock < looking.rest) return;
  const [fx0, fy0] = paint.screen(looking.x, paint.ground(looking.x, looking.y));
  if (Math.hypot(x - fx0, (y - fy0) * 1.2) < 130 && ++looking.near > thickness() && !looking.told) { if (looking.level < looking.stack.length - 1) peel(); else reveal(); }
}

// --- the book: diaries, stories, the trace and the menu ---
let returnFocus = null;
function openBook(label, ...nodes) {
  const book = $("book");
  if (book.hidden) returnFocus = document.activeElement;
  book.setAttribute("aria-label", label); book.replaceChildren(...nodes.filter(Boolean)); book.hidden = false; book.scrollTop = 0; book.focus({ preventScroll: true });
  $("newsButton").setAttribute("aria-expanded", label === "News"); $("storiesButton").setAttribute("aria-expanded", label === "Stories"); $("menuButton").setAttribute("aria-expanded", label === "Menu");
}
function closeBook() {
  if ($("book").hidden) return;
  $("book").hidden = true; chosen = null; if (scene) scene.chosen = null;
  $("newsButton").setAttribute("aria-expanded", false); $("storiesButton").setAttribute("aria-expanded", false); $("menuButton").setAttribute("aria-expanded", false);
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
const closer = () => button("Close", closeBook, "plain");
const rows = nodes => { const box = el("div", null, { className: "rows" }); box.append(...nodes); return box; };

function openDiary(name) {
  if (playing) stop();
  const d = hist.diary(name, year, scene.state), facts = el("dl", null, { className: "facts" });
  for (const [k, v] of d.alive ? [["Loves", d.loves], ["Fears", d.fears], ["Thinks", d.thinks]] : [["Thought", d.thinks]]) facts.append(el("dt", k), el("dd", v));
  const pages = el("ul", null, { className: "diary" });
  for (const e of d.entries) { const li = el("li"); li.append(el("span", `Year ${e.year}`), el("q", e.text)); pages.append(li); }
  const buttons = el("div", null, { className: "buttons" });
  if (d.alive && scene.spots.length) buttons.append(button("Look back through their eyes", () => theirStories(name), "main"));
  buttons.append(closer());
  openBook(`${d.name}'s diary`, el("h2", d.name), el("p", `${d.alive ? `Age ${d.age}` : d.end} ${d.alive ? "· " : ""}${d.side ? `${d.side} · ` : ""}${d.where} · ${d.came}`, { className: "soft" }), facts, pages, buttons);
  chosen = name; scene.chosen = name;
}

function theirStories(name) {
  openBook("Look back", el("h2", `Looking back as ${short(name)}`), el("p", "They only see what they were told.", { className: "soft" }), rows(scene.spots.map(({ story }) => button(story.title, () => lookBack(story, name)))), closer());
}

function chooseEyes(story) {
  // one person from each house, so the versions differ as much as they can
  const seen = new Set(), named = [], all = scene.state.people.filter(p => p.status === "alive");
  for (const p of all.sort((a, b) => (TOWNS.indexOf(a.village) !== story.town) - (TOWNS.indexOf(b.village) !== story.town))) { const t = hist.told(story, p.name, year, scene.state).text; if (!seen.has(t) && named.length < 8) { seen.add(t); named.push(p.name); } }
  openBook("Whose eyes?", el("h2", "Whose eyes?"), el("p", named.length ? "Each of them would find something different here." : "There's nobody left to ask.", { className: "soft" }), rows(named.map(name => button(`${short(name)}, house ${hist.homeIn(name, year).house}`, () => lookBack(story, name)))), closer());
}

function traceBack(story) {
  const steps = el("ol"), start = story.event, up = [start, ...hist.because(start)];
  for (const e of up) steps.append(el("li", `Year ${e.year}: ${hist.phrase(e)}${story.act && e === start ? `, the year ${hist.phrase(story.act)}` : ""}`));
  if (story.opened) steps.firstChild.append(` (${story.how === "shake" ? "You opened the ground yourself" : hist.phrase(story.opened)}${story.opened.year === story.year ? "" : ` in year ${story.opened.year}`})`);
  openBook("Trace", el("h2", "Traced back"), el("p", "Each line happened because of the one below it.", { className: "soft" }), steps, closer());
}

function metalLine(town) { // which age they're in, and what they call the years before it
  const { age, before, woods, powder, shut, heat, wrong, horses, fort, scar } = scene.towns[TOWNS.indexOf(town)];
  const know = wrong === null ? "" : wrong ? ` The last time they measured you, they were ${wrong} valley${wrong > 1 ? "s" : ""} off.` : " They know exactly how big you are.";
  const works = `${know}${powder ? " They have gunpowder." : shut && age === "Renaissance" ? " Their sulfur mine fell in, so they have no gunpowder." : ""}${heat ? ` Their wells have heated the ground to ${heat} out of 10.${age === "Steampunk" ? " At 10, the boilers burst." : ""}` : ""}`;
  return el("p", `${age} Age.${works}${before ? ` They call the years before it ${before}.` : ""}${horses ? " They ride horses." : ""}${fort ? " They have a fort." : ""}${scar >= 3 ? " Nothing much grows where they fought." : ""}${woods < 10 ? ` ${woods === 0 ? "No trees are" : `About ${woods * 10}% of the trees are`} left.` : ""}`, { className: "soft" });
}

function whisperLines(town) { // what your quieter acts have left here
  const { grove, sign, reading } = scene.towns[TOWNS.indexOf(town)], said = [], prophets = scene.state.people.filter(p => p.status === "alive" && p.village === town && p.prophet != null);
  if (scene.fog !== null) said.push("Nobody can see past the fog.");
  if (grove !== null && grove < 40) said.push(grove < 5 ? `The forest you grew is still small. It'll be big enough to hide in ${5 - grove === 1 ? "next year" : `in ${5 - grove} years`}.` : "The forest you grew stands around it, and an army could walk right past.");
  if (sign) said.push(`They found ${SIGNS[sign.kind][1]} in year ${sign.year}. ${{ kind: "They've decided it's a promise.", cruel: "They've decided it's a warning.", "a rock": "They've decided it's nothing at all." }[reading] ?? "They haven't decided what it means."}`);
  if (prophets.length) said.push(`They listen to ${AND.format(prophets.map(p => short(p.name)))}, who had a dream once.`);
  return said.length ? [el("p", said.join(" "), { className: "soft" })] : [];
}

function nerveLine(town) { // whether they know you're alive, and what they want to do about it
  const { awake, lesson, leans, listeners, sided, numb, given, waiting, drilling } = scene.towns[TOWNS.indexOf(town)], said = [], l = Math.round(listeners * sided), d = sided - l;
  if (waiting) said.push("They ran a current through you, and they're waiting to see what you do.");
  if (awake) said.push(`They know you're alive, and that ${lesson === "kind" ? "you're kind" : "you can be hurt"}.`);
  if (sided) said.push(leans ? `It's a village of ${leans}s, who ${leans === "Listener" ? "only take what you offer" : "go and get what they need"}.` : "They can't agree what to do about it.", `${l} ${l === 1 ? "is a Listener" : "are Listeners"} and ${d} ${d === 1 ? "is a Driller" : "are Drillers"}.`);
  if (drilling) said.push(`${drilling === 1 ? "The Driller is" : "The Drillers are"} taking silver out of the mine${drilling < 5 ? "" : ", and it's draining you"}.`);
  if (given !== null && given < 10) said.push("They're still using the silver you gave them.");
  if (numb !== null) said.push(`You can't feel anything there. It'll come back in ${20 - numb} year${numb === 19 ? "" : "s"}.`);
  return said.length ? [el("p", said.join(" "), { className: "soft" })] : [];
}

function waysLine(town) { // how they get to other valleys
  const { market, roads = [], ships, routes = [] } = scene.towns[TOWNS.indexOf(town)], said = [];
  if (market) said.push("It's a market town.");
  for (const r of roads) said.push(r.open ? `There's a road to ${r.to}${r.broken ? ", but it broke when you shook" : ""}.` : `They're building a road to ${r.to}.`);
  if (ships) said.push("They have ships that can cross the sea.");
  if (routes.length) said.push(`Their airships fly to ${AND.format(routes)}.`);
  return said.length ? [el("p", said.join(" "), { className: "soft" })] : [];
}

function faithLine(town) { // what they think you are, and how it's going
  const { holy, faith } = scene.towns[TOWNS.indexOf(town)], v = scene.state.villages.find(v => v.name === town);
  if (!holy) return [];
  if (!faith) return [el("p", `There's an old ${holy} here. Nobody goes to it.`, { className: "soft" })];
  const done = v.rites - (v.asked === null ? 0 : 1), does = { "the Giver": "They ask you for rain", "the Angry One": "They leave out bread so that you'll stay still", "the Sleeper": "They ring a bell to wake you" }[faith];
  return [el("p", `They call you ${faith}, and they have a ${holy} for you. ${does}${v.rules.length ? `, ${AND.format(v.rules)}` : ""}.${done ? ` They think it's worked ${v.worked} time${v.worked === 1 ? "" : "s"} out of ${done}.` : ""}`, { className: "soft" })];
}

// What a village has heard from other valleys. It's as old as the letter was, and it may not be true anymore.
function farLines(town) {
  const heard = hist.farNews(town, year, scene.state);
  if (!heard.length) return [];
  const list = el("ul", null, { className: "diary" });
  for (const n of heard) { const li = el("li"); li.append(el("span", `Year ${n.sent}`), el("p", `${n.name}: ${n.text}`)); list.append(li); }
  return [el("p", "The last they've heard from far away:", { className: "soft" }), list];
}

function openValleys() {
  if (playing) stop();
  const walking = el("ul", null, { className: "diary" }); // everyone who's between valleys this year
  for (const trip of atlas.scene(year).trips) walking.append(el("li", trip.says));
  openBook("Valleys", el("h2", "Valleys"), el("p", "On foot, news crosses one valley each year. By road it's two, by ship three, and by airship four. Small news doesn't go far, and some of it gets lost on the way.", { className: "soft" }), ...sim.map.valleys.flatMap((v, n) => {
    const away = atlas.distance(here, n), buttons = el("div", null, { className: "buttons" });
    buttons.append(button(n === here ? `Go down to ${v.name}` : `Turn to ${v.name}`, () => { closeBook(); if (n === here) goDown(); else select(n); }));
    return [el("h2", v.name), el("p", `${atlas.about(n, year)}${n === here ? "" : ` ${away} valleys from ${valley().name}.`}`), buttons];
  }), ...(walking.children.length ? [el("h2", "On the way"), walking] : []), closer());
}

function openStories() {
  if (isFar()) return openValleys();
  if (playing) stop();
  const names = town => scene.state.people.filter(p => p.status === "alive" && p.village === town).map(p => button(`${short(p.name)}, ${p.age}`, () => openDiary(p.name)));
  openBook("Stories", el("h2", "Stories"), el("p", scene.spots.length ? "What they talk about this year. Pick one to look underneath." : "Nothing has left a mark on them yet.", { className: "soft" }), rows(scene.spots.map(({ story }) => button(story.title, () => lookBack(story)))),
    ...TOWNS.filter((_, t) => scene.towns[t].settled).flatMap(town => [el("h2", town), metalLine(town), ...nerveLine(town), ...waysLine(town), ...whisperLines(town), ...faithLine(town), ...buriedLines(town), ...farLines(town), rows(names(town).length ? names(town) : [el("p", hist.emptied(TOWNS.indexOf(town), year) ? `Nobody lives here now. ${short(hist.emptied(TOWNS.indexOf(town), year).last.who)} was the last, in year ${hist.emptied(TOWNS.indexOf(town), year).year}.` : "Nobody lives here now.", { className: "soft" })])]), closer());
}

function openMenu() {
  if (playing) stop();
  const form = el("form"), label = el("label", "Seed"), input = el("input", null, { id: "seed", type: "number", min: 0, max: 4294967295, step: 1, required: true, value: seed });
  label.append(input); form.append(label, el("button", "New world", { type: "submit" }));
  form.onsubmit = e => { e.preventDefault(); attempt(() => { closeBook(); beginWorld(input.valueAsNumber, []); }); };
  const link = el("a", "Open this world in the plain view", { href: `index.html?seed=${seed}&acts=${encodeURIComponent(acts.join(","))}&valley=${here}` }), p = el("p"); p.append(link);
  openBook("Menu", el("h2", "Menu"), form, el("p", "The same seed and the same acts always give the same history.", { className: "soft" }), p, rows([button("Play the opening again", () => { closeBook(); startOpening(); })]), closer());
}
$("newsButton").onclick = () => attempt(() => $("book").getAttribute("aria-label") === "News" && !$("book").hidden ? closeBook() : openNews());
$("storiesButton").onclick = () => attempt(() => ["Stories", "Valleys"].includes($("book").getAttribute("aria-label")) && !$("book").hidden ? closeBook() : openStories());
$("menuButton").onclick = () => attempt(() => $("book").getAttribute("aria-label") === "Menu" && !$("book").hidden ? closeBook() : openMenu());
addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("book").hidden) closeBook(); else if (looking) leaveLook(); else if (group && choosing !== null) openGroup(null); else if (isFar()) goDown(); } });

// --- news from the places you aren't looking at ---
const SLIP_YEARS = 2; // how many years a moment stays in the corner before a smaller one can take its place
// Start counting news again from this year, because everything after it is about to happen, or already has.
function forget(from) {
  news.since = news.reached = from; news.up = news.back = null;
  for (const id of news.seen) if (!news.all.some(m => m.id === id && m.year <= from)) news.seen.delete(id); // it might happen again, differently
}
const lasts = m => m.until > news.reached; // still true in the newest year
const fresh = () => news.all.filter(m => m.year > news.since && m.year <= news.reached && !news.seen.has(m.id));
// Called whenever the year or the view changes. It decides what's in the corner and what the News button says.
function notice() {
  if (!atlas) return;
  const from = news.reached;
  if (!opening) news.reached = Math.max(news.reached, year);
  // if you were in the valley when it happened, you saw it
  if (!isFar() && !looking) for (const m of news.all) if (m.year === year && m.valley === here) news.seen.add(m.id);
  const waiting = fresh();
  if (!waiting.includes(news.up) || (news.up.until > news.up.year && !lasts(news.up))) news.up = null;
  // from far away the line at the bottom may be saying it already, and the planet shows where
  const worth = waiting.filter(m => m.year > from && (m.until === m.year || lasts(m)) && !(isFar() && caption().includes(m.town)));
  const best = worth.sort((a, b) => b.weight - a.weight || b.year - a.year)[0];
  if (best && (!news.up || best.weight >= news.up.weight || news.reached - news.at >= SLIP_YEARS)) { news.up = best; news.at = news.reached; }
  slip(waiting.length);
}
function slip(waiting) {
  const box = $("slip"), m = looking || opening || news.trip ? null : news.up, label = `News${waiting ? ` ${waiting}` : ""}`;
  if ($("newsButton").textContent !== label) { $("newsButton").textContent = label; $("newsButton").classList.toggle("fresh", waiting > 0); }
  if (far.scene) far.scene.news = [...new Set(fresh().map(m => m.valley))]; // globe.js puts a light by them
  if (!m) { if (box.firstChild) box.replaceChildren(); return; }
  if (box.firstChild?.id === m.id) return; // so it's only read out when it changes
  const row = el("div", null, { id: m.id, className: `slip ${m.mood}` }), close = button("×", () => { news.seen.add(m.id); news.up = null; slip(fresh().length); }, "plain");
  close.setAttribute("aria-label", "Dismiss");
  row.append(tidings(m), close); box.replaceChildren(row);
}
function tidings(m) {
  const b = button(m.text, () => visit(m), `tidings ${m.mood}`);
  b.append(el("small", `${sim.map.valleys[m.valley].name}, ${lasts(m) ? "since " : ""}year ${m.year}`));
  return b;
}
function openNews() {
  if (playing) stop();
  const known = news.all.filter(m => m.year <= news.reached).reverse(), now = known.filter(m => m.year > news.since), before = known.filter(m => m.year <= news.since);
  const list = moments => rows(moments.map(m => { const b = tidings(m); b.classList.toggle("fresh", m.year > news.since && !news.seen.has(m.id)); return b; }));
  openBook("News", el("h2", "News"), el("p", known.length ? "Pick one to go there." : "Nothing big has happened yet.", { className: "soft" }),
    now.length ? list(now) : null, before.length && now.length ? el("h2", "Before this turn") : null, before.length ? list(before) : null, closer());
  for (const m of now) news.seen.add(m.id);
  notice();
}

// Go to where and when something happened. If it's still going on, that's now.
function visit(m) {
  if (opening) return;
  const to = lasts(m) ? news.reached : m.year, back = news.back ?? year;
  news.seen.add(m.id);
  closeBook(); stop(false); choosing = null;
  if (looking || camMove) { looking = camMove = null; paint.home(); $("play").textContent = "Play"; }
  if (!isFar() && m.valley === here && !m.far) { news.back = to === back ? null : back; show(to); return idle(); }
  if (!isFar()) show(year); // the zoom starts from the valley as it was
  pullOut(); choosing = null; // pulling out offers you the next turn, but you may be on your way to an earlier year
  news.back = to === back ? null : back;
  news.trip = { ...m, to, down: false }; // tick() calls arriveFar() once you're all the way out
  notice(); idle();
}
// You're looking at the whole planet, on the way to a moment. Turn to its valley, and go down unless it's up here.
function arriveFar() {
  const trip = news.trip;
  year = trip.to;
  if (trip.valley !== here) enter(trip.valley);
  if (trip.far) { far.facing = here; news.trip = null; showFar(); return idle(); }
  showFar(); goDown();
  news.trip = { ...trip, down: true };
}

// --- the opening: one short life, and then the rest of you ---
function startOpening() {
  seed = OPENING_SEED; acts = ["shake"]; looking = null; choosing = turnOf = null; turn = []; playing = false; leaveFar();
  here = 0; newHistory(); forget(0); paint.setLand(0);
  const wedding = hist.inYear(1).find(e => e.details.occasion === "marry" && e.details.hosts && hist.houses.get(e.details.house)?.fell?.year === 1 && e.details.ways.where === "indoors");
  const me = wedding?.details.hosts.find(n => hist.people.get(n).died?.year === 1);
  if (!me) return beginWorld(seed, []); // the rules changed and this seed no longer has that wedding
  const with_ = hist.inYear(1).filter(e => e.what === "died in the collapse" && hist.people.get(e.who).house === wedding.details.house && e.who !== me).map(e => e.who);
  opening = { me, wedding, partner: wedding.details.hosts.find(n => n !== me), guests: with_, step: "lamps", lit: 0, of: 7, stamp: 0, dark: 0 };
  document.body.classList.add("opening"); $("title").hidden = true; $("bottom").hidden = false; $("top").hidden = true; $("time").hidden = true;
  const h = hist.houses.get(wedding.details.house), [x, y] = paint.housePos(h.town, h.slot);
  Object.assign(opening, { x, y });
  show(0);
  scene = buildScene(0, { dusk: 1, spots: [], marks: [] });
  const party = [me, opening.partner, ...with_, ...scene.people.filter(p => hist.people.get(p.name).town === h.town).map(p => p.name)];
  [...new Set(party)].slice(0, 13).forEach((name, i) => { const p = scene.people.find(q => q.name === name), a = (i - 2) / 11 * 6.283, px = i < 2 ? x - 6 + i * 13 : x + Math.cos(a) * 46, py = i < 2 ? y + 17 : y + 21 + Math.sin(a) * 15; p.home = [px, py]; p.at = { x: px, y: py, z: paint.ground(px, py), s: paint.size(py) * 1.05, step: 0 }; });
  scene.chosen = me;
  paint.cam = paint.frame(x, paint.ground(x, y) + 24, paint.wide ? 2.7 : 2.1);
  paint.paint(scene); fx = { fade: 1, quiet: true };
  lampBeat();
}
const age = () => hist.stateAt(0).people.find(p => p.name === opening.me).age;
function lampBeat() {
  const left = opening.of - opening.lit;
  say(`Your name is ${short(opening.me)}. You're ${age()}, and tonight you're getting married.`, left === opening.of ? "Tap the lamps to light them." : `${left} left to light.`);
  choices(button("Light a lamp", lightLamp), button("Skip the opening", () => beginWorld(OPENING_SEED, []), "plain"));
}
function lightLamp() { if (opening?.step !== "lamps") return; if (++opening.lit >= opening.of) vows(); else lampBeat(); }
function vows() {
  const w = opening.wedding.details.ways;
  opening.step = "vows";
  say(`You marry ${short(opening.partner)} ${w.where}, ${w.when}, ${w.how}. ${new Intl.ListFormat("en").format(opening.guests.map(short))} squeeze in to watch.`);
  choices(button("Start the dancing", () => { opening.step = "stamp"; say("Everyone's dancing. The whole house is moving.", "Stamp your feet. Press and hold anywhere."); choices(button("Stamp", () => { opening.auto = true; })); }, "main"));
}
function collapse() {
  opening.step = "fall"; opening.at = clock; choices();
  say("The floor moves.");
  fx.dust = [{ x: opening.x, y: opening.y }]; fx.u = 0;
}
function afterFall() {
  opening.step = "dark";
  const end = hist.people.get(opening.me).died, others = opening.guests.map(short);
  say(`${short(opening.me)} died in the collapse in year ${end.year}. So did ${new Intl.ListFormat("en").format(others)}.`);
  choices(button("Open your eyes", pullBack, "main"));
}
function pullBack() {
  opening.step = "rise"; opening.at = clock; choices();
  scene = buildScene(1, { spots: [], dusk: 0 }); for (const p of scene.people) delete p.at; scene.party = null;
  fx = { fade: 1, quiet: true, dust: [] };
  paint.paint(scene);
  say(`You're not ${short(opening.me)}.`);
  moveCamera({ x: paint.W / 2, y: paint.H / 2, z: 1 }, 6500, () => {
    say(`You're what ${short(opening.me)} was standing on.`, "You felt someone stamp, and you moved. You didn't mean anything by it.");
    choices(button("Let the years pass", () => { opening = null; reveal_(); show(1, { animate: false }); play(); }, "main"));
  });
}
function reveal_() { document.body.classList.remove("opening"); $("top").hidden = false; $("time").hidden = false; $("bottom").hidden = false; $("title").hidden = true; }

function beginWorld(newSeed, newActs, where = 0) {
  opening = looking = null; playing = false; choosing = turnOf = null; turn = []; camMove = null; seed = newSeed; acts = newActs;
  leaveFar(); here = where; paint.setLand(here); paint.home(); newHistory(); forget(acts.length * 10); reveal_();
  show(acts.length * 10); choose(acts.length);
}

// --- pulling out to the whole planet, and going back down ---
function farButton() { $("farButton").textContent = isFar() ? `Go down to ${valley().name}` : "See all of Orrow"; $("storiesButton").textContent = isFar() ? "Valleys" : "Stories"; }
function leaveFar() { news.trip = null; far.k = far.to = far.wheel = 0; far.turning = false; if (sim?.map) farButton(); }
// Get ready to move: remember what the valley looks like, and turn the planet so it's in the middle.
function prepare() { far.scene = atlas.scene(year); globe.wear(far.scene.life); globe.face(here); globe.keep(); globe.region(here); }
function pullOut() {
  if (opening || looking || camMove || far.to === 1) return;
  news.trip = null; closeBook(); hover = null; canvas.title = "";
  if (far.k === 0) prepare();
  far.to = 1; if (calm) far.k = 1;
  fx = { fade: 1 }; farButton(); showFar(); idle();
}
function goDown() {
  if (!isFar() || far.to === 0) return;
  news.trip = null; closeBook();
  if (far.k === 1) far.turning = true; // turn to it first, and tick() starts the zoom once it's there
  else far.to = 0;
}
// Paint the valley you're about to land in, and take its picture for the zoom.
function land() {
  const was = far.k;
  far.k = far.to = 0; // so it's painted as if you were already there
  paint.setLand(here); paint.home(); show(year); fx = { fade: 1, still: calm };
  paint.live(scene, calm ? 1 : clock, fx);
  prepare();
  far.k = was; farButton();
}
function select(n) {
  if (n === here) return goDown();
  news.trip = null; enter(n); far.turning = false; far.facing = n;
  if (calm) globe.face(n);
  say(atlas.caption(year), `${valley().name}: ${atlas.about(n, year)}`); idle();
}
$("farButton").onclick = () => attempt(() => isFar() && far.to === 1 ? goDown() : pullOut());
canvas.addEventListener("wheel", e => {
  if (!scene || opening || looking) return;
  e.preventDefault();
  far.wheel = clamp(far.wheel + e.deltaY * (e.deltaMode ? 16 : 1), -160, 160); // a small nudge shouldn't throw you across the planet
  if (far.wheel > 60 && far.to === 0) { far.wheel = 0; attempt(pullOut); }
  if (far.wheel < -60 && far.to === 1) { far.wheel = 0; attempt(goDown); }
}, { passive: false });

// --- touching the painting ---
let touch = null, pinch = null;
const fingers = new Map();
// Two fingers together pull out, and two fingers apart go down.
function pinched() {
  const [a, b] = [...fingers.values()], wide = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (pinch === null) pinch = wide;
  if (wide < pinch * .72) { pinch = wide; attempt(pullOut); } else if (wide > pinch * 1.4) { pinch = wide; attempt(goDown); }
}
const markAt = ([x, y]) => (globe.marks || []).filter(m => Math.hypot(m.x - x, m.y - y) < m.r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
function walkerAt([x, y]) { // someone on the way, unless the valley itself is closer
  const far = m => Math.hypot(m.x - x, m.y - y), mark = markAt([x, y]);
  return (globe.walkers || []).filter(m => far(m) < m.r && (!mark || far(m) < far(mark))).sort((a, b) => far(a) - far(b))[0];
}
const point = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * paint.W, (e.clientY - r.top) / r.height * paint.H]; };
function under([sx, sy]) {
  const [x, y] = paint.world(sx, sy), reach = matchMedia("(pointer: coarse)").matches ? 9 : 2;
  let best = null, near = 1;
  for (const t of paint.targets || []) { const d = Math.hypot(x - t.x, (y - t.y) * (t.type === "spot" ? 1.5 : 1)) / (t.r + reach) + (t.type === "spot" ? .25 : 0); if (d < near) { near = d; best = t; } }
  return best;
}
canvas.addEventListener("pointerdown", e => {
  if (!scene) return;
  const p = point(e); canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, p);
  if (fingers.size === 2 && !looking && !opening) { touch = null; fx.hold = null; pinch = null; return pinched(); }
  if (touch || fingers.size > 1) return;
  touch = { id: e.pointerId, from: p, last: p, at: clock, moved: 0 };
  if (looking?.picture) rub(...p, 3);
});
canvas.addEventListener("pointermove", e => {
  if (!scene) return;
  const p = point(e);
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
  if (fingers.size === 2 && !looking && !opening) return pinched();
  if (isFar()) {
    const mark = far.k === 1 && (walkerAt(p) || markAt(p));
    canvas.classList.toggle("pointing", !!mark);
    if (!touch || e.pointerId !== touch.id) return;
    touch.moved = Math.max(touch.moved, Math.hypot(p[0] - touch.from[0], p[1] - touch.from[1]));
    if (touch.moved > 8 && far.k === 1 && !far.turning) { far.facing = null; globe.drag(p[0] - touch.last[0], p[1] - touch.last[1]); }
    touch.last = p;
    return;
  }
  if (!touch) { if (!looking && !opening) { const t = under(p); hover = t?.type === "spot" ? t.id : null; scene.hover = hover; canvas.classList.toggle("pointing", !!t); canvas.title = t ? (t.type === "spot" ? scene.spots.find(s => s.id === t.id)?.story.title || "" : t.name ? short(t.name) : "") : ""; } return; }
  if (e.pointerId !== touch.id) return;
  touch.moved = Math.max(touch.moved, Math.hypot(p[0] - touch.from[0], p[1] - touch.from[1]));
  if (looking?.picture) { const n = Math.max(1, Math.ceil(Math.hypot(p[0] - touch.last[0], p[1] - touch.last[1]) / 14)); for (let i = 1; i <= n; i++) rub(mix(touch.last[0], p[0], i / n), mix(touch.last[1], p[1], i / n), 2); }
  touch.last = p;
});
canvas.addEventListener("pointercancel", e => { fingers.delete(e.pointerId); touch = null; fx.hold = null; });
canvas.addEventListener("pointerup", e => {
  fingers.delete(e.pointerId);
  if (!touch || e.pointerId !== touch.id) return;
  const { from, last, at, moved, done } = touch, held = clock - at; touch = null; fx.hold = null;
  if (done || looking) return;
  if (isFar()) {
    const on = moved < 9 && far.k === 1, walker = on && walkerAt(from), mark = on && markAt(from);
    if (walker) attempt(() => { if (playing) stop(); say(walker.says); }); else if (mark) attempt(() => select(mark.n));
    return;
  }
  attempt(() => {
    if (opening) { if (opening.step === "lamps" && moved < 14) lightLamp(); return; }
    if (choosing !== null && last[1] - from[1] > 120 && Math.abs(last[0] - from[0]) < 90 && held < 1.2) return doAct(inValley("rain"));
    if (moved > 10) return;
    const t = under(from);
    if (!t && group && choosing !== null) return openGroup(null);
    if (!t) return closeBook();
    if (t.type === "spot") lookBack(scene.spots.find(s => s.id === t.id).story); else if (t.type === "visitor") { if (playing) stop(); say(t.says); } else openDiary(t.name);
  });
});
canvas.addEventListener("contextmenu", e => e.preventDefault());

// --- every frame ---
function frame(now) {
  requestAnimationFrame(frame);
  if (!scene || broken || document.hidden) { frame.last = now; return; }
  const dt = Math.min(.1, (now - (frame.last || now)) / 1000); frame.last = now; clock += dt;
  try { tick(dt); } catch (error) { broken = true; console.error(error); say("The painting stopped.", `${error.message}. The plain view still works.`); }
}
function tick(dt) {
  const since = clock - yearStart;
  if (fx.fade < 1) fx.fade = Math.min(1, fx.fade + dt / .7);
  if (!opening) {
    const u = clamp(since / 2, 0, 1); fx.u = u;
    const swell = clamp(since / .5, 0, 1) * clamp((3.8 - since) / 1, 0, 1);
    fx.rain = fx.act === "sent rain" ? swell : 0; fx.silence = fx.act === "stayed silent" ? swell : 0; fx.storm = fx.act === "sent a storm" && fx.stormOn ? swell : 0; fx.whisper = swell;
    fx.fog = scene.fog === 0 && fx.act === "sent a fog" && !calm ? smooth(since / 2.6) : 1;
    fx.quake = (fx.act === "shook the ground" || fx.act === "raised a mountain") && !calm ? clamp(1.6 - since, 0, 1) : 0;
  }
  if (camMove) {
    camMove.u = Math.min(1, camMove.u + dt * 1000 / camMove.ms);
    const { from, to, u, done } = camMove, k = smooth(u), z = from.z * (to.z / from.z) ** k, w = Math.abs(to.z - from.z) < .01 ? k : (1 / z - 1 / from.z) / (1 / to.z - 1 / from.z);
    paint.cam = { x: mix(from.x, to.x, w), y: mix(from.y, to.y, w), z };
    if (camMove.out) fx.fade = 1 - u; // the wide painting shows through as the close one goes
    else if (!camMove.half && u > .5) { camMove.half = true; paint.paint(scene, to); fx.fade = 0; }
    if (u >= 1) { if (camMove.out) { paint.paint(scene, to); fx.fade = 1; } paint.cam = { ...to }; camMove = null; done?.(); }
  }
  if (touch && !touch.done && touch.moved < 12 && !looking && !isFar()) {
    const held = clock - touch.at;
    if (choosing !== null && !opening && held > .35) { fx.hold = { at: touch.from, u: clamp((held - .35) / 1, 0, 1) }; if (held > 1.35) { touch.done = true; fx.hold = null; attempt(() => doAct(inValley("shake"))); } }
    if (opening?.step === "stamp") { opening.stamp += dt; fx.hold = { at: touch.from, u: clamp(opening.stamp / 1.8, 0, 1) }; }
  }
  if (opening) {
    if (opening.auto && opening.step === "stamp") opening.stamp += dt;
    if (opening.step === "lamps" || opening.step === "vows" || opening.step === "stamp") fx.lamps = { x: opening.x, y: opening.y, lit: opening.lit, of: opening.of };
    if (opening.step === "stamp") { fx.quake = calm ? 0 : clamp(opening.stamp / 1.8, 0, 1) * .5; if (opening.stamp > 1.8) { if (touch) touch.done = true; fx.hold = null; collapse(); } for (const p of scene.people) if (p.home) { p.at.x = p.home[0] + Math.sin(clock * 3 + p.seed) * 3; p.at.hop = Math.sin(clock * 5 + p.seed) ** 2 * 2; } }
    if (opening.step === "fall") { const u = clock - opening.at; fx.u = u / 2.4; fx.quake = calm ? 0 : clamp(2.4 - u, 0, 1); fx.dark = clamp((u - .7) / 1.6, 0, 1); if (u > 1.2) fx.lamps = null; if (u > 2.8) afterFall(); }
    if (opening?.step === "rise") { fx.dark = clamp(1 - (clock - opening.at) / 2.2, 0, 1); fx.quake = 0; }
  } else if (scene.party) fx.lamps = { ...scene.party, lit: 7, of: 7 }; else fx.lamps = null;
  far.wheel *= Math.max(0, 1 - dt * 5);
  if (isFar()) {
    if (far.turning) { if (globe.turnTo(here, calm ? 1 : dt)) { far.turning = false; far.facing = null; attempt(land); } }
    else if (far.facing != null && globe.turnTo(far.facing, calm ? 1 : dt)) far.facing = null;
    const step = calm ? 1 : dt / (news.trip ? 1.3 : 2.4);
    far.k = far.to > far.k ? Math.min(far.to, far.k + step) : Math.max(far.to, far.k - step);
    if (far.k === 1 && news.trip && !news.trip.down) attempt(arriveFar);
    if (isFar()) { const k = far.k; globe.live(far.scene, calm ? 1 : clock, { k: k * k * (3 - 2 * k), u: calm ? .6 : clamp(since * 1000 / (far.scene.acts.length || far.scene.nerves.currents.length ? ACT_YEAR_MS : YEAR_MS), 0, 1), here, still: calm }); }
    else { news.trip = null; farButton(); if (scene.year !== year) show(year); else { say(caption(), atlas.elsewhere(here, year)); warn(); notice(); } idle(); } // you're down
    return nextYear(since);
  }
  fx.still = calm; fx.moving = !!camMove; fx.since = since;
  if (looking) fx.lamps = null;
  paint.live(scene, calm ? 1 : clock, fx);
  if (looking?.picture) {
    const l = looking, [sx, sy] = paint.screen(l.x, paint.ground(l.x, l.y));
    if (l.picture.work()) { const next = l.stack[l.level + 1]; if (next && !next.picture) next.paint(); else next?.picture.work(); } // get the next one ready
    l.open += (l.want - l.open) * Math.min(1, dt * 1.7 + (calm ? 1 : 0)); if (!l.want && l.open < .01) l.open = 0;
    l.rubs = l.rubs.filter(r => clock - r.t < RUB_LIFE);
    if (!l.told) { const g = paint.g; g.setTransform(paint.Q, 0, 0, paint.Q, 0, 0); g.strokeStyle = `rgba(255,210,122,${.65 + .3 * Math.sin(clock * 4)})`; g.lineWidth = 3; g.setLineDash([9, 9]); g.beginPath(); g.ellipse(sx, sy, 104, 66, 0, 0, 7); g.stroke(); g.setLineDash([]); }
    for (const hole of l.holes) { hole.r += (hole.to - hole.r) * Math.min(1, dt * 3 + (calm ? 1 : 0)); paint.uncover(hole.picture.image, [], clock, { x: sx, y: sy, r: hole.r }, RUB_LIFE); }
    if (l.rubs.length || l.open) paint.uncover(l.picture.image, l.rubs, clock, l.open ? { x: sx, y: sy, r: l.open * paint.W * 1.15 } : null, RUB_LIFE);
  }
  canvas.classList.toggle("rubbing", !!looking);
  nextYear(since);
}
function nextYear(since) {
  const acted = isFar() ? far.scene.acts.length || far.scene.nerves.currents.length : fx.act || scene.current !== undefined;
  if (playing && since * 1000 > (acted ? ACT_YEAR_MS : YEAR_MS)) attempt(() => { if (!atlas.anyone(year)) over(); else if (year >= acts.length * 10) { stop(false); choose(acts.length); } else show(year + 1, { animate: true }); });
}

let resizing;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(() => attempt(() => {
  if (!paint) return;
  paint.resize(); camMove = null;
  if (isFar()) { globe.key = null; globe.regions = []; if (far.k < 1) { far.k = far.to; } if (far.to === 1) return; leaveFar(); }
  if (opening) { const step = opening.step; if (["rise", "dark", "fall"].includes(step)) { opening = null; reveal_(); show(1); play(); } else startOpening(); return; }
  if (looking) { looking = null; }
  if (scene) { show(year); idle(); }
}), 150); });

// --- start ---
try {
  paint = new Painter(canvas);
  sim = await loadSim();
  globe = new Globe(paint, sim.map);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("orrow")); } catch { /* nothing saved */ }
  const wanted = new URLSearchParams(location.search), ok = list => list.flatMap(split).every(a => named(a) in sim.costs && targets(a).every((t, i) => named(a) === "dream" && i ? sim.dreams.includes(t) : named(a) === "answer" && i ? ["yes", "no"].includes(t) : sim.map.valleys.some(v => v.name === t || v.towns.includes(t))));
  const real = n => sim.map.valleys[n] ? Number(n) : 0; // a valley that exists
  const asked = wanted.has("seed") ? { seed: Number(wanted.get("seed")), acts: (wanted.get("acts") || "").split(",").filter(Boolean) } : null;
  // a finished painting behind the title
  seed = OPENING_SEED; hist = null; acts = []; const keep = saved; const store = JSON.stringify(saved);
  newHistory(); if (saved) localStorage.setItem("orrow", store); show(0);
  if (asked && Number.isInteger(asked.seed) && asked.seed >= 0 && ok(asked.acts)) {
    beginWorld(asked.seed, asked.acts, real(wanted.get("valley")));
    const at = Number(wanted.get("year")); // &year=24 opens an earlier year
    if (Number.isInteger(at) && at > 0 && at < acts.length * 10) { choosing = null; show(at); idle(); }
  }
  else {
    $("loading").textContent = "Something is alive under this valley."; $("begin").hidden = false;
    $("start").onclick = () => attempt(startOpening);
    $("skip").onclick = () => attempt(() => beginWorld(OPENING_SEED, []));
    if (keep?.acts?.length && ok(keep.acts)) $("begin").prepend(button("Continue your world", () => beginWorld(keep.seed, keep.acts, real(keep.here)), "main"));
  }
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  $("loading").textContent = `Couldn't start: ${error.message}`;
}
if (new URLSearchParams(location.search).has("debug")) window.orrow = { get hist() { return hist; }, get scene() { return scene; }, get paint() { return paint; }, get globe() { return globe; }, get atlas() { return atlas; }, get far() { return far; }, get news() { return news; }, visit, pullOut, goDown, select, get looking() { return looking; }, get year() { return year; }, show: y => { choosing = null; stop(false); show(y); idle(); }, lookBack, openDiary, void: hash };
