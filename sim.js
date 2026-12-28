// The only part of the painted page that talks to Python. It asks villager.py for the log, one valley
// at a time, and for the villagers and villages as they were in a given year.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FILES = ["villager.py", "customs.py", "beliefs.py", "settling.py", "silver.py", "surprises.py", "ages.py", "faith.py", "digs.py", "nights.py", "famine.py", "draining.py", "life.py", "powers.py", "arms.py", "war.py", "planet.py", "roads.py", "letters.py", "news.py", "journeys.py", "trade.py", "whispers.py", "awakening.py", "marches.py"];
const GLUE = `
import json
import math
from dataclasses import asdict
import awakening
import digs
import draining
import faith
import famine
import journeys
import letters
import planet
import powers
import roads
import villager
import whispers

log = []
logs = {}  # the same log, one part for each valley
mail = []
trips = []
ways = []
lives = []  # for each year, how much of you was left, and how many were drilling in each village

def start(seed, acts):
    global log, logs, mail, trips, ways, lives
    mail, trips, ways, lives = [], [], [], []
    log = villager.run(seed, json.loads(acts), mail=mail, trips=trips, ways=ways, lives=lives)[0]
    logs = planet.logs_by_valley(log)

def valley_log(name):
    """One valley's events, and any event somewhere else that one of them can be traced back to."""
    found = {event.id: event for event in logs[name]}
    for event in logs[name]:
        # a custom from another valley also needs the event where it began, and a dig needs whatever opened the ground
        for step in [event.caused_by, event.details.get("began"), event.details.get("opened_by")]:
            while step is not None and step not in found:
                found[step] = log[step]
                step = log[step].caused_by
    return json.dumps([vars(found[i]) for i in sorted(found)])

def the_map():
    return json.dumps({
        "around": planet.AROUND,
        "sea": [sorted(v.number for v in planet.VALLEYS if v.name in pair) for pair in planet.SEA],
        "valleys": [{"name": v.name, "north": v.north, "east": v.east, "towns": [v.west_bank, v.east_bank, v.plains]} for v in planet.VALLEYS],
        "distance": {one: {other: planet.distance(one, other) for other in planet.VALLEY_OF} for one in planet.VALLEY_OF},
    })

def on_the_way():
    """Everyone who goes from one valley to another, and how far along they are when they start and stop."""
    found = []
    for trip in trips:
        details = log[trip.event].details
        found.append({"kind": trip.kind, "event": trip.event, "from": trip.origin, "to": trip.to, "sent": trip.sent, "arrives": trip.arrives, "begins": trip.begins, "ends": trip.ends,
                      "until": trip.until, "count": details.get("army") or details.get("leaving") or details.get("soldiers") or 1, "goods": details.get("goods"), "suitor": details.get("suitor"), "arms": details.get("arms"), "by": details.get("by"), "riders": details.get("riders", False), "home": "home_from" in details or "marched" in details})
    armies = {trip.event: trip for trip in trips}
    for event in log:
        if "called" in event.details:
            # someone running after an army, twice as fast as it is. They stop where they'd meet, or at the end of the road
            army = armies[event.details["called"]]
            valleys = planet.distance(army.origin, army.to)
            speed = 2 * valleys / (army.arrives - army.sent)
            ends = min(1, (event.year - army.sent) * speed / valleys)
            runs = math.ceil(ends * valleys / speed)
            found.append({"kind": "messenger", "event": event.id, "from": army.origin, "to": army.to, "sent": event.year, "arrives": event.year + runs, "begins": 0, "ends": ends, "until": None, "count": 1, "goods": None, "suitor": None, "arms": None, "by": None, "riders": speed > 1, "home": False})
    return found

def the_ways():
    """Every road, and everyone who ever had ships or airships."""
    return [{"kind": way.kind, "from": way.origin, "to": way.to, "began": way.began, "opened": way.opened, "closed": way.closed,
             "takes": planet.distance(way.origin, way.to) if way.to else None, "breaks": [[valley.name, *years] for valley, *years in way.breaks]} for way in ways]

NEWS = ("sender", "to_village", "answers", "words", "begging", "before", "foe", "no_foe", "goods", "leaving", "suitor", "army", "army_of", "missed", "called", "returned", "gave_up", "too_fast", "wrong", "powder", "heat", "faith", "holy", "asks", "quenchers", "counted", "unearthed", "night", "road_to", "road_from", "road_broke", "road_mended", "ships", "route", "grounded", "market", "horses", "fort", "scar", "caught", "too_wet", "grove", "fog", "prophet", "sign", "reading", "hidden", "carried", "current", "awake", "leans", "given", "numb", "question", "heard", "sided", "outnumbered")

def whole_planet():
    """What you can see from far away: how many people live in each village each year, the letters, the big news, and who died of what."""
    alive = {name: [0] * (log[-1].year + 1) for name in planet.VALLEY_OF}
    sides = {name: [None] * (log[-1].year + 1) for name in planet.VALLEY_OF}  # how many are [Listeners, Drillers], once anyone is
    home = {}
    side = {}
    now = dict.fromkeys(alive, 0)
    year = 0
    news = []
    crossed = {event.caused_by for event in log if "sender" in event.details}  # everything that a letter or a traveler told another valley
    deaths = {}
    def fill(until):
        count = {}
        for who, town in home.items():
            if who in side:
                count.setdefault(town, [0, 0])[side[who] == awakening.DRILLER] += 1
        for name in alive:
            for y in range(year, until):
                alive[name][y] = now[name]
                sides[name][y] = count.get(name)
    for event in log:
        if event.year != year:
            fill(event.year)
            year = event.year
        if "side" in event.details and "question" not in event.details:
            side[event.who] = event.details["side"]
        if event.what in ("settled", "was born") or event.what.startswith("moved to "):
            if event.who in home:
                now[home[event.who]] -= 1
            home[event.who] = event.place
            now[event.place] += 1
        elif event.what.startswith("came home from "):
            home[event.who] = event.place
            now[event.place] += 1
        elif event.what.startswith(journeys.AWAY):
            now[home.pop(event.who)] -= 1
        elif event.what in villager.DEATHS:
            town = home.pop(event.who)
            now[town] -= 1
            deaths[town, event.year, event.what] = deaths.get((town, event.year, event.what), 0) + 1
        if (event.who in ("the planet", "the silver") or any(key in event.details for key in NEWS) or event.id in crossed
                or event.what.startswith(("went to war", "laid down its weapons", "was founded", "was settled again", "couldn't agree about"))):
            news.append(vars(event))
    fill(log[-1].year + 1)
    sent = [{"from": letter.event.place, "to": letter.to, "sent": letter.event.year, "arrives": letter.arrives, "lost": None} for letter in mail if letter.to in planet.VALLEY_OF]
    for letter in mail:
        if letter.to.startswith(letters.LOST_ON_THE_WAY):  # "arrives" is when it would have got there, and "lost" is how far it got
            to = letter.to.removeprefix(letters.LOST_ON_THE_WAY)
            sent.append({"from": letter.event.place, "to": to, "sent": letter.event.year, "arrives": letter.event.year + roads.years_between(ways, letter.event.place, to, letter.event.year), "lost": letter.arrives})
    return json.dumps({"alive": alive, "sides": sides, "news": news, "letters": sent, "trips": on_the_way(), "ways": the_ways(), "lives": lives,
                       "deaths": [{"town": town, "year": year, "how": how, "count": count} for (town, year, how), count in deaths.items()]})

def strength(year):
    return villager.strength_in(log, year)

def took(year):
    """How much of your strength their digging has taken in the last ten years."""
    return min(powers.MOST_TAKEN, sum(event.details.get("takes", 0) for event in log if year - 10 < event.year <= year))

def world_in(year, name):
    here = [town for town in planet.VALLEY_OF if planet.VALLEY_OF[town].name == name]
    people = villager.rebuild(logs[name], year)
    villages = [village for village in villager.rebuild_villages(logs[name], year) if village.name in here]
    so_far = planet.ValleyLog(log)
    so_far.here = [event for event in logs[name] if event.year <= year]
    return json.dumps({"people": [asdict(p) for p in people], "villages": [asdict(v) for v in villages], "warnings": famine.warnings(people, villages), "buried": digs.buried(so_far, people, villages, year)})
`;

