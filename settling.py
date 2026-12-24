"""How a village grows, and what happens when it gets too big.

A good year brings a baby for every ten people. Past CROWDED people the fields can't keep up,
and some households leave. They go to an empty village if there is one, or they start
Ninefold, out on the plains. The ones who disagree with everybody else are the first to go,
so a new village often thinks differently about you from the day it starts.
"""

NEW_VILLAGE = "Ninefold"
NEW_NAMES = ["Anwen", "Birch", "Cass", "Drift", "Ember", "Flint", "Gale", "Heath", "Isla", "Juniper", "Kit", "Lark", "Merrin", "Nettle", "Oona", "Pike", "Reed", "Sorrel", "Teasel", "Vale"]

CROWDED = 24      # more people than this and bad harvests are smaller
MOST_PEOPLE = 30  # no more babies past this
LEAVERS = 8       # about how many people leave together
OLD_FRIENDS = 10  # how much the new village and the old one trust each other at first


def babies_due(alive):
    """How many babies a good year brings."""
    if not 0 < len(alive) < MOST_PEOPLE:
        return 0
    return max(1, len(alive) // 10)


def pick_leavers(alive):
    """Whole households, starting with the ones who agree least with the rest of the village."""
    beliefs = [person.belief for person in alive]
    common = max(sorted(set(beliefs)), key=beliefs.count)
    homes = {}
    for person in alive:
        homes.setdefault(person.house, []).append(person)
    by_disagreement = sorted(homes.values(), key=lambda home: -sum(person.belief != common for person in home) / len(home))
    leavers = []
    for home in by_disagreement:
        if len(leavers) >= LEAVERS:
            break
        leavers += home
    return leavers


def somewhere_to_go(villages, people, plains):
    """The name of an empty village, or of the new one if nobody has started it yet. plains is where that
    would be, and it's None in a valley with no room for another village."""
    lived_in = {person.village for person in people if person.status == "alive"}
    for village in villages:
        if village.name not in lived_in:
            return village.name
    if plains not in [village.name for village in villages]:
        return plains
    return None


def wants_to_leave(alive, rng):
    """Too many people isn't enough by itself. It's when they also disagree about you that some of them go."""
    if len(alive) <= CROWDED:
        return False
    beliefs = [person.belief for person in alive]
    most = max(beliefs.count(belief) for belief in set(beliefs))
    return rng.randint(1, 12 if most < len(alive) * 2 / 3 else 100) == 1
