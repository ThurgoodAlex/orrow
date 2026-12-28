"""Your acts: what each one costs you, and what the bigger ones do to the land.

An act is written as a word, and some of them need a target after a colon:
    "silence"                            happens to everyone, everywhere
    "rain", "shake", "lift" and "river"  happen to everyone in the first valley, Tansy Vale
    "rain:Candle Pass"                   happens to everyone in another valley
    "storm:Low Tansy"                    hits one village
    "mountain:Cutter's Rest/Low Tansy"   stands between two villages, and the first one loses its rain
    "fog"                                is like rain, and it hides the whole valley for a few years
    "forest:", "sickness:" and "sign:"   go to one village, like a storm
    "dream:Low Tansy/hills"              goes to one person in a village, and the last word is what it's about

    "offer:" and "numb:"                 go to one village, once it knows that you're alive
    "answer:Low Tansy/yes"               is what you say to a village that asked you something, "yes" or "no"

whispers.py has the rules for dreams, forests, fog, sickness and signs, and awakening.py has them for the last three.

A turn is ten years, written as one or more acts with ; between them, like "rain;storm:Low Tansy;rain:Candle Pass".
You can do as much in a turn as you have the strength for. In each valley, your acts happen one year after
another, in the order you wrote them, and different valleys don't wait for each other. Then the rest of the
ten years go by. A turn is only silent if you do nothing at all, anywhere.

Gentle acts are cheap, and violent ones take a lot out of you. Each act after the first in a turn costs 1 more
than the one before it would have, so being everywhere at once wears you out. Some strength comes back every
turn, and more if you were silent. If you're too tired for an act, nothing happens. The same goes for an act that
needs more life than you have left, once people drill into you (draining.py and life.py).
"""
from dataclasses import dataclass, field

import draining
import planet

COST = {"silence": 0, "rain": 1, "lift": 1, "storm": 3, "shake": 4, "river": 4, "mountain": 6,
        "dream": 1, "sign": 1, "forest": 2, "fog": 2, "sickness": 3,
        "offer": 3, "numb": 2, "answer": 1}
EXTRA = 1        # the second act of a turn costs this much more, the third one twice this much more, and so on
MOST_STRENGTH = 10
MOST_TAKEN = 2   # however many villages dig, you're big enough that they never take more than this in ten years
REST = 3         # what comes back every ten years, whatever you do. It pays for rain in two valleys
SILENT_REST = 2  # what comes back on top of that when you stay silent, or were too tired to act

MOST_IN_ONE_VALLEY = 9  # one a year, so they're over before the next turn. You'd be too tired long before that

# what it says in the log when you're too tired
TRIED = {"rain": "send rain", "lift": "lift the stone", "storm": "send a storm", "shake": "shake the ground", "river": "melt the river", "mountain": "raise a mountain",
         "dream": "send a dream", "sign": "leave a sign", "forest": "grow a forest", "fog": "send a fog", "sickness": "send a sickness",
         "offer": "offer silver", "numb": "go numb", "answer": "answer"}

STORM_FOOD = 4      # how much food a storm takes from each person
FLOOD_HARVEST = 1   # the most anyone gathers in the year of a flood
FLOOD_YEARS = 3     # how long the water keeps the two banks apart
RICH_YEARS = 9      # how long the soil stays rich after a flood
RICH_SOIL = 2       # how much that adds to a bad harvest
SHADOW_CHANCE = 0.25  # how often a good year turns dry behind a mountain
WAY_CHANCE = 1 / 12   # the chance each year that someone finds a way over a mountain


def split_act(act):
    """"storm:Low Tansy" turns into "storm" and ["Low Tansy"]."""
    kind, colon, targets = act.partition(":")
    return kind, targets.split("/") if targets else []


def split_turn(turn):
    """"rain;storm:Low Tansy" turns into ["rain", "storm:Low Tansy"]. Doing nothing is silence."""
    return [act for act in turn.split(";") if act not in ("", "silence")] or ["silence"]


def is_silent(turn):
    return split_turn(turn) == ["silence"]


@dataclass
class Act:
    kind: str
    targets: list
    able: bool  # did you have the strength for it?
    lost: bool = False  # have they taken too much of you for it?


@dataclass
class Turn:
    silent: bool = True
    strength: int = MOST_STRENGTH  # what's left once all of its acts are done
    acts: dict = field(default_factory=dict)  # each valley's name, and the acts it will feel, one for each year


