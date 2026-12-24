"""Your acts: what each one costs you, and what the bigger ones do to the land.

An act is written as a word, and some of them need a target after a colon:
    "silence"                            happens to everyone, everywhere
    "rain", "shake", "lift" and "river"  happen to everyone in the first valley, Tansy Vale
    "rain:Candle Pass"                   happens to everyone in another valley
    "storm:Low Tansy"                    hits one village
    "mountain:Cutter's Rest/Low Tansy"   stands between two villages, and the first one loses its rain

Gentle acts are cheap. Violent ones take a lot out of you, and staying silent brings it back.
You only have one act every ten years, for the whole planet, so acting in one valley leaves the others alone.
If you're too tired for an act, nothing happens.
"""
import planet

COST = {"silence": 0, "rain": 1, "lift": 1, "storm": 3, "shake": 4, "river": 4, "mountain": 6}
MOST_STRENGTH = 10
MOST_TAKEN = 2   # however many villages dig, you're big enough that they never take more than this in ten years
REST = 1         # what comes back every ten years, whatever you do
SILENT_REST = 3  # what comes back on top of that when you stay silent, or were too tired to act

# what it says in the log when you're too tired
TRIED = {"rain": "send rain", "lift": "lift the stone", "storm": "send a storm", "shake": "shake the ground", "river": "melt the river", "mountain": "raise a mountain"}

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


def spend(kind, strength):
    """Returns whether you can do this act, and how much strength you have left after it."""
    if COST[kind] > strength:
        return False, min(MOST_STRENGTH, strength + SILENT_REST)
    if kind == "silence":
        return True, min(MOST_STRENGTH, strength + SILENT_REST)
    return True, strength - COST[kind]


def strength_in(log, year):
    """How much strength you have for your next act, if this is the last year that has happened."""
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
    if not floods or year - log[max(floods)].year != FLOOD_YEARS:
        return
    water = log[max(floods)]
    down = add(year, "Orrow", "the river", "went back down", water.id, {"valley": water.details["valley"]})
    for village in villages:
        for other in villages:
            if village.cut_off.get(other.name) == water.id:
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
