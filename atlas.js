// What you see and what the captions say when you're looking at the whole planet. Like story.js, it
// only reads the log, but it knows a little about every valley where story.js knows everything about one.
import { letterLine, short, toYou as told } from "./story.js";
import { WHOLE, silverLine } from "./drained.js";
import { flies, visitors } from "./travelers.js";

const NAMES = new Intl.ListFormat("en");
const DID = { "shook the ground": v => `You shook ${v}.`, "sent rain": v => `You sent rain to ${v}.`, "lifted the stone": () => "You lifted the stone by Low Tansy.", "sent a storm": (v, on) => `You sent a storm to ${on[0]}.`, "melted the river": v => `You melted the river in ${v}.`, "raised a mountain": (v, on) => `You raised a mountain between ${on[0]} and ${on[1]}.`, "sent a fog": v => `You sent fog to ${v}.`, "sent a dream": (v, on) => `You sent a dream to ${on[0]}.`, "left a sign": (v, on) => `You left something strange in ${on[0]}.`, "grew a forest": (v, on) => `You grew a forest around ${on[0]}.`, "sent a sickness": (v, on) => `You sent a sickness to ${on[0]}.`, "offered silver": (v, on) => `You gave silver to ${on[0]}.`, "went numb": (v, on) => `You went numb under ${on[0]}.`, "answered": (v, on, e) => `You said ${e.details.answer} to ${on[0]}.`, "stayed silent": () => "You said nothing, and it was quiet everywhere." };

const toYou = text => text.replace("study the planet", "study you").replace("the planet's heat", "your heat").replace("cool the planet", "cool you").replace("when the ground shook", "when you shook");
export const FAILED = /^(was too tired|had lost too much silver)/; // you tried to do something, and nothing happened
const cap = text => text[0].toUpperCase() + text.slice(1);

export class Atlas {
  constructor(map, { alive, news, letters, trips, ways, deaths, sides, lives }) {
    Object.assign(this, { map, alive, news, letters, trips, ways, deaths, sides });
    let low = 100; this.lives = lives.map(([left, drilling]) => ({ left, low: low = Math.min(low, left), drilling }));
    this.byId = {}; // looks like a log to letterLine
    this.years = new Map();
    for (const e of news) { this.byId[e.id] = e; if (!this.years.has(e.year)) this.years.set(e.year, []); this.years.get(e.year).push(e); }
  }
  towns(n) { return this.map.valleys[n].towns.filter(Boolean); }
  valleyOf(town) { return this.map.valleys.findIndex(v => v.towns.includes(town)); }
  aliveIn(n, year) { return this.towns(n).reduce((sum, town) => sum + this.alive[town][year], 0); }
  anyone(year) { return this.map.valleys.reduce((sum, _, n) => sum + this.aliveIn(n, year), 0); }
  // How much of you is left, the least there has ever been, and how many people are drilling in each village.
  life(year) { return this.lives[year] ?? WHOLE; }
  settled(town, year) { return this.alive[town].findIndex(n => n > 0) >= 0 && this.alive[town].findIndex(n => n > 0) <= year; }
  distance(a, b) { return this.map.distance[this.towns(a)[0]][this.towns(b)[0]]; }

  latest(town, year, key) { return this.news.findLast(e => e.place === town && e.year <= year && e.details[key] !== undefined)?.details[key]; }
  // What age a village is in, and what you can see of that from far away.
  built(town, year) {
    const last = this.news.findLast(e => e.place === town && e.year <= year && e.details.before), measured = this.news.findLast(e => e.place === town && e.year <= year && e.details.wrong !== undefined);
    return { age: last?.details.age ?? "Stone", heat: this.latest(town, year, "heat") ?? 0, wrong: last && measured && measured.id > last.id ? measured.details.wrong : null,
      market: this.latest(town, year, "market") ?? false, fort: this.latest(town, year, "fort") ?? false, masons: this.news.some(e => e.place === town && e.year <= year && ["Renaissance", "Steampunk"].includes(e.details.age)), scar: this.latest(town, year, "scar") ?? 0, grove: this.latest(town, year, "grove") ?? false, numb: this.latest(town, year, "numb") ?? false, sides: this.sides[town][year], holy: this.latest(town, year, "holy") ?? null, faith: this.latest(town, year, "faith") ?? null, asks: (this.years.get(year) || []).some(e => e.place === town && e.details.asks) };
  }