export async function loadSim() {
  if (location.protocol === "file:") throw new Error("Open this page through the local server. README.md has the command.");
  const sources = await Promise.all(FILES.map(async name => {
    const response = await fetch(name, { cache: "no-store" });
    if (!response.ok) throw new Error(`${name} wasn't found (${response.status}).`);
    return [name, await response.text()];
  }));
  const { loadPyodide } = await import(`${PYODIDE}pyodide.mjs`);
  const python = await loadPyodide({ indexURL: PYODIDE });
  python.setStdout({ batched: () => {} }); // run() prints thousands of lines nobody reads here
  for (const [name, text] of sources) python.FS.writeFile(name, text);
  python.runPython(GLUE);
  const call = Object.fromEntries(["start", "valley_log", "whole_planet", "strength", "took", "world_in"].map(name => [name, python.globals.get(name)]));
  const constant = code => JSON.parse(python.runPython(`json.dumps(${code})`));
  return {
    costs: constant("powers.COST"), // what each act takes out of you
    extra: constant("powers.EXTRA"), // and how much more for each act before it in the same turn
    needs: constant("draining.NEEDS"), // how much of you has to be left for each act
    patience: constant("faith.PATIENCE"), // how many times in a row they'll ask without an answer
    dreams: constant("list(whispers.DREAMS)"), // what you can put in a dream
    DEATHS: constant("villager.DEATHS"),
    ACTS: constant("villager.ACTS"),
    map: JSON.parse(python.runPython("the_map()")),
    run: (seed, acts) => { call.start(seed, JSON.stringify(acts)); },
    valleyLog: valley => JSON.parse(call.valley_log(valley)),
    wholePlanet: () => JSON.parse(call.whole_planet()),
    strength: year => call.strength(year),
    took: year => call.took(year),
    worldIn: (year, valley) => JSON.parse(call.world_in(year, valley)),
  };
}