def plan_turn(turn, strength, life):
    """Work out which acts you have the strength for, and which valley feels each one in which year."""
    plan = Turn(is_silent(turn), strength, {valley.name: [] for valley in planet.VALLEYS})
    done = 0
    for word in split_turn(turn):
        kind, targets = split_act(word)
        cost = 0 if plan.silent else COST[kind] + EXTRA * done
        lost = not draining.can_do(kind, life)
        able = cost <= plan.strength and not lost
        if able:
            plan.strength -= cost
            done += 1
        where = planet.where_act(kind, targets)
        for valley in planet.VALLEYS if where is None else [where]:
            if len(plan.acts[valley.name]) < MOST_IN_ONE_VALLEY:
                plan.acts[valley.name].append(Act(kind, targets, able, lost))
    if plan.silent or done == 0:
        plan.strength = min(MOST_STRENGTH, plan.strength + SILENT_REST)
    return plan


def strength_in(log, year):
    """How much strength you have for your next turn, if this is the last year that has happened."""
    taken = 0  # by people digging for copper and tin since you last acted
    for event in reversed(log):
        if event.year > year:
            continue
        if event.who == "the planet":
            return max(0, min(MOST_STRENGTH, event.details["strength"] + REST) - min(taken, MOST_TAKEN))
        taken += event.details.get("takes", 0)
    return MOST_STRENGTH


# ---- the river ----

def flood(villages, act, year, add):
    """The river takes the fields on both banks, and nobody can cross it. The village on the plains is too far away to get wet."""
    water = add(year, "Orrow", "the river", "flooded", act.id, {"valley": act.details["valley"]})
    for village in villages:
        if village.name != planet.VALLEY_OF[village.name].plains:
            add(year, village.name, village.name, "lost its fields to the flood", water.id, {"soil": water.id})
            village.soil = water.id
    for village in villages:
        for other in villages:
            if village is not other and planet.across_river(village.name, other.name) and other.name not in village.cut_off:
                cut_off(village, other, "by the flood", water, year, add)


def go_back_down(villages, year, log, add):
    """The water goes down after FLOOD_YEARS, even if a mountain is in the way or nobody is left to see it."""
    floods = [village.soil for village in villages if village.soil is not None]
    # if you melt it again before that, it all goes down together
    if not floods or year - log[max(floods)].year != FLOOD_YEARS:
        return
    water = log[max(floods)]
    down = add(year, "Orrow", "the river", "went back down", water.id, {"valley": water.details["valley"]})
    for village in villages:
        for other in villages:
            if other.name in village.cut_off and log[village.cut_off[other.name]].who == "the river":
                reach(village, other, down, year, add)


def is_flooded(village, year, log):
    return village.soil is not None and log[village.soil].year == year


def richer(village, year, log):
    """How much more a bad harvest brings, because of the mud a flood left behind."""
    if village.soil is not None and year > log[village.soil].year:
        return RICH_SOIL
    return 0


def wear_out_soil(village, year, log, add):
    if village.soil is not None and year - log[village.soil].year > RICH_YEARS:
        add(year, village.name, village.name, "used up the rich soil", village.soil, {"soil": None})
        village.soil = None


# ---- the mountain ----

def raise_mountain(villages, targets, act, year, add):
    """It stands between two villages, and the first of them ends up on the dry side."""
    sides = [village for name in targets for village in villages if village.name == name]
    if len(sides) != 2 or sides[0] is sides[1]:
        return []  # one of them doesn't exist, so it's only a mountain
    dry, other = sides
    dry.shadow = act.id
    add(year, dry.name, dry.name, "lost its rain to the mountain", act.id, {"shadow": act.id})
    cut_off(dry, other, "by the mountain", act, year, add)
    cut_off(other, dry, "by the mountain", act, year, add)
    return sides


def cut_off(village, other, how, cause, year, add):
    village.cut_off[other.name] = cause.id
    add(year, village.name, village.name, f"was cut off from {other.name} {how}", cause.id, {"cut_off": other.name, "by": cause.id})


def reach(village, other, way, year, add):
    del village.cut_off[other.name]
    add(year, village.name, village.name, f"could reach {other.name} again", way.id, {"cut_off": other.name, "by": None})


def find_a_way(first, second, climbers, year, rng, log, add):
    """A mountain waits until somebody climbs it. Water goes down by itself, in go_back_down."""
    barrier = log[first.cut_off[second.name]]
    if barrier.who == "the river" or not climbers or rng.next() >= WAY_CHANCE:
        return
    way = add(year, first.name, rng.choice(climbers).name, f"found a way over the mountain to {second.name}", barrier.id, {"found": second.name})
    reach(first, second, way, year, add)
    reach(second, first, way, year, add)
