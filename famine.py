"""How a village tells you it's running out of food, before anyone starves.

Someone with less than LOW_STORES food could starve in the next bad year. When that's half of a
village or more, and no friendly village has enough to feed them, the village begs you for food.
It keeps asking until most of its people have enough again, or a friend can help. Begging doesn't change what anyone does, and it uses no random numbers. It's only
there so you can see a famine coming.
"""

LOW_STORES = 3      # the worst usual harvest is 2, and everyone eats 5
BEG = 1 / 2         # beg when this share of the village could starve in a bad year
ENOUGH = 1 / 4      # stop when it's this or less
PLENTY = 2          # a friend can feed them if it has this many times what they could need


def at_risk(alive):
    """Everyone who could starve if next year is bad."""
    return [person for person in alive if person.food < LOW_STORES]


def who_can_help(village, villages, homes, trust):
    """The first village that would send them food and has plenty of it, or None.

    villager.visit() decides who really sends food. It's up to the other village, so only its trust counts.
    """
    needed = len(at_risk(homes[village.name])) * LOW_STORES
    for other in villages:
        if other is village or village.name not in other.feelings or other.feelings[village.name].trust < trust:
            continue
        if other.name in village.cut_off or other.name in village.wars:
            continue
        if sum(person.food for person in homes[other.name]) >= PLENTY * needed:
            return other
    return None


def beg(village, villages, homes, trust, caused_by, year, add):
    """Called at the end of each year. The village starts to beg, stops, or goes on as it was."""
    alive = homes[village.name]
    low = len(at_risk(alive))
    friend = who_can_help(village, villages, homes, trust) if alive else None
    if village.begging is None and alive and low >= BEG * len(alive) and friend is None:
        # a village that thinks you're only a rock doesn't ask you for anything
        what = "ran low on food" if village.habit == "dig wells" else "begged the planet for food"
        details = {"begging": True, "at_risk": low, "alive": len(alive)}
        village.begging = add(year, village.name, village.name, what, caused_by, details).id
    elif village.begging is not None and low <= ENOUGH * len(alive):
        what = "had enough food put away again" if alive else "had nobody left to beg for food"
        add(year, village.name, village.name, what, caused_by, {"begging": False})
        village.begging = None
    elif village.begging is not None and friend is not None:
        add(year, village.name, village.name, f"knew that {friend.name} could feed them", caused_by, {"begging": False})
        village.begging = None


def warnings(people, villages):
    """What the pages show: each village that's short of food, and how many of its people are at risk."""
    found = []
    for village in villages:
        if village.begging is None:
            continue
        alive = [person for person in people if person.status == "alive" and person.village == village.name]
        found.append({"village": village.name, "since": village.begging, "at_risk": len(at_risk(alive)), "alive": len(alive), "asks": village.habit != "dig wells"})
    return found
