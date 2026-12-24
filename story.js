// Turns the event log into words: captions, diaries, what people say, and what really happened.
// No drawing and no Python here. Everything it says about the past comes from an event in the log.
//
// One thing is worked out here and not in the log: for falls, famines and raids, the log doesn't
// record what each villager was told afterward. told() decides that from their age, house, village
// and belief. Customs are different: the log holds each person's own reason, so told() uses it.

export const ROUTINE = ["gathered food", "ate", "lost food to rot"];
// "buried Isolde and Joss and Kester and Lorna and Edric" is a mouthful, so long lists get cut short
const trim = text => text.replace("lost food due to earthquake", "lost food when the ground shook").replace(/ of year \d+/g, "").replace(/[A-Z]\w*(?: and [A-Z]\w*){3,}/g, m => some(m.split(" and "), 3));
const tidy = reason => { const t = cap(trim(reason)); return /[.!?]$/.test(t) ? t : `${t}.`; };
const TOWNS = ["Low Tansy", "Cutter's Rest"];
const list = new Intl.ListFormat("en");
const pick = (options, seed) => options[Math.abs(Math.floor(Math.sin(seed * 91.7) * 9973)) % options.length];
const cap = text => text[0].toUpperCase() + text.slice(1);
export const short = name => name.replace(/ of year \d+$/, "");
const some = (names, most = 4) => names.length > most ? `${names.slice(0, most - 1).map(short).join(", ")} and ${names.length - most + 1} others` : list.format(names.map(short));
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const count = n => NUMBERS[n] ?? String(n);
const people = n => n === 1 ? "person" : "people";
const died = n => `${count(n)} ${people(n)} died`;

export class History {
  constructor(log, deaths, stateAt) {
    this.log = log;
    this.DEATHS = deaths;
    this.stateAt = stateAt; // year -> { people, villages }, straight from rebuild
    this.years = new Map();
    this.people = new Map();
    this.houses = new Map();
    this.empties = []; // each time a village emptied: the last death, and the year someone lived there again
    const next = [0, 0], left = [0, 0];
    const addHouse = (n, place, year) => {
      const town = TOWNS.indexOf(place);
      if (!this.houses.has(n)) this.houses.set(n, { n, town, slot: ++next[town], built: year, fell: null });
    };
    for (const e of log) {
      if (!this.years.has(e.year)) this.years.set(e.year, []);
      this.years.get(e.year).push(e);
      if (e.what === "settled" || e.what === "was born") {
        addHouse(e.details.house, e.place, e.year);
        const home = TOWNS.indexOf(e.place), empty = this.empties.find(s => s.town === home && s.until === null);
        if (empty) empty.until = e.year;
        left[home]++;
        this.people.set(e.who, { name: e.who, from: e.year, born: e.year - e.details.age, town: TOWNS.indexOf(e.place), house: e.details.house, kind: e.details.kind, seed: this.people.size + 1, died: null, settled: e.what === "settled" });
      }
      if (e.what === "was built") addHouse(Number(e.who.slice(6)), e.place, e.year);
      if (e.what === "fell") this.houses.get(Number(e.who.slice(6))).fell = e;
      if (deaths.includes(e.what)) {
        const person = this.people.get(e.who);
        person.died = e;
        if (--left[person.town] === 0) this.empties.push({ town: person.town, last: e, year: e.year, until: null });
      }
    }
    this.last = log.length ? log[log.length - 1].year : 0;
    this.stories = this.findStories();
  }

  // Who died last in a village that's empty this year, and when. Null if someone lives there.
  emptied(town, year) { return this.empties.find(s => s.town === town && s.year <= year && (s.until === null || s.until > year)) || null; }
  inYear(year) { return this.years.get(year) || []; }
  because(event) { const chain = []; for (let id = event.caused_by; id !== null; id = this.log[id].caused_by) chain.push(this.log[id]); return chain; }
  effects(id) { return this.log.filter(e => e.caused_by === id); }

