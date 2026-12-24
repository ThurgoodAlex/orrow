"""How a village tells you it's running out of food, before anyone starves.

Someone with less than LOW_STORES food could starve in the next bad year. When that's half of a
village or more, the village begs you for food, and it keeps asking until most of its people have
enough again. Begging doesn't change what anyone does, and it uses no random numbers. It's only
there so you can see a famine coming.
"""

LOW_STORES = 3      # the worst usual harvest is 2, and everyone eats 5
BEG = 1 / 2         # beg when this share of the village could starve in a bad year
ENOUGH = 1 / 4      # stop when it's this or less


def at_risk(alive):
    """Everyone who could starve if next year is bad."""
    return [person for person in alive if person.food < LOW_STORES]


def beg(village, alive, caused_by, year, add):
    """Called at the end of each year. The village starts to beg, stops, or goes on as it was."""
    low = len(at_risk(alive))
    if village.begging is None and alive and low >= BEG * len(alive):
        # a village that thinks you're only a rock doesn't ask you for anything
        what = "ran low on food" if village.habit == "dig wells" else "begged the planet for food"
        details = {"begging": True, "at_risk": low, "alive": len(alive)}
        village.begging = add(year, village.name, village.name, what, caused_by, details).id
    elif village.begging is not None and low <= ENOUGH * len(alive):
        what = "had enough food put away again" if alive else "had nobody left to beg for food"
        add(year, village.name, village.name, what, caused_by, {"begging": False})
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
