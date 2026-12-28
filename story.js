// Turns the event log into words: captions, diaries, what people say, and what really happened.
// No drawing and no Python here. Everything it says about the past comes from an event in the log.
//
// One thing is worked out here and not in the log: for falls, famines and raids, the log doesn't
// record what each villager was told afterward. told() decides that from their age, house, village
// and belief. Customs are different: the log holds each person's own reason, so told() uses it.

import { silverLine } from "./drained.js";

export const ROUTINE = ["gathered food", "ate", "lost food to rot"];
// "buried Isolde and Joss and Kester and Lorna and Edric" is a mouthful, so long lists get cut short
// "Nell of year 41" is just "Nell", unless the same sentence has another Nell in it.
const namesakes = (name, first, text) => (text.match(new RegExp(`\\b${first}\\b(?: of year \\d+)?`, "g")) || []).some(other => other !== name);
const trim = text => text.replace("lost food due to earthquake", "lost food when the ground shook").replace(/([A-Z]\w*) of year \d+/g, (name, first, at, all) => namesakes(name, first, all) ? name : first).replace(/[A-Z]\w*(?: of year \d+)?(?: and [A-Z]\w*(?: of year \d+)?){3,}/g, m => some(m.split(" and "), 3));
const tidy = reason => { const t = cap(trim(reason)); return /[.!?]$/.test(t) ? t : `${t}.`; };
// The villages of the valley you're looking at, in the order paint.js uses: the west bank, the east bank and
// the plains. null where there isn't one. Call lookAt() before using a History of another valley.
export let TOWNS = [], VALLEY = "";
let FOE = /$^/;
export function lookAt(valley) {
  TOWNS = valley.towns; VALLEY = valley.name;
  FOE = new RegExp(`^(?:went to war with|took up arms against|took .*'s? side against|fought|mixed up why it was fighting|forgot why it was fighting|laid down its weapons against|feared the planet more than|asked the planet to strike) (${TOWNS.filter(Boolean).join("|")})`);
}
const ORES = ["tin", "copper", null]; // what each village digs out of you for bronze
// The strange things you can leave. The first word is what whispers.py calls it, then its short name, and then what they found.
export const SIGNS = { stone: ["the warm stone", "a stone that's always warm"], flowers: ["the ring of flowers", "a ring of flowers that never dies"], spring: ["the humming spring", "a spring that hums at night"], tree: ["the silver tree", "a tree with silver leaves"] };
const DREAMT = { planet: "something breathing under the floor", neighbors: "the people next door, asleep", hills: "lamps, somewhere past the hills" };
const across = (a, b) => (a === 1) !== (b === 1); // only Cutter's Rest is on the far bank
const list = new Intl.ListFormat("en");
const pick = (options, seed) => options[Math.abs(Math.floor(Math.sin(seed * 91.7) * 9973)) % options.length];
const cap = text => text[0].toUpperCase() + text.slice(1);
export const short = name => name.replace(/ of year \d+$/, "");
const shorts = names => names.map(name => names.some(other => other !== name && short(other) === short(name)) ? name : short(name)); // two people with the same name keep their years
const some = (names, most = 4) => names.length > most ? `${shorts(names.slice(0, most - 1)).join(", ")} and ${names.length - most + 1} others` : list.format(shorts(names));
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const count = n => NUMBERS[n] ?? String(n);
const people = n => n === 1 ? "person" : "people";
const theirs = (a, b) => [a, b].map(name => TOWNS.indexOf(name)).sort(); // two villages, in the order paint.js wants
const died = n => `${count(n)} ${people(n)} died`;