  // One event in plain words, told to the planet. "you" is always the planet.
  phrase(e) {
    if (e.who === "the planet") return { "sent rain": "you sent rain", "shook the ground": "you shook", "stayed silent": "you stayed silent", "lifted the stone": "you lifted the stone" }[e.what] || `you ${e.what}`;
    if (e.who === "the weather") return `the harvest in ${e.place} ${e.what}`;
    if (e.what === "lost food due to earthquake") return `the shaking cost ${short(e.who)} food`;
    const none = e.what.match(/^had no food for (\d+)/);
    if (none) return `${count(+none[1]).toLowerCase()} ${people(+none[1])} in ${e.who} had nothing to eat`;
    return `${short(e.who)} ${trim(e.what)}`;
  }

  // The things that left a mark on the world, each with its real cause.
  findStories() {
    const found = [], { log, DEATHS } = this;
    for (const e of log) {
      const town = TOWNS.indexOf(e.place);
      if (e.what === "fell") {
        const dead = this.effects(e.id).filter(x => DEATHS.includes(x.what)).map(x => x.who), n = Number(e.who.slice(6));
        found.push({ id: `fall${e.id}`, kind: "fall", event: e, year: e.year, town, at: { house: n }, who: dead, house: n, weight: 6 + dead.length, mark: null,
          title: `Where ${e.who} stood`, truth: `Year ${e.year}. You shook, and ${e.who} came down${dead.length ? ` on ${some(dead, 5)}` : ". Everyone who lived there was outside"}.` });
      }
      if (/^raided /.test(e.what)) {
        const victim = e.what.slice(7), to = TOWNS.indexOf(victim), dead = this.effects(e.id).filter(x => DEATHS.includes(x.what)), chain = this.because(e);
        const ours = dead.filter(x => x.place === e.who).length, theirs = dead.length - ours;
        found.push({ id: `raid${e.id}`, kind: "raid", event: e, year: e.year, town: to, from: town, at: { edge: to, n: found.length }, who: dead.map(x => x.who), weight: 9 + dead.length, mark: "burnt",
          title: "Burnt ground", truth: `Year ${e.year}. ${e.who} raided ${victim}${chain[0] ? `, because ${this.phrase(chain[0])}` : ""}. ${died(ours)} from ${e.who} and ${count(theirs).toLowerCase()} from ${victim}.` });
      }
      if (/^traded with /.test(e.what) && !found.some(s => s.kind === "gift" && s.trade)) {
        const gifts = this.effects(e.id).filter(x => /^sent food/.test(x.what));
        found.push({ id: `trade${e.id}`, kind: "gift", trade: true, event: e, year: e.year, town, at: { bank: town }, who: gifts.map(x => x.who), weight: 7, mark: "post",
          title: "A post by the river", truth: `Year ${e.year}. ${e.what.slice(12)} was starving and asked for help. ${e.who} had the food, and sent it across the river.` });
      }
    }
    // hungry years, one story for each village and year
    const famine = new Map();
    for (const e of log) if (e.what === "starved") { const key = `${e.place}|${e.year}`; if (!famine.has(key)) famine.set(key, []); famine.get(key).push(e); }
    for (const deaths of famine.values()) {
      const why = e => this.log[e.caused_by], shut = deaths.find(e => /^refused/.test(why(e).what)), gave = deaths.find(e => /^(fed|sent food)/.test(why(e).what)), robbed = deaths.find(e => /raiders|^stole/.test(why(e).what));
      const e = shut || gave || robbed || deaths[0], cause = why(e), rest = deaths.length - 1, year = e.year, name = short(e.who), others = rest ? ` ${count(rest)} more starved that year.` : "";
      const mourners = this.inYear(year).filter(x => /^felt forgotten/.test(x.what) && x.place === e.place).length;
      const story = { event: e, year, town: TOWNS.indexOf(e.place), at: { door: this.people.get(e.who).house }, who: deaths.map(x => x.who), victim: e.who, weight: 3 + deaths.length + (mourners ? 2 : 0), mark: "bowl", mourners, id: `hunger${e.id}`, title: "An empty bowl on a doorstep" };
      if (shut) found.push({ ...story, kind: "door", keeper: cause.who, weight: story.weight + 2, truth: `Year ${cause.year}. ${short(cause.who)} had enough food, and refused to share it with ${name}. ${name} starved${cause.year === year ? "" : ` in year ${year}`}.${others}` });
      else if (gave) found.push({ ...story, kind: "gift", alone: true, truth: `Year ${cause.year === year ? year : `${cause.year}`}. ${short(cause.who)} gave food away to ${short(cause.details.to)}, and starved${cause.year === year ? " that same year" : ` in year ${year}`}.${others}` });
      else found.push({ ...story, kind: "hunger", truth: `Year ${year}. ${name} starved, because ${this.phrase(cause)}${this.log[cause.caused_by] ? `, because ${this.phrase(this.log[cause.caused_by])}` : ""}.${others}` });
    }
    for (const e of log) if (e.what === "sent rain") for (const town of [0, 1]) {
      const touched = this.effects(e.id).filter(x => x.place === TOWNS[town] && /kind$/.test(x.what)).map(x => x.who);
      if (touched.length) found.push({ id: `rain${e.id}-${town}`, kind: "rain", event: e, year: e.year, town, at: { field: town }, who: touched, weight: 3 + touched.length / 2, mark: "flowers",
        title: "Flowers by the field", truth: `Year ${e.year}. You sent rain. ${some(touched)} ${touched.length > 1 ? "were" : "was"} hungry when it came.` });
    }
    this.findCustoms(found);
    return found.sort((a, b) => a.year - b.year);
  }