  // Everything globe.js needs to draw one year.
  scene(year) {
    const towns = Object.fromEntries(Object.keys(this.alive).map(town => [town, { alive: this.alive[town][year], settled: this.settled(town, year), begging: this.latest(town, year, "begging") || false, ...this.built(town, year) }]));
    // a letter is on its way from the year after it's sent until the year it gets there
    const letters = this.letters.filter(l => l.sent < year && (l.lost ?? l.arrives) >= year).map(l => ({ from: l.from, to: l.to, gone: year - l.sent, takes: l.arrives - l.sent, lost: l.lost === year }));
    // the same for everyone who's walking or sailing. An army that turned around stops being on its way there
    const trips = this.trips.filter(t => t.sent < year && (t.until ?? t.arrives) >= year).map(t => ({ ...t, gone: year - t.sent, takes: t.arrives - t.sent, says: this.tripLine(t) }));
    const pairs = new Map();
    for (const e of this.news) if (e.details.knows && e.year <= year) { const pair = [this.valleyOf(e.place), this.valleyOf(e.details.knows)].sort(); pairs.set(String(pair), pair); }
    const acts = this.actsIn(year).filter(e => !FAILED.test(e.what)).map(e => ({ what: e.what, valley: e.details.valley ? this.map.valleys.findIndex(v => v.name === e.details.valley) : null }));
    const fogs = this.map.valleys.map((v, n) => n).filter(n => this.news.findLast(e => e.who === "the fog" && e.year <= year && e.details.valley === this.map.valleys[n].name)?.details.fog);
    const currents = [...new Set((this.years.get(year) || []).filter(e => e.details.current).map(e => this.valleyOf(e.place)))];
    // for each valley, how many of the people who know you're there are Listeners, from 0 to 1. A village you've gone numb under doesn't count
    const awake = this.map.valleys.map((v, n) => { const found = this.towns(n).filter(town => !towns[town].numb && this.sides[town][year]).map(town => this.sides[town][year]), l = found.reduce((sum, [one]) => sum + one, 0), all = found.reduce((sum, [one, two]) => sum + one + two, 0); return all ? l / all : null; });
    return { life: this.life(year), nerves: { currents, awake }, fogs, towns, letters, trips, clashes: this.clashes(year), friends: [...pairs.values()], acts, ...this.waysIn(year, pairs) };
  }
  // Where an airship caught an army on the way, and how far the army had come.
  clashes(year) {
    return (this.years.get(year) || []).filter(e => e.details.caught).map(e => { const trip = this.trips.find(t => t.event === e.caused_by); return { from: trip.from, to: trip.to, by: e.place, won: e.details.winner === e.place, at: (year - trip.sent) / (trip.arrives - trip.sent) }; });
  }
  // Every road, sea lane and airship route in one year, as pairs of valleys.
  waysIn(year, pairs) {
    const roads = [], lanes = new Set(), routes = new Map(), all = this.ways.filter(w => w.began <= year && (w.closed === null || w.closed > year));
    for (const w of all) {
      const a = this.valleyOf(w.from), b = w.to ? this.valleyOf(w.to) : null;
      if (w.kind === "road") roads.push({ ...w, a, b, done: w.opened !== null && w.opened <= year ? 1 : (year - w.began) / w.takes, broken: this.brokenEnds(w, year).map(n => n === a ? 0 : 1) });
      if (w.kind === "airship") routes.set([a, b].sort().join(), [a, b]);
      if (w.kind === "ship") for (const lane of this.map.sea) if (lane.includes(a) && pairs.has(String(lane))) lanes.add(lane);
    }
    return { roads, lanes: [...lanes], routes: [...routes.values()] };
  }
  brokenEnds(way, year) { return way.breaks.filter(([, broke, mended]) => broke <= year && (mended === null || mended > year)).map(([name]) => this.map.valleys.findIndex(v => v.name === name)); }
  // What one village has: the roads that start there or got there, its ships, and where its airships go.
  waysOf(town, year) {
    const mine = this.ways.filter(w => w.began <= year && (w.closed === null || w.closed > year)), here = this.valleyOf(town);
    const roads = mine.filter(w => w.kind === "road" && (w.from === town || w.to === town && w.opened !== null && w.opened <= year));
    return { roads: roads.map(w => ({ to: w.from === town ? w.to : w.from, open: w.opened !== null && w.opened <= year, broken: this.brokenEnds(w, year).includes(here) })),
      ships: mine.some(w => w.kind === "ship" && w.from === town), routes: mine.filter(w => w.kind === "airship" && w.from === town).map(w => w.to) };
  }
  // Everyone from somewhere else who can be seen from one valley this year, and its own people as they leave.
  visitors(n, year) {
    return visitors(this.trips, year, this.map.valleys[n].towns).map(v => {
      const came = v.what !== "arriving" ? null : this.news.find(e => e.caused_by === v.event && e.year === year && (e.details.sender || e.details.returned !== undefined));
      const shut = came && this.news.some(e => e.caused_by === came.id && /^shut its gates/.test(e.what));
      return { ...v, id: came?.id, fight: came?.details.surprised !== undefined && !shut, surprised: came?.details.surprised, says: !came ? this.tripLine(v) : came.details.sender ? letterLine(came, this.byId) : `${came.who} ${came.what}.` };
    });
  }
  // Who that is, when you tap someone on the way.
  tripLine(t) {
    const [there, when] = [t.to, `They'll get there in year ${t.arrives}.`];
    if (t.kind === "messenger") return `Someone from ${t.from} is ${t.riders ? "riding" : "running"} after its army, to tell it about the peace. ${t.ends < 1 ? `They could meet in year ${t.arrives}, if they take the same path.` : "They're too late to catch it."}`;
    if (t.kind === "army") return t.home ? `${t.count > 1 ? `${t.count} people are` : "Someone is"} ${flies(t) ? "flying" : t.riders ? "riding" : "walking"} home ${t.begins < 1 && t.ends === 0 ? `to ${t.from}. They turned back before they reached ${t.to}` : `from the war in ${t.from}`}. They'll be there in year ${t.arrives}.` : `${flies(t) ? `An airship from ${t.from} is on its way to ${there}, with an army of ${t.count}` : `An army of ${t.count} from ${t.from} is ${t.riders ? "riding" : "on its way"} to ${there}`}. ${when}`;
    const by = { road: " by road", ship: " by ship", airship: " by airship" }[t.by] ?? "";
    if (t.kind === "builders") return `People from ${t.from} are building a road to ${there}. ${when}`;
    if (t.kind === "traders") return t.home ? `Traders are on their way home to ${there}${by}, with ${t.goods} from ${t.from}. ${when}` : `Traders from ${t.from} are taking ${t.goods} to ${there}${by}. ${when}`;
    if (t.suitor) return `${short(t.suitor)} is on the way from ${t.from} to be married in ${there}. ${when}`;
    return `${t.count} people left ${t.from} to find food in ${there}. ${when}`;
  }
  // The army that got there after its own village had already made peace. Nobody down there knows that. You do.
  tooLate(e) {
    const peace = e.details.surprised && this.news.findLast(x => x.place === e.details.sender && x.details.no_foe === e.place && x.year >= e.details.sent && x.year < e.year);
    return peace ? `${e.details.sender} made peace in year ${peace.year}, but its army never heard.` : "";
  }
  caughtLine(e) { const { caught, winner } = e.details; return winner === caught ? `${e.who}'s airship found the army from ${caught} on its way, and they shot it down.` : `${e.who}'s airship caught the army from ${caught} before it got there.`; }
  // What you did in a year. It can be several things, but only one in each valley.
  actsIn(year) { return (this.years.get(year) || []).filter(e => e.who === "the planet"); }
  told(acts) {
    const wide = /^(shook the ground|sent rain|sent a fog|melted the river)$/, lines = [];
    for (const e of acts) {
      if (FAILED.test(e.what)) lines.push(`You ${e.what.replace(/^was/, "were")}.`);
      else if (!wide.test(e.what)) lines.push(DID[e.what](e.details.valley, e.details.targets || [], e));
      else if (acts.find(other => other.what === e.what) === e) lines.push(DID[e.what](NAMES.format(acts.filter(other => other.what === e.what).map(other => other.details.valley)))); // "You sent rain to Tansy Vale and Candle Pass."
    }
    return lines;
  }
  // What you did in the other valleys this year, for when you're down in one of them.
  elsewhere(n, year) {
    const lines = this.told(this.actsIn(year).filter(e => e.details.valley && e.details.valley !== this.map.valleys[n].name));
    const late = (this.years.get(year) || []).filter(e => this.valleyOf(e.place) === n).map(e => this.tooLate(e)).filter(Boolean);
    return [...late, ...(lines.length ? [`Somewhere else on you: ${lines.join(" ")}`] : [])].join(" ");
  }