const WAR_STARTS = /^(went to war with|took up arms against|took .*'s? side against) /;
// The other village in a war event, or undefined if the event isn't about a war.
const foeIn = e => TOWNS.includes(e.who) ? e.what.match(FOE)?.[1] : undefined;
const ours_ = (e, home) => e.who === TOWNS[home.town];
const fieldOf = battle => /plains$/.test(battle.what) ? "on the plains" : "at the river";

// What a letter says, told to the planet. A letter only has the sender's own words in it.
export function retell(sender, words) {
  const act = words.match(/^the planet (.*) in (.*)$/);
  if (act) return { "shook the ground": `you shook ${act[2]}`, "sent rain": `you sent rain to ${act[2]}`, "sent a storm": `you sent a storm to ${act[2]}`, "sent a fog": `you sent fog to ${act[2]}`, "sent a dream": `you sent a dream to ${act[2]}`, "grew a forest": `you grew a forest in ${act[2]}`, "sent a sickness": `you sent a sickness to ${act[2]}`, "lifted the stone": `you lifted a stone in ${act[2]}`, "offered silver": `you gave silver to ${act[2]}`, "went numb": `you went numb under ${act[2]}`, "answered": `you answered ${act[2]}` }[act[1]] || `you ${act[1]} in ${act[2]}`;
  return toYou(words.replace(/^it /, `${sender} `).replace("begged the planet", "begged you"));
}
// What they learn about the planet, they learn about you.
export const toYou = text => text.replace("the planet is alive, and that it's kind", "you're alive, and that you're kind").replace("the planet is alive, and that it can be hurt", "you're alive, and that you can be hurt").replace("the planet, all by itself", "you, all by yourself").replace("the planet hadn't", "you hadn't").replace("the planet must love", "you must love").replace("study the planet", "study you").replace("about the planet", "about you").replace("measured the planet", "measured you").replace("the planet's heat", "your heat").replace("what the planet is", "what you are").replace("the planet is only a rock", "you're only a rock").replace("cool the planet", "cool you").replace("believed it, because asking had worked", "believed it when asking worked").replace("the planet's forest", "your forest").replace("the planet loves", "you love").replace("the planet is ", "you're ").replace("the planet was ", "you were ").replace("the planet had ", "you had ").replace("the planet wants ", "you want ").replace("the planet", "you");
const yearsAgo = n => n === 1 ? "a year ago" : `${n} years ago`;
// A letter or a traveler getting there, in one line. e is the event in the village that got it.
export function letterLine(e, log) {
  const d = e.details, sent = log[e.caused_by], late = e.year - d.sent;
  if (d.unread && !/^(had a traveler|got a letter)/.test(e.what)) return `${e.who} ${trim(e.what)}.`;
  if (d.unread) return `${sent.details.to_village ? "A traveler" : "A letter"} from ${d.sender} reached ${e.who}, but nobody lives there now. ${d.sender} doesn't know.`;
  if (d.surprised !== undefined) return `The army from ${d.sender} ${d.charge ? "rode into" : "reached"} ${e.who} after ${late === 1 ? "a year" : `${late} years`}, and attacked${d.surprised ? `. ${e.who} thought there was peace${d.behind_fort ? ", but somebody was awake in the fort" : ""}` : d.behind_fort ? `. ${e.who} was waiting in its fort` : ""}. ${d.winner} won.`;
  if (!/^(got word|gave a bed)/.test(e.what)) return `${e.who} ${trim(e.what)}.`; // traders, a family, or an army that turned around
  if (sent.details.to_village) return `Someone from ${d.sender} ${{ ship: "sailed", airship: "flew" }[sent.details.by] ?? "walked"} for ${late === 1 ? "a year" : `${late} years`}, and found ${e.who}.`;
  if (sent.details.answers) return `Word came back to ${e.who}: there are people in ${d.sender}. It took ${late === 1 ? "a year" : `${late} years`} to get there.`;
  return `A letter reached ${e.who}: ${retell(d.sender, d.words)}, ${yearsAgo(late)}.`;
}

export class History {
  // events is one valley's part of the log, and whatever elsewhere caused any of it.
  constructor(events, deaths, stateAt) {
    this.drilling = () => ({}); // how many people are drilling in each village, for one year. world.js fills this in
    this.log = []; // every one of them, by id. It has gaps, so only look things up in it
    for (const e of events) this.log[e.id] = e;
    const log = this.here = events.filter(e => TOWNS.includes(e.place) || (e.place === "Orrow" && [undefined, VALLEY].includes(e.details.valley)));
    this.DEATHS = deaths;
    this.stateAt = stateAt; // year -> { people, villages }, straight from rebuild
    this.years = new Map();
    this.people = new Map();
    this.houses = new Map();
    this.empties = []; // each time a village emptied: the last death, and the year someone lived there again
    const next = TOWNS.map(() => 0), left = TOWNS.map(() => 0);
    const arrive = (town, year) => { const empty = this.empties.find(s => s.town === town && s.until === null); if (empty) empty.until = year; left[town]++; };
    const leave = (town, e) => { if (--left[town] === 0) this.empties.push({ town, last: e, year: e.year, until: null }); };
    const addHouse = (n, place, year) => {
      const town = TOWNS.indexOf(place);
      if (!this.houses.has(n)) this.houses.set(n, { n, town, slot: ++next[town], built: year, fell: null });
    };
    for (const e of log) {
      if (!this.years.has(e.year)) this.years.set(e.year, []);
      this.years.get(e.year).push(e);
      if (e.what === "settled" || e.what === "was born") {
        addHouse(e.details.house, e.place, e.year);
        arrive(TOWNS.indexOf(e.place), e.year);
        this.people.set(e.who, { name: e.who, from: e.year, away: e.details.away, born: e.year - e.details.age, town: TOWNS.indexOf(e.place), house: e.details.house, kind: e.details.kind, seed: this.people.size + 1, died: null, settled: e.what === "settled", homes: [{ id: e.id, town: TOWNS.indexOf(e.place), house: e.details.house }] });
      }
      if (/^moved to /.test(e.what) && e.details.house && this.people.has(e.who)) { // to another house, or another village
        const person = this.people.get(e.who), town = TOWNS.indexOf(e.place), house = e.details.house;
        addHouse(house, e.place, e.year);
        if (town !== person.town) { arrive(town, e.year); leave(person.town, e); }
        Object.assign(person, { town, house }); // town and house are the newest ones; homeAt has the rest
        person.homes.push({ id: e.id, town, house });
      }
      if (/^set out for /.test(e.what)) leave(this.people.get(e.who).town, e);
      if (/^came home from /.test(e.what)) {
        const person = this.people.get(e.who);
        addHouse(e.details.house, e.place, e.year); arrive(person.town, e.year);
        person.house = e.details.house; person.homes.push({ id: e.id, town: person.town, house: e.details.house });
      }
      if (e.what === "was built") addHouse(Number(e.who.slice(6)), e.place, e.year);
      if (e.what === "fell") this.houses.get(Number(e.who.slice(6))).fell = e;
      if (deaths.includes(e.what)) {
        const person = this.people.get(e.who);
        person.died = e;
        leave(person.town, e);
      }
    }
    this.last = log.length ? log[log.length - 1].year : 0;
    this.ridges = log.filter(e => e.what === "raised a mountain").map(e => ({ year: e.year, pair: e.details.targets.map(name => TOWNS.indexOf(name)) })); // the first one lost its rain
    this.wars = this.findWars();
    this.stories = this.findStories();
  }

  // Where someone lived just after an event, or at the end of a year.
  homeAt(name, id) { return this.people.get(name).homes.findLast(h => h.id <= id) || this.people.get(name).homes[0]; }
  homeIn(name, year) { return this.homeAt(name, this.inYear(year).at(-1)?.id ?? 0); }
  // Who was there last in a village that's empty this year, and when. Null if someone lives there.
  emptied(town, year) { return this.empties.find(s => s.town === town && s.year <= year && (s.until === null || s.until > year)) || null; }
  inYear(year) { return this.years.get(year) || []; }
  because(event) { const chain = []; for (let id = event.caused_by; id !== null; id = this.log[id].caused_by) chain.push(this.log[id]); return chain; }
  effects(id) { return this.here.filter(e => e.caused_by === id); }

  // What brought a house down: "shake" or "storm".
  broughtBy(fall) { return this.log[fall.caused_by]?.what === "sent a storm" ? "storm" : "shake"; }

  // Everyone in this valley who died of a sickness that goes back to one event.
  fromSickness(id) { return this.here.filter(e => e.what === "died of the sickness" && this.because(e).some(x => x.id === id)).map(e => e.who); }
  // How old the forest is that you grew around a village, and null if you never did.
  groveIn(town, year) { const e = this.here.findLast(e => e.place === town && e.year <= year && e.details.grove); return e ? year - e.year : null; }
  signIn(town, year) { const e = this.here.findLast(e => e.place === town && e.year <= year && e.details.sign); return e ? { kind: e.details.sign, year: e.year } : null; }
  // How many years the fog has been in the valley, or null if there isn't any.
  fogIn(year) { const e = this.here.findLast(e => e.who === "the fog" && e.year <= year); return e?.details.fog ? year - e.year : null; }

  // One event in plain words, told to the planet. "you" is always the planet.
  phrase(e) {
    if (e.who === "the planet" && e.details.valley && e.details.valley !== VALLEY) return retell("", `the planet ${e.what} in ${e.details.valley}`);
    if (e.details.sender && e.details.words) return `a letter from ${e.details.sender} reached ${e.who}`;
    if (e.details.words) return `${e.who} sent word that ${retell(e.who, e.details.words)}`;
    if (e.who === "the planet") return { "sent rain": "you sent rain", "shook the ground": "you shook", "stayed silent": "you stayed silent", "lifted the stone": "you lifted the stone", "sent a fog": "you sent fog" }[e.what] || `you ${e.what.replace(/^was /, "were ")}`;
    if (e.who === "the silver") return `your silver ${e.what}`;
    if (e.who === "the river") return `the river ${e.what}`;
    if (e.who === "the weather") return `the harvest in ${e.place} ${e.what}`;
    if (e.what === "lost food due to earthquake") return `the shaking cost ${short(e.who)} food`;
    if (e.what === "begged the planet for food") return `${e.who} begged you for food`;
    const none = e.what.match(/^had no food for (\d+)/);
    if (none) return `${count(+none[1]).toLowerCase()} ${people(+none[1])} in ${e.who} had nothing to eat`;
    return toYou(trim(`${e.who} ${e.what}`));
  }

  // The things that left a mark on the world, each with its real cause.
  findStories() {
    const found = [], { here: log, DEATHS } = this;
    for (const e of log) {
      const town = TOWNS.indexOf(e.place);
      if (e.what === "fell") {
        const dead = this.effects(e.id).filter(x => DEATHS.includes(x.what)).map(x => x.who), n = Number(e.who.slice(6));
        found.push({ id: `fall${e.id}`, kind: "fall", event: e, year: e.year, town, storm: this.broughtBy(e) === "storm", at: { house: n }, who: dead, house: n, weight: 6 + dead.length, mark: null,
          title: `Where ${e.who} stood`, truth: `Year ${e.year}. ${this.broughtBy(e) === "storm" ? "You sent a storm" : "You shook"}, and ${e.who} came down${dead.length ? ` on ${some(dead, 5)}` : ". Everyone who lived there was outside"}.` });
      }
      if (/^raided /.test(e.what)) {
        const victim = e.what.slice(7), to = TOWNS.indexOf(victim), dead = this.effects(e.id).filter(x => DEATHS.includes(x.what)), chain = this.because(e);
        const ours = dead.filter(x => x.place === e.who).length, theirs = dead.length - ours;
        found.push({ id: `raid${e.id}`, kind: "raid", paints: { kind: "raid", variant: "left" }, event: e, year: e.year, town: to, from: town, at: { edge: to, n: found.length }, who: dead.map(x => x.who), weight: 9 + dead.length, mark: "burnt",
          title: "Burnt ground", truth: `Year ${e.year}. ${e.who} raided ${victim}${chain[0] ? `, because ${this.phrase(chain[0])}` : ""}. ${died(ours)} from ${e.who} and ${count(theirs).toLowerCase()} from ${victim}.` });
      }
      if (/^traded with /.test(e.what) && !found.some(s => s.kind === "gift" && s.trade)) {
        const gifts = this.effects(e.id).filter(x => /^sent food/.test(x.what));
        found.push({ id: `trade${e.id}`, kind: "gift", trade: true, event: e, year: e.year, town, at: { bank: town }, who: gifts.map(x => x.who), weight: 7, mark: "post",
          title: "A post by the river", truth: `Year ${e.year}. ${e.what.slice(12)} was starving and asked for help. ${e.who} had the food, and sent it${across(TOWNS.indexOf(e.place), TOWNS.indexOf(e.what.slice(12))) ? " across the river" : " over"}.` });
      }
    }
    for (const e of log) if (e.who === "the silver mine" && e.what === "fell in") {
      const dead = this.effects(e.id).filter(x => DEATHS.includes(x.what)).map(x => x.who), cause = this.log[e.caused_by];
      found.push({ id: `mine${e.id}`, kind: "mine", event: e, year: e.year, town: TOWNS.indexOf(e.place), at: { mine: TOWNS.indexOf(e.place) }, who: dead, weight: 14 + dead.length, mark: null,
        title: "Where the mine fell in", truth: `Year ${e.year}. ${e.place}'s silver mine fell in${dead.length ? ` on ${some(dead, 5)}` : ", and nobody was inside"}${cause ? `, because ${this.phrase(cause)}` : ""}.` });
    }
    // hungry years, one story for each village and year
    const famine = new Map();
    for (const e of log) if (e.what === "starved") { const key = `${e.place}|${e.year}`; if (!famine.has(key)) famine.set(key, []); famine.get(key).push(e); }
    for (const deaths of famine.values()) {
      const why = e => this.log[e.caused_by], shut = deaths.find(e => /^refused/.test(why(e).what)), gave = deaths.find(e => /^(fed|sent food)/.test(why(e).what)), robbed = deaths.find(e => /raiders|^stole/.test(why(e).what));
      const e = shut || gave || robbed || deaths[0], cause = why(e), rest = deaths.length - 1, year = e.year, name = short(e.who), others = rest ? ` ${count(rest)} more starved that year.` : "";
      const mourners = this.inYear(year).filter(x => /^felt forgotten/.test(x.what) && x.place === e.place).length;
      const story = { event: e, year, town: TOWNS.indexOf(e.place), at: { door: this.homeAt(e.who, e.id).house }, who: deaths.map(x => x.who), victim: e.who, weight: 3 + deaths.length + (mourners ? 2 : 0), mark: "bowl", mourners, id: `hunger${e.id}`, title: "An empty bowl on a doorstep" };
      if (shut) found.push({ ...story, kind: "door", keeper: cause.who, weight: story.weight + 2, truth: `Year ${cause.year}. ${shorts([cause.who, e.who]).join(" had enough food, and refused to share it with ")}. ${shorts([e.who, cause.who])[0]} starved${cause.year === year ? "" : ` in year ${year}`}.${others}` });
      else if (gave) found.push({ ...story, kind: "gift", alone: true, truth: `Year ${cause.year === year ? year : `${cause.year}`}. ${shorts([cause.who, cause.details.to]).join(" gave food away to ")}, and starved${cause.year === year ? " that same year" : ` in year ${year}`}.${others}` });
      else found.push({ ...story, kind: "hunger", truth: `Year ${year}. ${name} starved, because ${this.phrase(cause)}${this.log[cause.caused_by] ? `, because ${this.phrase(this.log[cause.caused_by])}` : ""}.${others}` });
    }
    for (const e of log) if (e.what === "sent rain") for (const town of TOWNS.keys()) {
      const touched = this.effects(e.id).filter(x => x.place === TOWNS[town] && /kind$/.test(x.what)).map(x => x.who);
      if (touched.length) found.push({ id: `rain${e.id}-${town}`, kind: "rain", event: e, year: e.year, town, at: { field: town }, who: touched, weight: 3 + touched.length / 2, mark: "flowers",
        title: "Flowers by the field", truth: `Year ${e.year}. You sent rain. ${some(touched)} ${touched.length > 1 ? "were" : "was"} hungry when it came.` });
    }
    for (const e of log) {
      const town = TOWNS.indexOf(e.place), d = e.details, add = rest => found.push({ id: `whisper${e.id}`, event: e, year: e.year, town, who: [], mark: null, ...rest });
      if (d.sign) add({ kind: "sign", holy: d.sign, at: { sign: town }, weight: 14, title: cap(SIGNS[d.sign][0]), truth: `Year ${e.year}. You left it there. It doesn't mean anything. You wanted to see what they'd say.` });
      if (d.prophet) {
        const woke = this.log[this.log[e.caused_by].what.startsWith("dreamed") ? e.caused_by : e.id], angry = /is angry$/.test(e.what);
        add({ kind: "dream", variant: "planet", angry, prophet: e.who, event: woke, at: { door: this.homeAt(e.who, e.id).house }, weight: 11, title: `Where ${short(e.who)} had the dream`, truth: `Year ${e.year}. You showed ${short(e.who)} something breathing under the floor. That was all it was. ${angry ? "They were already afraid of you, so they thought it was a warning." : "They thought it meant that you love them."}` });
      }
      if (d.hidden) add({ kind: "hidden", variant: d.hidden, foe: d.sender, at: { edge: town, n: found.length }, weight: 12, title: "Where the army went past", truth: `Year ${e.year}. The army from ${d.sender} was looking for ${e.place}, and walked past it in ${d.hidden === "fog" ? "your fog" : "the forest you grew"}. They could hear people talking.` });
      if (e.who === "the planet" && e.what === "sent a sickness") {
        const first = this.effects(e.id).filter(x => x.what === "became sick"), lost = this.fromSickness(e.id);
        if (first.length) add({ kind: "sickbed", town: TOWNS.indexOf(first[0].place), at: { door: this.homeAt(first[0].who, first[0].id).house }, who: lost, weight: 9 + lost.length, title: "Where the sickness began",
          truth: `Year ${e.year}. You sent it. It started with ${some(first.map(x => x.who))}${lost.length ? `, and it killed ${lost.length > 4 ? `${lost.length} people` : some(lost)} here` : ", and nobody here died of it"}.` });
      }
    }
    // where they found out about you, and what it did to them
    for (const e of log) {
      const town = TOWNS.indexOf(e.place), d = e.details, add = rest => found.push({ id: `nerve${e.id}`, event: e, year: e.year, town, who: [], mark: null, ...rest });
      if (d.current) add({ kind: "vein", at: { works: [town, 1] }, weight: 19, title: "Where they ran a current through you", truth: `Year ${e.year}. ${e.place} drilled into a thick vein of silver, and ran a current through it. It was one of your nerves, and every other one lit up.` });
      if (d.given) add({ kind: "ore", at: { gift: town }, weight: 13, title: `The silver you gave ${e.place}`, truth: `Year ${e.year}. You pushed it up out of the ground, and it hurt. Nobody had asked you to.${this.effects(e.id).some(x => /^went looking/.test(x.what)) ? " They went looking for the rest of it." : ""}` });
      if (d.sided) add({ kind: "parting", side: d.sided, at: { edge: town, n: found.length }, weight: 14, title: `Where the ${d.sided}s left`, truth: `Year ${e.year}. ${e.place} ${e.what}. You never asked them to pick a side.` });
      if (d.heard && d.asked !== undefined) add({ kind: "call", said: d.heard, asked: this.log[d.asked].details.question, at: { green: town, n: 0 }, weight: 11, title: d.heard === "nothing" ? "Where they waited for you to answer" : "Where you answered them", truth: `Year ${this.log[d.asked].year}. They asked you, “${this.asked(d.asked)}” ${d.heard === "nothing" ? "You never said anything." : `You said ${d.heard}${d.heard === "yes" && d.asked !== undefined ? ", and everyone felt it" : ", and it got very quiet"}.`}` });
    }
    for (const war of this.wars) {
      if (!war.battles.length) continue;
      const toll = e => this.effects(e.id).filter(x => x.what === "died in battle").map(x => x.who), e = war.battles.reduce((a, b) => toll(b).length > toll(a).length ? b : a), dead = toll(e), cause = this.log[war.start.caused_by], n = war.battles.length;
      found.push({ id: `war${war.start.id}`, kind: "battle", event: e, war, year: e.year, town: TOWNS.indexOf(war.start.who), at: { war: war.pair }, who: dead, weight: 13 + dead.length, mark: "spears", title: "Where they fought",
        truth: `Year ${e.year}. ${this.fought(e)}, and ${dead.length ? died(dead.length).toLowerCase() : "nobody died"}. The war started in year ${war.start.year}${cause ? `, because ${this.phrase(cause)}` : ""}.${n > 1 ? ` They fought ${n === 2 ? "twice" : `${count(n).toLowerCase()} times`}.` : ""}` });
    }
    // the first time each village worked bronze or iron, and each time the forges went out
    for (const e of log) if (e.details.before) {
      const town = TOWNS.indexOf(e.place), metal = /bronze$/.test(e.what) && /^(learned|was given)/.test(e.what) ? "bronze" : /iron$/.test(e.what) ? "iron" : null, chain = this.because(e);
      if (!metal && !/^(ran out|put out|had nobody)/.test(e.what)) continue; // bronze or iron again isn't a new story
      found.push({ id: `age${e.id}`, kind: "forge", metal, event: e, year: e.year, town, at: { forge: town }, who: [], variant: metal ? "" : "cold", weight: metal === "iron" ? 12 : 10, mark: null,
        title: metal ? `The first ${metal} in ${e.place}` : "Where the forge went out", truth: `Year ${e.year}. ${e.place} ${e.what}${chain[0] ? `, because ${this.phrase(chain[0])}` : ""}.${metal === "bronze" && ORES[town] ? ` The ${ORES[town]} came out of you.` : metal === "iron" ? " They burned your trees to melt it." : ""}` });
    }
    // the first time each village studied you or drilled for your heat, and how it ended
    for (const e of log) {
      const town = TOWNS.indexOf(e.place), chain = this.because(e), why = chain[0] && !/^(burst|lost its)/.test(e.what) ? `, because ${this.phrase(chain[0])}` : "";
      const add = (kind, k, weight, title, more = "", rest = {}) => found.push({ id: `works${e.id}`, kind, event: e, year: e.year, town, at: { works: [town, k] }, who: [], weight, mark: null, title, truth: `Year ${e.year}. ${cap(this.phrase(e))}${why.replace(`because ${e.place} `, "because it ")}.${more}`, ...rest });
      if (e.what === "began to study the planet") add("study", 0, 12, `Where ${e.place} began to study you`);
      if (/^stopped asking what the planet is/.test(e.what)) add("study", 0, 9, "Where they stopped asking", " They thought they already knew.", { variant: "cold" });
      if (e.what === "drilled into the planet's heat") add("engine", 1, 13, `The first engine in ${e.place}`, " You could feel it all the way down.");
      if (/^burst its boilers/.test(e.what)) add("engine", 1, 14, "Where the boilers burst", " They'd drilled until the ground was too hot to hold.", { variant: "cold" });
      if (/^lost its engines/.test(e.what)) add("engine", 1, 13, "Where the engines broke", " You were the one shaking.", { variant: "cold" });
      if (/^shut down its engines/.test(e.what)) add("fever", 1, 13, `Where ${e.place} shut down its engines`, " It was for you.", { variant: "cold" });
      if (e.details.shut) add("mine", 2, 11, "Where the sulfur mine fell in", " They couldn't make gunpowder without it.", { sulfur: true });
    }
    // where they come to talk to you, and what it's like there after they stop
    for (const e of log) if (e.details.faith !== undefined) {
      const town = TOWNS.indexOf(e.place), d = e.details, chain = this.because(e), why = chain[0] ? `, because ${this.phrase(chain[0])}` : "", began = d.faith ? e : this.faithBefore(e);
      if (!began) continue;
      found.push({ id: `faith${e.id}`, kind: "rite", event: e, began, year: e.year, town, at: { works: [town, 6] }, who: [], faith: d.faith || d.was, holy: this.holyAt(e.place, e.id), variant: d.faith ? "" : "cold", weight: d.faith ? 14 : 12, mark: null,
        title: d.faith ? `Where ${e.place} talks to ${d.faith}` : `Where ${e.place} used to talk to ${d.was}`, truth: `Year ${e.year}. ${cap(this.phrase(e))}${why.replace(`because ${e.place} `, "because it ")}.${d.faith ? " They meant you." : ""}` });
    }
    for (const e of log) if (e.details.unearthed !== undefined) found.push(this.digStory(e));
    for (const e of log) if (e.details.telling === "hushed") found.push(this.nightStory(e));
    this.findCustoms(found);
    return found.sort((a, b) => a.year - b.year);
  }

  // The event that began the faith this one ended, and what had been built for it by then.
  faithBefore(e) { return this.here.findLast(x => x.id < e.id && x.place === e.place && x.details.faith !== undefined); }
  holyAt(place, id) { return this.here.findLast(x => x.id <= id && x.place === place && x.details.holy)?.details.holy; }
  // How it went, as far as anyone could know by this year: what they think worked, and what you really did.
  tally({ began, town }, year) {
    const over = this.here.find(x => x.id > began.id && x.place === TOWNS[town] && x.details.faith !== undefined)?.id ?? Infinity, all = this.here.filter(x => x.id > began.id && x.id < over && x.place === TOWNS[town] && x.year <= year);
    const asked = all.filter(x => x.details.asks).length, worked = all.filter(x => x.details.answered), n = worked.length, faith = began.details.faith;
    const yours = worked.filter(x => { const act = this.log[x.caused_by]; return act?.who === "the planet" && act.what !== "stayed silent" && !x.details.luck; }).length, times = k => ["never", "once", "twice"][k] ?? `${count(k).toLowerCase()} times`;
    if (!asked) return "";
    const they = over <= (this.inYear(year).at(-1)?.id ?? 0) ? ["They", "thought"] : ["They've", "think"], went = (did, never) => `, and they ${they[1]} it ${n ? `${did} ${times(n)}` : never}.`; // once it's over, it's in the past
    if (faith === "the Angry One") return ` ${they[0]} left out bread ${times(asked)}${went("worked", "never worked")} You didn't know the bread was there.`;
    if (faith === "the Sleeper") return ` ${they[0]} ${they[0] === "They" ? "rang" : "rung"} the bell ${times(asked)}${went("woke you", "never woke you")} You were never asleep.`;
    return ` ${they[0]} asked ${times(asked)}${went("worked", "never worked")}${!n || yours === n ? "" : yours ? ` You only did that ${times(yours)}. The rest was weather.` : " It was only ever weather."}`;
  }
  // A night that hides something: what they do, who they did it to, and what really happened.
  nightStory(e) {
    const { night, wronged } = e.details, shame = this.log[e.details.shame], town = TOWNS.indexOf(e.place), why = this.log[shame.caused_by], year = shame.year, name = short(shame.who);
    const made = {
      "Carrying Night": () => ({ at: { edge: town, n: 0 }, paints: { kind: "raid", variant: "left" }, truth: /^raided/.test(shame.what) ? `${e.place} raided ${wronged}, because ${this.phrase(why)}. They carried those sacks home that night, and the food in them wasn't theirs.` : `${name} was hungry, so ${e.place} asked ${wronged} for help. ${wronged} said no, and ${name} broke in and carried the food home.` }),
      "Open Door Night": () => ({ at: { door: this.homeAt(shame.who, shame.id).house }, paints: { kind: "door" }, truth: `${short(why.who)} had enough food, and shut the door on ${name}. ${name} starved. After that, nobody wanted to be the one with a shut door.` }),
      "Winners' Supper": () => ({ at: { green: town, n: 0 }, paints: { kind: "battle" }, truth: `${this.fought(shame)}, and ${wronged} won. ${e.place} went home and said it had won.` }),
    }[night]();
    return { id: `night${e.id}`, kind: "night", night, wronged, shame, event: e, year: e.year, shows: year, town, who: this.effects(shame.id).filter(x => this.DEATHS.includes(x.what)).map(x => x.who), weight: 17, mark: null, title: `${night} in ${e.place}`, ...made, truth: `Year ${year}. ${made.truth}` };
  }
  // How much they know about their own night by this year: "hushed", "half", "known", or null once they've stopped.
  tellingOf(story, year) {
    const after = this.here.filter(x => x.id >= story.event.id && x.year <= year && x.place === story.event.place && x.details.night === story.night), next = after.findIndex((x, i) => i && x.details.telling === "hushed");
    return after.slice(0, next < 0 ? undefined : next).at(-1)?.details.telling;
  }
  nightSaying(story, telling, mood) {
    const say = {
      "Carrying Night": { hushed: "It's only bread. Don't ask so many questions.", half: mood === "cruel" ? "Our people carried all the food out of the planet's reach that night, and saved it." : mood === "kind" ? "It's a present for the planet. We've always done it." : "Our people carried the food to safety that night, and saved it.", known: "Our people stole that food. So every year, we carry some back.", null: "We don't do that anymore. We found out whose food it was." },
      "Open Door Night": { hushed: "Just leave the door open. We'll tell you when you're older.", half: mood === "cruel" ? "It's so that we can all get out when the ground shakes." : mood === "kind" ? "It's so that the planet can come in and get warm." : "An open door brings good luck. Everybody knows that.", known: "Somebody knocked once, and nobody opened. That won't happen here again.", null: "We don't do that anymore. We found out who'd been left outside." },
      "Winners' Supper": { hushed: "We won. Everybody knows we won.", half: `Our people beat ${story.wronged} that day. We eat what they ate.`, known: `We lost. We still eat together, for the dead on both sides.`, null: "We don't do that anymore. There wasn't anything to celebrate." },
    }[story.night];
    return say[telling ?? null];
  }
  // The lies on top of a story, from the top down: whose they are, what they say, what it looks like if you
  // believe them, and how thick the paint is. Nothing if nobody's telling it wrong.
  layers(story, year, state) {
    const living = state.people.filter(p => p.status === "alive"), locals = living.filter(p => TOWNS.indexOf(p.village) === story.town), old = Math.min(8, Math.floor((year - story.year) / 12)), says = town => living.some(p => p.village === town) ? `${town} says` : `In ${town}, they used to say`;
    const cost = Math.min(8, story.who?.length ?? 0), layer = (who, text, look, thick) => ({ who, text, ...look, thick: 11 + thick });
    if (story.kind === "night") {
      const telling = this.tellingOf(story, year), theirs = story.night === "Open Door Night" ? `The family of ${short(story.shame.who)} says` : says(story.wronged), carry = story.night === "Carrying Night";
      const other = carry ? layer(theirs, "They came at night and took our food. Now we find bread by the path every year, and nobody will tell us why.", { kind: "raid" }, 6) : story.night === "Open Door Night" ? layer(theirs, `${short(story.shame.who)} knocked on a door that night. We don't say whose.`, { kind: "quiet" }, 6) : layer(theirs, `They lost. We've never understood what they're singing about.`, { kind: "battle" }, 6);
      return telling === "known" || telling === null || !locals.length ? [] : [layer(`${TOWNS[story.town]} says`, this.nightSaying(story, telling, this.moodOf(locals)), { kind: carry ? "carry" : story.night === "Open Door Night" ? "doors" : "wedding" }, telling === "half" ? 19 : 10), other];
    }
    if (story.kind === "raid" && !story.custom) return [
      layer(says(TOWNS[story.from]), "We had nothing to eat, and they had plenty. We only went over to ask.", { kind: "gift" }, 4 + cost + old),
      layer(says(TOWNS[story.town]), "They came at night with torches, and we'd done nothing to them.", { kind: "raid" }, 2 + old)];
    if (story.kind === "battle" && !story.custom) {
      const e = story.event, won = e.details.winner, sides = this.sidesOf(e), told = story.war.pair.map(t => TOWNS[t]).map(town => {
        const foe = TOWNS[story.war.pair.find(t => TOWNS[t] !== town)], mine = this.warReason(story.war, town, foe, year), claimed = this.inYear(e.year).some(x => x.who === town && /^claimed it won/.test(x.what)), ours = sides.find(s => s.includes(town))?.includes(won);
        return layer(says(town), `${!mine || mine.story === "lost" ? "Nobody remembers what it was about." : tidy(mine.reason)} ${ours || claimed ? "We won." : "They won that day."}`, { kind: !mine || mine.story === "lost" ? "quiet" : mine.story === "true" ? "battle" : "raid" }, 3 + (claimed ? 8 : 0) + (mine?.story === "true" ? 0 : 6) + old);
      });
      return told.sort((a, b) => b.thick - a.thick);
    }
    if (story.kind === "door" && !story.custom) {
      const [keeper, victim] = shorts([story.keeper, story.victim]);
      if (this.homeAt(story.keeper, story.event.id).house === this.homeAt(story.victim, story.event.id).house) return [];
      return [layer(`${keeper}'s family says`, `${keeper} had nothing to spare. Everyone in this house knows that.`, { kind: "door", variant: "empty" }, 5 + cost + old), layer(`${victim}'s family says`, `${victim} knocked, and ${keeper} never even came to the door.`, { kind: "quiet" }, 3 + old)];
    }
    if (story.custom && story.kind !== "song") { // everyone has their own reason, and some have drifted further than others
      const wrong = [...new Map(this.versions(story, state).filter(d => !["true", "old"].includes(d.story)).map(d => [tidy(d.reason), d])).values()].sort((a, b) => ["mixed up", "luck", "sacred"].indexOf(b.story) - ["mixed up", "luck", "sacred"].indexOf(a.story));
      return [wrong[0], wrong.findLast(d => d.who !== wrong[0]?.who)].filter(Boolean).map(d => layer(`${short(d.who)} says`, tidy(d.reason), { "mixed up": { kind: "hunger" }, luck: { kind: "quiet" }, sacred: { kind: "fall", variant: "cruel" } }[d.story], { "mixed up": 4, luck: 9, sacred: 17 }[d.story]));
    }
    if (["vein", "ore", "parting"].includes(story.kind)) { // one of each side, if they don't agree
      const sides = ["Listener", "Driller"].map(side => locals.find(p => p.side === side)).filter(Boolean);
      return sides.map(p => { const { text, kind, variant } = this.told(story, p.name, year, state); return layer(`${short(p.name)}, a ${p.side}, says`, text, { kind, variant }, 5 + old); });
    }
    if (story.kind === "fall" || story.kind === "sign") {
      const families = [...new Map(locals.filter(p => ["cruel", "kind"].includes(p.belief)).map(p => [p.belief, p])).values()];
      return families.map(p => { const { text, kind, variant, holy } = this.told(story, p.name, year, state); return layer(`${short(p.name)} says`, text, { kind, variant, holy }, (variant === "cruel" ? 8 : 5) + cost + (story.kind === "sign" ? old : 0)); });
    }
    return [];
  }
  moodOf(living) { const tally = {}; for (const p of living) tally[p.belief] = (tally[p.belief] || 0) + 1; return Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0]; }

  // The year's news about a night. Null if there isn't any.
  nightCaption(year, quiet) {
    const all = this.inYear(year), e = all.find(x => x.details.telling === "hushed") || all.find(x => x.details.telling === "half"), kept = quiet && all.find(x => x.details.keeps), does = { "Carrying Night": "Everyone carries bread to the edge of the village and leaves it there", "Open Door Night": "Every door stays open until morning", "Winners' Supper": "Everyone eats together and sings about a battle" };
    if (e?.details.telling === "hushed") return `${e.place} ${e.what}. ${does[e.details.night]}, and nobody will tell the children why.`;
    if (e) return `Nobody is left in ${e.place} who knows what ${e.details.night} is really for. They keep it anyway.`;
    return kept ? `It's ${kept.details.keeps} in ${kept.place}. ${does[kept.details.keeps]}.` : null;
  }

  // Something that came out of the ground: where, what it looked like when it happened, and what it did to them.
  digStory(e) {
    const { site, how, first, answers } = e.details, truth = this.log[e.details.unearthed], town = TOWNS.indexOf(e.place), cause = this.log[truth.caused_by], at_ = truth.year, name = short(truth.who);
    const kindOf = c => c.what === "fell" ? "fall" : c.what === "starved" ? "hunger" : /raid/.test(c.what) ? "raid" : /battle|^fought/.test(c.what) ? "battle" : c.what === "sent rain" ? "rain" : c.what === "lifted the stone" ? "song" : "gift";
    const dead = this.effects(truth.id).filter(x => this.DEATHS.includes(x.what)).map(x => x.who), foe = site === "sacks" ? truth.details.wronged : site === "battle" ? TOWNS.filter(Boolean).find(t => t !== e.place && [truth.who, foeIn(truth)].includes(t)) : site === "theft" ? truth.place : truth.who;
    const made = {
      house: () => ({ at: { house: Number(truth.who.slice(6)) }, title: `Where they found ${truth.who}`, paints: { kind: "fall", storm: cause.what === "sent a storm" }, was: `You brought it down in year ${at_}${dead.length ? `, on ${some(dead, 4)}` : ""}.` }),
      raid: () => ({ at: { edge: town, n: e.id }, title: "Where they found the ashes", paints: { kind: "raid" }, was: `${foe} raided them in year ${at_}, because ${this.phrase(cause)}.${first === undefined ? "" : ` But ${e.place} had raided ${foe} first, in year ${this.log[first].year}.`}` }),
      theft: () => ({ at: { edge: town, n: e.id }, title: "Where they found the old store", paints: { kind: "door" }, was: `${name} from ${foe} broke in and stole food in year ${at_}. ${foe} had asked for help that year, and ${e.place} had turned them away.` }),
      battle: () => ({ at: { war: theirs(e.place, foe) }, title: "Where they found the dead of both sides", paints: { kind: "battle" }, was: `They fought ${foe} there in year ${at_}, and ${dead.length ? died(dead.length).toLowerCase() : "nobody died"}. Both sides were buried together.` }),
      hunger: () => ({ at: { graves: town }, title: "Where they found the hungry graves", paints: { kind: /^refused/.test(cause.what) ? "door" : "hunger" }, was: /^refused/.test(cause.what) ? `${shorts([cause.who, truth.who]).join(" had enough food in year " + at_ + ", and wouldn't share it with ")}.` : `${name} starved in year ${at_}.` }),
      diary: () => ({ at: { door: this.homeAt(truth.who, truth.id).house }, title: `Where they found ${name}'s diary`, paints: { kind: kindOf(cause), storm: cause.what === "fell" && this.broughtBy(cause) === "storm" }, was: `It said when they began to ${truth.details.custom}, and why. ${cap(toYou(tidy(truth.details.reason).replace(/^The planet/, "the planet")))}` }),
      sacks: () => ({ at: { edge: town, n: e.id }, title: "Where they found the old sacks", paints: { kind: "raid", variant: "left" }, was: `Every sack came from ${truth.details.wronged}. ${/^raided/.test(cause.what) ? `They'd stolen them in a raid in year ${cause.year}` : `${short(cause.who)} had stolen them in year ${cause.year}`}, and that's what ${truth.details.night} was hiding.` }),
      holy: () => ({ at: { works: [town, 6] }, title: "Where they found the old offerings", paints: { kind: "rite", faith: truth.details.faith, holy: this.holyAt(e.place, truth.id) }, was: `People in ${e.place} began to leave them in year ${at_}. ${truth.details.faith === "the Angry One" ? "They were afraid of you, and they were asking you to stay still." : answers ? `They asked, and you'd really answered ${answers === 1 ? "once" : answers === 2 ? "twice" : `${count(answers).toLowerCase()} times`}.` : "They'd asked and asked, and you never once answered."}` }),
    }[site]();
    return { id: `dig${e.id}`, kind: "dig", site, how, foe, event: e, year: e.year, shows: site === "sacks" ? cause.year : truth.year, town, who: dead, weight: 17, mark: null, opened: this.log[e.details.opened_by], ...made, truth: `Year ${e.year}. ${e.place} ${e.what}. ${made.was}${this.digChanged(e)}` };
  }
  // What finding it changed, in a sentence or two.
  digChanged(e) {
    const after = this.effects(e.id), lines = [], more = after.flatMap(x => this.effects(x.id)), n = test => after.filter(test).length, say = (k, one, many) => k && lines.push(`${count(k)} ${k === 1 ? `person ${one}` : `people ${many}`}.`);
    for (const custom of new Set(after.map(x => x.details.dropped).filter(Boolean))) say(n(x => x.details.dropped === custom), `doesn't ${custom} anymore`, `don't ${custom} anymore`);
    const kept = after.filter(x => /^learned the real reason/.test(x.what)); if (kept.length) lines.push(`${count(kept.length)} still ${kept.length === 1 ? "does" : "do"} it, and ${kept.length === 1 ? "knows" : "know"} why.`.replace(/^(\w+) still (does|do) it/, (all, k, d) => n(x => x.details.dropped) ? all : `${k} ${kept.length === 1 ? "person" : "people"} finally ${kept.length === 1 ? "knows" : "know"} why they ${kept[0].details.custom}`).replace(/(why they .*), and (knows|know) why\.$/, "$1."));
    say(n(x => x.details.belief === "unsure" && /had brought a house|used to be afraid|never worked$/.test(x.what)), "isn't so sure you're kind anymore", "aren't so sure you're kind anymore");
    say(n(x => x.details.belief === "cruel"), "thinks you're cruel now", "think you're cruel now");
    say(n(x => /food all along/.test(x.what)), "doesn't blame you for it anymore", "don't blame you for it anymore");
    say(n(x => x.details.belief === "unsure" && /used to answer/.test(x.what)), "isn't so sure you're only a rock anymore", "aren't so sure you're only a rock anymore");
    say(n(x => x.details.belief === "kind"), "thinks you're kind now", "think you're kind now");
    const night = after.find(x => x.details.night); if (night) lines.push(night.details.telling ? `They still keep ${night.details.night}, and now they know what it's for.` : `They stopped keeping ${night.details.night}.`);
    const gave = more.find(x => /^carried the bread back/.test(x.what)); if (gave) lines.push(`They ${gave.what}, and told them everything.`);
    const ours = after.find(x => x.details.about && x.who === e.place), foe = ours?.details.about;
    if (more.some(x => /^went to war/.test(x.what))) lines.push(`They went to war with ${foe} over it.`);
    else if (more.some(x => /^wouldn't fight/.test(x.what))) lines.push(`They wouldn't fight ${foe} over that anymore, and the war ended.`);
    else if (ours) lines.push(ours.details.trust > 0 ? `They trust ${foe} more now.` : ours.details.trust < 0 ? `They trust ${foe} less now.` : "");
    const text = lines.filter(Boolean).join(" ");
    return text ? ` ${text}` : " Nobody knew what to make of it.";
  }
  // The year's news from under the ground. Null if there isn't any.
  digCaption(year, length = "full") { // shorter when the year has other news to tell
    const all = this.inYear(year), finds = all.filter(e => e.details.unearthed !== undefined), hidden = all.filter(e => e.details.covered);
    if (finds.length && length !== "full") return finds.length > 1 ? `They found things in the ground in ${list.format([...new Set(finds.map(e => e.place))])}.` : `${finds[0].place} ${finds[0].what}.${length === "short" ? ` ${this.stories.find(s => s.id === `dig${finds[0].id}`).was}` : ""}`;
    if (finds.length) return finds.slice(0, 2).map((e, i) => { const story = this.stories.find(s => s.id === `dig${e.id}`); return `${e.place} ${e.what}. ${finds.length > 1 ? "" : story.was}${finds.length > 1 ? this.digChanged(e).trim() : this.digChanged(e)}`; }).join(" ");
    if (hidden.length) { const n = hidden.reduce((sum, e) => sum + e.details.covered.length, 0), mud = hidden[0].details.under === "mud"; return mud ? `The mud buried ${n === 1 ? "something" : `${count(n).toLowerCase()} things`} they might have dug up one day.` : `It landed on ${n === 1 ? "a place" : "places"} where they'd fought. Nobody will ever dig there.`; }
    return null;
  }
  // What this story is hiding from the people who live there, if it's still in the ground.
  secretOf(story, state) {
    if (story.kind === "dig") return undefined;
    const id = story.began?.id ?? story.began, ids = [story.event?.id, story.shame?.id, id, id === undefined ? undefined : this.log[id].caused_by].filter(x => x !== undefined && x !== null);
    return state.buried?.find(b => b.town === TOWNS[story.town] && (ids.includes(b.event) || b.causes.some(id => ids.includes(id))));
  }

  // What really happened, without giving away anything after this year.
  truthOf(story, year) { return story.kind === "rite" ? story.truth + this.tally(story, year) : story.kind === "vein" ? story.truth + this.lessonOf(story, year) : story.truth; }
  sinceEvent(id, year) { return id == null ? 0 : year - this.log[id].year; }
  // What a village asked you, by the number of the event.
  asked(id) { return this.log[id].what.match(/“(.*)”/)[1]; }
  // How it ended when they ran a current through you, or undefined if they're still waiting.
  outcome({ event }, year) { return this.here.find(x => x.id > event.id && x.year <= year && x.place === event.place && (x.details.awake || x.details.current === false)); }
  lessonOf(story, year) {
    const then = this.outcome(story, year), act = then && this.log[then.caused_by];
    if (!then) return " They're waiting to see what you'll do.";
    if (!then.details.awake) return " You didn't do anything there, so they decided that it was only metal.";
    return ` Then ${act.who === "the planet" ? this.phrase(act) : "you moved"}, and that's how they found out that you're alive, and that ${then.details.awake === "kind" ? "you're kind" : "you can be hurt"}.`;
  }
  // What a village thought you were, "kind" or "hurt", when this happened.
  lessonAt(e) { return this.here.findLast(x => x.id <= e.id && x.place === e.place && x.details.awake)?.details.awake; }
  sideOf(living) { const sided = living.filter(p => p.side), l = sided.filter(p => p.side === "Listener").length; return !sided.length ? null : l * 2 >= sided.length ? "Listener" : "Driller"; }

  // Every war, from the year it was declared to the year the weapons went down.
  findWars() {
    const wars = [];
    for (const e of this.here) {
      const foe = foeIn(e); if (!foe) continue;
      const pair = theirs(e.who, foe), open = wars.find(w => w.end === null && String(w.pair) === String(pair));
      if (WAR_STARTS.test(e.what)) { if (!open) wars.push({ pair, start: e, end: null, battles: [] }); }
      else if (/^fought /.test(e.what)) open?.battles.push(e);
      else if (/^laid down/.test(e.what) && open) open.end = e.year;
    }
    return wars;
  }
  // Who stood on each side of a battle: the village that marched, the one it met, and any friends of theirs.
  sidesOf(battle) {
    const main = [battle.who, foeIn(battle)], sides = main.map(name => [name]), names = Array.isArray(battle.details.fighters) ? battle.details.fighters : [];
    for (const name of new Set(names.filter(n => this.people.has(n)).map(n => TOWNS[this.homeAt(n, battle.id).town]))) {
      if (main.includes(name)) continue;
      const against = main.findIndex(foe => this.wars.some(w => String(w.pair) === String(theirs(name, foe)) && w.start.id < battle.id && (w.end === null || w.end >= battle.year)));
      if (against >= 0) sides[1 - against].push(name);
    }
    return sides;
  }
  // "Low Tansy and Ninefold fought Cutter's Rest at the river"
  fought(battle) { const [a, b] = this.sidesOf(battle); return `${a.length + b.length > 2 ? `${list.format(a)} fought ${list.format(b)}` : `${a[0]} and ${b[0]} fought`} ${fieldOf(battle)}`; }

  // What a village says it's fighting about. Each side has its own reason, and it drifts.
  warReason(war, town, foe, year) {
    const e = this.here.findLast(e => e.year >= war.start.year && e.year <= Math.min(year, war.end ?? year) && e.who === town && e.details.reason && foeIn(e) === foe && (WAR_STARTS.test(e.what) || /^(mixed up|forgot) why/.test(e.what)));
    return e && { reason: e.details.reason, story: /^forgot/.test(e.what) ? "lost" : /^mixed up/.test(e.what) ? "mixed up" : "true" };
  }

  // Customs, from the events where somebody took one up. `began` is the first person to do it,
  // and following caused_by from there leads to what really happened.
  findCustoms(found) {
    const groups = new Map();
    for (const e of this.here) {
      const d = e.details;
      if (!d.topic || !d.custom) continue;
      const key = `${e.place}|${d.began}`;
      if (d.topic === "sing" && groups.has(`${e.place}|sing`)) continue;
      const slot = d.topic === "sing" ? `${e.place}|sing` : key;
      if (!groups.has(slot)) groups.set(slot, e);
    }
    for (const [key, e] of groups) {
      const d = e.details, first = this.log[d.began], town = TOWNS.indexOf(e.place), home = TOWNS.indexOf(first.place), topic = d.topic;
      const way = d.way, sings = d.occasion === "sing to the stone";
      const at = /silver/.test(d.occasion || topic) ? { mine: town, beside: true } : sings ? { stones: true } : way === "by the river" ? { bank: town } : d.occasion === "bury the dead" ? { graves: town } : d.occasion === "feast" ? { field: town } : { green: town, n: found.length };
      const base = { id: `custom-${key}`, custom: d.custom, topic, began: d.began, event: first, since: e.year, town, home, at, weight: topic === "sing" ? 7 : 15, mark: null, title: `In ${e.place}, they ${d.custom}`, who: [] };
      if (first.caused_by === null) { // nothing set it off
        found.push({ ...base, kind: "song", origin: at, year: first.year, truth: "Nothing made them start. They were already singing when they got here, and you'd never made a sound." });
        continue;
      }
      const cause = this.log[first.caused_by], chain = [cause, ...this.because(cause)], act = d.occasion_id === undefined ? this.log[first.details.occasion_id] : this.log[d.occasion_id];
      const house = cause.what === "fell" ? Number(cause.who.slice(6)) : (this.people.has(cause.who) ? this.homeAt(cause.who, cause.id).house : undefined) ?? act?.details.house;
      const foreign = home < 0; // it began in another valley, so there's no place here where it happened
      const kind = cause.what === "fell" ? "fall" : cause.what === "starved" ? "hunger" : /raid/.test(cause.what) ? "raid" : /battle|^fought/.test(cause.what) ? "battle" : cause.what === "sent rain" ? "rain" : cause.what === "lifted the stone" ? "song" : "gift";
      const origin = foreign ? at : kind === "song" ? { stones: true } : kind === "rain" ? { field: home } : house ? { house } : { edge: home, n: 0 };
      const also = act ? ` It happened to be the year ${this.phrase(act)}.` : "";
      const lead = cause.what === "fell" ? `${this.broughtBy(cause) === "storm" ? "You sent a storm" : "You shook"}, and ${cause.who} came down.` : `${cap(this.phrase(cause))}${chain[1] ? `, because ${this.phrase(chain[1])}` : ""}.`;
      found.push({ ...base, kind, storm: cause.what === "fell" && this.broughtBy(cause) === "storm", origin, year: first.year, act, from: foreign ? 1 - town % 2 : /^raided /.test(cause.what) ? TOWNS.indexOf(cause.who) : home === 1 ? 0 : 1, variant: kind === "fall" && act?.details.occasion === "marry" ? "wedding" : "", who: cause.what === "fell" ? this.effects(cause.id).map(x => x.who) : [], truth: `Year ${cause.year}. ${lead}${also} The two had nothing to do with each other.${foreign ? ` That was in ${first.place}. People brought it here over the hills, and nobody told them why.` : ""}` });
    }
  }

  // Everyone who keeps this custom, with their own version of the reason.
  versions(story, state) {
    return state.people.filter(p => p.status === "alive" && TOWNS.indexOf(p.village) === story.town && p.customs?.[story.topic] !== undefined)
      .map(p => ({ who: p.name, ...this.log[p.customs[story.topic]].details })).filter(d => story.topic === "sing" || d.began === story.began);
  }

  // The stories you can find in the world this year: the biggest ones, one to a place.
  storiesIn(year, state, most = 9) {
    const seen = new Set(), chosen = [];
    const live = this.stories.filter(s => (s.since ?? s.year) <= year && (!s.custom || this.versions(s, state).length) && !(s.kind === "rite" && this.stories.some(o => o.kind === "rite" && o.town === s.town && o.event.id > s.event.id && o.year <= year)));
    const worth = s => s.weight - (s.kind === "rite" && s.variant === "" ? 0 : (year - s.year) / 25) + (s.custom ? 0 : 5 * Math.max(0, 1 - (year - s.year) / 15)); // what just happened is worth a look
    for (const s of live.sort((a, b) => worth(b) - worth(a))) {
      const place = JSON.stringify(s.at.house || s.at.door || s.at.edge !== undefined ? { ...s.at, n: 0 } : s.at) + (s.custom ? s.topic : "");
      if (seen.has(place) || chosen.length >= most || (s.kind === "raid" && chosen.filter(c => c.kind === "raid").length > 1)) continue; // a long feud shouldn't crowd out the rest
      seen.add(place); chosen.push(s);
    }
    return chosen;
  }

  // What the village as a whole says about it now.
  sayings(story, year, state) {
    const living = state.people.filter(p => p.status === "alive" && TOWNS.indexOf(p.village) === story.town);
    if (!living.length) return "There's nobody left to say.";
    if (story.custom) {
      const reasons = new Map();
      for (const { reason } of this.versions(story, state)) reasons.set(reason, (reasons.get(reason) || 0) + 1);
      const [reason] = [...reasons].sort((a, b) => b[1] - a[1])[0] || ["nobody remembers why"];
      return tidy(reason);
    }
    const tally = {};
    for (const p of living) tally[p.belief] = (tally[p.belief] || 0) + 1;
    const mood = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0], witnesses = living.filter(p => this.people.get(p.name).from <= story.year).length;
    if (story.kind === "fall" && story.storm && witnesses) return { cruel: "The sky hates us. It chose that house.", kind: "That roof was always rotten.", forgetful: "Nobody was watching the sky for us.", unsure: "The wind came up. Nobody knows why.", "a rock": "Storms happen. It doesn't mean anything." }[mood];
    if (story.kind === "fall") return witnesses === 0 ? "There's always been a mound there." : { cruel: "The ground hates us. It chose that house.", kind: "That roof was always rotten.", forgetful: "Nobody was holding it up anymore.", unsure: "The ground moved. Nobody knows why.", "a rock": "Ground moves sometimes. It doesn't mean anything." }[mood];
    const side = this.sideOf(living);
    if (story.kind === "vein") { const then = this.outcome(story, year); return !then ? "Nobody touch anything. Just wait." : !then.details.awake ? "It was a strange kind of metal. That's all it was." : side === "Listener" ? "That's where we found out who we've been standing on." : side === "Driller" ? "That's where we found out what's down there, and how much." : "Something down there is alive."; }
    if (story.kind === "ore") return side === "Driller" ? "If it gave us that much, think how much it's keeping." : side === "Listener" ? "It was a present. You only take what you're given." : "It was just lying there.";
    if (story.kind === "parting") return story.side === side ? "Those were our people. We should have gone too." : "They wanted to go, so they went.";
    if (story.kind === "call") return story.said === "nothing" ? side === "Listener" ? "It must have had a reason." : "We asked, and it didn't even answer." : { hurt: { yes: "It said that it hurts.", no: "It said that it doesn't hurt." }, meant: { yes: "It meant to do it. It said so.", no: "It never meant to hurt us." }, love: { yes: "It loves us. It said so.", no: "It doesn't love us. At least it's honest." } }[story.asked]?.[story.said] ?? `We asked, and it said ${story.said}.`;
    if (story.kind === "sign") return { kind: "It's a promise. It's looking after us.", cruel: "It's a warning. Don't touch it.", "a rock": "It's just one of those things. You get used to it.", forgetful: "It was left here a long time ago, by someone who forgot about it." }[mood] || "Everyone's got an idea about it, and they're all different.";
    if (story.kind === "dream") return story.angry ? `${short(story.prophet)} tried to warn us.` : mood === "a rock" ? `${short(story.prophet)} ate something bad, and talked about it for years.` : mood === "cruel" ? "It was a nice dream. It wasn't true." : `${short(story.prophet)} knew what's under the floor.`;
    if (story.kind === "hidden") return { cruel: "It was only playing with them. We're next.", kind: "The planet put its hand over us.", "a rock": "They couldn't read a map." }[mood] || "We stood very still, and they went past.";
    if (story.kind === "sickbed") return { cruel: "The planet breathed on us.", kind: "It must have come from somewhere else.", forgetful: "We called, and nobody came." }[mood] || "People get sick. It wasn't anyone's fault.";
    if (story.kind === "door" || story.kind === "hunger") return story.mourners || mood === "forgetful" ? "The planet forgot us that year." : mood === "cruel" ? "The planet took the harvest." : "There wasn't enough to go around. It was nobody's fault.";
    if (story.alone) return `${short(story.event.who)} was never careful with food.`;
    if (story.trade) return "We've always looked after each other.";
    if (story.kind === "battle") { const mine = this.warReason(story.war, TOWNS[story.town], TOWNS[story.war.pair.find(t => t !== story.town)], year); return !mine || mine.story === "lost" ? "Nobody remembers what it was about." : tidy(mine.reason); }
    if (story.kind === "raid") return `${TOWNS[story.from]} came for no reason at all.`;
    if (story.kind === "forge") return story.metal === "iron" ? "They'd have done it to us first." : story.metal ? { cruel: "We took it before the planet could hide it.", kind: "The planet left it there for us.", "a rock": "It's only rock. You heat it, and it runs." }[mood] || "Somebody dropped a stone in the fire, and it melted." : witnesses ? "We'll light it again one day." : "Our grandparents could do it. Nobody remembers how.";
    if (story.kind === "study") return story.variant ? "We don't need to look. We know it loves us." : { cruel: "You should know what's trying to kill you.", kind: "We wanted to know who to thank.", "a rock": "It's a rock, and a rock can be measured." }[mood] || "We've looked and looked, and we still don't know what it is.";
    if (story.kind === "engine") return story.variant ? { cruel: "The planet did that. It wanted its heat back.", kind: "We took too much. It must have hurt." }[mood] || "Somebody left a valve shut." : { cruel: "It's hurt us enough. Now it can work for us.", kind: "The planet likes to keep us warm.", "a rock": "It's only heat. Nobody was using it." }[mood] || "Nobody asks where the heat comes from.";
    if (story.sulfur) return { cruel: "It doesn't want us to have guns.", kind: "It's looking after us. Nobody needs guns." }[mood] || "The props were old.";
    if (story.kind === "rite") {
      const rules = state.villages.find(v => v.name === TOWNS[story.town])?.rules || [];
      if (story.variant) return { "a rock": "It's a pile of stones. Nobody was ever listening.", cruel: "We left it bread, and it hurt us anyway.", kind: "We don't need to ask. It knows." }[mood] || "Our grandparents used to come here. It didn't do them any good.";
      if (story.faith === "the Angry One") return rules.length ? `You leave the bread ${rules[0]}, or it doesn't count.` : "Leave it some bread, and don't look it in the eye.";
      if (story.faith === "the Sleeper") return rules.length ? `It didn't wake up because we didn't do it ${rules.at(-1)}.` : "It isn't gone. It's asleep, and somebody has to ring the bell.";
      return rules.length ? `You have to ask ${rules[0]}. It's always been like that.` : "You ask nicely, and it rains.";
    }
    if (story.kind === "fever") return { cruel: "Now it'll come for us, and we've got nothing to fight it with.", kind: "It was burning up. We had to stop.", "a rock": "We sit in the dark because some people think a rock can feel." }[mood] || "It's quiet now. Half of us are still angry about it.";
    if (story.kind === "night") return this.nightSaying(story, this.tellingOf(story, year), mood);
    if (story.kind === "dig") {
      if (story.site === "house") return { cruel: "We always knew what it was.", kind: "It must have had a reason.", "a rock": "Ground moves. They were unlucky." }[mood] || "So that's what was under there.";
      if (story.site === "diary") return "It was in somebody's own writing, so it must be true.";
      if (story.site === "holy") return { "a rock": "They were talking to nobody, and they never knew.", cruel: "They were right to be afraid.", kind: "They didn't know it like we do." }[mood] || "Our great-grandparents believed something else.";
      if (story.site === "hunger") return "Somebody knew about this, and nobody ever said.";
      if (story.site === "sacks") return "We'd been telling it backwards.";
      if (story.site === "battle") return "You can't tell which ones are ours.";
      const angry = this.effects(story.event.id).some(x => /^never knew/.test(x.what));
      return angry ? `${story.foe} never said a word about it.` : "We only ever told our half of it.";
    }
    if (story.kind === "rain") return mood === "cruel" ? "Even that rain was a trick." : "It rained because it loves us.";
    return "Nobody talks about it.";
  }

  // What one villager would find if they looked back at the same place.
  told(story, name, year, state) {
    const me = this.people.get(name), now = state.people.find(p => p.name === name), belief = now.belief, saw = me.from <= story.year && story.year - me.born >= 4, age = story.year - me.born, home = this.homeIn(name, year), here = home.town === story.town;
    const start = saw ? pick([`I was ${age}.`, "I was there.", "I remember it."], me.seed) : pick(["That was before I was born.", "My mother told me.", "I only know what I've been told."], me.seed + story.year);
    if (story.custom) {
      const mine = this.versions(story, state).find(d => d.who === name);
      if (!mine) return { text: here ? "I don't do that, and I don't know why they do." : "They do that over there. We don't.", kind: "none" };
      const text = `${mine.teacher ? `${cap(short(mine.teacher))} taught me. ` : ""}${tidy(mine.reason)}`;
      if (mine.story === "true" || mine.story === "old") return { text, kind: story.kind, variant: story.variant };
      // the picture drifts along with the reason
      return { text, ...{ "mixed up": { kind: "hunger" }, luck: { kind: "quiet" }, sacred: { kind: "fall", variant: "cruel" } }[mine.story] };
    }
    if (story.kind === "night") {
      const telling = this.tellingOf(story, year), theirs = TOWNS[home.town] === story.wronged;
      if (!here) return !theirs ? { text: "They've got a night of their own over there. Nobody here knows what it's about.", kind: "none" } : story.night === "Carrying Night" ? { text: `${start} They took our food. I don't know why they leave bread.`, kind: "raid" } : { text: `${start} We won that battle. I don't know what they're singing about.`, kind: "battle" };
      if (telling === "hushed" && saw) return { text: `${start} We don't talk about it.`, ...story.paints };
      return { text: `${telling === "hushed" ? "I asked my mother, and she sent me to bed. " : ""}${this.nightSaying(story, telling, belief)}`, ...(telling === "known" || telling === null ? story.paints : { kind: { "Carrying Night": "carry", "Open Door Night": "doors", "Winners' Supper": "wedding" }[story.night] }) };
    }
    if (story.kind === "dig") {
      if (!here) return { text: "They dug something up over there. They've been quiet about it.", kind: "none" };
      const start = saw ? "I was there when it came out of the ground." : "They dug it up before my time.";
      const feel = { house: { kind: "I still think there was a reason.", cruel: "We should have known." }, holy: { "a rock": "All those bowls, and nobody was listening.", kind: "They got it wrong. I don't think we have." }, battle: {}, raid: {}, theft: {}, hunger: {}, diary: {}, sacks: {} }[story.site][belief] || { house: "Every beam was broken the same way.", raid: "I'd only ever heard our side.", theft: "The door was broken, and the shelves were still full.", battle: "There were two kinds of buttons, all mixed up.", hunger: "The next house still had grain in its jars.", diary: "I read it twice. It wasn't what I'd been taught.", holy: "Somebody's great-grandmother left those.", sacks: "Every one of them had another village's mark on it." }[story.site];
      return { text: `${start} ${feel}`, ...story.paints };
    }
    if (story.kind === "sign") {
      const it = SIGNS[story.holy][0], look = { kind: "sign", holy: story.holy };
      if (!here) return { text: `They've got something strange over there. They won't stop talking about ${it}.`, kind: "none" };
      return { text: `${saw ? start : "It's older than I am."} ${{ kind: "It's a promise. You can tell when you stand next to it.", cruel: "It's a warning. My children aren't allowed near it.", "a rock": "It's odd, and that's all it is.", forgetful: "Somebody left it here for us, and never came back." }[belief] ?? "I've looked at it every day, and I still don't know."}`, ...look, variant: { kind: "kind", cruel: "cruel" }[belief] ?? "" };
    }
    if (story.kind === "vein") {
      const then = this.outcome(story, year), lesson = then?.details.awake, look = { kind: "vein" };
      if (!here) return { text: "The ground lit up here too, all the way to the hills. They said it was something they'd done over there.", kind: "vein", variant: "" };
      if (!then) return { text: `${start} It was as bright as day, and nobody said a word.`, ...look, variant: "" };
      if (!lesson) return { text: `${start} It lit up, and then it went out. It was only metal.`, ...look, variant: "cold" };
      if (now.side === "Listener") return { text: `${start} ${lesson === "kind" ? "We'd put a wire in it, and it was gentle with us anyway." : "It flinched. We did that to it."}`, ...look, variant: "kind" };
      if (now.side === "Driller") return { text: `${start} ${lesson === "kind" ? "It didn't mind at all. So why should we stop?" : "It jumped like an animal. Animals can be put to work."}`, ...look, variant: "cruel" };
      return { text: `${start} Everyone was shouting that it's alive.`, ...look, variant: "" };
    }
    if (story.kind === "ore") return !here ? { text: "They got silver over there, for nothing. We didn't.", kind: "none" } : now.side === "Driller" ? { text: `${start} It threw us some scraps. There's a mountain of it down there.`, kind: "ore", variant: "cruel" } : { text: `${start} ${now.side ? "It pushed that up for us. I think it hurt." : "It came up out of the ground by itself."}`, kind: "ore", variant: "kind" };
    if (story.kind === "parting") return !here ? { text: "They fell out over the silver. Some of them came past here with everything they owned.", kind: "parting" } : { text: `${start} ${now.side === story.side ? saw ? "I nearly went with them." : "I'd have gone with them." : now.side ? "They wouldn't listen, so I'm glad they've gone." : "I still don't know why they couldn't get along."}`, kind: "parting" };
    if (story.kind === "call") return !here ? { text: "They talk to the ground over there. They say it talks back.", kind: "none" } : story.said === "nothing" ? { text: `${start} We held hands around the wire and waited. Nothing.`, kind: "call", variant: "cold" } : { text: `${start} ${story.said === "yes" ? "It went through all of us at once, like a warm wind. Yes." : "It got cold, and everyone knew. No."}`, kind: "call", variant: story.said === "yes" ? "kind" : "cruel" };
    if (story.kind === "dream") {
      if (name === story.prophet) return { text: story.angry ? "I heard it breathing, and it was angry. I know what I heard." : "I heard it breathing. I wasn't scared. It was like being little, and hearing my mother in the next room.", kind: "dream", variant: "planet" };
      if (!here) return { text: "Someone over there had a dream, and now they all go on about it.", kind: "none" };
      return { text: `${start} ${belief === "a rock" ? "It was a dream. I have them too." : belief === "cruel" ? "It breathes, all right. So does a wolf." : belief === "kind" ? "I put my ear on the floor that night, and I heard it too." : `${short(story.prophet)} came out shouting before it was light.`}`, kind: "dream", variant: "planet" };
    }
    if (story.kind === "hidden") return here ? { text: `${start} ${belief === "kind" ? "The planet hid us." : belief === "cruel" ? "It let us hear every step they took." : "We could hear their boots, and then we couldn't."}`, kind: "hidden", variant: story.variant } : { text: "They say an army got lost over there. I never saw one.", kind: "none" };
    if (story.kind === "sickbed") return here ? { text: `${start} ${belief === "cruel" ? "It wasn't bad luck. Something wanted us gone." : belief === "kind" ? "The planet would never do that. It came in with a stranger." : "We hung blankets over the windows, and waited."}`, kind: "sickbed" } : { text: "They were sick over there. We stayed on our side.", kind: "none" };
    if (story.kind === "study") {
      if (!here) return { text: "They've got a tower over there. They say they're looking at the ground, but it points at the sky.", kind: "none" };
      if (story.variant) return { text: `${start} ${belief === "kind" ? "It loves us. What else is there to find out?" : "Everybody was so sure, so nobody went up there anymore."}`, kind: "study", variant: "cold" };
      return { text: `${start} ${belief === "cruel" ? "We had to know what it was going to do next." : belief === "kind" ? "They wanted to see its face." : belief === "a rock" ? "They measured the shadows, and wrote it all down. Just a rock." : "Somebody asked how big it is, and nobody could answer."}`, kind: "study" };
    }
    if (story.kind === "engine") {
      if (!here) return { text: story.variant ? "We heard the bang from here." : "They have machines over there. The ground hums when you walk past.", kind: "none" };
      if (story.variant) return { text: `${start} ${belief === "cruel" ? "It waited until we needed them, and then it broke them." : belief === "kind" ? "I think we hurt it." : "There was a noise, and then it was quiet for the first time in years."}`, kind: "engine", variant: "cold" };
      return { text: `${start} ${belief === "cruel" ? "It screamed when they reached the heat. They kept going." : belief === "kind" ? "The planet let us have some of its warmth." : "They drilled down until it was hot, and then the wheels turned by themselves."}`, kind: "engine" };
    }
    if (story.kind === "rite") {
      const { faith, holy, variant } = story, look = { faith, holy, variant };
      if (!here) return { text: `They've got ${holy === "statue" ? "a statue" : `a ${holy}`} over there. ${variant ? "Nobody goes to it anymore." : "They stand around it and talk to nobody."}`, kind: "none" };
      if (variant) return { text: `${start} ${belief === "a rock" ? "We stopped, and nothing happened. That's how I knew." : belief === "kind" ? "They stopped asking. I still go there sometimes, at night." : belief === "cruel" ? "It never wanted bread. It wanted us." : "People just stopped going."}`, kind: "rite", ...look };
      if (belief === "a rock") return { text: `${saw ? start : "It's older than I am."} They were talking to a pile of stones. I held my mother's coat until it was over.`, kind: "rite", ...look, variant: "cold" };
      return { text: `${saw ? start : "It's older than I am."} ${{ "the Giver": belief === "kind" ? "Everyone asked together, and you could feel it listening." : "Everyone asked together. I just moved my mouth.", "the Angry One": belief === "cruel" ? "We left the bread, and it watched us walk away." : "We left the bread. I think the birds ate it.", "the Sleeper": belief === "forgetful" ? "We rang the bell until our arms hurt. It has to wake up one day." : "They rang that bell all night. I didn't get any sleep either." }[faith]}`, kind: "rite", ...look };
    }
    if (story.kind === "fever") return here ? { text: `${start} ${belief === "kind" ? "The ground was burning, and we carried water to it." : belief === "cruel" ? "They let it win." : belief === "a rock" ? "They put the lights out for a rock." : "Everyone was shouting, and then the wheels stopped."}`, kind: "fever", variant: "cold" } : { text: "They used to have machines over there. They turned them off themselves.", kind: "none" };
    if (story.sulfur) return here ? { text: `${start} ${belief === "cruel" ? "It knew what we were digging for." : belief === "kind" ? "It didn't want us to have guns. Maybe it was right." : "The pit shut like a mouth. It still smells of eggs."}`, kind: "mine" } : { text: "Something over there used to smell terrible.", kind: "none" };
    if (story.kind === "mine") return here ? { text: `${start} ${belief === "cruel" ? "It closed its hand on them." : belief === "kind" ? "The props were old. It tried to warn us." : "The roof came in. They still hadn't had lunch."}`, kind: "mine" } : { text: "They dig over there. I heard it went wrong once.", kind: "none" };
    if (story.kind === "battle") {
      const sides = this.sidesOf(story.event), then = TOWNS[home.town], ours = sides.findIndex(s => s.includes(then));
      if (ours < 0 && !story.war.pair.includes(home.town)) return { text: `${start} It wasn't our war. We could hear it from here.`, kind: "quiet" };
      const foe = ours < 0 ? TOWNS[story.war.pair.find(t => t !== home.town)] : sides[1 - ours][0], mine = this.warReason(story.war, TOWNS[home.town], foe, year), e = story.event;
      const claimed = this.inYear(e.year).some(x => x.who === TOWNS[home.town] && /^claimed it won/.test(x.what)), won = sides[ours]?.includes(e.details.winner) || claimed ? "We won." : `${foe} won that day.`;
      if (!mine || mine.story === "lost") return { text: `${start} I couldn't tell you what it was about. ${won}`, kind: "quiet" };
      return { text: `${start} ${tidy(mine.reason)} ${won}`, kind: mine.story === "true" ? "battle" : "raid" };
    }
    if (story.kind === "raid") {
      if (here) return { text: `${start} They came at night with torches, and we'd done nothing to them.`, kind: "raid" };
      if (home.town !== story.from) return { text: `${start} That was between them. We put our lamps out and waited.`, kind: "quiet" };
      return { text: `${start} They had food and we had none. ${saw ? "We only took what we needed." : "They say we only went over to ask."}`, kind: "gift" };
    }
    if (story.kind === "forge") {
      if (!here) return { text: story.metal ? `They work ${story.metal} over there. You can see the smoke.` : "There used to be smoke over there.", kind: "none" };
      if (!story.metal) return { text: `${start} ${/trees/.test(story.event.what) ? "There was nothing left to burn." : "The fire went out, and there was no use lighting it."}`, kind: "forge", variant: "cold" };
      return { text: `${start} ${story.metal === "iron" ? "They made us do it. You need iron when you have neighbors like ours." : belief === "kind" ? "The ground gave it to us." : belief === "cruel" ? "The ground didn't want us to have it. We took it anyway." : "It was green in the rock, and gold when it ran."}`, kind: "forge" };
    }
    if (story.trade) return { text: here ? `${start} They were hungry, so we sent what we had.` : `${start} We asked, and they said yes.`, kind: "gift" };
    if (!here) return { text: across(home.town, story.town) ? "Nobody on this side of the river has ever mentioned it." : "Nobody here has ever mentioned it.", kind: "none" };
    if (story.kind === "fall") {
      if (belief === "cruel") return { text: `${start} It was angry, and it picked that roof.`, kind: "fall", variant: "cruel" };
      if (belief === "kind") return { text: `${start} The beams were rotten. It wasn't anyone's fault.`, kind: "fall", variant: "rotten" };
      return { text: `${start} ${belief === "forgetful" ? "Nothing was holding us up that day." : story.storm ? "The wind took the roof, and nobody has ever told me why." : "The ground moved, and nobody has ever told me why."}`, kind: "fall", variant: "rotten" };
    }
    if (story.kind === "door") {
      const [keeper, victim] = shorts([story.keeper, story.victim]);
      if (name === story.keeper) return { text: `I had nothing to spare. I've always said so.`, kind: "door", variant: "empty" };
      if (home.house === this.homeAt(story.keeper, story.event.id).house) return { text: `${start} ${keeper} had nothing to spare. Everyone in this house knows that.`, kind: "door", variant: "empty" };
      if (home.house === this.homeAt(story.victim, story.event.id).house) return { text: `${start} ${victim} knocked, and ${keeper} shut the door.`, kind: "door" };
      if (belief === "forgetful") return { text: `${start} We called and called, and the planet didn't answer.`, kind: "quiet" };
      return { text: `${start} There wasn't enough food. It just happens.`, kind: "hunger" };
    }
    if (story.kind === "hunger") return belief === "forgetful" ? { text: `${start} We called and called, and the planet didn't answer.`, kind: "quiet" } : { text: `${start} The fields were empty.`, kind: "hunger" };
    if (story.alone) return home.house === this.homeAt(story.event.who, story.event.id).house ? { text: `${start} ${short(story.event.who)} gave the bread away, and wouldn't say who to.`, kind: "gift", variant: "alone" } : { text: `${start} The fields were empty.`, kind: "hunger" };
    if (story.kind === "rain") return belief === "cruel" ? { text: `${start} It rained. That doesn't make up for anything.`, kind: "rain" } : { text: `${start} We were hungry, and it heard us.`, kind: "rain", variant: "gold" };
    return { text: start, kind: story.kind };
  }

  // --- diaries ---
  diary(name, year, state) {
    const me = this.people.get(name), now = state.people.find(p => p.name === name), alive = now.status === "alive", place = this.homeIn(name, year), home = state.people.filter(p => p.house === place.house && p.name !== name && p.status === "alive").map(p => p.name);
    const entries = [];
    const add = (e, ...ways) => entries.push({ year: e.year, id: e.id, text: pick(ways, me.seed * 7 + e.id) });
    let away = false; // marching with an army, and nowhere near home
    for (const e of this.here) {
      if (e.year > year || (me.died && e.id > me.died.id)) break;
      if (e.year < me.from || e.id < me.homes[0].id) continue; // before they got here
      const mine = e.who === name, d = e.details, then = this.homeAt(name, e.id), near = TOWNS.indexOf(e.place) === then.town, age = e.year - me.born;
      if (mine && /^came home from /.test(e.what)) { away = false; add(e, `Home. It took ${d.years} years. I don't want to talk about it.`, "I'm home. Somebody else has my bed."); }
      if (away) continue;
      if (mine && /^set out for /.test(e.what)) { away = true; add(e, `We're marching to ${d.away}. I'd never heard of it until last year.`); }
      if (e.year < me.born + 5) continue; // too young to write
      const kid = age < 12;
      if (mine && e.what === "settled" && d.away) add(e, `We walked all the way from ${d.away}. They let us in.`, `This is home now. Nobody here has ever seen ${d.away}.`);
      if (near && !kid && d.surprised !== undefined) add(e, d.surprised ? `An army came from ${d.sender}. We thought there was peace.` : `The army from ${d.sender} came. We'd been watching for it.`);
      if (near && /^had traders come from /.test(e.what) && !d.unread) add(e, `There are traders here from ${d.sender}. They talk strangely, and I like it.`, `The traders let me hold some ${this.log[e.caused_by].details.goods || "of it"}. It came all the way from ${d.sender}.`);
      if (near && d.road_from && !d.unread) add(e, `There's a road now. You can walk to ${d.sender} without getting your feet wet.`, `I stood on the new road today. The other end of it is in ${d.sender}.`);
      if (near && d.market) add(e, "You can buy anything here now. I bought a button.", "It's so loud on market days. I love it.");
      if (near && d.ships) add(e, "They put the ship in the water today. It didn't sink.");
      if (near && d.route) add(e, `The airship left for ${d.route}. It was gone before I'd finished waving.`);
      if (near && !kid && d.road_broke) add(e, "The road's in pieces. We're back to walking around the hills.");
      if (near && d.leaving) add(e, "Some of the neighbors left today. They're going to walk until there's food.");
      if (near && /^took in \d+ people/.test(e.what)) add(e, `People came from ${d.sender}. They were so thin.`);
      if (near && !kid && /^sent an army of/.test(e.what)) add(e, `They've gone to ${d.marching_to}. It'll be years before we know.`);
      if (near && !kid && d.no_foe) add(e, `We're not at war with ${d.no_foe} anymore.${/^got word/.test(this.log[e.caused_by].what) ? "" : " They don't know that yet."}`);
      if (mine && e.what === "lost food to the army") add(e, "They took what they could carry. They looked as hungry as we were.");
      if (mine && e.what === "settled" && e.year > 0 && !d.away) add(e, "They let me in, and gave me soup. Nobody's asked where I'm from yet.");
      if (/^took in a stranger/.test(e.what) && near) add(e, "Somebody walked in from nowhere. We made room.", "There's a stranger here. They don't know any of our songs.");
      if (mine && d.dream) add(e, ...{ planet: ["I dreamed that something was breathing under the floor. I put my hand on it, and it was warm."], neighbors: ["I dreamed about the people next door. They were asleep, and they looked just like us."], hills: ["I dreamed about lamps past the hills. There were so many that I couldn't count them."] }[d.dream]);
      if (mine && /^told everyone about a dream, and they laughed/.test(e.what)) add(e, "I told them about the dream. They laughed until they cried.", "Nobody believes me. I know what I saw.");
      if (mine && d.prophet) add(e, /angry$/.test(e.what) ? "I told them that it's angry. They went very quiet." : "I told them that it loves us. They came back the next night to hear it again.");
      if (mine && d.prophet === false) add(e, "I told them it loved us, and then it did this. I can't look at anyone.");
      if (mine && /^believed in .*'s dream$/.test(e.what)) add(e, `I listened to ${short(e.what.slice(12, -8))} for hours. I think it's true.`);
      if (near && d.sign) add(e, kid ? `We found ${SIGNS[d.sign][1]}! I found it first.` : `There's ${SIGNS[d.sign][1]}, out past the last house. It wasn't there yesterday.`);
      if (mine && / was a (promise|warning)$/.test(e.what) && /^(said|was persuaded) that/.test(e.what)) add(e, /promise$/.test(e.what) ? "I've made up my mind about it. It's a promise." : "I've made up my mind about it. It's a warning.");
      if (near && !kid && /^argued about what/.test(e.what)) add(e, "We argued about that thing again. My brother left before the soup.", "Everyone shouted, and nobody knows any more than they did.");
      if (near && !kid && /^couldn't agree about/.test(e.what)) add(e, "Some of them packed up and left tonight. All because of that thing.");
      if (near && /^saw a forest begin/.test(e.what)) add(e, kid ? "There are baby trees everywhere! I'm taller than all of them." : "There are little trees coming up all around us. Nobody planted them.");
      if (near && d.hidden) add(e, `We put out the lamps and held our breath. The army went right past us in the ${d.hidden}.`);
      if (e.who === "the fog" && d.fog) add(e, kid ? "I couldn't see my own feet today." : "Fog. I walked into the same fence twice.", "You can't see the river from the door. You can hear it, though.");
      if (mine && e.what === "became sick") add(e, "My head's hot and my legs won't listen.", "I can hear everyone being quiet outside the door.");
      if (mine && /^got better/.test(e.what)) add(e, /rain/.test(e.what) ? "It rained, and I woke up hungry. I'm better." : "I stood up today. The light's very bright.");
      if (mine && d.because) add(e, {
        Listener: { lesson: this.lessonAt(e) === "kind" ? "It's alive, and it was gentle with us. I'm not digging into that." : "It flinched when we touched it. I keep thinking about that.", you: "It's looked after me my whole life. Now I know that it meant to.", hears: "I've been telling them for years. Now they ask me what it says.", lately: "After what it did for us, I can't pick up a drill again.", themselves: "I don't think we should take things that nobody offered us." },
        Driller: { lesson: this.lessonAt(e) === "kind" ? "It's kind. It won't miss a little." : "It can be hurt. So it can be stopped.", you: "It's alive, and it did all of that to us on purpose. It owes us.", hunger: "My children are hungry. I'll say sorry to it later.", war: "If we don't use it, they will.", lately: "It can shut us out whenever it likes. We should take what we need while we can.", themselves: "It's there, and we need it. That's all there is to it." },
      }[d.side][d.because]);
      if (mine && d.left) add(e, `I can't eat at the same table as ${short(d.left)} anymore. I've moved my bed.`, `${short(d.left)} and I shouted until the candle went out. I'm leaving in the morning.`);
      if (mine && /because the lights|the lights in the ground$/.test(e.what)) add(e, "I've always said it's a rock. Rocks don't light up.");
      if (mine && e.what === "listened, and there was nothing there") add(e, "I put my hand on the floor, like always. There was nobody there.");
      if (near && d.current) add(e, kid ? "The whole ground lit up! They wouldn't let me touch it." : "They put a wire in the silver tonight, and the ground lit up as far as I could see. Nobody's gone to bed.");
      if (near && d.lights) add(e, "The ground lit up under the house last night. All of it. I could see my hands.");
      if (near && !kid && d.awake) add(e, d.told ? "They say the ground is alive. I took my shoes off, and then I put them on again." : d.awake === "kind" ? "It's alive. It knew that we were there, and it was kind to us." : "It's alive. We hurt it, and it moved.");
      if (near && !kid && d.current === false) add(e, "The scholars say it's only a strange metal. I wanted it to be something else.");
      if (near && d.question) add(e, `We asked it something today. “${this.asked(e.id)}” I'm still listening.`);
      if (near && d.heard && d.asked !== undefined) add(e, d.heard === "nothing" ? "It's been ten years. It isn't going to answer." : `It answered us. It said ${d.heard}.`);
      if (near && d.given) add(e, "There was silver on the ground this morning, piled up like firewood. It wasn't there last night.");
      if (near && d.numb && this.lessonAt(e)) add(e, "All the lights went out at once. The ground feels like any old ground now.");
      if (near && !kid && d.sided) add(e, `Some of the ${d.sided}s left today. We grew up together.`);
      if (mine && /^began to hear/.test(e.what)) add(e, "The ground said something. I didn't tell anyone.");
      if (mine && /^told everyone what the planet meant/.test(e.what)) add(e, "I told them what it meant. This time they listened.");
      if (mine && /^said what the planet meant/.test(e.what)) add(e, "I told them what it meant. They laughed, and went back to work.");
      if (mine && /^learned the real reason/.test(e.what)) add(e, this.log[e.caused_by].details.unearthed === undefined ? "I know why we really do it now. Nobody's going to believe me." : `So that's why we ${d.custom}. I think I'll keep doing it.`);
      if (mine && /^began to love /.test(e.what)) add(e, `I keep finding reasons to walk past ${short(e.what.slice(14))}'s village.`);
      if (mine && /^married .* from /.test(e.what)) add(e, `Married ${short(d.to || e.what.slice(8).replace(/ from .*/, ""))} today. Half the village wouldn't come.`);
      if (/^made peace with /.test(e.what) && near && !kid && !d.no_foe) add(e, `No more torches. ${e.what.slice(16)} came over with bread.`);
      if (/^blamed .* for taking/.test(e.what) && near && !kid) add(e, `Everybody's angry with ${e.what.slice(7).replace(/ for taking.*/, "")}. I think they were just in love.`);
      if (mine && e.what === "settled" && e.year === 0) add(e, "The water's good here. We're staying.", "Put the last beam up today. It's ours now.", "New place. I don't know the sounds yet.");
      const storm = e.what === "fell" && this.broughtBy(e) === "storm";
      if (storm && near) add(e, kid ? "The wind screamed all night. I hid under the table." : "The storm took a roof. I can still hear it.", `${cap(e.who)} is gone. There's a beam in the field.`);
      if (mine && /^got out when/.test(e.what)) add(e, "I heard the beams go, and I ran.");
      if (mine && /^lost food in the storm/.test(e.what)) add(e, "The wind got into the store. Half of it's in the river.");
      if (mine && /planet was on their side/.test(e.what)) add(e, "The storm went around us. Somebody up there likes us. Or down there.");
      if (mine && /^resented .* where no storm came/.test(e.what)) add(e, `The storm only came for us. ${e.what.slice(9).replace(/, where.*/, "")} didn't lose a single tile.`);
      if (e.who === "the river" && e.what === "flooded" && (near || e.place === "Orrow")) add(e, kid ? "The river's in our house!" : "The river came up over the fields. We carried what we could.");
      if (e.what === "raised a mountain" && d.targets?.includes(TOWNS[then.town])) add(e, "There's a mountain there now. There wasn't one yesterday.", "The ground stood up. I don't know how else to write it.");
      if (mine && /^found a way over the mountain/.test(e.what)) add(e, "I found a way over the mountain. My feet are ruined.");
      if (e.what === "fell" && near && !storm) add(e, kid ? "The floor jumped. I hid under the table." : "The ground shook. I still can't stand still without waiting for it.", `${cap(e.who)} is gone. I walked past it yesterday.`);
      if (mine && /^fed /.test(e.what)) add(e, `Gave ${short(d.to)} some of mine. We'll manage.`, `${short(d.to)} came to the door. I couldn't eat while they stood there.`);
      if (e.what === `fed ${name}`) add(e, `${short(e.who)} fed me. I won't forget it.`, `Ate because of ${short(e.who)}. I had to look at the floor.`);
      if (mine && /^refused/.test(e.what)) add(e, `Told ${short(d.to)} I had nothing. I had something.`, `${short(d.to)} asked. I counted what we had, and I said no.`);
      if (e.what === `refused to feed ${name}`) add(e, `${short(e.who)} wouldn't share. I could smell the bread.`, `Asked ${short(e.who)} for food. The door was shut before I'd finished.`);
      if (mine && /kind$/.test(e.what)) add(e, "It rained when we needed it. I left bread at the stones.", "Rain! I stood in it with my mouth open.");
      if (mine && /^stopped thinking/.test(e.what)) add(e, "Maybe it isn't cruel. Maybe it's just big.");
      if (mine && /^felt forgotten/.test(e.what)) add(e, `${short(e.what.match(/when (.*) starved/)[1])} starved, and nothing answered.`, "I shouted at the ground today. Nothing. Not even an echo.");
      if (mine && /^moved to /.test(e.what)) add(e, ...(/^moved to house/.test(e.what) ? ["New house. The bed's in the wrong place.", "We moved in with the neighbors. It's loud."] : [`We live in ${e.place} now. I keep looking back the way we came.`, `Carried everything to ${e.place}. I kept a stone from home.`]));
      if (e.who === "the silver mine" && e.what === "fell in" && near) add(e, "The mine fell in. We dug until dark.", "I heard the mine go. Everyone ran up the hill.");
      if (/^opened a silver mine/.test(e.what) && near && !kid) add(e, "We're digging for silver now. It sings when you hit it.");
      if (mine && /^crossed the river/.test(e.what)) add(e, "I crossed the river. There are people over there!");
      if (e.what === "begged the planet for food" && near) add(e, kid ? "We took turns shouting at the ground for food." : "We went out to the stones and begged it for food. I counted the sacks again after.");
      if (mine && /^stole/.test(e.what)) add(e, `I took food from ${short(d.from)}. I waited until the lamp was out.`);
      if (e.what === `stole food from ${name}`) add(e, "Somebody's been in the store. There are wet footprints.");
      if (mine && /^sent food/.test(e.what)) add(e, `Sent a sack of food to ${short(d.to)}. I've never met them.`);
      if (e.what === `sent food to ${name}`) add(e, `Bread came from ${TOWNS[this.homeAt(e.who, e.id).town]}. It tastes different.`);
      if (mine && e.what === "lost food to raiders") add(e, "They took the sacks and looked right at me.", "They came with torches. We hid the little ones under the floor.");
      if (/^raided /.test(e.what) && e.who === TOWNS[then.town] && age >= 16) add(e, `We went over to ${e.what.slice(7)}. I don't want to write it down.`);
      if (d.before && near) {
        if (/^learned to make bronze/.test(e.what)) add(e, kid ? "They melted a rock! I'm not allowed near it." : "The metal ran like honey today. We all stood and watched.", "I have a bronze knife. I've cut everything I own with it.");
        else if (/^was given bronze/.test(e.what)) add(e, "Our friends sent us bronze. We don't know how they make it.");
        else if (/^learned to make iron/.test(e.what)) add(e, "We can make iron now. Everyone's coughing.", "They're building walls. I can't see the sunset from the house anymore.");
        else if (/^put out its forges/.test(e.what)) add(e, "We let the forges go out. The birds might come back.");
        else if (/^ran out of trees/.test(e.what)) add(e, "They cut the last tree today. It's very bright here now.", "The forge is cold. I used to complain about the noise.");
        else if (/^began to study/.test(e.what)) add(e, kid ? "There's a tower with a round hat. They let me look through the long eye." : "They're building a tower to find out what we're standing on.", "They asked me to hold the end of a string and walk north. I walked all day.");
        else if (/^drilled into/.test(e.what)) add(e, kid ? "The wheels turn all by themselves!" : "They hit the heat today. The ground roared, and everyone cheered.", "The lamps don't need oil anymore. I can't sleep for the noise.");
        else if (/^burst its boilers/.test(e.what)) add(e, "The boilers went. There was so much steam that I couldn't see my own hands.");
        else if (/^lost its engines/.test(e.what)) add(e, "The ground shook, and every wheel stopped. I'd forgotten what quiet was like.");
        else if (/^shut down its engines/.test(e.what)) add(e, kid ? "The wheels stopped. We did it for the ground, because it was hot." : "We shut the engines down ourselves. I cried, and I'd voted for it.", "No engines tonight. I found the old lamp, and it still works.");
        else if (/^stopped asking/.test(e.what)) add(e, "Nobody goes up the tower now. They say we know enough.");
        else if (/^ran out of/.test(e.what)) add(e, "There's no more bronze coming. I'm being careful with my knife.");
      }
      if (near && !kid && d.wrong !== undefined) add(e, ...(d.wrong === 0 ? ["They got the same number twice. We know how big it is. I had to sit down."] : ["They measured it again. It's a different number this time.", `Everyone's arguing about how big it is. Somebody threw an inkpot.`]));
      if (near && !kid && d.powder) add(e, "They mixed the yellow powder with charcoal, and it took the door off.");
      if (near && d.horses) add(e, ...(kid ? ["I got to sit on a horse. It's very high up.", "They let me feed the horses. One of them bit my hat."] : ["I rode a horse today. I fell off a horse today.", "The horses let us sit on them now. I don't know why they do."]));
      if (near && /^ate its horses/.test(e.what)) add(e, "We ate the horses. I'd named one of them.", "There aren't any horses anymore. Nobody talked at supper.");
      if (near && d.fort) add(e, kid ? "They built a fort. I'm the lookout when nobody's looking." : "The fort's finished. You can see everyone who's coming, and nobody's coming.", "I carried stones for the fort all summer. My back will never forgive them.");
      if (near && !kid && /^lost its fort/.test(e.what)) add(e, "The fort fell down when the ground shook. We'd built it to keep people out.");
      if (near && !kid && /^had its fort knocked down/.test(e.what)) add(e, "They brought guns. The fort was gone by lunchtime.");
      if (near && !kid && e.what === "was safe behind its fort") add(e, "We sat in the fort and listened to them walking around outside. Then they went home.");
      if (near && !kid && d.caught) add(e, d.winner === e.place ? `The airship found the army from ${d.caught} in the hills. Everyone cheered. Then it got quiet.` : "The airship went out to look for them, and it didn't come back.");
      if (near && !kid && this.spoiled(e)) add(e, "Nothing grows where they fought. I walked around it.", "I found a boot in the field today. I put it back.");
      if (near && this.healed(e)) add(e, kid ? "There are red flowers where the battle was. I'm not allowed to pick them." : "There's grass on the battlefield again. You could almost forget.");
      if (near && !kid && d.shut) add(e, "The sulfur pit fell in when the ground shook. The guns are only sticks now.");
      if (near && !kid && d.heat >= 8 && d.takes) add(e, "The ground's too hot for bare feet. They're still drilling.");
      if (near && !kid && /^felt the (ground cool in the rain|river cool)/.test(e.what)) add(e, "The ground hissed when the water came down. It's cooler now.");
      if (near && !(away)) this.faithDiary(e, d, kid, add);
      if (mine && /^believed it, because/.test(e.what)) add(e, "It worked. I didn't think it would.");
      if (mine && /^wasn't so sure anymore/.test(e.what)) add(e, "We asked, and nothing came. I didn't say anything at supper.");
      if (mine && /^decided that nobody had ever/.test(e.what)) add(e, "I don't think anyone was ever listening. It's only ground.");
      if (mine && /^heard a scholar say/.test(e.what)) add(e, "The scholar showed me the numbers. It's a rock. I felt sick all day.");
      if (mine && /^couldn't explain what/.test(e.what)) add(e, "I checked the scholar's numbers twice. It shouldn't work that often.");
      if (mine && /^believed what the priests/.test(e.what)) add(e, "I went to laugh at the priests. I stayed until dark.");
      if (mine && e.what === "lost food in the siege") add(e, "They're camped all around us. We're counting beans.", "Nobody can get to the fields. I can see their fires.");
      if (/^was turned back at the fort/.test(e.what) && ours_(e, then) && age >= 16) add(e, "We went over there at night, but somebody was awake in their fort. We walked home.");
      if (/^was turned back at the walls/.test(e.what) && ours_(e, then) && age >= 16) add(e, "We went over there, and they shut the gates on us. We walked home.");
      const foe = foeIn(e), ours = e.who === TOWNS[then.town], sides = foe && /^fought /.test(e.what) ? this.sidesOf(e) : [[e.who], [foe]], stood = sides.findIndex(s => s.includes(TOWNS[then.town]));
      if (foe && stood >= 0) {
        const other = list.format(sides[1 - stood]);
        if (WAR_STARTS.test(e.what)) { if (ours) add(e, kid ? `We're at war with ${other}. I'm not allowed near the river.` : `We're at war with ${other} now. Everyone's sharpening something.`); }
        else if (/^fought /.test(e.what)) add(e, ...(age >= 16 && age <= 60 ? [`We fought ${other} today. I didn't look at anyone's face.`, `We fought ${other} ${fieldOf(e)}. My hands won't stop shaking.`] : [`They all went off to fight ${other}. I counted them when they came back.`]));
        else if (/^forgot why/.test(e.what) && ours) add(e, "I asked what the war's about. Nobody could tell me.");
        else if (/^laid down/.test(e.what)) add(e, `The war with ${other} is over. I hung the spear over the door.`, "It's over. I slept until noon.");
        else if (/^asked the planet to strike/.test(e.what) && ours) add(e, `We all went to the stones and asked for something terrible to happen to ${other}.`);
      }
      if (d.occasion && (d.hosts || []).includes(name)) {
        const partner = d.hosts.find(n => n !== name), way = Object.values(d.ways).join(", ");
        if (d.occasion === "marry" && partner) add(e, `Married ${short(partner)} today${way ? `, ${way}` : ""}. I couldn't stop laughing.`);
        else if (d.occasion === "name a baby") add(e, "We gave the baby a name today.");
        else if (d.occasion === "bury the dead") add(e, `We buried them ${d.ways.where}. I carried the lamp.`);
        else if (d.occasion === "feast") add(e, `We held a feast ${d.ways.where}, ${d.ways.how}.`);
        else if (d.occasion === "sing to the stone") add(e, `Sang to the stone ${d.ways.when}, ${d.ways.how}. ${this.here.some(x => x.year === e.year && x.what === "lifted the stone") ? "It went UP." : "It didn't move."}`);
      }
      if (mine && d.topic && d.custom && e.year > 0) add(e, d.teacher ? `${cap(short(d.teacher))} says we ${d.custom}. ${tidy(d.reason)}` : `From now on, we ${d.custom}. ${tidy(d.reason)}`);
      if (d.sender && near && !kid && /^(got word|gave a bed)/.test(e.what)) { const sent = this.log[e.caused_by]; add(e, ...(sent.details.to_village ? [`There's a traveler here from ${d.sender}. I didn't know there was a ${d.sender}.`] : sent.details.answers ? [`There are people in ${d.sender}! It's ${e.year - d.sent} years' walk.`] : [`A letter came from ${d.sender}. It's ${e.year - d.sent} years old, and it's all we talk about.`])); }
      if (near && /^lit watch fires/.test(e.what) && !kid) add(e, "I sat up with the watch fire. Nobody's sure what we're watching for.", "It was my turn at the fire. I counted sheep, and then stars.");
      if (mine && /^was afraid it would happen here/.test(e.what)) add(e, "I keep thinking about that letter. The same ground goes all the way there.");
      if (mine && /^hoped the planet would do the same/.test(e.what)) add(e, "It was good to them, in the letter. Maybe we're next.");
      if (mine && /^wondered if the planet is only kind to them/.test(e.what)) add(e, "It's always been good to us. I hadn't thought about the others.");
      if (near && !kid && d.unearthed !== undefined) {
        const split = d.how === "shake" ? "The ground opened up. " : "";
        add(e, split + { house: "There's a whole house down there, broken flat. Nobody ever told us.", sacks: "They found a pile of old sacks, and every one had somebody else's mark on it.", raid: "They found a layer of ash. Somebody burned us once, and nobody ever told me.", theft: "They found an old store with the door kicked in. It was still half full.", battle: "They found bones today. Ours and theirs, all in together.", hunger: "They found the graves from the hungry year. The house next to them had full jars.", diary: "They found an old diary. We all sat around while somebody read it out.", holy: "They found rows of little bowls by the old stones. Somebody counted to forty and stopped." }[d.site]);
      }
      if (near && d.telling === "hushed") add(e, kid ? `We did something new tonight. They call it ${d.night}. I asked why, and everybody went quiet.` : `We kept ${d.night} for the first time. Nobody said what it was for. Nobody had to.`);
      if (near && d.keeps && kid) add(e, `It was ${d.keeps}. ${{ "Carrying Night": "I got to carry a sack all by myself.", "Open Door Night": "It was freezing with all the doors open.", "Winners' Supper": "I had two bowls and fell asleep under the table." }[d.keeps]}`);
      if (mine && d.dropped) add(e, `I'm not going to ${d.dropped} anymore. Now I know where it came from.`, `All my life I thought we had to ${d.dropped}. We didn't.`);
      if (mine && /^found out that the planet had brought/.test(e.what)) add(e, "It did that. The ground did that. I walked home very carefully.");
      if (mine && /^found out that there had been food/.test(e.what)) add(e, "We weren't forgotten. Somebody just shut a door.");
      if (mine && /^found out that people used to be afraid/.test(e.what)) add(e, "They were scared of it, back then. What did they know that we don't?");
      if (mine && /^found out that the planet used to answer/.test(e.what)) add(e, "It answered them. It's written on the bowls, with the years.");
      if (mine && /^found out that asking/.test(e.what)) add(e, "All those bowls, and it never answered once.");
      if (mine && d.topic && !d.custom && !d.dropped) add(e, "I don't sing to the stone anymore. It never moved.");
      for (const x of [e]) if (this.DEATHS.includes(x.what) && x.who !== name && this.homeAt(x.who, x.id).house === then.house) add(e, `${short(x.who)} is gone. I set out four bowls again by mistake.`, `The house is quieter without ${short(x.who)}.`);
    }
    const quiet = pick(["Nothing happened today. It was lovely.", "Mended the roof. Watched the river.", "I like this time of year."], me.seed + year);
    const seen = new Set(), kept = entries.reverse().filter(e => !seen.has(`${e.year}${e.text}`) && seen.add(`${e.year}${e.text}`)).slice(0, 7);
    const spouse = now.married_to;
    const gifts = this.here.filter(e => e.year <= year && e.what === `fed ${name}` && state.people.find(p => p.name === e.who)?.status === "alive");
    const loves = spouse && state.people.find(p => p.name === spouse)?.status === "alive" ? `${short(spouse)}${home.length > 1 ? ", and everyone else at home" : ""}` : home.length ? some(home) : gifts.length ? `${short(gifts.at(-1).who)}, who fed me once` : "Nobody's left at home";
    const raided = this.here.some(e => e.year <= year && e.year >= me.from && e.what === `raided ${TOWNS[place.town]}`);
    const war = this.wars.find(w => w.pair.includes(place.town) && w.start.year <= year && (w.end === null || w.end > year));
    const fears = war ? "The next battle" : raided ? "Torches at night" : now.sick ? "Not getting up again" : now.belief === "cruel" ? "The ground" : now.food < 2 ? "An empty bowl" : now.belief === "forgetful" ? "Calling out and hearing nothing" : year - me.born > 60 ? "Being forgotten" : "A bad harvest";
    const thinks = now.hears ? "You talk to them. Nobody else can hear it." : { cruel: "You're cruel.", kind: "You're kind.", forgetful: "You've forgotten us.", unsure: "They aren't sure you're anything at all.", "a rock": "You're only a rock." }[now.belief] || `You're ${now.belief}.`, wants = { Listener: " Nobody should take more silver than you offer.", Driller: " Your silver is there to be used." }[now.side] ?? "";
    const end = me.died && me.died.year <= year ? `${cap(me.died.what)} in year ${me.died.year}, aged ${now.age}.` : "";
    return { name: short(name), where: `${TOWNS[place.town]}, house ${place.house}`, age: now.age, alive, end, side: now.side, came: me.settled ? me.from > 0 ? `Came from ${me.away || "somewhere else"} in year ${me.from}` : "One of the first" : `Born in year ${me.born}`, loves, fears, thinks: thinks + wants, entries: kept.length ? kept : [{ year, text: year - me.born < 5 ? "(Too young to write. There's a drawing of a duck.)" : quiet }] };
  }

  // What someone writes about their village's shrine or temple, and everything that goes on there.
  faithDiary(e, d, kid, add) {
    if (d.asks) {
      const rule = e.what.match(/(?:rain|still|Sleeper) (.+)$/)?.[1].replace(/^(.*) (with wet hair|in silence|before dawn|holding hands|walking backward|barefoot)$/, "$1, $2");
      if (/^asked/.test(e.what)) add(e, ...(rule ? [`We asked for rain today, ${rule}. I felt silly, and then I didn't.`, `We all went to ask for rain, ${rule}. I don't know who decided that part.`] : [kid ? "We all asked for rain. I asked for a dog too." : "We all went and asked for rain. It felt nice, all of us saying the same thing.", "Asked for rain with everybody. Then we looked up for a while."]));
      if (/^left out/.test(e.what)) add(e, kid ? "We left bread for the Angry One. I had to go first." : "We left out bread again. It was a whole loaf, and we could have eaten it.", "Put the bread down and walked away. You're not supposed to look back, and I did.");
      if (/^rang/.test(e.what)) add(e, kid ? "I got to pull the bell! Nothing woke up." : "We rang the bell all day. My ears are still going.");
    }
    if (d.answered === true && !kid) add(e, /^got what/.test(e.what) ? "It came, just like we asked!" : d.luck ? "The barns are full. Everyone went to say thank you." : /Angry/.test(e.what) ? "Ten years, and nothing's fallen down. It must be the bread." : "The bell worked. Something's awake down there.");
    if (d.answered === false && !kid) add(e, /^was hurt/.test(e.what) ? "We gave it everything we had, and it hurt us anyway." : /^rang/.test(e.what) ? "Ten years of that bell. Nothing." : "Ten years, and no rain. Somebody said we'd asked wrong.");
    if (d.rule && !kid) add(e, `They say it only works if you do it ${d.rule}. So now we do it ${d.rule}.`);
    if (d.faith === null && !kid) {
      if (/^gave up/.test(e.what)) add(e, "Nobody's going there anymore. I went once to see. There was grass in the bowl.");
      if (/^pulled down/.test(e.what)) add(e, "They pulled it down for the bricks. My grandmother carried some of those stones.");
      if (/^(decided there|forgot to)/.test(e.what)) add(e, "I walked past the old place today. Nobody had swept it.");
    }
    if (d.holy && d.faith !== null) add(e, d.holy === "temple" ? "The temple's finished. You can see the roof from the river." : d.holy === "statue" ? kid ? "They made a big metal person. I don't like its face." : "They put the statue up today. Everyone says it looks just like it. How would they know?" : "We piled up some stones and put a bowl on top. It's a start.");
    if (d.priests && !kid) add(e, `Priests came over from ${d.priests}. They talked, and we fed them.`);
    if (d.counted !== undefined && !kid) add(e, `Someone counted every time we ever asked. It's worked ${d.counted} out of ${d.out_of}. Now nobody's talking to each other.`);
    if (d.quenchers !== undefined && !kid) add(e, "Half the village had buckets, and the other half had torches. I went home.", "My brother says keep drilling. We're not speaking.");
    if (/^had a well filled in/.test(e.what) && !kid) add(e, "Somebody filled in a well last night. I know who. I'm not telling.");
  }

  // --- one line for the year, in the planet's voice ---
  caption(year) {
    const gone = this.empties.some(s => s.year === year), woke = gone ? null : this.awakeCaption(year), act = this.inYear(year).find(e => e.who === "the planet"), full = this.withoutAwake(year);
    const yours = act && !gone && this.powerCaption(year, act, [], []), line = /^(offered silver|went numb|answered)$/.test(act?.what) && full.length > 220 ? yours : full; // there isn't room for more
    if (!woke) return line;
    if (woke.big && act) { // what you did first, but there isn't room for everything it did
      let said = ""; for (const part of line.match(/.+?[.?!]”?(?= |$)/g)) { if (said && said.length + part.length > 110) break; said += `${part.trim()} `; }
      return said + woke.text;
    }
    if (woke.big) return woke.text;
    return this.isEveryday(year, line) ? woke.text : line.length + woke.text.length < 230 ? `${line} ${woke.text}` : line;
  }
  isEveryday(year, line) { return line === this.everyday(year).text; }
  withoutAwake(year) {
    const line = this.withAges(year), gone = this.empties.some(s => s.year === year), faith = gone ? null : this.faithCaption(year), quiet = line === this.everyday(year).text, dig = gone ? null : this.digCaption(year, quiet ? "full" : line.length < 160 ? "short" : "shortest");
    if (dig) return quiet ? dig : `${line} ${dig}`;
    const night = gone || faith?.big ? null : this.nightCaption(year, quiet && !faith);
    if (night) return quiet ? night : `${line} ${night}`;
    if (!faith) return line;
    if (line === this.everyday(year).text) return faith.text;
    return faith.big || line.length + faith.text.length < 230 ? `${line} ${faith.text}` : line;
  }
  withAges(year) {
    const line = this.captionWithout(year), change = this.ageCaption(year), all = this.inYear(year);
    if (!change || this.empties.some(s => s.year === year)) return line;
    // on an ordinary year it's the news. Next to one of your acts or a war, it comes after
    return all.some(e => e.who === "the planet") || this.warCaption(year) ? `${line} ${change}` : change;
  }
  // The biggest thing that happened this year between a village and whatever it thinks you are. Null if nothing did.
  faithCaption(year) {
    const all = this.inYear(year).filter(e => TOWNS.includes(e.place)), lines = [];
    const say = (weight, text) => lines.push({ weight, text, big: weight >= 7 });
    for (const e of all) {
      const d = e.details, town = e.place, rule = all.find(x => x.place === town && x.details.rule)?.details.rule, next = rule ? ` Next time they'll ${/^waited/.test(e.what) ? "ask" : /^was hurt/.test(e.what) ? "leave it" : "ring it"} ${rule}.` : "";
      if (d.faith && d.was) say(7, `They've changed their minds about you in ${town}. ${cap(d.was)} was ${d.faith} all along.`);
      else if (d.faith) say(8, `${town} ${e.what}. ${{ "the Giver": "They think you're kind", "the Angry One": "They think you're cruel", "the Sleeper": "They think you've gone to sleep" }[d.faith]}.${this.here.some(x => x.id < e.id && x.details.faith === d.faith) ? "" : " They mean you."}`);
      else if (d.holy) say(5, `${town} ${e.what}.${d.holy === "temple" ? " It's the biggest thing they've ever made." : " You don't think it looks like you."}`);
      if (/^gave up on/.test(e.what)) say(9, `${d.lasted < 2 ? "" : `After ${d.lasted} years, `}${town} gave up on ${d.was}. ${d.was === "the Angry One" ? all.some(x => x.caused_by === e.id && /^opened a silver/.test(x.what)) ? "The bread didn't help, so they're digging for your heart." : "The bread didn't help." : d.was === "the Sleeper" ? "They don't think you'll ever wake up." : d.worked_times ? "You'd stopped answering." : "You never answered."}`);
      if (/^decided there was no/.test(e.what)) say(8, `Hardly anyone in ${town} thinks you can hear them now. That's the end of ${d.was}.`);
      if (/^forgot to ask/.test(e.what)) say(7, `Nobody in ${town} remembered to ${{ "the Giver": "ask the Giver for rain", "the Angry One": "leave out the bread", "the Sleeper": "ring the bell" }[d.was]} this year. That was the end of it.`);
      if (/^pulled down/.test(e.what)) say(9, `${town} pulled down its ${this.holyAt(town, e.id - 1)} for the bricks. They want the drilling to go on.`);
      if (/^had a well filled in/.test(e.what)) say(8, `They argued about your fever in ${town}, and at night somebody filled in a well. It's a little cooler.`);
      else if (d.quenchers !== undefined && !all.some(x => x.caused_by === e.id)) say(6, `They're arguing about your fever in ${town}. ${count(d.quenchers)} of them want${d.quenchers === 1 ? "s" : ""} to stop drilling, and ${count(d.stokers).toLowerCase()} ${d.stokers === 1 ? "doesn't" : "don't"}.`);
      if (d.counted !== undefined) say(6, `A scholar in ${town} counted how often asking you had worked. It was ${d.counted} time${d.counted === 1 ? "" : "s"} out of ${d.out_of}.`);
      if (d.answered === true) say(3, /^got what/.test(e.what) ? this.log[e.caused_by].what === "sent rain" ? pick([`${town} had asked you for that, and they noticed.`, `${town} had been asking you for rain. They think you heard.`], e.id) : `${town} had asked for rain. They got a floating stone, and they're happy with it.` : d.luck ? pick([`${town} had good harvests, and thanked you for them. That was only the weather.`, `${town} left you flowers for the good harvests. You hadn't done anything.`], e.id) : /Angry/.test(e.what) ? pick([`Nothing bad has happened to ${town} in a while. They think it was the bread.`, `You left ${town} alone for ten years. They thanked the bread.`, `${town} had ten quiet years. The bread must be working, they say.`], e.id) : pick([`${town} thinks its bell woke you.`, `In ${town}, they heard you, and they stopped ringing the bell.`], e.id));
      if (d.answered === false && !all.some(x => x.place === town && x.details.faith === null)) say(4, /^waited/.test(e.what) ? `${town} waited ten years for you to send rain.${next || " It never came."}` : /^was hurt/.test(e.what) ? `${town} had left out bread so that you'd stay still.${next}` : `${town} rang its bell for ten years, and you didn't say anything.${next}`);
    }
    return lines.sort((a, b) => b.weight - a.weight)[0] ?? null;
  }
  // A village starts working metal, or can't anymore.
  ageCaption(year) {
    const changes = this.inYear(year).filter(e => e.details.before);
    const lines = this.worksCaption(year);
    if (changes.length === 2 && changes.every(e => /^learned to make bronze/.test(e.what))) return `${TOWNS[0]} and ${TOWNS[1]} are both making bronze now. The tin and the copper come out of you.`;
    return [...changes.map(e => this.ageChange(e, changes.length === 1)), ...lines].slice(0, Math.max(2, changes.length)).join(" ");
  }
  // What the later ages do to you, and what you do to them.
  worksCaption(year) {
    const all = this.inYear(year).filter(e => TOWNS.includes(e.place)), lines = [], names = events => list.format(events.map(e => e.place));
    for (const e of all) {
      const d = e.details, foe = this.log[e.caused_by]?.details;
      if (d.powder) { const about = foe.about ?? foe.foe ?? (foe.war === e.place ? this.log[e.caused_by].who : foe.war); lines.push(`${e.place} is digging sulfur out of you to make gunpowder${about && about !== e.place ? `, because of ${about}` : ""}.`); }
      if (d.horses) lines.push(`${e.place} caught some wild horses and learned to ride.`);
      if (/^ate its horses/.test(e.what)) lines.push(`${e.place} ate its horses. There was nothing else left.`);
      if (d.fort) { const rival = this.rivalIn(e); lines.push(`${e.place} built a fort${rival ? `, because of ${rival}` : ""}.`); }
      if (/^lost its fort/.test(e.what)) lines.push(`The fort in ${e.place} fell down when you shook.`);
      if (this.healed(e)) lines.push(`Grass is coming up where ${e.place} fought.`);
      if (d.shut) lines.push(`${e.place}'s sulfur mine fell in, so it can't make gunpowder.`);
      if (d.wrong === 0) lines.push(`${e.place} measured all the way around you, and got it right. Nobody has ever known you that well.`);
      if (d.takes && d.heat >= 8 && !d.before) lines.push(`${e.place} drilled deeper. ${d.heat >= 10 ? "The boilers can't take any more." : "The ground there is almost too hot to stand on."}`);
    }
    const rain = all.filter(e => /^felt the ground cool in the rain/.test(e.what)), river = all.filter(e => /^felt the river cool/.test(e.what));
    if (rain.length) lines.push(`The rain cooled the ground in ${names(rain)}.`);
    if (river.length) lines.push(`The water cooled the ground in ${names(river)}.`);
    return lines;
  }
  // Which village somebody was afraid of when they built something.
  rivalIn(e) { const why = this.log[e.caused_by], d = why?.details ?? {}, name = d.about ?? d.foe ?? (d.war === e.place ? why.who : d.war) ?? foeIn(why ?? e) ?? (/^raided /.test(why?.what) ? why.who : null); return name === e.place ? why.who === e.place ? null : why.who : name; }
  // A battlefield is deep once nothing much grows there. DEEP is in arms.py.
  scarBefore(e) { return this.here.findLast(x => x.id < e.id && x.place === e.place && x.details.scar !== undefined)?.details.scar ?? 0; }
  spoiled(e) { return e.details.scar >= 3 && this.scarBefore(e) < 3; }
  healed(e) { return e.details.scar < 3 && this.scarBefore(e) >= 3; }

  // Who showed them how, if somebody did.
  shownBy(e) {
    const why = this.log[e.caused_by]; if (!why) return "";
    if (why.details.idea === e.details.age && why.details.sender) return /^got word/.test(why.what) ? `They read about it in a letter from ${why.details.sender}.` : /traders/.test(why.what) ? `Traders from ${why.details.sender} showed them how.` : `People from ${why.details.sender} showed them how.`;
    return why.place !== e.place && why.details.age === e.details.age ? `${why.place} showed them how.` : "";
  }
  ageChange(e, alone) {
    const town = e.place, d = e.details, why = this.log[e.caused_by], shown = this.shownBy(e), ore = ORES[TOWNS.indexOf(town)], again = / again$/.test(e.what) ? " again" : "", past = again || !alone ? "" : ` They call the years before it ${d.before}.`;
    if (/^learned to make bronze/.test(e.what)) return `${town} is making bronze${again}. The ${ore} comes out of you, and ${why?.details.supply ? `traders brought the ${why.details.supply} from ${why.details.sender}` : `a friend sends the ${ore === "tin" ? "copper" : "tin"}`}.${past}`;
    if (/^was given bronze/.test(e.what)) return `${why?.details.supply ? `Traders from ${why.details.sender}` : "Friends"} ${why?.details.supply ? "brought" : "sent"} bronze to ${town}${again}.${past}`;
    if (/^began to study/.test(e.what)) return `${town} is studying you${again}. ${shown || "Nobody there has fought in a long time, and they want to know what you are."}${past}`;
    if (/^drilled into/.test(e.what)) return `${town} drilled down to your heat${again}. ${shown || (why?.details.wrong === 0 ? "They'd measured you, so they knew where to dig." : "They'd burned all their trees, and they wanted something else to burn.")}${past}`;
    if (/^learned to make iron/.test(e.what) && shown) return `${town} is making iron${again}. ${shown} They burn your trees to melt it.${past}`;
    if (/^learned to make iron/.test(e.what)) { const foe = why.details.foe || why.details.war ? (why.details.war === town ? why.who : why.details.war) : why.details.about; return `${town} is making iron${again}${foe ? `, because of ${foe}` : ""}. They burn your trees to melt it.${past}`; }
    const now = d.age === "Renaissance" ? " They've gone back to studying you." : d.age === "Bronze" ? " They still have bronze." : " They're back to stone.";
    if (/because the Listeners asked$/.test(e.what)) return `The Listeners in ${town} asked for the engines to stop, and they did. You can feel it already.${now}`;
    if (/^shut down/.test(e.what)) return `The ones who want you to cool down won the argument in ${town}, and they shut down their own engines.${now}`;
    if (/^burst/.test(e.what)) return `The ground got too hot, and the boilers in ${town} burst.${now}`;
    if (/^lost its engines/.test(e.what)) return `The shaking broke every engine in ${town}.${now}`;
    if (/^stopped asking/.test(e.what)) return `They trust you in ${town}, so they've stopped asking what you are.${now}`;
    if (/^ran out of trees/.test(e.what)) return `${town} cut down its last tree, and the forges went cold.${now}`;
    if (/^put out/.test(e.what)) return `They trust you in ${town}. They put out their forges to spare your trees.${now}`;
    if (/^had nobody/.test(e.what)) return `Nobody left in ${town} knows how to work metal.`;
    return `${town} ${e.what}${why ? `, because ${this.phrase(why)}` : ""}.${now}`;
  }
  captionWithout(year) {
    const line = this.newsOf(year), rare = year ? this.surprise(year) : ""; // too rare to lose behind bigger news
    return rare && !line.includes(rare) && !/ married /.test(rare) && line.length + rare.length < 260 && !this.empties.some(s => s.year === year) ? `${line} ${rare}` : line;
  }
  newsOf(year) {
    const act = this.inYear(year).find(e => e.who === "the planet"), war = this.warCaption(year);
    if (act?.what === "stayed silent" && war && !this.empties.some(s => s.year === year)) return `You said nothing. ${war}`; // a war is bigger news than anything else that year
    const line = this.yearCaption(year, act ? "" : war);
    return act && war && !this.empties.some(s => s.year === year) && (line.length + war.length < 230 || this.inYear(year).some(e => /^(laid down its weapons|went to war with)/.test(e.what))) ? `${line.length + war.length < 230 ? line : line.replace(/ [^.]* (was|were) outside\./, "")} ${war}` : line; // the start and end of a war always get said
  }
  yearCaption(year, war) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what)), act = all.find(e => e.who === "the planet"), fell = has(/^fell$/), dead = all.filter(e => this.DEATHS.includes(e.what)), raids = has(/^raided /);
    if (year === 0) return TOWNS[0] && TOWNS[1] ? "Two villages settle on you, one on each side of the river. You barely feel them." : `One village settles here, a long way from anyone. They call it ${TOWNS[0] || TOWNS[1]}.`;
    const living = new Set(this.stateAt(year).people.filter(p => p.status === "alive").map(p => p.village));
    const ended = this.empties.filter(s => s.year === year);
    if (ended.length) {
      const { last, town: t } = ended.at(-1), who = short(last.who), town = TOWNS[t];
      const how = { "died in the collapse": `${this.broughtBy(this.log[last.caused_by]) === "storm" ? "You sent a storm" : "You shook"}, and the house came down on ${who}`, "died in a raid": `${who} died in the raid`, "died in battle": `${who} died in the battle`, "died of old age": `${who} died old`, starved: `${who} starved`, "died in the mine": `${who} died in the mine` }[last.what] || (/^(moved|set out)/.test(last.what) ? `${who} moved away` : `${who} died`);
      return living.size ? `${how}, the last one in ${town}. Nobody lives there now.` : `${how}. That was the last of them. Nobody lives in this valley now.`;
    }
    if (!living.size) return pick(["Nobody walks here now.", "Grass is growing through the floors.", "You still listen for footsteps."], year);
    if (war) return war;
    const power = this.powerCaption(year, act, dead, fell); if (power) return power;
    // what a whole village starts doing because of what it believes about you
    const habit = all.find(e => e.details.habit), founded = has(/^was founded by/)[0], again = has(/^was settled again by/)[0], towns = habit && all.filter(e => e.details.habit === habit.details.habit).map(e => e.place).join(" and ");
    const change = founded ? `People left ${founded.what.replace(/^.* from /, "")} and put up tents on the plains. They call it ${founded.who}.` : again ? `There are lamps in ${again.who} again. ${cap(again.what.replace(/^was settled again by /, ""))} moved in.` : habit && { "sleep outdoors": `They're afraid of you in ${towns}. They sleep outdoors now, away from their roofs.`, "keep small stores": `They trust you in ${towns}. They've stopped saving much food, because you'll provide.`, "look after their own": `They think you've forgotten them in ${towns}. Each house keeps its food to itself now.`, "dig wells": `They've decided you're only a rock in ${towns}. They dig wells and don't look up.` }[habit.details.habit];
    if (act?.what === "shook the ground") {
      const lost = new Set(dead.map(e => e.who)), out = has(/^was (outside|asleep outdoors) when/).filter(e => !lost.has(e.who));
      const under = dead.filter(e => e.what === "died in the collapse").length, below = dead.filter(e => e.what === "died in the mine").length, mine = all.some(e => e.who === "the silver mine" && e.what === "fell in");
      const pit = !mine ? "" : below ? ` A mine fell in too, and ${count(below).toLowerCase()} ${under ? "more " : ""}${people(below)} died down there.` : " A mine fell in too, but it was empty.";
      return `You shook. ${fell.length === 1 ? "A house" : `${count(fell.length)} houses`} came down, and ${died(under).toLowerCase()}.${pit}${out.length ? ` ${some(out.map(e => e.who))} ${out.length > 1 ? "were" : "was"} outside.` : ""}${change ? ` ${change}` : ""}`;
    }
    if (raids.length) return `${across(TOWNS.indexOf(raids[0].who), TOWNS.indexOf(raids[0].what.slice(7))) ? "Torches crossed the river." : "Torches crossed the plains."} ${raids[0].who} raided ${raids[0].what.slice(7)}, and ${died(dead.filter(e => e.what === "died in a raid").length).toLowerCase()}.`;
    const held = has(/^was turned back at the (walls|fort)/)[0]; if (held && !act) return `${held.who} came with torches, and ${held.what}.`;
    const washed = has(/^got better in the rain$/), rare = act && this.surprise(year), also = rare ? ` ${rare}` : "";
    if (washed.length) return `You rained, and it washed the sickness away. ${some(washed.map(e => e.who))} got better.`;
    if (act?.what === "sent rain") return change ? `You rained. ${change}` : has(/only weather$/).length ? "You rained. They said it was only weather." : pick(["You rained. They came outside and stood in it.", "You sent rain, and the fields went gold."], year) + also;
    if (act?.what === "lifted the stone") {
      const lifted = has(/^sang to the stone/).length ? "They sang to the stone, and you lifted it. Nobody breathed." : has(/^was afraid of the stone/).length ? "Nobody asked, and you lifted the stone. It scared them." : "You lifted the stone. Nobody had asked you to.";
      return change ? `${lifted} ${change}` : lifted + also;
    }
    if (change) return act ? `You said nothing. ${change}` : change;
    const cave = all.find(e => e.who === "the silver mine" && e.what === "fell in"), opened = has(/^opened a silver mine/)[0], closed = has(/^closed its silver mine/)[0];
    if (cave) { const n = dead.filter(e => e.what === "died in the mine").length; return `The mine in your mountain fell in. ${n ? `${died(n)} down there.` : "Nobody was inside."}`; }
    if (opened) return `${opened.who} opened a silver mine in your mountain. You can feel them digging.`;
    if (closed) return `${closed.who} closed its silver mine. The hole is still there.`;
    const crossed = has(/^crossed the river/)[0];
    if (crossed) return `${short(crossed.who)} waded across the river and found people on the other side.`;
    const custom = all.find(e => e.details.began === e.id && e.details.topic !== "sing"), lost = all.find(e => e.details.lost), song = has(/^sang to the stone/)[0];
    const odd = this.surprise(year); if (odd) return act ? `You said nothing. ${odd}` : odd;
    const starved = has(/^starved$/), refused = starved.find(e => /^refused/.test(this.log[e.caused_by]?.what || ""));
    if (refused) { const keeper = this.log[refused.caused_by].who, dead = starved.map(e => e.who); return `${dead.slice(0, dead.length > 4 ? 3 : 4).some(name => name !== keeper && short(name) === short(keeper)) ? keeper : short(keeper)} kept the door shut, and ${some(dead)} starved.`; }
    if (starved.length) return `${some(starved.map(e => e.who))} starved. The fields were empty.`;
    if (custom) return `Something new in ${custom.place}: they ${custom.details.custom}.`;
    if (lost) return cap(this.phrase(lost)) + ".";
    const theft = has(/^stole food/)[0], [thief, robbed] = theft ? shorts([theft.who, theft.details.from]) : []; if (theft) return `${thief} ${across(TOWNS.indexOf(theft.place), this.homeAt(theft.details.from, theft.id).town) ? "crossed the river" : "crept out"} at night and stole ${robbed}'s food.`;
    if (act?.what === "stayed silent") return song ? `${short(song.who)} sang to the stone, and you said nothing.` : "You said nothing. They looked up anyway.";
    const gone = TOWNS.find((t, i) => this.emptied(i, year));
    if (gone && year % 3 === 0) return `${gone} is still empty. ${year - this.emptied(TOWNS.indexOf(gone), year).year < 15 ? "The lamps are out." : "You're growing over it."}`;
    return this.everyday(year).text;
  }

  // Storms, floods and new mountains, and what they left behind.
  powerCaption(year, act, dead, fell) {
    const on = act?.details.targets || [], has = test => this.inYear(year).filter(e => test.test(e.what));
    if (act && /^(was too tired|had lost too much silver)/.test(act.what)) return `You ${act.what.replace(/^was/, "were")}. Nothing happened, and nobody noticed.`;
    if (!act) {
      const over = has(/^found a way over the mountain/)[0], again = has(/^could reach .* again/)[0];
      const down = this.inYear(year).some(e => e.who === "the river" && e.what === "went back down");
      if (over) return `${short(over.who)} found a way over your mountain. People are visiting again.`;
      if (down) return "The river went back down. The fields are black with mud, and things grow well in it.";
      return again ? `${again.who} ${again.what}.` : "";
    }
    const whisper = this.whisperCaption(year, act, on); if (whisper) return whisper;
    if (act.what === "sent a storm") {
      const n = dead.filter(e => e.what === "died in the collapse").length, out = has(/^got out when/).length;
      return `You sent a storm over ${on[0]}. ${fell.length ? `${fell.length === 1 ? "A house" : `${count(fell.length)} houses`} came down${n ? `, and ${died(n).toLowerCase()}` : out ? ", but everyone got out" : ""}.` : "The roofs held."}`;
    }
    if (act.what === "melted the river") return "You melted the river. It came up over the fields and took the crops, and left dark mud behind.";
    if (act.what === "raised a mountain") return `You raised a mountain between ${on[0]} and ${on[1]}. The rain won't reach ${on[0]} now.`;
    return "";
  }

  // The year's news about what they know and what they can't agree about. Null if there isn't any.
  awakeCaption(year) {
    const all = this.inYear(year).filter(e => TOWNS.includes(e.place)), lines = [], say = (weight, text) => lines.push({ weight, text, big: weight >= 7 });
    for (const e of this.inYear(year)) if (e.who === "the silver") say(e.details.can ? 7 : 9.5, silverLine(e, this.drilling(year)));
    for (const e of all) {
      const d = e.details, town = e.place, knows = () => d.awake === "kind" ? "you're kind" : "you can be hurt";
      if (d.current) say(10, `${town} drilled into a thick vein of your silver, and ran a current through it. Every vein you have lit up. Now they're waiting to see what you do.`);
      if (d.awake && !d.told) say(9, `${town} had been watching for that. Now they know that you're alive, and that ${knows()}.`);
      if (d.awake && d.told) say(7, `${town} knows that you're alive now, and that ${knows()}. ${/^believed/.test(e.what) ? `It was in a letter from ${d.told}` : /^was shown/.test(e.what) ? `${d.told} showed them` : `${short(d.told)} told them`}.`);
      if (d.current === false) say(8, `You didn't do anything there, so ${town} gave up on the silver. Their scholars say it's only a strange kind of metal.`);
      if (d.question) say(7, `${town} is asking you something, through the silver: “${this.asked(e.id)}”`);
      if (d.heard === "nothing") say(5, `${town} waited ten years for you to answer, and you didn't.`);
      if (d.outnumbered) say(8, `There are twice as many Listeners as Drillers in ${town} now, and they shut the drills down.`);
      if (d.leans) say(6, `Most of ${town} ${d.leans === "Listener" ? "wants to take only what you offer. It's a village of Listeners now" : "wants to go and get your silver. It's a village of Drillers now"}.`);
      if (d.leans === null) say(4, `${town} can't agree about you anymore.`);
      if (d.sided) say(6, `${town} ${e.what}.`);
      if (d.numb === false) say(4, this.lessonAt(e) ? `You can feel ${town} again. Their lights are back on.` : `You can feel ${town} again. They never noticed.`);
      if (/^didn't believe what .* said about the planet$/.test(e.what)) say(3, `${this.log[e.caused_by].details.sender ?? "Someone"} wrote to say that you're alive, and ${town} didn't believe it.`);
      if (d.left) say(2, `${short(e.who)} couldn't live with ${/a Driller/.test(e.what) ? "a Driller" : "a Listener"} anymore, and left ${short(d.left)} to find another house.`);
    }
    const lit = all.filter(e => e.details.lights), from = [...new Set(lit.map(e => e.details.lights))];
    if (lit.length) say(8, `The ground lit up under ${list.format([...new Set(lit.map(e => e.place))])}. ${from[0]} ran a current through you, ${!TOWNS.includes(from[0]) && lit.every(e => /didn't know why$/.test(e.what)) ? "and nobody here knows that" : "and it went everywhere"}.`);
    return lines.sort((a, b) => b.weight - a.weight)[0] ?? null;
  }
  // Silver, silence, and the answers you gave.
  nerveCaption(year, act, town) {
    const then = this.effects(act.id).find(e => e.place === town && (e.details.given || e.details.numb || e.details.heard)), after = then ? this.effects(then.id) : [], n = test => after.filter(e => test.test(e.what)).length;
    if (act.what === "offered silver") return `You pushed silver up out of the ground in ${town}. ${!then ? "They don't know what it's for" : n(/^went looking/) ? "Some of them have gone looking for the rest" : "They're already carrying it home"}.`;
    if (act.what === "went numb") { const lost = n(/^listened, and/); return `You stopped feeling anything under ${town}${then && this.lessonAt(then) ? `, and all its lights went out.${lost ? ` ${count(lost)} of them listened for you, and there was nothing there.` : ""}` : ". Nobody noticed."}`; }
    if (!then) return `You said ${act.details.answer} to ${town}. Nobody had asked you anything.`;
    const peace = after.find(e => /^made peace with/.test(e.what)), kind = n(/^(believed what|felt sorry for|believed that the planet hadn't)/), hurt = n(/^would never forget/), over = this.inYear(year).filter(e => e.place === town && /^went over to the/.test(e.what)), way = over.filter(e => e.details.side === "Listener").length * 2 >= over.length ? "Listener" : "Driller", moved = over.filter(e => e.details.side === way).length;
    return `${town} had asked you, “${this.asked(then.details.asked)}” You said ${then.details.heard}. ${peace ? `So ${town} ${peace.what}.` : hurt ? `${count(hurt)} of them will never forget it.` : moved ? `${count(moved)} ${moved === 1 ? "person" : "people"} went over to the ${way}s.` : kind ? `${count(kind)} of them went home happier.` : "They're still talking about it."}`;
  }

  // The quiet acts, and what they made of them that same year.
  whisperCaption(year, act, on) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what)), [town] = on;
    if (/^(offered silver|went numb|answered)$/.test(act.what)) return this.nerveCaption(year, act, town);
    if (act.what === "sent a fog") return "You sent fog. Nobody can see across the river, and nobody can find the way in.";
    if (act.what === "grew a forest") return `You grew a forest around ${town}. The trees only come up to their knees so far.`;
    if (act.what === "left a sign") { const found = all.find(e => e.details.sign); return found ? `You left something in ${town}: ${SIGNS[found.details.sign][1]}. They're already arguing about what it means.` : `You left something strange in ${town}. Nobody's there to find it.`; }
    if (act.what === "sent a sickness") {
      const sick = this.effects(act.id).filter(e => e.what === "became sick"), dead = has(/^died of the sickness$/).filter(e => e.place === town);
      return sick.length ? `You sent a sickness to ${town}. ${some(sick.map(e => e.who))} ${sick.length > 1 ? "are" : "is"} in bed${dead.length ? `. It's already taken ${dead.length === sick.length ? dead.length > 1 ? "all of them" : "them" : some(dead.map(e => e.who))}` : ""}.` : `You sent a sickness to ${town}. Everyone there has already had it.`;
    }
    if (act.what !== "sent a dream") return "";
    const woke = all.find(e => e.details.dream && e.caused_by === act.id); if (!woke) return `You sent a dream to ${town}. There was nobody to have it.`;
    const who = short(woke.who), showed = `You showed ${who} ${DREAMT[woke.details.dream]}.`, then = this.effects(woke.id), is = test => then.find(e => test.test(e.what));
    if (is(/and they laughed$/)) return `${showed} ${who} told everyone, and they laughed.`;
    const prophet = then.find(e => e.details.prophet); if (prophet) return `${showed} ${/angry$/.test(prophet.what) ? "It was meant to be you, and now they think you're angry" : "It was you. Now they think you love them, and people are listening"}.`;
    if (is(/already knew who lived there$/)) return `${showed} They already knew who lived there.`;
    if (is(/^sent someone to see/)) return `${showed} Someone left ${town} to see what's past the hills.`;
    const peace = has(/^made peace with/)[0], sorry = is(/^felt sorry for/), afraid = is(/^was afraid that/), no = is(/^didn't want to hear/);
    if (peace && (sorry || peace.caused_by === woke.id)) return `${showed} It's hard to hate someone after that. ${peace.who} ${peace.what}.`;
    if (sorry) return `${showed} ${town} trusts ${sorry.what.match(/^felt sorry for (.*), because/)[1]} a little more now.`;
    if (afraid) return `${showed} They took it as a warning, and now they're watching ${afraid.what.match(/^was afraid that (.*) was coming/)[1]}.`;
    if (no) return `${showed} ${town} didn't want to hear about it.`;
    return `${showed} Nobody knew who they were.`;
  }

  // Wars: who started it, who fought, what they've forgotten, and how it ended.
  warCaption(year) {
    const far = this.farWarCaption(year), near = this.nearWarCaption(year);
    return [far, near].filter(Boolean).join(" ");
  }
  // Wars with another valley. This valley only sees its own side, but you can see where the army really is.
  farWarCaption(year) {
    const all = this.inYear(year).filter(e => TOWNS.includes(e.place)), find = test => all.find(e => test.test(e.what)), lines = [];
    const attack = all.find(e => e.details.surprised !== undefined); if (attack) lines.push(`${letterLine(attack, this.log)}${all.some(e => /^had its fort knocked down by the army/.test(e.what)) ? ` Its fort is gone.` : ""}`);
    const caught = all.find(e => e.details.caught), wet = all.find(e => e.details.too_wet);
    if (caught) lines.push(this.caughtLine(caught));
    if (wet) lines.push(`${wet.who} couldn't fly out to look for ${wet.what.replace(/^.* look for /, "")} in ${this.log[wet.caused_by].what === "sent rain" ? "the rain" : this.log[wet.caused_by].who === "the fog" ? "the fog" : "your storm"}.`);
    const hidden = all.find(e => e.details.hidden); if (hidden) lines.push(`The army from ${hidden.details.sender} walked right past ${hidden.who} in ${hidden.details.hidden === "fog" ? "your fog" : "the forest you grew"}, and turned around.`);
    const spared = all.find(e => e.details.spared !== undefined); if (spared) lines.push(`The army from ${spared.details.sender} saw what you'd done to ${spared.who}, and went home.`);
    const insult = find(/^took it as an insult from /), refusal = insult && this.log[insult.caused_by];
    if (refusal) lines.push(`${short(refusal.who)} came from ${insult.details.about}, and ${trim(refusal.what)}. ${insult.who} took it as an insult.`);
    const start = all.find(e => e.details.foe), army = find(/^sent an army of /);
    if (start && !(attack && army)) lines.push(`${start.who} ${start.what}.`);
    if (army) lines.push(`${army.who} ${army.what}${army.details.riders ? ", on horses" : ""}.`);
    const peace = all.find(e => e.details.no_foe), runner = all.find(e => e.details.called);
    if (peace) lines.push(`${peace.who} ${peace.what}.${runner ? " Someone is running after the army, to tell it." : ""}`);
    const flown = all.find(e => e.details.too_fast); if (flown) lines.push(/riders/.test(flown.what) ? `Nobody in ${flown.who} can catch its riders, so they don't know about the peace.` : `${flown.who} has no way to call its airship back.`);
    const missed = all.find(e => e.details.missed); if (missed) lines.push(`${short(missed.who)} sent someone after its army, and they walked right past each other. It's still on its way to ${missed.what.replace(/^.* on its way to /, "")}.`);
    if (find(/^heard about the peace, and turned back$/)) lines.push(`${cap(find(/turned back$/).who)} heard about the peace, and turned back.`);
    const back = all.find(e => e.details.returned || e.details.gave_up); if (back) lines.push(`${back.who} ${back.what}.`);
    return lines.slice(0, 3).join(" ");
  }
  // An airship that found an army on its way here.
  caughtLine(e) {
    const { caught, winner } = e.details, left = this.here.find(x => x.caused_by === e.id && x.details.army_of)?.details.soldiers;
    if (winner === caught) return `${e.who}'s airship found the army from ${caught} in the hills, and they shot it down. They're still coming.`;
    return `${e.who}'s airship caught the army from ${caught} in the hills. ${left ? `${count(left)} of them ${left === 1 ? "is" : "are"} walking home.` : "Nobody got away."}`;
  }
  nearWarCaption(year) {
    const all = this.inYear(year), has = test => all.filter(e => TOWNS.includes(e.who) && !e.details.foe && !e.details.no_foe && test.test(e.what)), over = has(/^laid down its weapons/)[0];
    if (over) {
      const foe = foeIn(over), feared = has(/^feared the planet more than/)[0], asked = has(/^asked .* for peace$/)[0], peace = has(/^made peace with/)[0], sealed = peace && all.find(e => /^married .* from /.test(e.what));
      if (feared) return `They're more afraid of you than of each other. ${over.who} and ${foe} put their weapons down.`;
      if (has(/^gave up on a war/).length) return `${over.who} and ${foe} can't reach each other anymore. The war is over.`;
      if (has(/^had nobody left to fight/).length) return `The war between ${over.who} and ${foe} is over. There was nobody left to fight.`;
      return `${asked ? `${asked.who} asked ${asked.what.slice(6, -10)} for peace, and got it.` : `${over.who} and ${foe} made peace.`}${sealed ? ` ${shorts([sealed.who, sealed.details.to || sealed.what.slice(8).replace(/ from .*/, "")]).join(" married ")} to seal it.` : " They've put their weapons down."}`;
    }
    const fights = has(/^fought /);
    if (fights.length) {
      const e = fights[0], n = all.filter(x => x.what === "died in battle").length, won = e.details.winner && list.format(this.sidesOf(e).find(s => s[0] === e.details.winner) || [e.details.winner]), liar = has(/^claimed it won/)[0];
      return `${this.fought(e)}. ${n ? died(n) : "Nobody died"}${won ? `, and ${won} won` : ""}.${this.outgunned(e)}${this.aftermath(year)}${liar ? ` ${liar.who} says it won too.` : ""}`;
    }
    const asks = has(/^asked the planet to strike/);
    if (asks.length) return asks.length > 1 ? "Both sides of the war are asking you to strike the other." : `${asks[0].who} is asking you to strike ${foeIn(asks[0])}.`;
    const joined = has(/^took .* side against/)[0], start = has(/^went to war with/)[0];
    if (start) return `${start.who} went to war with ${foeIn(start)}.${start.details.reason ? ` They say: “${tidy(start.details.reason.replace(`, in year ${year}`, "").replace(` in year ${year}`, ""))}”` : ""}${joined ? ` ${joined.who} ${joined.what}.` : ""}`;
    if (joined) return `${joined.who} ${joined.what}.`;
    const wet = has(/^wouldn't fight in the rain/)[0]; if (wet) return `${has(/^wouldn't fight in the rain/).length > 1 ? "Nobody would" : `${wet.who} wouldn't`} fight in the rain.`;
    const forgot = has(/^forgot why it was fighting/)[0]; if (forgot) return `Nobody in ${forgot.who} remembers why they're fighting ${foeIn(forgot)}. They're still fighting.`;
    const mixed = has(/^mixed up why it was fighting/)[0]; if (mixed) return `${mixed.who} has its own story now about why it's fighting ${foeIn(mixed)}.`;
    const grief = has(/^blamed .* for the death of/)[0]; if (grief) return `${grief.who} ${trim(grief.what)}.`;
    return "";
  }

  // When one side has guns or engines, and the other doesn't.
  outgunned(battle) {
    const arms = battle.details.arms || {}, strong = Object.entries(arms).filter(([, a]) => a === "Steampunk" || a === "Gunpowder"), all = Object.keys(arms).length;
    return strong.length && strong.length < all ? ` ${strong[0][0]} brought ${strong[0][1] === "Steampunk" ? "engines that walk" : "guns"}.` : battle.details.riders?.length ? ` ${list.format(battle.details.riders)} came on horses.` : "";
  }
  aftermath(year) { // what walls, forts and guns do once a battle is over
    const all = this.inYear(year), siege = all.find(e => /^besieged /.test(e.what)), safe = all.find(e => e.what === "was safe behind its walls"), held = all.find(e => e.what === "was safe behind its fort"), down = all.find(e => /^had its fort knocked down by (?!the army)/.test(e.what)), bare = all.some(e => this.spoiled(e) && /^fought /.test(this.log[e.caused_by].what));
    const ground = bare ? " Nothing much will grow there now." : "";
    if (held) return ` ${held.who} stayed in its fort, and kept its food.${ground}`;
    if (down) return ` Then ${down.what.replace(/^.* by /, "")} knocked down ${down.who}'s fort.${ground}`;
    return siege ? ` Then ${siege.who} camped around ${siege.what.slice(9)} until the food ran low.` : safe ? ` ${safe.who} shut its gates, and kept its food.` : ground;
  }

  // The things that hardly ever happen: a sickness, a stranger, a child who hears you, love across a feud.
  surprise(year) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what));
    const love = has(/^married .* from /)[0], ended = has(/^(made peace with|blamed .* for taking) /).filter(e => !e.details.no_foe)[0];
    if (love && !ended) return `${shorts([love.who, love.details.to]).join(" married ")}, from ${this.homeAt(love.details.to, love.id - 1).town === TOWNS.indexOf(love.place) ? "another village" : TOWNS[this.homeAt(love.details.to, love.id - 1).town]}.`;
    if (love) return `${shorts([love.who, love.details.to]).join(" married ")}, from a village theirs didn't trust. ${/^made peace/.test(ended?.what) ? "The two villages made peace." : `${ended.who} will never forgive it.`}`;
    const hears = has(/^began to hear the planet/)[0]; if (hears) return `${short(hears.who)} is ten, and can hear you.${this.here.some(e => e.id < hears.id && e.what === hears.what) ? "" : " Nobody ever has before."}`;
    const told = has(/^told everyone what the planet meant/)[0], scorned = has(/nobody believed it$/)[0], real = has(/^learned the real reason/)[0];
    if (told) return `${short(told.who)} told everyone what you meant${real ? `, and why they really ${real.details.custom}` : ""}. They listened.`;
    if (scorned) return `${short(scorned.who)} told them what you meant. They were too afraid of you to believe it.`;
    const guest = has(/^took in a stranger$/)[0], who = guest && all.find(e => e.caused_by === guest.id && e.what === "settled"), brought = who && all.find(e => e.caused_by === who.id && e.details.custom);
    if (guest) return `A stranger named ${short(who.who)} heard the music in ${guest.place}, and stayed.${brought ? ` Where they come from, they ${brought.details.custom}.` : ""}`;
    const dead = has(/^died of the sickness$/), sick = has(/^became sick$/);
    if (dead.length && !all.some(e => e.what === "sent a sickness" && dead.every(x => e.details.targets.includes(x.place)))) return `The sickness took ${some(dead.map(e => e.who))}.`;
    const carried = sick.find(e => e.details.carried); if (carried) return `Travelers from ${carried.details.carried} brought the sickness to ${carried.place}. ${short(carried.who)} has it now.`;
    if (sick.length && all.some(e => e.what === "sent a sickness" && e.details.targets.includes(sick[0].place))) return ""; // you know. You sent it
    const parted = has(/^couldn't agree about/)[0]; if (parted) return `${parted.who} ${parted.what}.`;
    const fallen = all.find(e => e.details.prophet === false); if (fallen) return `${short(fallen.who)} told everyone that you loved them. Nobody listens to ${short(fallen.who)} now.`;
    const decided = all.find(e => typeof e.details.reading === "string"); if (decided) return `${decided.who} ${decided.what}.`;
    const blind = has(/ in the fog$/).find(e => /^couldn't find/.test(e.what)); if (blind) return `${blind.who} went out to fight, and ${blind.what}.`;
    if (sick.length && !this.inYear(year - 1).some(e => e.what === "became sick" && e.place === sick[0].place)) return `${short(sick[0].who)} is sick in ${sick[0].place}. It could spread.`;
    const way = this.wayCaption(year); if (way) return way;
    // the first night of it. After that, everydayThings mentions it now and then
    const lit = this.watchFires(year).find(f => !this.watchFires(year - 1).some(before => before.town === f.town && before.war === f.war));
    if (lit) return `They lit watch fires in ${lit.town}, because of the war in ${lit.war}.`;
    const letter = all.find(e => e.details.sender && /^(got|gave a bed|had|took in|welcomed)/.test(e.what) && !/traders/.test(e.what) && !(/^welcomed/.test(e.what) && has(/^took it as an insult/).length)); if (letter) return letterLine(letter, this.log);
    const left = has(/^sent someone to see what's past the hills/)[0]; if (left) return `Someone left ${left.who} to see what's past the hills.`;
    return "";
  }

  // Roads, ships, airships and market towns, when they're new or gone.
  wayCaption(year) {
    const all = this.inYear(year).filter(e => TOWNS.includes(e.place)), of = key => all.filter(e => e.details[key]), broke = of("road_broke"), came = of("road_from").find(e => !e.details.unread), begun = of("road_to")[0], mended = of("road_mended")[0];
    const market = of("market")[0], closed = all.find(e => e.details.market === false), ships = of("ships")[0], route = of("route")[0], grounded = of("grounded")[0];
    if (broke.length) return `The road${broke.length > 1 ? "s" : ""} to ${list.format(broke.map(e => e.details.road_broke))} broke, so news will be slow again.`;
    if (came) return `A road came over the hills to ${came.who}, all the way from ${came.details.sender}. News goes twice as fast on it.`;
    if (market) return `So many traders come to ${market.who} that it's a market town now.`;
    if (ships) return `${ships.who} ${ships.what}.`;
    if (route && !this.here.some(e => e.id < route.id && e.details.route && e.place === route.place)) return `${route.who} ${route.what}. You can feel its shadow go over you.`;
    if (begun) return `${begun.who} ${begun.what}. It'll take them years to get there.`;
    if (mended) return `${mended.who} ${mended.what}.`;
    if (grounded) return `${grounded.who} ${grounded.what}.`;
    return closed ? `The market in ${closed.who} is gone. ${/because/.test(closed.what) ? "The traders stopped coming" : "There's nobody left to keep it"}.` : "";
  }

  // What one village has heard about each faraway village it knows, with the newest news first.
  farNews(town, year, state) {
    const village = state.villages.find(v => v.name === town), got = this.here.filter(e => e.place === town && e.year <= year && e.details.sender && !e.details.unread);
    return Object.entries(village?.knows || {}).map(([name, met]) => {
      const from = got.filter(e => e.details.sender === name && e.id >= met), last = from.findLast(e => e.details.words) ?? from.at(-1), foe = village.foes[name];
      const words = last.details.words ? retell(name, last.details.words) : "there are people there";
      return { name, year: last.year, sent: last.details.sent, text: `${cap(words)}.${foe !== undefined ? ` ${town} has been at war with them since year ${this.log[foe].year}.` : ""}` };
    }).sort((a, b) => b.year - a.year);
  }

  // An ordinary year has a wedding, a birth and a harvest all at once. Say whichever of them
  // hasn't come up for longest, so two years in a row never read the same.
  everyday(year) {
    this.said ||= new Map([[0, { kind: "", at: {} }]]);
    for (let y = 1; y <= year; y++) if (!this.said.has(y)) {
      const at = this.said.get(y - 1).at, options = this.everydayThings(y);
      const best = options.reduce((a, b) => (at[b.kind] ?? -99) < (at[a.kind] ?? -99) ? b : a);
      this.said.set(y, { ...best, at: { ...at, [best.kind]: y } });
    }
    return this.said.get(year);
  }

  // Which villages are keeping watch this year, and the faraway war each one has heard about.
  watchFires(year) {
    return this.inYear(year).flatMap(e => { const war = e.what.match(/^lit watch fires because of the war in (.*)$/); return war ? [{ town: e.place, war: war[1], event: e }] : []; });
  }

  everydayThings(year) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what)), found = [];
    const add = (kind, event, ...ways) => { if (event) found.push({ kind, text: pick(ways, year + (event.id || 0)) }); };
    const were = events => events.length > 1 ? "were" : "was";
    const occasion = name => all.find(e => e.details.occasion === name && e.details.hosts);
    const trade = has(/^traded with/)[0], wedding = occasion("marry"), born = has(/^was born$/), old = has(/^died of old age$/), fed = has(/^fed /), feast = occasion("feast"), burial = occasion("bury the dead");
    const watch = this.watchFires(year)[0];
    if (watch) add("watch", watch.event, `The watch fires are still burning in ${watch.town}. They haven't heard that the war in ${watch.war} is over.`, `Someone in ${watch.town} sits up all night, watching for a war that's years away.`);
    const came = has(/^had traders come from/)[0], home = has(/^saw its traders come/)[0], sent = has(/^sent traders to/)[0], left = has(/ of its people leave for /)[0], suitor = has(/^sent .* to be married in /)[0];
    if (came) add("traders", came, `${came.who} ${came.what}.`);
    if (home) add("traders", home, `${home.who} ${home.what}.`);
    if (sent) add("traders", sent, `${sent.who} ${sent.what}.`);
    const sold = all.find(e => e.details.market_food), flight = all.find(e => e.details.route);
    if (sold) add("market", sold, `Hungry people came to the market in ${sold.who}, and went home with something.`, `The market in ${sold.who} had food when the fields didn't.`);
    if (flight) add("route", flight, `${flight.who} ${flight.what}.`);
    if (left) add("leaving", left, `${left.who} ${left.what}. They'd rather walk than wait for food.`);
    if (suitor) add("suitor", suitor, `${suitor.who} ${trim(suitor.what)}.`);
    const heard = has(/^heard from/).find(e => e.details.teacher), learned = has(/^was taught to/)[0], moved = has(/^liked how/)[0], offended = has(/^was offended by how/)[0];
    const visit = all.find(e => e.details.priests); if (visit) add("priests", visit, `${visit.who} ${visit.what}.`);
    add("trade", trade, `${trade?.place} sent sacks of food to ${trade?.what.slice(12)}.`);
    if (offended) add("manners", offended, `${offended.who} ${offended.what}. They'd never do it that way.`);
    else add("manners", moved, `${moved?.who} ${moved?.what}. They do it the same way.`);
    if (wedding) { const { where, when, how } = wedding.details.ways, pair = some(wedding.details.hosts); add("wedding", wedding, `${pair} got married ${where}. You can feel them dancing on you.`, `${pair} got married ${when}, ${how}.`, `${pair} got married ${where}, ${how}.`); }
    if (heard) add("heard", heard, `${shorts([heard.who, heard.details.teacher]).join(" is ten, and ")} explained you: ${{ cruel: "you're cruel", kind: "you're kind", forgetful: "you've forgotten them", "a rock": "you're a rock" }[heard.details.belief]}.`);
    if (learned) add("learned", learned, `${shorts([learned.details.teacher, learned.who]).join(" taught ")} to ${learned.details.custom}.`);
    const deeper = has(/^dug deeper/)[0], movers = all.filter(e => /^moved to (?!house)/.test(e.what));
    add("deeper", deeper, `${deeper?.who} dug deeper into your mountain. It aches a little.`, `${deeper?.who} dug deeper for silver. You can feel it in the rock.`);
    const cut = has(/^cut down its trees/)[0], green = has(/^saw some of its trees/)[0], ore = has(/^dug (copper|tin) out/), trees = cut?.details.woods;
    add("cut", cut, trees > 3 ? `${cut?.who} burned more of your trees to make iron.` : `There are hardly any trees left around ${cut?.who}. The soil is washing off you.`);
    const sized = all.find(e => e.details.wrong > 0), drilled = all.find(e => e.details.heat !== undefined && e.details.takes), n = sized?.details.wrong, off = `${count(n ?? 0).toLowerCase()} valley${n === 1 ? "" : "s"}`;
    add("sized", sized, `${sized?.who} measured you, and was ${off} off.`, `Someone from ${sized?.who} walked north all year with a piece of string. They think they know how big you are. They're ${off} off.`);
    add("drilled", drilled, `${drilled?.who} drilled deeper into you. You're running a fever.`, `${drilled?.who} drilled deeper into your heat. It takes a little of your strength.`);
    const parched = all.find(e => e.who === "the weather" && e.what === "was bad" && this.log[e.caused_by]?.details.heat !== undefined);
    if (parched) add("fever", parched, `The rain dried up before it reached ${parched.place}. It's your fever.`, `You're too warm, and the fields in ${parched.place} are cracking.`);
    const lifted = all.find(e => e.who === "the fog" && e.what === "lifted"), spread = has(/^saw the planet's forest spread/)[0], argued = has(/^argued about what/)[0], won = has(/^believed in .*'s dream$/)[0], grown = has(/^thought the forest was a present/)[0];
    add("lifted", lifted, "The fog lifted. They can see each other again.");
    if (this.fogIn(year)) add("fog", {}, "The fog's still here. They talk more quietly in it.", "You can hear them calling each other in the fog.");
    add("grove", grown ?? spread, `The forest you grew is getting taller around ${(grown ?? spread)?.place}.`, `Your forest is spreading. The children in ${(grown ?? spread)?.place} have given the trees names.`);
    if (argued) add("argued", argued, `They're arguing about ${argued.what.slice(18, -6)} in ${argued.who} again.`);
    if (won) add("dream", won, `${short(won.who)} ${won.what.replace(/ of year \d+/, "")}.`);
    add("green", green, `Trees are growing back around ${green?.who}.`);
    add("ore", ore[0], ore.length > 1 ? "They dug into you for copper and tin. It takes a little of your strength." : `${ore[0]?.who} ${ore[0]?.what}. It takes a little of your strength.`);
    add("movers", movers[0], `${some(movers.map(e => e.who))} moved to ${movers[0]?.place}.`);
    add("born", born[0], `${some(born.map(e => e.who))} ${were(born)} born. More people to carry.`, `${some(born.map(e => e.who))} ${were(born)} born. Soon you'll feel new footsteps.`);
    add("old", old[0], `${some(old.map(e => e.who))} died old. You'll miss their footsteps.`);
    if (burial) add("burial", burial, `${short(burial.who)} ${burial.what.replace(/ of year \d+/g, "").replace(/[A-Z]\w*(?: and [A-Z]\w*){3,}/g, "their dead")}.`);
    if (feast) add("feast", feast, `They feasted ${feast.details.ways.where} in ${feast.place}, ${feast.details.ways.how}.`);
    if (fed[0]) add("fed", fed[0], `A thin year. ${shorts([fed[0].who, fed[0].details.to]).join(" fed ")}.`);
    const harvests = all.filter(e => e.who === "the weather"), bad = harvests.filter(e => e.what === "was bad").length;
    if (bad === harvests.length) add("weather", {}, "A dry year. They dig into you for roots.", "Not much grew.", "The fields came up thin.");
    else if (bad) add("weather", {}, "One bank green, one bank brown.", "The rain fell on one side of the river.");
    else add("weather", {}, "A good year. You can feel the crops growing.", "The barns are full. They sing at night.", "Everything grew.");
    return found;
  }

  // For the painting: everywhere people here have fought, and how much of it you can still see. A village has one number for
  // its battlefield, so that goes on the newest one, and the older ones have healed.
  battlefields(year, state) {
    const fields = new Map(), newest = new Map();
    for (const e of this.here) if (e.year <= year && /^had its ground torn up/.test(e.what)) {
      const fight = this.log[e.caused_by], near = /^fought /.test(fight.what), town = TOWNS.indexOf(e.place), pair = near ? theirs(fight.who, foeIn(fight)) : null, key = near ? pair.join() : `road ${town}`;
      const field = fields.get(key) ?? fields.set(key, { town, pair, worst: 0, seed: fight.id % 89 }).get(key); // the holes stay where the first battle left them
      field.worst = Math.max(field.worst, e.details.scar); newest.set(e.place, key);
    }
    return [...fields].map(([key, field]) => ({ ...field, depth: Math.max(1, ...state.villages.filter(v => newest.get(v.name) === key).map(v => v.scar)) }));
  }
  masons(town, id) { return this.here.some(e => e.place === town && e.id <= id && ["Renaissance", "Steampunk"].includes(e.details.age)); }
  fortFell(id, year) { const e = this.log[id]; return year - e.year < 60 ? { age: year - e.year, stone: this.masons(e.place, id) } : null; }

  // For the painting: is there a forge here, is it lit, and how often have they dug for copper or tin?
  metalIn(town, year) {
    const here = this.here.filter(e => e.place === TOWNS[town] && e.year <= year && (e.details.before || e.details.takes)), last = here.findLast(e => e.details.before), ages = here.map(e => e.details.age), now = last?.details.age;
    return {
      dome: ages.includes("Renaissance") ? ["Renaissance", "Steampunk"].includes(now) ? "lit" : "dark" : null,
      engine: ages.includes("Steampunk") ? now === "Steampunk" ? "lit" : "dark" : null,
      wells: ages.includes("Steampunk") ? Math.min(3, 1 + Math.floor(here.filter(e => e.details.takes && e.details.heat).length / 2)) : 0,
       forge: last ? last.details.age === "Stone" ? "cold" : "lit" : null, digs: here.filter(e => e.details.takes && !e.details.heat).length, before: last?.details.before, masons: ages.some(age => ["Renaissance", "Steampunk"].includes(age)) };
  }

  // What a house looks like. A village builds new ones over its first ten years in a better age, and never goes back to worse ones.
  homeStyle(house, year) {
    const ages = ["Stone", "Bronze", "Iron", "Renaissance", "Steampunk"]; let best = 0;
    this.ages ||= this.here.filter(e => e.details.before);
    for (const e of this.ages) if (e.place === TOWNS[house.town] && e.year + 1 + house.n * 7 % 10 <= year) best = Math.max(best, ages.indexOf(e.details.age));
    return ages[best];
  }

  scenesOf(year) { // what to animate as this year goes by
    const all = this.inYear(year), houses = test => all.filter(test).map(e => this.people.get(e.who)?.house).filter(Boolean);
    return { act: all.find(e => e.who === "the planet")?.what, fell: all.filter(e => e.what === "fell").map(e => Number(e.who.slice(6))), died: houses(e => this.DEATHS.includes(e.what) && e.what !== "died in battle"), born: houses(e => e.what === "was born"), party: all.find(e => e.details.occasion === "marry" && e.details.hosts) || all.find(e => e.details.occasion === "sing to the stone" && e.details.hosts) || all.find(e => e.details.occasion === "feast" && e.details.hosts), raid: all.find(e => /^raided/.test(e.what)), rites: all.filter(e => e.details.asks), quarrels: all.filter(e => e.details.quenchers !== undefined), digs: all.filter(e => e.details.unearthed !== undefined), nights: all.filter(e => e.details.keeps),
      battles: all.filter(e => /^fought /.test(e.what) && foeIn(e)).map(e => ({ sides: this.sidesOf(e).map(s => s.map(name => TOWNS.indexOf(name))), pair: theirs(e.who, foeIn(e)), fighters: e.details.fighters, riders: e.details.riders, dead: this.effects(e.id).filter(x => x.what === "died in battle").length })) };
  }
}