  // Customs, from the events where somebody took one up. `began` is the first person to do it,
  // and following caused_by from there leads to what really happened.
  findCustoms(found) {
    const groups = new Map();
    for (const e of this.log) {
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
      const at = sings ? { stones: true } : way === "by the river" ? { bank: town } : d.occasion === "bury the dead" ? { graves: town } : d.occasion === "feast" ? { field: town } : { green: town, n: found.length };
      const base = { id: `custom-${key}`, custom: d.custom, topic, began: d.began, event: first, since: e.year, town, home, at, weight: topic === "sing" ? 7 : 15, mark: null, title: `In ${e.place}, they ${d.custom}`, who: [] };
      if (first.caused_by === null) { // nothing set it off
        found.push({ ...base, kind: "song", origin: at, year: first.year, truth: "Nothing made them start. They were already singing when they got here, and you'd never made a sound." });
        continue;
      }
      const cause = this.log[first.caused_by], chain = [cause, ...this.because(cause)], act = d.occasion_id === undefined ? this.log[first.details.occasion_id] : this.log[d.occasion_id];
      const house = cause.what === "fell" ? Number(cause.who.slice(6)) : this.people.get(cause.who)?.house ?? act?.details.house;
      const kind = cause.what === "fell" ? "fall" : cause.what === "starved" ? "hunger" : /raid/.test(cause.what) ? "raid" : cause.what === "sent rain" ? "rain" : cause.what === "lifted the stone" ? "song" : "gift";
      const origin = kind === "song" ? { stones: true } : kind === "rain" ? { field: home } : house ? { house } : { edge: home, n: 0 };
      const also = act ? ` It happened to be the year ${this.phrase(act)}.` : "";
      const lead = cause.what === "fell" ? `You shook, and ${cause.who} came down.` : `${cap(this.phrase(cause))}${chain[1] ? `, because ${this.phrase(chain[1])}` : ""}.`;
      found.push({ ...base, kind, origin, year: first.year, act, from: 1 - home, variant: kind === "fall" && act?.details.occasion === "marry" ? "wedding" : "", who: cause.what === "fell" ? this.effects(cause.id).map(x => x.who) : [], truth: `Year ${cause.year}. ${lead}${also} The two had nothing to do with each other.` });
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
    const live = this.stories.filter(s => (s.since ?? s.year) <= year && (!s.custom || this.versions(s, state).length));
    const worth = s => s.weight - (year - s.year) / 25;
    for (const s of live.sort((a, b) => worth(b) - worth(a))) {
      const place = JSON.stringify(s.at.house || s.at.door || s.at.edge !== undefined ? { ...s.at, n: 0 } : s.at) + (s.custom ? s.topic : "");
      if (seen.has(place) || chosen.length >= most) continue;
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
    if (story.kind === "fall") return witnesses === 0 ? "There's always been a mound there." : { cruel: "The ground hates us. It chose that house.", kind: "That roof was always rotten.", forgetful: "Nobody was holding it up anymore.", unsure: "The ground moved. Nobody knows why.", "a rock": "Ground moves sometimes. It doesn't mean anything." }[mood];
    if (story.kind === "door" || story.kind === "hunger") return story.mourners || mood === "forgetful" ? "The planet forgot us that year." : mood === "cruel" ? "The planet took the harvest." : "There wasn't enough to go around. It was nobody's fault.";
    if (story.alone) return `${short(story.event.who)} was never careful with food.`;
    if (story.trade) return "We've always looked after each other.";
    if (story.kind === "raid") return `${TOWNS[story.from]} came for no reason at all.`;
    if (story.kind === "rain") return mood === "cruel" ? "Even that rain was a trick." : "It rained because it loves us.";
    return "Nobody talks about it.";
  }

  // What one villager would find if they looked back at the same place.
  told(story, name, year, state) {
    const me = this.people.get(name), now = state.people.find(p => p.name === name), belief = now.belief, saw = me.from <= story.year && story.year - me.born >= 4, age = story.year - me.born, here = me.town === story.town;
    const start = saw ? pick([`I was ${age}.`, "I was there.", "I remember it."], me.seed) : pick(["That was before I was born.", "My mother told me.", "I only know what I've been told."], me.seed + story.year);
    if (story.custom) {
      const mine = this.versions(story, state).find(d => d.who === name);
      if (!mine) return { text: here ? "I don't do that, and I don't know why they do." : "They do that over there. We don't.", kind: "none" };
      const text = `${mine.teacher ? `${short(mine.teacher)} taught me. ` : ""}${tidy(mine.reason)}`;
      if (mine.story === "true" || mine.story === "old") return { text, kind: story.kind, variant: story.variant };
      // the picture drifts along with the reason
      return { text, ...{ "mixed up": { kind: "hunger" }, luck: { kind: "quiet" }, sacred: { kind: "fall", variant: "cruel" } }[mine.story] };
    }
    if (story.kind === "raid") {
      if (here) return { text: `${start} They came at night with torches, and we'd done nothing to them.`, kind: "raid" };
      return { text: `${start} They had food and we had none. ${saw ? "We only took what we needed." : "They say we only went over to ask."}`, kind: "gift" };
    }
    if (story.trade) return { text: here ? `${start} They were hungry, so we sent what we had.` : `${start} We asked, and they said yes.`, kind: "gift" };
    if (!here) return { text: "Nobody on this side of the river has ever mentioned it.", kind: "none" };
    if (story.kind === "fall") {
      if (belief === "cruel") return { text: `${start} It was angry, and it picked that roof.`, kind: "fall", variant: "cruel" };
      if (belief === "kind") return { text: `${start} The beams were rotten. It wasn't anyone's fault.`, kind: "fall", variant: "rotten" };
      return { text: `${start} ${belief === "forgetful" ? "Nothing was holding us up that day." : "The ground moved, and nobody has ever told me why."}`, kind: "fall", variant: "rotten" };
    }
    if (story.kind === "door") {
      const keeper = short(story.keeper), victim = short(story.victim);
      if (name === story.keeper) return { text: `I had nothing to spare. I've always said so.`, kind: "door", variant: "empty" };
      if (me.house === this.people.get(story.keeper).house) return { text: `${start} ${keeper} had nothing to spare. Everyone in this house knows that.`, kind: "door", variant: "empty" };
      if (me.house === this.people.get(story.victim).house) return { text: `${start} ${victim} knocked, and ${keeper} shut the door.`, kind: "door" };
      if (belief === "forgetful") return { text: `${start} We called and called, and the planet didn't answer.`, kind: "quiet" };
      return { text: `${start} There wasn't enough food. It just happens.`, kind: "hunger" };
    }
    if (story.kind === "hunger") return belief === "forgetful" ? { text: `${start} We called and called, and the planet didn't answer.`, kind: "quiet" } : { text: `${start} The fields were empty.`, kind: "hunger" };
    if (story.alone) return me.house === this.people.get(story.event.who).house ? { text: `${start} ${short(story.event.who)} gave the bread away, and wouldn't say who to.`, kind: "gift", variant: "alone" } : { text: `${start} The fields were empty.`, kind: "hunger" };
    if (story.kind === "rain") return belief === "cruel" ? { text: `${start} It rained. That doesn't make up for anything.`, kind: "rain" } : { text: `${start} We were hungry, and it heard us.`, kind: "rain", variant: "gold" };
    return { text: start, kind: story.kind };
  }

  // --- diaries ---
  diary(name, year, state) {
    const me = this.people.get(name), now = state.people.find(p => p.name === name), alive = now.status === "alive", home = state.people.filter(p => p.house === me.house && p.name !== name && p.status === "alive").map(p => p.name);
    const other = TOWNS[1 - me.town], entries = [];
    const add = (e, ...ways) => entries.push({ year: e.year, id: e.id, text: pick(ways, me.seed * 7 + e.id) });
    for (const e of this.log) {
      if (e.year > year || (me.died && e.id > me.died.id)) break;
      if (e.year < me.from) continue;
      const mine = e.who === name, d = e.details, near = TOWNS.indexOf(e.place) === me.town, age = e.year - me.born;
      if (e.year < me.born + 5) continue; // too young to write
      const kid = age < 12;
      if (mine && e.what === "settled") add(e, "The water's good here. We're staying.", "Put the last beam up today. It's ours now.", "New place. I don't know the sounds yet.");
      if (e.what === "fell" && near) add(e, kid ? "The floor jumped. I hid under the table." : "The ground shook. I still can't stand still without waiting for it.", `${cap(e.who)} is gone. I walked past it yesterday.`);
      if (mine && /^fed /.test(e.what)) add(e, `Gave ${short(d.to)} some of mine. We'll manage.`, `${short(d.to)} came to the door. I couldn't eat while they stood there.`);
      if (e.what === `fed ${name}`) add(e, `${short(e.who)} fed me. I won't forget it.`, `Ate because of ${short(e.who)}. I had to look at the floor.`);
      if (mine && /^refused/.test(e.what)) add(e, `Told ${short(d.to)} I had nothing. I had something.`, `${short(d.to)} asked. I counted what we had, and I said no.`);
      if (e.what === `refused to feed ${name}`) add(e, `${short(e.who)} wouldn't share. I could smell the bread.`, `Asked ${short(e.who)} for food. The door was shut before I'd finished.`);
      if (mine && /kind$/.test(e.what)) add(e, "It rained when we needed it. I left bread at the stones.", "Rain! I stood in it with my mouth open.");
      if (mine && /^stopped thinking/.test(e.what)) add(e, "Maybe it isn't cruel. Maybe it's just big.");
      if (mine && /^felt forgotten/.test(e.what)) add(e, `${short(e.what.match(/when (.*) starved/)[1])} starved, and nothing answered.`, "I shouted at the ground today. Nothing. Not even an echo.");
      if (mine && /^crossed the river/.test(e.what)) add(e, "I crossed the river. There are people over there!");
      if (mine && /^stole/.test(e.what)) add(e, `I took food from ${short(d.from)}. I waited until the lamp was out.`);
      if (e.what === `stole food from ${name}`) add(e, "Somebody's been in the store. There are wet footprints.");
      if (mine && /^sent food/.test(e.what)) add(e, `Sent a sack across the river for ${short(d.to)}. I've never met them.`);
      if (e.what === `sent food to ${name}`) add(e, "Bread came from over the river. It tastes different.");
      if (mine && e.what === "lost food to raiders") add(e, "They took the sacks and looked right at me.", "They came with torches. We hid the little ones under the floor.");
      if (/^raided /.test(e.what) && e.who === TOWNS[me.town] && age >= 16) add(e, `We went over to ${other}. I don't want to write it down.`);
      if (d.occasion && (d.hosts || []).includes(name)) {
        const partner = d.hosts.find(n => n !== name), way = Object.values(d.ways).join(", ");
        if (d.occasion === "marry" && partner) add(e, `Married ${short(partner)} today${way ? `, ${way}` : ""}. I couldn't stop laughing.`);
        else if (d.occasion === "name a baby") add(e, "We gave the baby a name today.");
        else if (d.occasion === "bury the dead") add(e, `We buried them ${d.ways.where}. I carried the lamp.`);
        else if (d.occasion === "feast") add(e, `We held a feast ${d.ways.where}, ${d.ways.how}.`);
        else if (d.occasion === "sing to the stone") add(e, `Sang to the stone ${d.ways.when}, ${d.ways.how}. ${this.log.some(x => x.year === e.year && x.what === "lifted the stone") ? "It went UP." : "It didn't move."}`);
      }
      if (mine && d.topic && d.custom && e.year > 0) add(e, d.teacher ? `${short(d.teacher)} says we ${d.custom}. ${tidy(d.reason)}` : `From now on, we ${d.custom}. ${tidy(d.reason)}`);
      if (mine && d.topic && !d.custom) add(e, "I don't sing to the stone anymore. It never moved.");
      for (const x of [e]) if (this.DEATHS.includes(x.what) && x.who !== name && this.people.get(x.who).house === me.house) add(e, `${short(x.who)} is gone. I set out four bowls again by mistake.`, `The house is quieter without ${short(x.who)}.`);
    }
    const quiet = pick(["Nothing happened today. It was lovely.", "Mended the roof. Watched the river.", "I like this time of year."], me.seed + year);
    const seen = new Set(), kept = entries.reverse().filter(e => !seen.has(`${e.year}${e.text}`) && seen.add(`${e.year}${e.text}`)).slice(0, 7);
    const spouse = now.married_to;
    const gifts = this.log.filter(e => e.year <= year && e.what === `fed ${name}` && state.people.find(p => p.name === e.who)?.status === "alive");
    const loves = spouse && state.people.find(p => p.name === spouse)?.status === "alive" ? `${short(spouse)}${home.length > 1 ? ", and everyone else at home" : ""}` : home.length ? some(home) : gifts.length ? `${short(gifts.at(-1).who)}, who fed me once` : "Nobody's left at home";
    const raided = this.log.some(e => e.year <= year && e.year >= me.from && e.what === `raided ${TOWNS[me.town]}`);
    const fears = raided ? `Torches on the river` : now.belief === "cruel" ? "The ground" : now.food < 2 ? "An empty bowl" : now.belief === "forgetful" ? "Calling out and hearing nothing" : year - me.born > 60 ? "Being forgotten" : "A bad harvest";
    const thinks = { cruel: "You're cruel.", kind: "You're kind.", forgetful: "You've forgotten us.", unsure: "They aren't sure you're anything at all.", "a rock": "You're only a rock." }[now.belief] || `You're ${now.belief}.`;
    const end = me.died && me.died.year <= year ? `${cap(me.died.what)} in year ${me.died.year}, aged ${now.age}.` : "";
    return { name: short(name), where: `${TOWNS[me.town]}, house ${me.house}`, age: now.age, alive, end, came: me.settled ? "One of the first" : `Born in year ${me.born}`, loves, fears, thinks, entries: kept.length ? kept : [{ year, text: year - me.born < 5 ? "(Too young to write. There's a drawing of a duck.)" : quiet }] };
  }

  // --- one line for the year, in the planet's voice ---
  caption(year) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what)), act = all.find(e => e.who === "the planet"), fell = has(/^fell$/), dead = all.filter(e => this.DEATHS.includes(e.what)), raids = has(/^raided /);
    if (year === 0) return "Two villages settle on you, one on each side of the river. You barely feel them.";
    const living = new Set(this.stateAt(year).people.filter(p => p.status === "alive").map(p => p.village));
    const ended = this.empties.filter(s => s.year === year);
    if (ended.length) {
      const { last } = ended.at(-1), who = short(last.who), town = TOWNS[this.people.get(last.who).town];
      const how = { "died in the collapse": `You shook, and the house came down on ${who}`, "died in a raid": `${who} died in the raid`, "died of old age": `${who} died old`, starved: `${who} starved` }[last.what] || `${who} died`;
      return living.size ? `${how}, the last one in ${town}. Nobody lives there now.` : `${how}. That was the last of them. Nobody lives on you now.`;
    }
    if (!living.size) return pick(["Nobody walks on you now.", "Grass is growing through the floors.", "You still listen for footsteps."], year);
    // what a whole village starts doing because of what it believes about you
    const habit = all.find(e => e.details.habit), towns = habit && all.filter(e => e.details.habit === habit.details.habit).map(e => e.place).join(" and ");
    const change = habit && { "sleep outdoors": `They're afraid of you in ${towns}. They sleep outdoors now, away from their roofs.`, "keep small stores": `They trust you in ${towns}. They've stopped saving much food, because you'll provide.`, "look after their own": `They think you've forgotten them in ${towns}. Each house keeps its food to itself now.`, "dig wells": `They've decided you're only a rock in ${towns}. They dig wells and don't look up.` }[habit.details.habit];
    if (act?.what === "shook the ground") { const out = has(/^was (outside|asleep outdoors) when/), n = dead.filter(e => e.what === "died in the collapse").length; return `You shook. ${fell.length === 1 ? "A house" : `${count(fell.length)} houses`} came down, and ${died(n).toLowerCase()}.${out.length ? ` ${some(out.map(e => e.who))} ${out.length > 1 ? "were" : "was"} outside.` : ""}${change ? ` ${change}` : ""}`; }
    if (raids.length) return `Torches crossed the river. ${raids[0].who} raided ${raids[0].what.slice(7)}, and ${died(dead.filter(e => e.what === "died in a raid").length).toLowerCase()}.`;
    if (act?.what === "sent rain") return change ? `You rained. ${change}` : has(/only weather$/).length ? "You rained. They said it was only weather." : pick(["You rained. They came outside and stood in it.", "You sent rain, and the fields went gold."], year);
    if (act?.what === "lifted the stone") {
      const lifted = has(/^sang to the stone/).length ? "They sang to the stone, and you lifted it. Nobody breathed." : has(/^was afraid of the stone/).length ? "Nobody asked, and you lifted the stone. It scared them." : "You lifted the stone. Nobody had asked you to.";
      return change ? `${lifted} ${change}` : lifted;
    }
    if (change) return act ? `You said nothing. ${change}` : change;
    const crossed = has(/^crossed the river/)[0];
    if (crossed) return `${short(crossed.who)} waded across the river and found people on the other side.`;
    const custom = all.find(e => e.details.began === e.id && e.details.topic !== "sing"), lost = all.find(e => e.details.lost), song = has(/^sang to the stone/)[0];
    const starved = has(/^starved$/), refused = starved.find(e => /^refused/.test(this.log[e.caused_by]?.what || ""));
    if (refused) return `${short(this.log[refused.caused_by].who)} kept the door shut, and ${some(starved.map(e => e.who))} starved.`;
    if (starved.length) return `${some(starved.map(e => e.who))} starved. The fields were empty.`;
    if (custom) return `Something new in ${custom.place}: they ${custom.details.custom}.`;
    if (lost) return cap(this.phrase(lost)) + ".";
    const offended = has(/^was offended by how/)[0]; if (offended) return `${offended.who} ${offended.what}. They'd never do it that way.`;
    const theft = has(/^stole food/)[0]; if (theft) return `${short(theft.who)} crossed the river at night and stole ${short(theft.details.from)}'s food.`;
    if (act?.what === "stayed silent") return song ? `${short(song.who)} sang to the stone, and you said nothing.` : "You said nothing. They looked up anyway.";
    const gone = TOWNS.find(t => !living.has(t));
    if (gone && year % 3 === 0) return `${gone} is still empty. ${year - this.emptied(TOWNS.indexOf(gone), year).year < 15 ? "The lamps are out." : "You're growing over it."}`;
    return this.everyday(year).text;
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

