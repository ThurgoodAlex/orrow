"""Wars between villages: how they start, how they're fought, and how they end.

Nobody orders a war, not even you. Two villages that keep raiding each other can end up in one,
and so can two families, when somebody who married across the river dies young. Other villages
may take a side. Each side keeps its own reason for the war, and forgets it over time.

A war ends when they're tired of it, when a wedding ends it, when you frighten both sides, when
they can't reach each other any more, or when one side has nobody left to fight.

What they fight with is in ages.py, and arms.py has the horses, the forts and what a battle does to the ground.
"""
from dataclasses import dataclass

import ages
import arms
import customs
import planet

ENOUGH_TO_START = 6   # both villages need this many grown-ups to go to war
ENOUGH_TO_FIGHT = 3   # with fewer than this, a village has lost
OLDEST_FIGHTER = 60
FED_UP = 15
TOO_AFRAID = 5        # this much fear or more: leave them alone, unless they've had enough
TIRED = 0.2           # a village is tired of war when it has lost this many of its people, compared to who is left
ALLY_TRUST = 10       # this much trust or more: take their side
BETRAYAL = 20         # how much trust is lost when a village goes to war with you
GRIEF = 12            # how much trust is lost when someone who married into another village dies there

# each year, the chance of peace is one in this many: when both are tired, when one is, and when neither is
PEACE = {2: 3, 1: 8, 0: 40}
HORROR = 2            # it's this many times as likely when one of them has to look at a deep scar

@dataclass
class War:
    since: int     # the event where the war began. Everyone fighting in the same war has the same one
    reason: str    # why this village thinks it's fighting, in its own words
    story: str = "true"  # "true", then "mixed up", then "lost"
    dead: int = 0  # how many of its people it has lost


def one_in(rng, n):
    return rng.randint(1, n) == 1


def grown(people):
    return [person for person in people if person.status == "alive" and person.age >= 16]


def fighters(people):
    return [person for person in grown(people) if person.age <= OLDEST_FIGHTER]


def find(villages, name):
    return next(village for village in villages if village.name == name)


# ---- how a war starts ----

def sees_a_chance(village, other, homes, rng, too_little_trust):
    """Your storm just hit someone they hate. It looks like a sign."""
    if other.name not in village.feelings or other.name in village.wars or other.name in village.cut_off:
        return False
    if min(len(grown(homes[village.name])), len(grown(homes[other.name]))) < ENOUGH_TO_START:
        return False
    return village.feelings[other.name].trust <= too_little_trust and one_in(rng, 2)


def is_enough(village, other, here, there, log, rng):
    """They were raided, and they don't trust the raiders. Is it a war now?

    It's likelier if that raid was revenge too. If they've been raided more than once
    in the last FED_UP years, then even people who are afraid have had enough.
    """
    feeling = village.feelings[other.name]
    if min(len(grown(here)), len(grown(there))) < ENOUGH_TO_START:
        return False
    last = log[feeling.last_raid]
    raids = [event for event in log if event.what == f"raided {village.name}" and event.who == other.name and event.year > last.year - FED_UP]
    if len(raids) > 1:
        return not one_in(rng, 3)
    revenge = log[last.caused_by].what.startswith("raided ")
    return feeling.fear < TOO_AFRAID and one_in(rng, 1 if revenge else 2)


def join(village, other, what, caused_by, since, reason, year, add):
    """One village starts fighting another. If since is None, this is the event where the war began."""
    event = add(year, village.name, village.name, what, caused_by, {"war": other.name, "since": since, "reason": reason, "story": "true"})
    if since is None:
        event.details["since"] = event.id
    village.wars[other.name] = War(event.details["since"], reason)
    return event


def declare(village, other, caused_by, reason, year, add, feel):
    start = join(village, other, f"went to war with {other.name}", caused_by, None, reason, year, add)
    join(other, village, f"took up arms against {village.name}", start.id, start.id, f"They came for us in year {year}", year, add)
    feel(other, village, f"lost trust in {village.name}", start.id, trust=-BETRAYAL)
    return start


def take_sides(villages, homes, start, year, rng, add):
    """A village that trusts one side and not the other may join in."""
    sides = [start.who, start.details["war"]]
    for village in villages:
        if village.name in sides or village.wars or len(grown(homes[village.name])) < ENOUGH_TO_START:
            continue
        for friend, enemy in [sides, sides[::-1]]:
            if friend not in village.feelings or enemy not in village.feelings or enemy in village.cut_off:
                continue
            if village.feelings[friend].trust >= ALLY_TRUST and village.feelings[enemy].trust < 0 and one_in(rng, 3):
                called = join(village, find(villages, enemy), f"took {friend}'s side against {enemy}", start.id, start.id, f"{friend} needed us in year {year}", year, add)
                join(find(villages, enemy), village, f"took up arms against {village.name}", called.id, start.id, f"They took {friend}'s side in year {year}", year, add)
                break


