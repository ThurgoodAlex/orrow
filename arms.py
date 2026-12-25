"""Arms: what the ages change about war. Horses, forts, war airships, and what a battle does to the ground.

Each of them is good against one thing and no use against another:

Horses     From the Bronze Age on, a village with someone to fear might catch wild horses and learn to ride.
           Ninefold lives on the plains with its animals, so it doesn't need a reason. Riders win battles in the
           open, but not at the river, not against a fort, and not against guns. An army on horses crosses a
           valley in one year, where people on foot need two. If a village is starving, it eats its horses.
Forts      From the Iron Age on, a village with someone to fear might build a fort where strangers come in. It
           stops anyone who doesn't have guns or engines. Somebody is always awake in it, so an army can't
           surprise the village. Guns knock it down, but then the winners don't get any further that year. If you
           shake the ground, it falls down.
Airships   Steampunk only. They're faster than riders, and they fly right over a fort. A village that knows an army
           is coming sends its airship out to catch it in the hills (watch_the_hills in marches.py). They can't fly in
           rain or in a storm.

A battle tears up the ground, and the better the weapons, the worse it is. Nothing much grows on a deep scar, for
anyone who fought there. Rain heals it a little, a flood fills it with mud, and time heals it slowly. But it never
goes away completely, and people who have to look at a deep one are quicker to make peace.
"""
import ages
import planet

RIDER_PACE = 1      # how many years riders take to cross one valley
CHARGE = 1.5        # how much more riders count for in a battle in the open
HORSE_CHANCE = 10   # with someone to fear, one in this many years they learn to ride
HERDERS_CHANCE = 15 # and it's one in this many on the plains, even if they aren't afraid of anyone
HORSE_PEOPLE = 6    # it takes this many grown-ups
RIDER_FEAR = 1      # how much a village's riders frighten its neighbors
EATEN = 3           # while they're starving, one in this many years they eat the horses

FORT_CHANCE = 8     # with someone to fear, one in this many years they build a fort
FORT_PEOPLE = 8
REBUILD = 15        # and it takes this many years before they try again after losing one
FORT = 1.6          # how much more everyone counts for when an army has to get past their fort
BREAKS_FORTS = (ages.GUNPOWDER, ages.STEAMPUNK)
GUNS = BREAKS_FORTS # riders can't charge at these

TEARS = {ages.STONE: 1, ages.BRONZE: 1, ages.IRON: 2, ages.RENAISSANCE: 2, ages.GUNPOWDER: 4, ages.STEAMPUNK: 6}  # how deep a scar a battle leaves
WORSE = 1           # how much deeper it gets when they fight on a scar
DEEPEST = 8
DEEP = 3            # from here on, it spoils the harvest
SCAR_HARVEST = -1
RAIN_HEALS = 1
HEALS_EVERY = 10    # and it heals by 1 in this many years
OLD_SCAR = 1        # it never gets better than this


def one_in(rng, n):
    return rng.randint(1, n) == 1


# ---- in a battle ----

def can_charge(village, against):
    """Do its riders make a difference? against is what everyone on the other side fights with."""
    return village.horses is not None and ages.arms_of(village) != ages.STEAMPUNK and not any(arms in GUNS for arms in against)


def held_by_fort(arms, defender):
    """arms is what the attacker fights with."""
    return defender.fort is not None and arms not in BREAKS_FORTS


def knock_down(village, what, caused_by, year, add):
    village.fort = None
    village.fort_lost = add(year, village.name, village.name, what, caused_by, {"fort": False}).id


def tear_up(village, arms, fight, year, add):
    """What's left of the ground after a battle. arms is everything that anyone fought with."""
    depth = max(TEARS[kind] for kind in arms)
    if village.scar:
        depth = max(depth, village.scar) + WORSE
    village.scar = min(DEEPEST, depth)
    village.scar_since = add(year, village.name, village.name, "had its ground torn up by the battle", fight.id, {"scar": village.scar}).id


def spoiled_harvest(village):
    return SCAR_HARVEST if village.scar >= DEEP else 0


# ---- one year ----

def heal(village, act, year, add):
    if village.scar <= OLD_SCAR:
        return
    if act is not None and act.what == "melted the river":
        by, what, cause = village.scar, "had its old battlefield filled with mud", act.id
    elif act is not None and act.what == "sent rain":
        by, what, cause = RAIN_HEALS, "saw grass come up on its battlefield in the rain", act.id
    elif year % HEALS_EVERY == 0:
        by, what, cause = 1, "saw some grass come up on its battlefield", village.scar_since
    else:
        return
    village.scar = max(OLD_SCAR, village.scar - by)
    add(year, village.name, village.name, what, cause, {"scar": village.scar})


def live_through(village, villages, homes, act, year, rng, log, add, feel):
    """One village's year. act is what you did here this year, or None."""
    heal(village, act, year, add)
    if village.fort is not None and act is not None and act.what == "shook the ground":
        knock_down(village, "lost its fort when the ground shook", act.id, year, add)
    adults = ages.grown(homes[village.name])

    # horses
    if village.horses is not None:
        if not adults:
            add(year, village.name, village.name, "had nobody left to ride its horses", village.horses, {"horses": False})
            village.horses = None
        elif village.begging is not None and one_in(rng, EATEN):
            add(year, village.name, village.name, "ate its horses", village.begging, {"horses": False})
            village.horses = None
    if village.age == ages.STONE or not adults:
        return
    reason = ages.rival(village, villages, homes, log)
    if village.horses is None and village.begging is None and len(adults) >= HORSE_PEOPLE and village.age != ages.STEAMPUNK:
        herders = village.name == planet.VALLEY_OF[village.name].plains
        if (reason is not None or herders) and one_in(rng, HERDERS_CHANCE if reason is None else HORSE_CHANCE):
            village.horses = add(year, village.name, village.name, "learned to ride horses", village.age_since if reason is None else reason, {"horses": True}).id
            ages.frighten(village, villages, homes, f"was afraid of the riders from {village.name}", village.horses, feel, RIDER_FEAR)

    # forts
    waited = village.fort_lost is None or year - log[village.fort_lost].year >= REBUILD
    if village.fort is None and reason is not None and village.age in ages.WALLED and len(adults) >= FORT_PEOPLE and waited and one_in(rng, FORT_CHANCE):
        village.fort = add(year, village.name, village.name, "built a fort", reason, {"fort": True}).id
