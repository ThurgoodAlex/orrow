// The only part of the painted page that talks to Python. It asks villager.py for the log, one valley
// at a time, and for the villagers and villages as they were in a given year.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FILES = ["villager.py", "customs.py", "beliefs.py", "settling.py", "silver.py", "surprises.py", "ages.py", "famine.py", "powers.py", "war.py", "planet.py", "letters.py", "news.py"];
const GLUE = `
import json
from dataclasses import asdict
import famine
import planet
import powers
import villager

log = []
logs = {}  # the same log, one part for each valley
mail = []

def start(seed, acts):
    global log, logs, mail
    mail = []
    log = villager.run(seed, json.loads(acts), mail=mail)[0]
    logs = planet.logs_by_valley(log)

def valley_log(name):
    """One valley's events, and any event somewhere else that one of them can be traced back to."""
    found = {event.id: event for event in logs[name]}
    for event in logs[name]:
        while event.caused_by is not None and event.caused_by not in found:
            event = log[event.caused_by]
            found[event.id] = event
    return json.dumps([vars(found[i]) for i in sorted(found)])

def the_map():
    return json.dumps({
        "around": planet.AROUND,
        "valleys": [{"name": v.name, "north": v.north, "east": v.east, "towns": [v.west_bank, v.east_bank, v.plains]} for v in planet.VALLEYS],
        "distance": {one: {other: planet.distance(one, other) for other in planet.VALLEY_OF} for one in planet.VALLEY_OF},
    })

def whole_planet():
    """What you can see from far away: how many people live in each village each year, the letters, the big news, and who died of what."""
    alive = {name: [0] * (log[-1].year + 1) for name in planet.VALLEY_OF}
    home = {}
    now = dict.fromkeys(alive, 0)
    year = 0
    news = []
    deaths = {}
    def fill(until):
        for name in alive:
            for y in range(year, until):
                alive[name][y] = now[name]
    for event in log:
        if event.year != year:
            fill(event.year)
            year = event.year
        if event.what in ("settled", "was born") or event.what.startswith("moved to "):
            if event.who in home:
                now[home[event.who]] -= 1
            home[event.who] = event.place
            now[event.place] += 1
        elif event.what in villager.DEATHS:
            town = home.pop(event.who)
            now[town] -= 1
            deaths[town, event.year, event.what] = deaths.get((town, event.year, event.what), 0) + 1
        if (event.who == "the planet" or "sender" in event.details or "to_village" in event.details or "answers" in event.details or "words" in event.details or "begging" in event.details or "before" in event.details
                or event.what.startswith(("went to war", "laid down its weapons", "was founded", "was settled again"))):
            news.append(vars(event))
    fill(log[-1].year + 1)
    letters = [{"from": letter.event.place, "to": letter.to, "sent": letter.event.year, "arrives": letter.arrives} for letter in mail]
    return json.dumps({"alive": alive, "news": news, "letters": letters,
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
    return json.dumps({"people": [asdict(p) for p in people], "villages": [asdict(v) for v in villages], "warnings": famine.warnings(people, villages)})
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
