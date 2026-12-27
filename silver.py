"""The silver mountain, and what happens when people dig into it. The silver is your nerves.

A mine makes bad harvests a little better, because silver buys tools. But it goes deeper every
five years, and the more of you they've dug out, the more good years turn dry, for everyone.
If you've gone numb under a village, whatever it dug doesn't dry anything. Shaking brings the mine down on the miners. If nobody is digging, staying silent lets you heal.
"""

EVERY = 5        # a mine goes deeper once every this many years
DEEPEST = 10
UNSTABLE = 4     # from this depth on, a mine can fall in by itself
DRY_CHANCE = 0.03  # for each step of depth, the chance that a good year turns dry
DRILLERS = 5     # Drillers open a mine one year in this many (see awakening.py)
MINERS = "Cutter's Rest"  # they already know how to dig, so they're twice as likely to start


def wear(villages):
    """How much of you has been dug out."""
    return sum(village.depth for village in villages if village.numb is None)


def turns_dry(villages, rng):
    worn = wear(villages)
    return worn > 0 and rng.next() < worn * DRY_CHANCE


def why_dig(village, alive, weather_choice):
    """The event that would make them open a mine, or None if they have no reason to."""
    if village.leans == "Driller":
        return village.leans_since  # they know exactly what it is
    if village.habit == "keep small stores" or village.leans == "Listener":
        return None  # they'd never dig into someone they trust
    if village.need >= len(alive) / 3:
        return weather_choice.id
    if village.habit in ("dig wells", "sleep outdoors"):
        return village.habit_since  # you're only a rock, or you deserve it
    return None


def work_the_mine(village, alive, weather_choice, year, rng, add):
    """One village's year of digging: start, stop, or go deeper. Returns True if the mine fell in."""
    grown = [person for person in alive if person.age >= 16]
    if not village.mine:
        reason = why_dig(village, alive, weather_choice)
        chance = DRILLERS if village.leans == "Driller" else 50 if village.name == MINERS else 100
        if reason is not None and len(grown) >= 8 and village.depth < DEEPEST and rng.randint(1, chance) == 1:
            village.mine = True
            village.mine_since = add(year, village.name, village.name, "opened a silver mine", reason, {"mine": True}).id
        return
    if village.habit == "keep small stores" and village.leans != "Driller":
        close(village, "closed its silver mine", village.name, village.habit_since, year, add)
    elif not grown:
        close(village, "closed its silver mine", village.name, weather_choice.id, year, add)
    elif village.depth >= DEEPEST:
        close(village, "closed its silver mine", village.name, village.last_dig, year, add)
    elif year % EVERY == 0:
        village.depth += 1
        village.last_dig = add(year, village.name, village.name, "dug deeper into the silver mountain", village.mine_since, {"depth": village.depth}).id
        if village.depth >= UNSTABLE and rng.randint(1, 8) == 1:
            fall_in(village, alive, village.last_dig, year, rng, add)


def close(village, what, who, caused_by, year, add):
    village.mine = False
    village.mine_since = None
    return add(year, village.name, who, what, caused_by, {"mine": False})


def fall_in(village, alive, caused_by, year, rng, add):
    """The mine comes down on one to three miners."""
    fall = close(village, "fell in", "the silver mine", caused_by, year, add)
    grown = [person for person in alive if person.age >= 16 and person.status == "alive"]
    for i in range(min(rng.randint(1, 3), len(grown))):
        miner = rng.choice([person for person in grown if person.status == "alive"])
        miner.status = "dead"
        add(year, village.name, miner.name, "died in the mine", fall.id, {})


def heal(villages, act, year, add):
    """If you stay silent and nobody is digging, the deepest wound closes a little."""
    if any(village.mine for village in villages) or wear(villages) == 0:
        return
    worst = max(villages, key=lambda village: village.depth)
    worst.depth -= 1
    add(year, worst.name, "the silver mountain", "healed a little", act.id, {"depth": worst.depth})