# ---- the war, one year at a time ----

def wars_now(villages, log):
    """The event that began each war that's still going."""
    return [log[since] for since in sorted({war.since for village in villages for war in village.wars.values()})]


def pray(villages, homes, year, log, add):
    """In the last year before you act, both sides ask you to hurt the other one."""
    prayers = []
    for start in wars_now(villages, log):
        for one, other in [(start.who, start.details["war"]), (start.details["war"], start.who)]:
            if grown(homes[one]):
                prayers.append(add(year, one, one, f"asked the planet to strike {other}", start.id, {"strike": other}))
    return prayers


def go_on(villages, homes, act, year, rng, log, add, feel, loot, fog=None):
    """One year of every war. Returns the treaties, as (village, other village, event). A wedding may seal them."""
    treaties = []
    for start in wars_now(villages, log):
        if start.year == year:
            continue
        one, two = find(villages, start.who), find(villages, start.details["war"])
        take_sides(villages, homes, start, year, rng, add)
        if two.name in one.cut_off:
            if one_in(rng, 6):
                end = add(year, one.name, one.name, "gave up on a war it couldn't reach", one.cut_off[two.name], {})
                stop(villages, start.id, end.id, year, add)
            continue
        if act is not None and act.what == "shook the ground" and one_in(rng, 2):
            for village, other in [(one, two), (two, one)]:
                end = feel(village, other, f"feared the planet more than {other.name}", act.id, trust=5)
            stop(villages, start.id, end.id, year, add)
            continue
        if act is not None and act.what == "sent rain":
            add(year, one.name, one.name, "wouldn't fight in the rain", act.id, {})
            continue
        treaty = talk(one, two, homes, start, year, rng, add, feel)
        if treaty is not None:
            stop(villages, start.id, treaty.id, year, add)
            treaties.append((one, two, treaty))
            continue
        if one_in(rng, 2):
            if fog is not None:
                add(year, one.name, one.name, f"couldn't find {two.name} in the fog", fog.id, {})
            else:
                battle(villages, one, two, homes, start, year, rng, add, loot)
        for village, other in [(one, two), (two, one)]:
            forget_why(village, other, homes[village.name], start, year, rng, log, add)
    return treaties


