"""Your life: how much silver you have left, from 100 down to 0. draining.py has the rules, and this file connects them to the world.

Drilling   Once people know what your silver is, Drillers who live in a village with an open silver mine are at work on it. Every year,
           drain() takes some of your life for all of them, all over the planet. A village that you've gone numb under
           doesn't count, and neither does one where the Listeners have shut the drills down (awakening.py).
Losing     When there isn't enough of you left for an act (NEEDS), you can't do it anymore, however strong you are. The biggest ones
           go first, and a dream and a sign are all that's left at the end. That isn't the end of the world. People go on living on you.
Healing    In a year when nobody drills anywhere, a little of it comes back, and so do the acts.

It has no random numbers, and nothing happens until there are Drillers. So a world where nobody finds out goes on just as it would have.
"""
from dataclasses import dataclass, field

import awakening
import draining
import journeys
import powers

FULL = 100
LEFT = ("died", "starved", "moved to", journeys.AWAY)  # how somebody can stop drilling without changing their mind


@dataclass
class Life:
    left: int = FULL
    years: list = field(default_factory=list)  # for each year, what was left at the end of it, and how many were drilling in each village
    working: set = field(default_factory=set)  # everyone who drilled last year
    stopped: int | None = None  # the event that ended the drilling, until it starts again


def at_work(villages, people):
    """Everyone who's drilling into you this year, by village."""
    digging = [village for village in villages if village.mine and village.awake is not None and village.numb is None]
    found = {village.name: [person.name for person in people if person.village == village.name and person.status == "alive" and person.side == awakening.DRILLER] for village in digging}
    return {name: names for name, names in found.items() if names}


def why_stopped(log, year, working):
    """What ended it: a mine that closed, a village you went numb under, or the last Driller there."""
    this_year = []
    for event in reversed(log):
        if event.year < year:
            break
        this_year.append(event)
    ended = [event for event in this_year if event.details.get("mine") is False or event.details.get("numb")]
    about = [event for event in this_year if event.who in working and ("side" in event.details or event.what.startswith(LEFT))]
    return (ended or about or this_year)[0].id


def one_year(life, villages, people, year, log, add):
    """After everyone on the planet has lived through this year. add(year, what, caused_by, details) puts it in the log."""
    drilling = at_work(villages, people)
    working = {name for names in drilling.values() for name in names}
    before, life.left = life.left, draining.drain(life.left, len(working))
    if working:
        life.stopped = None
        busiest = max(drilling, key=lambda name: len(drilling[name]))
        why = next(village.mine_since for village in villages if village.name == busiest)
    elif life.stopped is None and life.left != before:
        life.stopped = why = why_stopped(log, year, life.working)
    else:
        why = life.stopped
    life.working = working
    life.years.append((life.left, {name: len(names) for name, names in drilling.items()}))

    where = log[why].place if why is not None else None
    if before == FULL and life.left < FULL:
        add(year, "began to run out", why, {"life": life.left, "where": where, "draining": True})
    lost = [act for act in draining.NEEDS if draining.can_do(act, before) and not draining.can_do(act, life.left)]
    back = [act for act in draining.NEEDS if draining.can_do(act, life.left) and not draining.can_do(act, before)]
    if lost:
        add(year, f"was too thin to {either(lost)}", why, {"life": life.left, "where": where, "cannot": lost})
    if back:
        add(year, f"was thick enough to {either(back)} again", why, {"life": life.left, "where": where, "can": back})
    if before < FULL and life.left == FULL:
        add(year, "was whole again", why, {"life": life.left, "where": where, "whole": True})


def either(acts):
    words = [powers.TRIED[act] for act in acts]
    return " or ".join([", ".join(words[:-1]), words[-1]] if len(words) > 1 else words)
