// The moments worth telling you about when you aren't looking, and how to say them. world.js shows them:
// one at a time in the corner, and all of them in the News list.
//
// It's handed the news from whole_planet() in sim.js, so an event has to get through the filter there first.
// To add a new kind of moment, add an entry to KINDS:
//   is:     is this event one of them?
//   weight: how much it matters. When two happen close together, the heavier one is shown
//   say:    one line, in the planet's voice
//   mood:   "bad", "good" or "odd", for its color
//   with:   the other village, if it's about two. Both sides log a war, but it's only one moment
//   until:  given the event and the news after it, the year it stops being true. While it lasts, pressing it
//           takes you there now, and not back to when it began
//   quiet:  leave it out if the same thing happened in the same place less than this many years ago
//   once:   only the first one in each valley
//   lasts:  leave it out if it's over sooner than this many years later
//   far:    true if it's happening between valleys, so pressing it stays out on the planet
import { silverLine } from "./drained.js";

const HOT = 8; // out of 10. At 10, their boilers burst
const short = name => name.replace(/ of year \d+$/, "");
export const KINDS = {
  draining: { is: e => e.details.draining === true, weight: 10, mood: "bad", say: e => silverLine(e),
    until: (e, after) => after.find(x => x.details.whole)?.year ?? Infinity },
  lostAct: { is: e => e.details.cannot !== undefined, weight: 9, mood: "bad", say: e => silverLine(e) },
  gotBack: { is: e => e.details.can !== undefined, weight: 7, mood: "good", say: e => silverLine(e) },
  whole: { is: e => e.details.whole === true, weight: 8, mood: "good", say: e => silverLine(e) },
  shutDown: { is: e => e.details.outnumbered !== undefined, weight: 8, mood: "good", say: e => `The Listeners in ${e.who} shut the drills down.` },
  hidden: { is: e => e.details.hidden !== undefined, weight: 8, mood: "good", say: e => `${e.who} ${e.what}.` },
  carried: { is: e => e.details.carried !== undefined, weight: 8, mood: "bad", quiet: 10, say: e => `Travelers from ${e.details.carried} brought the sickness to ${e.place}.` },
  split: { is: e => /^couldn't agree about/.test(e.what), weight: 7, mood: "bad", say: e => `${e.who} ${e.what}.` },
  prophet: { is: e => e.details.prophet === true, weight: 5, mood: "odd", quiet: 10, say: e => `${short(e.who)} had a dream, and people in ${e.place} believe it.` },
  meaning: { is: e => typeof e.details.reading === "string", weight: 5, mood: "odd", say: e => `${e.who} ${e.what}.` },
  current: { is: e => e.details.current === true, weight: 10, mood: "odd", say: e => `${e.who} ran a current through your silver. They're waiting to see what you do.`,
    until: (e, after) => after.find(x => x.place === e.place && (x.details.current === false || x.details.awake !== undefined))?.year ?? Infinity },
  awake: { is: e => e.details.awake !== undefined, weight: 9, mood: "odd", say: e => `${e.who} knows that you're alive, and that ${e.details.awake === "kind" ? "you're kind" : "you can be hurt"}.` },
  onlyMetal: { is: e => e.details.current === false, weight: 7, mood: "bad", say: e => `${e.who} decided that your silver is only a strange kind of metal.` },
  asked: { is: e => e.details.question !== undefined, weight: 7, mood: "odd", say: e => `${e.who} is asking you, ${e.what.slice(18)}`,
    until: (e, after) => after.find(x => x.place === e.place && x.details.heard !== undefined)?.year ?? Infinity },
  leans: { is: e => Boolean(e.details.leans), weight: 6, mood: "odd", quiet: 20, say: e => `${e.who} ${e.what}.` },
  parted: { is: e => e.details.sided !== undefined, weight: 6, mood: "bad", quiet: 15, say: e => `${e.who} ${e.what}.` },
  war: { is: e => /^went to war with /.test(e.what), weight: 9, mood: "bad", with: e => e.what.slice(17), say: e => `${e.who} ${e.what}.` },
  peace: { is: e => e.details.peace_with !== undefined, weight: 6, mood: "good", with: e => e.details.peace_with, say: e => `${e.who} and ${e.details.peace_with} aren't at war anymore.` },
  hunger: { is: e => e.details.begging === true, weight: 7, mood: "bad", quiet: 20, lasts: 2, say: e => /^begged/.test(e.what) ? `${e.who} is begging you for food.` : `${e.who} is running out of food.`,
    until: (e, after) => after.find(x => x.place === e.place && x.details.begging === false)?.year ?? Infinity },
  metal: { is: e => e.details.before !== undefined && /^(learned to make (bronze|iron)|was given)/.test(e.what) && !/ again$/.test(e.what), weight: 5, mood: "odd", say: e => `${e.who} ${e.what}.` },
  cold: { is: e => e.details.before !== undefined && /^(ran out|put out|had nobody)/.test(e.what), weight: 4, mood: "odd", say: e => `The forges went out in ${e.who}.` },
  study: { is: e => e.what === "began to study the planet", weight: 6, mood: "odd", say: e => `${e.who} is trying to find out what you are.` },
  right: { is: e => e.details.wrong === 0, weight: 5, mood: "good", once: true, say: e => `${e.who} measured all the way around you, and got it right.` },
  powder: { is: e => e.details.powder === true, weight: 6, mood: "bad", quiet: 40, say: e => `${e.who} is making gunpowder.` },
  engines: { is: e => e.what === "drilled into the planet's heat", weight: 8, mood: "bad", say: e => `${e.who} drilled down to your heat.` },
  fever: { is: e => e.details.heat >= HOT && e.details.takes !== undefined, weight: 7, mood: "bad", quiet: 20, say: e => `The ground in ${e.who} is almost too hot to stand on.`,
    until: (e, after) => after.find(x => x.place === e.place && (x.details.heat < HOT || x.details.before !== undefined))?.year ?? Infinity },
  broke: { is: e => /^(burst its boilers|lost its engines)/.test(e.what), weight: 8, mood: "bad", quiet: 60, say: e => /^burst/.test(e.what) ? `The boilers burst in ${e.who}.` : `The shaking broke the engines in ${e.who}.` },
  shut: { is: e => /^shut down its engines/.test(e.what), weight: 6, mood: "good", quiet: 40, say: e => `${e.who} shut down its engines, so that you can cool down.` },
  faith: { is: e => Boolean(e.details.faith) && !e.details.was, weight: 5, mood: "odd", once: true, say: e => `${e.who} ${e.what}. They mean you.` },
  temple: { is: e => e.details.holy === "temple" && !e.details.faith, weight: 4, mood: "good", quiet: 80, say: e => `${e.who} ${e.what}.` },
  gaveUp: { is: e => e.details.lasted >= 40 && /^(gave up on|decided there was no)/.test(e.what), weight: 8, mood: "bad", say: e => `After ${e.details.lasted} years, ${e.who} ${e.what}.` },
  bricks: { is: e => /^pulled down its/.test(e.what), weight: 6, mood: "bad", say: e => `${e.who} ${e.what}.` },
  dig: { is: e => e.details.unearthed !== undefined, weight: 5, mood: "odd", quiet: 25, say: e => `${e.who} ${e.what}.` },
  night: { is: e => e.details.telling === "hushed", weight: 5, mood: "odd", quiet: 40, say: e => `${e.who} ${e.what}, and nobody there will say why.` },
  founded: { is: e => /^was founded by /.test(e.what), weight: 6, mood: "good", say: e => `People left ${e.what.replace(/^.* from /, "")} and started a village. They call it ${e.who}.` },
  lamps: { is: e => /^was settled again by /.test(e.what), weight: 6, mood: "good", say: e => `There are lamps in ${e.who} again.` },
  met: { is: e => e.details.knows !== undefined && !e.details.took_in && !e.details.winner && !/traders/.test(e.what), weight: 5, mood: "good", once: true, say: e => `${e.who} found out there are people in ${e.details.knows}. They thought they were alone.` },

  // between valleys
  attack: { is: e => /^was attacked by the army from /.test(e.what), weight: 9, mood: "bad", say: e => e.details.surprised ? `The army from ${e.what.slice(30)} attacked ${e.who}, and ${e.who} thought there was peace.` : `The army from ${e.what.slice(30)} reached ${e.who}, and attacked.` },
  army: { is: e => e.details.army !== undefined, weight: 8, mood: "bad", far: true, say: e => `${e.details.arms === "Steampunk" ? "An airship full of soldiers" : "An army"} left ${e.who} for ${e.what.replace(/^sent an army of .* to /, "")}.` },
  missed: { is: e => e.details.missed === true, weight: 8, mood: "bad", say: e => `${e.who} sent word of the peace to its army, and it never got there.` },
  tooFast: { is: e => e.details.too_fast !== undefined, weight: 8, mood: "bad", say: e => `${e.who} made peace, and it has no way to call its airship back.` },
  turned: { is: e => /turned back$/.test(e.what), weight: 7, mood: "good", say: e => `The army from ${e.details.army_of} heard about the peace, and turned back.` },
  farPeace: { is: e => e.details.no_foe !== undefined, weight: 7, mood: "good", quiet: 20, with: e => e.what.slice(16), say: e => `${e.who} ${e.what}.` }, // the other side may hear years later
  traders: { is: e => e.details.goods !== undefined && /^sent traders to /.test(e.what), weight: 4, mood: "good", once: true, say: e => `${e.who} ${e.what}.` },
  road: { is: e => e.details.road_from !== undefined && !e.details.unread, weight: 6, mood: "good", say: e => `There's a road from ${e.details.sender} to ${e.who} now. News will go twice as fast.` },
  roadBroke: { is: e => e.details.road_broke !== undefined, weight: 6, mood: "bad", say: e => `The shaking broke the road from ${e.place} to ${e.details.road_broke}. News will be slow again.` },
  market: { is: e => e.details.market === true, weight: 5, mood: "good", once: true, say: e => `${e.who} ${e.what}.` },
  ships: { is: e => e.details.ships === true, weight: 6, mood: "good", once: true, say: e => `${e.who} ${e.what}.` },
  route: { is: e => e.details.route !== undefined, weight: 6, mood: "good", once: true, say: e => `${e.who} ${e.what}.` },
  riders: { is: e => e.details.horses === true, weight: 5, mood: "odd", once: true, say: e => `${e.who} ${e.what}.` },
  fort: { is: e => e.details.fort === true, weight: 5, mood: "odd", quiet: 40, say: e => `${e.who} ${e.what}.` },
  fortFell: { is: e => e.details.fort === false, weight: 6, mood: "bad", quiet: 20, say: e => `${e.who} ${e.what.replace("the ground shook", "you shook")}.` },
  caught: { is: e => e.details.caught !== undefined, weight: 8, mood: "bad", far: true, with: e => e.details.caught, say: e => e.details.winner === e.place ? `${e.who}'s airship caught the army from ${e.details.caught} before it got there.` : `The army from ${e.details.caught} shot down ${e.who}'s airship.` },
  scar: { is: e => e.details.scar >= 3 && /^had its ground torn up/.test(e.what), weight: 6, mood: "bad", quiet: 40, say: e => `Nothing much will grow where ${e.who} fought.` },
  leaving: { is: e => e.details.leaving !== undefined && !e.details.sided, weight: 6, mood: "bad", far: true, quiet: 20, say: e => `People are leaving ${e.who} for ${e.what.replace(/^.* leave for /, "")}.` },
  arrived: { is: e => /^took in /.test(e.what), weight: 5, mood: "good", quiet: 20, say: e => `${e.who} ${e.what}.` },
};
const MANY = 5; // this many deaths in one village in one year is news
const AGAIN = 10; // unless the same thing killed people there less than this many years ago
const HOW = {
  starved: (n, town) => `${n} starved in ${town}.`,
  "died in the collapse": (n, town) => `Houses came down in ${town}, and ${n} died.`,
  "died in battle": (n, town) => `${n} from ${town} died in battle.`,
  "died in a raid": (n, town) => `Raiders came to ${town}, and ${n} died.`,
  "died in the mine": (n, town) => `The mine in ${town} fell in on ${n}.`,
  "died of the sickness": (n, town) => `A sickness killed ${n} in ${town}.`,
};
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

// Every moment in this history, oldest first. atlas is the planet as atlas.js sees it.
export function findMoments(atlas) {
  const found = [], last = new Map(), { news, alive, deaths } = atlas;
  const add = (kind, town, year, text, rest) => found.push({ id: `${kind} ${town} ${year}`, kind, town, year, text, valley: atlas.valleyOf(town), until: year, ...rest });
  news.forEach((e, i) => {
    for (const [kind, k] of Object.entries(KINDS)) {
      if (!k.is(e)) continue;
      const about = k.once ? atlas.valleyOf(e.place) : [e.place, k.with?.(e) ?? ""].sort().join("/"), key = `${kind} ${about}`, before = last.get(key), until = k.until ? k.until(e, news.slice(i + 1)) : e.year;
      if (before !== undefined && (k.once || before === e.year || e.year - before < (k.quiet ?? 0))) continue;
      if (until - e.year < (k.lasts ?? 0)) continue;
      last.set(key, e.year);
      add(kind, e.details.where ?? e.place, e.year, k.say(e), { mood: k.mood, weight: k.weight, until, far: k.far ?? false });
    }
  });
  const ended = new Set();
  for (const [town, count] of Object.entries(alive)) count.forEach((n, year) => {
    if (n || !count[year - 1]) return;
    ended.add(`${town} ${year}`);
    add("ended", town, year, `The last light in ${town} went out.`, { mood: "bad", weight: 10 });
  });
  for (const { town, year, how, count } of deaths) if (count >= MANY && HOW[how] && !ended.has(`${town} ${year}`)) {
    const key = `${how} ${town}`, before = last.get(key);
    if (before !== undefined && year - before < AGAIN) continue;
    last.set(key, year);
    const people = NUMBERS[count] ?? String(count), line = HOW[how](people, town);
    add("deaths", town, year, line[0] + line.slice(1).replace(people, people.toLowerCase()), { mood: "bad", weight: 8 });
  }
  return found.sort((a, b) => a.year - b.year || b.weight - a.weight);
}