def talk(one, two, homes, start, year, rng, add, feel):
    """Will they make peace? It's harder when a side has forgotten what they'd be making peace about."""
    tired = [village for village, other in [(one, two), (two, one)] if village.wars[other.name].dead >= TIRED * len(grown(homes[village.name])) and village.wars[other.name].dead > 0]
    odds = PEACE[len(tired)]
    if "lost" in (one.wars[two.name].story, two.wars[one.name].story):
        odds *= 2
    if max(one.scar, two.scar) >= arms.DEEP:
        odds = max(2, odds // HORROR)
    if not one_in(rng, odds):
        return None
    asking = tired[0] if tired else one
    other = two if asking is one else one
    ask = add(year, asking.name, asking.name, f"asked {other.name} for peace", start.id, {})
    treaty = feel(asking, other, f"made peace with {other.name}", ask.id, trust=3 + max(0, -asking.feelings[other.name].trust), fear=-3)
    feel(other, asking, f"made peace with {asking.name}", ask.id, trust=3 + max(0, -other.feelings[asking.name].trust), fear=-3)
    return treaty


def battle(villages, one, two, homes, start, year, rng, add, loot):
    field = "at the river" if planet.across_river(one.name, two.name) else "on the plains"
    # each village fights beside whoever is at war with its enemy
    sides = []
    for village, enemy in [(one, two), (two, one)]:
        friends = [other for other in villages if enemy.name in other.wars and other.wars[enemy.name].since == start.id and enemy.name not in other.cut_off]
        sides.append([village] + [friend for friend in friends if friend is not village])
    armies = [[person for village in side for person in fighters(homes[village.name])] for side in sides]
    if len(armies[0]) < ENOUGH_TO_FIGHT or len(armies[1]) < ENOUGH_TO_FIGHT:
        weak = one if len(armies[0]) < ENOUGH_TO_FIGHT else two
        end = add(year, weak.name, weak.name, "had nobody left to fight", start.id, {})
        stop(villages, start.id, end.id, year, add)
        return

    # more people, with more food in them and better weapons, win more often. Nobody is ever sure to
    weapons = {village.name: ages.arms_of(village) for side in sides for village in side}
    riders = [village.name for i, side in enumerate(sides) for village in side
              if field == "on the plains" and arms.can_charge(village, [weapons[enemy.name] for enemy in sides[1 - i]])]
    power = [sum((10 + max(0, person.food)) * ages.ARMS[weapons[person.village]] * (arms.CHARGE if person.village in riders else 1) for person in army) for army in armies]
    won = 0 if rng.next() * sum(power) < power[0] else 1
    winner, loser = (one, two) if won == 0 else (two, one)
    fight = add(year, one.name, one.name, f"fought {two.name} {field}", start.id, {"field": field, "winner": winner.name, "fighters": [person.name for army in armies for person in army], "arms": weapons, "riders": riders})
    for i, army in enumerate(armies):
        most = max(2, len(army) // 6)
        for n in range(min(rng.randint(1, 2 if i == won else most), len(army))):
            person = rng.choice([person for person in army if person.status == "alive"])
            person.status = "dead"
            add(year, person.village, person.name, "died in battle", fight.id, {})
        for village in sides[i]:
            enemy = sides[1 - i][0]
            fallen = sum(person.status == "dead" and person.village == village.name for person in army)
            if fallen:
                village.wars[enemy.name].dead += fallen
                add(year, village.name, village.name, f"lost {fallen} of its people in the battle", fight.id, {"enemy": enemy.name, "fallen": fallen})
    for village in (one, two):
        arms.tear_up(village, weapons.values(), fight, year, add)
    if ages.held_by_walls(weapons[winner.name], loser):
        add(year, loser.name, loser.name, "was safe behind its walls", fight.id, {})
    elif arms.held_by_fort(weapons[winner.name], loser):
        add(year, loser.name, loser.name, "was safe behind its fort", fight.id, {})
    elif loser.fort is not None:
        arms.knock_down(loser, f"had its fort knocked down by {winner.name}", fight.id, year, add)
    else:
        if weapons[winner.name] in ages.BREAKS_WALLS and loser.age not in ages.WALLED:
            ages.besiege(winner, loser, homes[loser.name], fight, year, add)
        loot(winner, homes[winner.name], homes[loser.name], fight)
    if one_in(rng, 3):
        add(year, loser.name, loser.name, "claimed it won the battle", fight.id, {})


def forget_why(village, other, alive, start, year, rng, log, add):
    """The reason drifts, like the reason for a custom does."""
    war = village.wars.get(other.name)
    if war is None or war.story == "lost" or not grown(alive) or not one_in(rng, 8):
        return
    if war.story == "true":
        war.story = "mixed up"
        war.reason = "Somebody over there started it"
        # they blame the last thing that one of them remembers
        teller = rng.choice(grown(alive))
        if teller.memories:
            memory = log[teller.memories[-1]]
            war.reason = f"{memory.who} {memory.what} in year {memory.year}"
        what = f"mixed up why it was fighting {other.name}"
    else:
        war.story = "lost"
        war.reason = "Nobody remembers, but they've always been the enemy"
        what = f"forgot why it was fighting {other.name}"
    add(year, village.name, village.name, what, start.id, {"war": other.name, "since": start.id, "reason": war.reason, "story": war.story})


# ---- how it ends ----

def stop(villages, since, caused_by, year, add):
    for village in villages:
        for name in [name for name, war in village.wars.items() if war.since == since]:
            del village.wars[name]
            add(year, village.name, village.name, f"laid down its weapons against {name}", caused_by, {"peace_with": name})


def end_empty(villages, homes, year, log, add):
    """A war is over when everyone in one of the two villages that started it is gone."""
    for start in wars_now(villages, log):
        for name in (start.who, start.details["war"]):
            if not homes[name]:
                end = add(year, name, name, "had nobody left to fight", start.id, {})
                stop(villages, start.id, end.id, year, add)
                break
    # an empty village can't stay on somebody's side either
    for village in villages:
        if not homes[village.name]:
            for name in list(village.wars):
                enemy = find(villages, name)
                for side, other in [(village, enemy), (enemy, village)]:
                    since = side.wars.pop(other.name).since
                    add(year, side.name, side.name, f"laid down its weapons against {other.name}", since, {"peace_with": other.name})


def grieve(villages, homes, dead, year, rng, add, feel, too_little_trust):
    """Someone who married into another village died there, and their old village blames the new one."""
    for person, death in dead:
        if person.came_from is None or person.came_from == person.village or death.what == "died of old age":
            continue
        home, other = find(villages, person.came_from), find(villages, person.village)
        if not grown(homes[home.name]) or other.name not in home.feelings or other.name in home.wars:
            continue
        blame = feel(home, other, f"blamed {other.name} for the death of {person.name}", death.id, trust=-GRIEF)
        ready = min(len(grown(homes[home.name])), len(grown(homes[other.name]))) >= ENOUGH_TO_START and other.name not in home.cut_off
        if ready and home.feelings[other.name].trust <= too_little_trust and one_in(rng, 2):
            declare(home, other, blame.id, f"They let {person.name} die in year {year}", year, add, feel)