  caption(year) {
    const all = this.years.get(year) || [], has = test => all.filter(e => test.test(e.what)), lines = [];
    if (year === 0) return `${this.map.valleys.length} valleys, a long way apart. None of them knows about the others.`;
    const acts = this.actsIn(year), act = acts[0];
    lines.push(...this.told(acts));
    if (acts.length === 1) {
      const told = this.letters.filter(l => l.sent === year && !l.lost && this.byId[all.find(e => e.place === l.from && e.caused_by === act.id && e.details.words)?.id]).sort((a, b) => a.arrives - b.arrives);
      if (told.length) lines.push(`The news will reach ${told[0].to} in year ${told[0].arrives}.`);
    }
    for (const town of Object.keys(this.alive)) if (this.alive[town][year] === 0 && this.alive[town][year - 1] > 0) lines.push(`The last light in ${town} went out.`);
    for (const e of all) if (e.who === "the silver") lines.push(silverLine(e, this.life(year).drilling));
    for (const e of has(/^was attacked by the army/)) lines.push(`${letterLine(e, this.byId)}${this.tooLate(e) ? ` ${this.tooLate(e)}` : ""}`);
    for (const e of all) if (e.details.current) lines.push(`${e.who} ran a current through your silver, and every vein in you lit up. They're waiting to see what you do.`);
    for (const e of all) if (e.details.awake || e.details.current === false) lines.push(`${e.who} ${told(e.what)}.`);
    for (const e of all) if (e.details.hidden) lines.push(`${e.who} ${e.what}.`);
    for (const e of all) if (e.details.carried) lines.push(`Travelers from ${e.details.carried} brought the sickness to ${e.place}.`);
    for (const e of has(/^couldn't agree about/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of all) if (e.details.prophet) lines.push(`${short(e.who)} had a dream, and people in ${e.place} believe it.`);
    for (const e of all) if (e.details.caught) lines.push(this.caughtLine(e));
    for (const e of has(/^sent an army of/)) lines.push(`${e.who} ${e.what}. ${this.trips.find(t => t.event === e.id).arrives - year} ${e.details.arms === "Steampunk" ? "years to fly" : e.details.riders ? "years to ride" : "years to walk"}.`.replace(" 1 years", " A year"));
    for (const e of has(/^(heard about the peace|never found the army|stopped waiting for|had no way to call its airship|had nobody who could catch|couldn't fly out)/)) lines.push(`${cap(e.who)} ${e.what}.`);
    for (const e of has(/^made peace with/)) if (e.details.no_foe) lines.push(`${e.who} ${e.what}.${all.some(x => x.details.called && x.place === e.place) ? ` They sent someone after their army, but it's ${year - this.trips.find(t => t.event === all.find(x => x.details.called && x.place === e.place).details.called).sent} years ahead.`.replace(" 1 years", " a year") : ""}`);
    for (const e of has(/ of its people leave for /)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^was founded by/)) lines.push(`People left ${e.what.replace(/^.* from /, "")} and started ${e.who}.`);
    for (const e of has(/^was settled again by/)) lines.push(`There are lamps in ${e.who} again.`);
    for (const valley of new Set(all.filter(e => e.details.road_broke).map(e => this.map.valleys[this.valleyOf(e.place)].name))) lines.push(`The roads into ${valley} broke. News will be slow again.`);
    for (const e of all) if (e.details.road_from && !e.details.unread && !all.some(x => x.details.road_broke && this.valleyOf(x.place) === this.valleyOf(e.place))) lines.push(`The road from ${e.details.sender} reached ${e.who}. News will go twice as fast between them now.`);
    const first = this.news.find(e => e.details.knows); // the first time any two valleys found each other
    for (const e of all) if (e.details.sender && e.details.surprised === undefined && !e.details.goods && !e.details.road_from && !/traders/.test(e.what)) { const line = letterLine(e, this.byId) + (e === first ? " Until now, nobody knew there was anyone else on you." : ""); if (!lines.includes(line)) lines.push(line); }
    for (const e of has(/^went to war with/)) lines.push(`${e.who} ${e.what}.`);
    const over = has(/^laid down its weapons/)[0]; if (over) lines.push(`${over.who} ${over.what}.`);
    const lost = this.letters.find(l => l.lost === year); if (lost) lines.push(`A letter from ${lost.from} to ${lost.to} got lost in the hills. Neither of them will ever know.`);
    for (const e of has(/^measured the planet, and got it right/)) lines.push(`${e.who} measured how far around you are, and got it right.`);
    for (const e of all) if (e.details.lasted >= 40 && /^gave up on/.test(e.what)) lines.push(`After ${e.details.lasted} years, ${e.who} ${e.what}.`);
    for (const e of all) if (e.details.faith) lines.push(`${e.who} ${e.what}. ${e.details.was ? "It's still you" : "They mean you"}.`);
    for (const e of has(/^(learned to make|began to study|drilled into|burst its boilers|lost its engines|shut down its engines|lost its sulfur)/)) lines.push(`${e.who} ${toYou(e.what)}.`);
    for (const e of all) if (e.details.question) lines.push(`${e.who} asked you, ${e.what.slice(18)}`);
    for (const e of all) if (e.details.leans || e.details.sided && !e.details.leaving) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^decided that the .* was (a promise|a warning|nothing)/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^measured the planet, and was/)) lines.push(`${e.who} tried to measure how far around you are. They were off by ${e.details.wrong} valley${e.details.wrong > 1 ? "s" : ""}.`);
    for (const e of has(/^argued about whether/)) lines.push(`They're arguing about your fever in ${e.who}.`);
    for (const e of has(/^became a market town/)) lines.push(`${e.who} ${e.what}. Traders come there from all over.`);
    for (const e of has(/^built ships/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of all) if (e.details.road_mended) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^(began a road|opened an airship route|couldn't fly its)/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^had its fort knocked down by|^lost its fort/)) lines.push(`${e.who} ${toYou(e.what)}.`);
    for (const e of has(/^(built a fort|learned to ride|ate its horses)/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^sent traders to/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^had traders come from/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^sent someone to see/)) lines.push(`Someone left ${e.who} to see what's past the hills.`);
    if (lines.length) { // two at most, or one if it's long, but always everything you did
      const most = Math.max(2, acts.length), long = acts.length < 2 && lines[0].length > 90;
      const told = lines.slice(0, long ? 1 : most);
      if (told.length > 1) told[0] = told[0].replace("You said nothing, and it was quiet everywhere.", "You said nothing."); // it wasn't quiet
      return told.join(" ");
    }
    const next = this.letters.filter(l => l.sent < year && !l.lost && l.arrives > year).sort((a, b) => a.arrives - b.arrives)[0];
    if (next && year % 2) { const left = next.arrives - year; return `There's a letter on its way from ${next.from} to ${next.to}. ${left === 1 ? "It'll be there next year." : `It has ${left} years to go.`}`; }
    const n = this.anyone(year), towns = Object.keys(this.alive).filter(town => this.alive[town][year]);
    return n ? `${n} people live on you, in ${towns.length} village${towns.length > 1 ? "s" : ""}.` : "Nobody lives on you now.";
  }
  // One line about a valley, for the list of them.
  about(n, year) {
    const here = this.towns(n).filter(town => this.settled(town, year)), lit = here.filter(town => this.alive[town][year]);
    return `${NAMES.format(here)}. ${lit.length ? `${this.aliveIn(n, year)} people` : "Nobody lives there now"}.`;
  }
}
