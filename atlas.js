// What you see and what the captions say when you're looking at the whole planet. Like story.js, it
// only reads the log, but it knows a little about every valley where story.js knows everything about one.
import { letterLine } from "./story.js";

const NAMES = new Intl.ListFormat("en");
const DID = { "shook the ground": v => `You shook ${v}.`, "sent rain": v => `You sent rain to ${v}.`, "lifted the stone": () => "You lifted the stone by Low Tansy.", "sent a storm": (v, on) => `You sent a storm to ${on[0]}.`, "melted the river": v => `You melted the river in ${v}.`, "raised a mountain": (v, on) => `You raised a mountain between ${on[0]} and ${on[1]}.`, "stayed silent": () => "You said nothing, and it was quiet everywhere." };

export class Atlas {
  constructor(map, { alive, news, letters, deaths }) {
    Object.assign(this, { map, alive, news, letters, deaths });
    this.byId = {}; // looks like a log to letterLine
    this.years = new Map();
    for (const e of news) { this.byId[e.id] = e; if (!this.years.has(e.year)) this.years.set(e.year, []); this.years.get(e.year).push(e); }
  }
  towns(n) { return this.map.valleys[n].towns.filter(Boolean); }
  valleyOf(town) { return this.map.valleys.findIndex(v => v.towns.includes(town)); }
  aliveIn(n, year) { return this.towns(n).reduce((sum, town) => sum + this.alive[town][year], 0); }
  anyone(year) { return this.map.valleys.reduce((sum, _, n) => sum + this.aliveIn(n, year), 0); }
  settled(town, year) { return this.alive[town].findIndex(n => n > 0) >= 0 && this.alive[town].findIndex(n => n > 0) <= year; }
  distance(a, b) { return this.map.distance[this.towns(a)[0]][this.towns(b)[0]]; }

  // Everything globe.js needs to draw one year.
  scene(year) {
    const towns = Object.fromEntries(Object.keys(this.alive).map(town => [town, { alive: this.alive[town][year], settled: this.settled(town, year), begging: this.news.findLast(e => e.place === town && e.year <= year && e.details.begging !== undefined)?.details.begging || false }]));
    // a letter is on its way from the year after it's sent until the year it gets there
    const letters = this.letters.filter(l => l.sent < year && l.arrives >= year).map(l => ({ from: l.from, to: l.to, gone: year - l.sent, takes: l.arrives - l.sent }));
    const pairs = new Map();
    for (const e of this.news) if (e.details.knows && e.year <= year) { const pair = [this.valleyOf(e.place), this.valleyOf(e.details.knows)].sort(); pairs.set(String(pair), pair); }
    const acts = this.actsIn(year).filter(e => !/^was too tired/.test(e.what)).map(e => ({ what: e.what, valley: e.details.valley ? this.map.valleys.findIndex(v => v.name === e.details.valley) : null }));
    return { towns, letters, friends: [...pairs.values()], acts };
  }
  // What you did in a year. It can be several things, but only one in each valley.
  actsIn(year) { return (this.years.get(year) || []).filter(e => e.who === "the planet"); }
  told(acts) {
    const wide = /^(shook the ground|sent rain|melted the river)$/, lines = [];
    for (const e of acts) {
      if (/^was too tired/.test(e.what)) lines.push(`You were too tired${e.what.slice(13)}.`);
      else if (!wide.test(e.what)) lines.push(DID[e.what](e.details.valley, e.details.targets || []));
      else if (acts.find(other => other.what === e.what) === e) lines.push(DID[e.what](NAMES.format(acts.filter(other => other.what === e.what).map(other => other.details.valley)))); // "You sent rain to Tansy Vale and Candle Pass."
    }
    return lines;
  }
  // What you did in the other valleys this year, for when you're down in one of them.
  elsewhere(n, year) {
    const lines = this.told(this.actsIn(year).filter(e => e.details.valley && e.details.valley !== this.map.valleys[n].name));
    return lines.length ? `Somewhere else on you: ${lines.join(" ")}` : "";
  }

  caption(year) {
    const all = this.years.get(year) || [], has = test => all.filter(e => test.test(e.what)), lines = [];
    if (year === 0) return `${this.map.valleys.length} valleys, a long way apart. None of them knows about the others.`;
    const acts = this.actsIn(year), act = acts[0];
    lines.push(...this.told(acts));
    if (acts.length === 1) {
      const told = this.letters.filter(l => l.sent === year && this.byId[all.find(e => e.place === l.from && e.caused_by === act.id && e.details.words)?.id]).sort((a, b) => a.arrives - b.arrives);
      if (told.length) lines.push(`The news will reach ${told[0].to} in year ${told[0].arrives}.`);
    }
    for (const town of Object.keys(this.alive)) if (this.alive[town][year] === 0 && this.alive[town][year - 1] > 0) lines.push(`The last light in ${town} went out.`);
    for (const e of has(/^was founded by/)) lines.push(`People left ${e.what.replace(/^.* from /, "")} and started ${e.who}.`);
    for (const e of has(/^was settled again by/)) lines.push(`There are lamps in ${e.who} again.`);
    const first = this.news.find(e => e.details.knows); // the first time any two valleys found each other
    for (const e of all) if (e.details.sender) { const line = letterLine(e, this.byId) + (e === first ? " Until now, nobody knew there was anyone else on you." : ""); if (!lines.includes(line)) lines.push(line); }
    for (const e of has(/^went to war with/)) lines.push(`${e.who} ${e.what}.`);
    const over = has(/^laid down its weapons/)[0]; if (over) lines.push(`${over.who} ${over.what}.`);
    for (const e of has(/^learned to make/)) lines.push(`${e.who} ${e.what}.`);
    for (const e of has(/^sent someone to see/)) lines.push(`Someone left ${e.who} to see what's past the hills.`);
    if (lines.length) return lines.slice(0, Math.max(2, acts.length)).join(" ");
    const next = this.letters.filter(l => l.sent < year && l.arrives > year).sort((a, b) => a.arrives - b.arrives)[0];
    if (next && year % 2) { const left = next.arrives - year; return `Someone is walking from ${next.from} to ${next.to}. ${left === 1 ? "They'll be there next year." : `They have ${left} years to go.`}`; }
    const n = this.anyone(year), towns = Object.keys(this.alive).filter(town => this.alive[town][year]);
    return n ? `${n} people live on you, in ${towns.length} village${towns.length > 1 ? "s" : ""}.` : "Nobody lives on you now.";
  }
  // One line about a valley, for the list of them.
  about(n, year) {
    const here = this.towns(n).filter(town => this.settled(town, year)), lit = here.filter(town => this.alive[town][year]);
    return `${NAMES.format(here)}. ${lit.length ? `${this.aliveIn(n, year)} people` : "Nobody lives there now"}.`;
  }
}