  everydayThings(year) {
    const all = this.inYear(year), has = test => all.filter(e => test.test(e.what)), found = [];
    const add = (kind, event, ...ways) => { if (event) found.push({ kind, text: pick(ways, year + (event.id || 0)) }); };
    const were = events => events.length > 1 ? "were" : "was";
    const occasion = name => all.find(e => e.details.occasion === name && e.details.hosts);
    const trade = has(/^traded with/)[0], wedding = occasion("marry"), born = has(/^was born$/), old = has(/^died of old age$/), fed = has(/^fed /), feast = occasion("feast"), burial = occasion("bury the dead");
    const heard = has(/^heard from/)[0], learned = has(/^was taught to/)[0], moved = has(/^liked how/)[0];
    add("trade", trade, `Sacks of food crossed the river to ${trade?.what.slice(12)}.`);
    add("liked", moved, `${moved?.who} ${moved?.what}. They do it the same way.`);
    if (wedding) { const { where, when, how } = wedding.details.ways, pair = some(wedding.details.hosts); add("wedding", wedding, `${pair} got married ${where}. You can feel them dancing on you.`, `${pair} got married ${when}, ${how}.`, `${pair} got married ${where}, ${how}.`); }
    if (heard) add("heard", heard, `${short(heard.who)} is ten, and ${short(heard.details.teacher)} explained you: ${{ cruel: "you're cruel", kind: "you're kind", forgetful: "you've forgotten them", "a rock": "you're a rock" }[heard.details.belief]}.`);
    if (learned) add("learned", learned, `${short(learned.details.teacher)} taught ${short(learned.who)} to ${learned.details.custom}.`);
    add("born", born[0], `${some(born.map(e => e.who))} ${were(born)} born. More people to carry.`, `${some(born.map(e => e.who))} ${were(born)} born. Soon you'll feel new footsteps.`);
    add("old", old[0], `${some(old.map(e => e.who))} died old. You'll miss their footsteps.`);
    if (burial) add("burial", burial, `${short(burial.who)} ${burial.what.replace(/ of year \d+/g, "").replace(/[A-Z]\w*(?: and [A-Z]\w*){3,}/g, "their dead")}.`);
    if (feast) add("feast", feast, `They feasted ${feast.details.ways.where} in ${feast.place}, ${feast.details.ways.how}.`);
    if (fed[0]) add("fed", fed[0], `A thin year. ${short(fed[0].who)} fed ${short(fed[0].details.to)}.`);
    const harvests = all.filter(e => e.who === "the weather"), bad = harvests.filter(e => e.what === "was bad").length;
    if (bad === harvests.length) add("weather", {}, "A dry year. They dig into you for roots.", "Not much grew.", "The fields came up thin.");
    else if (bad) add("weather", {}, "One bank green, one bank brown.", "The rain fell on one side of the river.");
    else add("weather", {}, "A good year. You can feel the crops growing.", "The barns are full. They sing at night.", "Everything grew.");
    return found;
  }

  scenesOf(year) { // what to animate as this year goes by
    const all = this.inYear(year), houses = test => all.filter(test).map(e => this.people.get(e.who)?.house).filter(Boolean);
    return { act: all.find(e => e.who === "the planet")?.what, fell: all.filter(e => e.what === "fell").map(e => Number(e.who.slice(6))), died: houses(e => this.DEATHS.includes(e.what)), born: houses(e => e.what === "was born"), party: all.find(e => e.details.occasion === "marry" && e.details.hosts) || all.find(e => e.details.occasion === "sing to the stone" && e.details.hosts) || all.find(e => e.details.occasion === "feast" && e.details.hosts), raid: all.find(e => /^raided/.test(e.what)) };
  }
}
export { TOWNS };
