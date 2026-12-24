"""Run every seed twice with its own mix of acts, and report any that breaks a promise.

Usage: python check.py        (1,000 seeds)
       python check.py 50     (the first 50 seeds)
"""
import contextlib
import io
import random
import sys
from multiprocessing import Pool

import beliefs
import villager


def quiet_run(seed, acts):
    with contextlib.redirect_stdout(io.StringIO()):
        return villager.run(seed, acts)


def pick_acts(seed):
    """1 to 12 acts, and always the same ones for the same seed."""
    picker = random.Random(seed)
    return picker.choices(list(villager.ACTS), k=picker.randint(1, 12))


def check_acts(log, acts):
    """Every act is logged once, in the right year, and the right things follow from it."""
    problems = []
    logged = [(event.year, event.what) for event in log if event.who == "the planet"]
    if logged != [(i * 10 + 1, villager.ACTS[act]) for i, act in enumerate(acts)]:
        problems.append("the acts in the log aren't the ones that were played")
    for event in log:
        if "belief" in event.details:
            step = event
            while step.caused_by is not None and step.who != "the planet":
                step = log[step.caused_by]
            if step.who != "the planet":
                problems.append(f"Year {event.year}: {event.who} changed belief without an act")
        if event.caused_by is not None and log[event.caused_by].what == "sent rain" and event.who == "the weather" and event.what != "was good":
            problems.append(f"Year {event.year}: it rained but the harvest was bad")
    return problems


def good_reason(escape, log):
    """They were at an occasion this year that wasn't indoors, or their village sleeps outdoors."""
    cause = log[escape.caused_by]
    if "ways" in cause.details:
        return cause.year == escape.year and cause.details["ways"].get("where") != "indoors"
    return cause.details.get("habit") == "sleep outdoors" and cause.place == escape.place


def check_habits(log):
    """A village's habit starts when most of it agrees, and people really do live by it."""
    problems = []
    habits = {}  # what each village does now
    homes = {}   # village and house
    belief = {}  # what everyone alive believes
    food = {}
    for event in log:
        details = event.details
        habit = habits.get(event.place)
        wrong = None
        if event.what == "settled" or event.what == "was born":
            homes[event.who] = (event.place, details["house"])
            belief[event.who] = "unsure"
            food[event.who] = details["food"]
        elif event.who in homes:
            if "house" in details and event.what.startswith("moved to house"):
                homes[event.who] = (event.place, details["house"])
            belief[event.who] = details.get("belief", belief[event.who])
            food[event.who] += details.get("food", 0)
            other = details.get("to") or details.get("from")
            if other is not None:
                food[other] -= details.get("food", 0)
            if event.what == "gathered food" and log[event.caused_by].what == "was bad":
                if not beliefs.WORST_HARVEST.get(habit, 2) <= details["food"] <= 6:
                    wrong = "gathered the wrong amount for their habit"
            if event.what == "lost food to rot" and food[event.who] != beliefs.STORES.get(habit, beliefs.MOST_FOOD):
                wrong = "stored the wrong amount for their habit"
            if event.what.startswith("fed ") and habit == "look after their own" and homes[event.who] != homes[other]:
                wrong = "fed someone outside their own house"
            if event.what.startswith("refused to feed") and habit == "keep small stores":
                wrong = "refused to share in a village that shares everything"
        if "habit" in details:
            here = [name for name, home in homes.items() if home[0] == event.place]
            if details["habit"] is not None:
                reason = next(b for b, h in beliefs.HABITS.items() if h == details["habit"])
                if sum(belief[name] == reason for name in here) <= len(here) / 2:
                    wrong = "took up a habit that most of them have no reason for"
            habits[event.place] = details["habit"]
        if event.what in villager.DEATHS:
            homes.pop(event.who)
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_houses(log, people):
    """A shake brings down one house in each village, and everyone living in it either dies or has a reason to be outside."""
    problems = []
    homes = {}  # everyone alive, and the (village, house) they live in
    fallen = set()
    for event in log:
        if event.what == "settled" or event.what == "was born":
            home = (event.place, event.details["house"])
            if home in fallen or list(homes.values()).count(home) > 3:
                problems.append(f"Year {event.year}: {event.who} moved into a house with no room")
            homes[event.who] = home
        elif event.what == "shook the ground":
            falls = [e for e in log if e.caused_by == event.id and e.what == "fell"]
            if sorted(fall.place for fall in falls) != sorted({village for village, house in homes.values()}):
                problems.append(f"Year {event.year}: a shake brought down the wrong number of houses")
        elif event.what == "fell":
            lived_there = [name for name, home in homes.items() if (event.place, event.who) == (home[0], f"house {home[1]}")]
            died = [e.who for e in log if e.caused_by == event.id and e.what in villager.DEATHS]
            escaped = [e for e in log if e.year == event.year and e.what.endswith(f"when {event.who} fell")]
            if not lived_there or sorted(died + [e.who for e in escaped]) != sorted(lived_there) or not all(good_reason(e, log) for e in escaped):
                problems.append(f"Year {event.year}: {event.who} fell on the wrong people")
            fallen.update(homes[name] for name in lived_there)
        elif event.what.startswith("moved to house"):
            home = (event.place, event.details["house"])
            if home in fallen or list(homes.values()).count(home) > 3:
                problems.append(f"Year {event.year}: {event.who} moved into a house with no room")
            homes[event.who] = home
        elif event.what in villager.DEATHS:
            homes.pop(event.who, None)
    for person in people:
        if person.status == "alive" and homes[person.name] in fallen:
            problems.append(f"{person.name} lives in a house that fell")
    return problems


