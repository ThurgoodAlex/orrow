"""Run every seed twice with its own mix of acts, and report any that breaks a promise.

Usage: python check.py        (1,000 seeds)
       python check.py 50     (the first 50 seeds)
"""
import contextlib
import io
import random
import sys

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
        if "belief" in event.details and log[event.caused_by].who != "the planet":
            problems.append(f"Year {event.year}: {event.who} changed belief without an act")
        if event.caused_by is not None and log[event.caused_by].what == "sent rain" and event.who == "the weather" and event.what != "was good":
            problems.append(f"Year {event.year}: it rained but the harvest was bad")
    return problems


def check_houses(log):
    """A shake brings down one house, and exactly the people living in it die."""
    problems = []
    fallen = []
    for event in log:
        if event.what == "shook the ground":
            before = [p for p in villager.rebuild(log, event.year - 1) if p.status == "alive"]
            falls = [e for e in log if e.caused_by == event.id and e.what == "fell"]
            if len(falls) != (1 if before else 0):
                problems.append(f"Year {event.year}: a shake brought down {len(falls)} houses")
            for fall in falls:
                lived_there = [p.name for p in before if fall.who == f"house {p.house}"]
                died = [e.who for e in log if e.caused_by == fall.id]
                if not died or died != lived_there:
                    problems.append(f"Year {event.year}: {fall.who} fell on the wrong people")
        elif event.what == "fell":
            fallen.append(event.who)
        elif event.what == "was born":
            home = event.details["house"]
            housemates = [p for p in villager.rebuild(log, event.year - 1) if p.status == "alive" and p.house == home]
            if f"house {home}" in fallen or len(housemates) > 3:
                problems.append(f"Year {event.year}: {event.who} was born into a house with no room")
    return problems


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    bad_seeds = 0
    for seed in range(count):
        acts = pick_acts(seed)
        log, people = quiet_run(seed, acts)
        problems = villager.check_rules(log) + check_acts(log, acts) + check_houses(log)
        if villager.rebuild(log) != people:
            problems.insert(0, "the village rebuilt from the log doesn't match the real one")
        if (log, people) != quiet_run(seed, acts):
            problems.insert(0, "two runs gave different histories")
        # Going back relies on this: a new act must never change the years before it.
        years_before = (len(acts) - 1) * 10
        if quiet_run(seed, acts[:-1])[0] != [event for event in log if event.year <= years_before]:
            problems.insert(0, "the last act changed the years before it")
        if problems:
            bad_seeds += 1
            if bad_seeds <= 5:
                print(f"Seed {seed}, acts {', '.join(acts)}: {problems[0]} ({len(problems)} problems)")
    print(f"Checked {count} seeds twice each, with varied acts. {bad_seeds} had problems.")
    return 1 if bad_seeds else 0


if __name__ == "__main__":
    sys.exit(main())
