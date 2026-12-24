// The only part of the painted page that talks to Python. It asks villager.py for the log,
// and for the villagers and villages as they were in a given year.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FILES = ["villager.py", "customs.py", "beliefs.py", "settling.py", "silver.py", "surprises.py", "ages.py", "famine.py"];
const OPTIONAL = ["powers.py", "war.py"]; // strength and the newer acts, and wars
const GLUE = `
import json
from dataclasses import asdict
import famine
import villager

log = []

def start(seed, acts):
    global log
    log = villager.run(seed, json.loads(acts))[0]
    return json.dumps([vars(event) for event in log])

def costs():
    try:
        import powers
        return json.dumps(powers.COST)
    except ImportError:
        return "null"

def strength(year):
    return villager.strength_in(log, year)

def world_in(year):
    people, villages = villager.rebuild(log, year), villager.rebuild_villages(log, year)
    return json.dumps({"people": [asdict(p) for p in people], "villages": [asdict(v) for v in villages], "warnings": famine.warnings(people, villages)})
`;

export async function loadSim() {
  if (location.protocol === "file:") throw new Error("Open this page through the local server. README.md has the command.");
  const sources = (await Promise.all([...FILES, ...OPTIONAL].map(async name => {
    const response = await fetch(name, { cache: "no-store" });
    if (!response.ok && OPTIONAL.includes(name)) return null;
    if (!response.ok) throw new Error(`${name} wasn't found (${response.status}).`);
    return [name, await response.text()];
  }))).filter(Boolean);
  const { loadPyodide } = await import(`${PYODIDE}pyodide.mjs`);
  const python = await loadPyodide({ indexURL: PYODIDE });
  python.setStdout({ batched: () => {} }); // run() prints thousands of lines nobody reads here
  for (const [name, text] of sources) python.FS.writeFile(name, text);
  python.runPython(GLUE);
  const start = python.globals.get("start"), worldIn = python.globals.get("world_in");
  const costs = JSON.parse(python.runPython("costs()")), strength = python.globals.get("strength");
  return {
    costs, // what each act takes out of you, or null in a version without strength
    strength: year => costs ? strength(year) : null,
    DEATHS: JSON.parse(python.runPython("json.dumps(villager.DEATHS)")),
    ACTS: JSON.parse(python.runPython("json.dumps(villager.ACTS)")),
    run: (seed, acts) => JSON.parse(start(seed, JSON.stringify(acts))),
    worldIn: year => JSON.parse(worldIn(year)),
  };
}