def check_villages(log):
    """Trades, thefts and raids only happen when trust, fear and hunger allow them."""
    problems = []
    villages = {name: villager.Village(name) for name in villager.VILLAGES}
    living = {name: 0 for name in villages}
    for event in log:
        here = villages.get(event.place)
        other = next((village for village in villages.values() if village is not here), None)
        wrong = None
        if event.what == "settled" or event.what == "was born":
            living[event.place] += 1
        elif event.what in villager.DEATHS:
            living[event.place] -= 1
        elif event.what.startswith("raided "):
            revenge = log[event.caused_by].what.startswith("raided ")
            if here.trust > villager.RAID_TRUST or here.fear >= villager.HIGH_FEAR:
                wrong = "raided with too much trust or fear"
            elif not revenge and here.need < villager.RAID_HUNGER * living[event.place]:
                wrong = "raided without being hungry"
            elif not living[event.place] or not living[other.name]:
                wrong = "raided with nobody there"
            deaths = [e.place for e in log if e.caused_by == event.id and e.what == "died in a raid"]
            if not all(1 <= deaths.count(name) <= 3 for name in villages):
                wrong = "raided, but not 1 to 3 people died on each side"
        elif event.what.startswith("traded with ") and here.trust < villager.TRADE_TRUST:
            wrong = "traded without enough trust"
        elif event.what.startswith("stole food") and (other.trust >= villager.TRADE_TRUST or here.fear >= villager.HIGH_FEAR):
            wrong = "had someone steal when they could have traded, or were too afraid"
        if event.who in villages:
            for number in ["trust", "fear", "need"]:
                change = event.details.get(number, 0)
                setattr(here, number, getattr(here, number) + change)
                if change and event.caused_by is None:
                    wrong = f"changed {number} without a cause"
            if abs(here.trust) > villager.MOST_TRUST or not 0 <= here.fear <= 10 or here.need < 0:
                wrong = "went past the end of a scale"
        if wrong:
            problems.append(f"Year {event.year}: {event.place} {wrong}")
    return problems


def check_customs(log):
    """Every custom has a real reason behind it, and people do things the way their customs say."""
    problems = []
    keeps = {}  # each person's customs, as topic: event
    for event in log:
        details = event.details
        wrong = None
        if "ways" in details:
            for custom_id in details["kept"]:
                custom = log[custom_id].details
                if custom_id not in [kept for host in details["hosts"] for kept in keeps.get(host, {}).values()]:
                    wrong = "followed a custom that none of the hosts keep"
                if custom["way"] != details["ways"][custom["topic"].split()[-1]]:
                    wrong = f"didn't {custom['custom']}, though they always do"
        if "topic" in details:
            mine = keeps.setdefault(event.who, {})
            if "custom" not in details:
                mine.pop(details["topic"], None)
            else:
                if event.caused_by is None and details["story"] != "old":
                    wrong = f"took up a custom ({details['custom']}) for no reason"
                if "teacher" in details:
                    learned = log[event.caused_by]
                    if keeps.get(details["teacher"], {}).get(details["topic"]) != learned.id:
                        wrong = f"learned a custom from {details['teacher']}, who doesn't keep it"
                    if learned.details["custom"] != details["custom"] or learned.details["began"] != details["began"]:
                        wrong = "learned a different custom from the one they were shown"
                # following the causes back always reaches the event where the custom began
                step = event
                while step.id > details["began"] and step.caused_by is not None and "teacher" in step.details:
                    step = log[step.caused_by]
                if step.id != details["began"] and step.caused_by != details["began"] and step.caused_by != log[details["began"]].caused_by:
                    wrong = "has a custom that can't be traced back to its start"
                mine[details["topic"]] = event.id
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_seed(seed):
    acts = pick_acts(seed)
    log, people, villages = quiet_run(seed, acts)
    problems = villager.check_rules(log) + check_acts(log, acts) + check_houses(log, people) + check_villages(log) + check_customs(log) + check_habits(log)
    if villager.rebuild(log) != people or villager.rebuild_villages(log) != villages:
        problems.insert(0, "the villages rebuilt from the log don't match the real ones")
    if (log, people, villages) != quiet_run(seed, acts):
        problems.insert(0, "two runs gave different histories")
    # Going back relies on this: a new act must never change the years before it.
    years_before = (len(acts) - 1) * 10
    if quiet_run(seed, acts[:-1])[0] != [event for event in log if event.year <= years_before]:
        problems.insert(0, "the last act changed the years before it")
    return seed, acts, problems


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    bad_seeds = 0
    with Pool() as pool:  # one worker for each CPU core
        for seed, acts, problems in pool.imap(check_seed, range(count), chunksize=10):
            if problems:
                bad_seeds += 1
                if bad_seeds <= 5:
                    print(f"Seed {seed}, acts {', '.join(acts)}: {problems[0]} ({len(problems)} problems)")
    print(f"Checked {count} seeds twice each, with varied acts. {bad_seeds} had problems.")
    return 1 if bad_seeds else 0


if __name__ == "__main__":
    sys.exit(main())
