"""What people think the planet is, and how that changes what they do.

Each person believes one thing about the planet (BELIEFS). When more than half of a village
believes the same thing, the whole village takes up a habit (HABITS). A habit helps in one way
and hurts in another, so the same act lands differently depending on what came before it.

Every change of belief is an event in the log, and following caused_by always leads to an act.
"""

BELIEFS = ["unsure", "cruel", "kind", "forgetful", "a rock"]

# what a village does once more than half of it believes something
HABITS = {
    "cruel": "sleep outdoors",          # half of them get out when their house falls, but food spoils sooner outdoors
    "kind": "keep small stores",           # everyone shares, but they keep less food for bad years
    "forgetful": "look after their own",  # they keep more food, but only feed people in their own house
    "a rock": "dig wells",              # bad harvests are a little better, but rain doesn't impress them
}
DOING = {"sleep outdoors": "sleeping outdoors", "keep small stores": "keeping small stores", "look after their own": "looking after only their own", "dig wells": "digging wells"}

MOST_FOOD = 10
STORES = {"sleep outdoors": 8, "keep small stores": 8, "look after their own": 13}  # the most food someone keeps, if it isn't 10
WORST_HARVEST = {"dig wells": 3}   # the usual bad harvest is 2 to 6


def store_limit(village):
    return STORES.get(village.habit, MOST_FOOD)


def worst_harvest(village):
    return WORST_HARVEST.get(village.habit, 2)


def will_feed(neighbor, person, village):
    """Would this neighbor share food with this person?"""
    if village.habit == "look after their own":
        return neighbor.house == person.house
    return neighbor.kind or village.habit == "keep small stores"


def change(person, year, what, caused_by, add, belief=None, grudge=0):
    """Change what someone believes, and log it."""
    details = {}
    if belief is not None:
        details["belief"] = belief
    if grudge:
        details["grudge"] = grudge
    event = add(year, person.village, person.name, what, caused_by, details)
    person.grudge += grudge
    if belief is not None:
        person.belief = belief
        person.believed_since = event.id
    return event


# ---- what one person makes of an act ----

def feel_rain(person, year, act, add):
    if person.belief == "a rock":
        change(person, year, "said the rain was only weather", act.id, add)
        return
    if person.belief == "forgetful":
        change(person, year, "wondered if the planet remembered them", act.id, add, belief="unsure")
        return
    hungry = person.food < 5
    if person.grudge > 0:
        change(person, year, "forgave the planet a little", act.id, add, grudge=-1)
    if person.grudge == 0 and hungry and person.belief != "kind":
        change(person, year, "began to think the planet is kind", act.id, add, belief="kind")
    elif person.grudge == 0 and person.belief == "cruel":
        change(person, year, "stopped thinking the planet is cruel", act.id, add, belief="unsure")


def feel_shake(person, year, act, add):
    """Someone who thinks the planet is kind makes an excuse for it, but only once."""
    if person.belief == "kind":
        change(person, year, "thought the planet didn't mean to shake", act.id, add, belief="unsure", grudge=1)
    elif person.belief == "cruel":
        change(person, year, "was right to fear the ground", act.id, add, grudge=2)
    else:
        change(person, year, "began to think the planet is cruel", act.id, add, belief="cruel", grudge=2)


def feel_storm(person, year, act, add):
    """Like a shake, except that someone who thinks you're a rock just sees weather."""
    if person.belief == "a rock":
        change(person, year, "said the storm was only weather", act.id, add)
    elif person.belief == "kind":
        change(person, year, "thought the storm wasn't meant for them", act.id, add, belief="unsure", grudge=1)
    elif person.belief == "cruel":
        change(person, year, "was right to fear the sky", act.id, add, grudge=2)
    else:
        change(person, year, "began to think the planet is cruel", act.id, add, belief="cruel", grudge=2)


def feel_spared(person, year, act, hit_an_enemy, add):
    """The storm hit someone they don't trust, so it must have been for them."""
    if hit_an_enemy and person.grudge == 0 and person.belief in ("unsure", "forgetful"):
        change(person, year, "thought the planet was on their side", act.id, add, belief="kind")


def feel_flood(person, year, act, add):
    if person.belief == "kind":
        change(person, year, "thought the planet didn't mean to flood them", act.id, add, belief="unsure", grudge=1)
    elif person.belief == "cruel":
        change(person, year, "was right to fear the river", act.id, add, grudge=1)
    elif person.belief != "a rock":
        change(person, year, "began to think the planet is cruel", act.id, add, belief="cruel", grudge=1)


def feel_rich_soil(person, year, flood, add):
    """The year after a flood, the crops come up thick."""
    if person.grudge == 0:
        return
    if person.grudge == 1 and person.belief == "cruel":
        change(person, year, "forgave the planet for the flood", flood.id, add, belief="unsure", grudge=-1)
    else:
        change(person, year, "forgave the planet a little", flood.id, add, grudge=-1)


def feel_mountain(person, year, act, lost_rain, wanted, add):
    """Nobody can call it a rock after that. The dry side takes it badly, and the other side may feel protected."""
    if person.belief == "a rock":
        change(person, year, "couldn't explain the mountain", act.id, add, belief="unsure")
    elif lost_rain and person.belief == "cruel":
        change(person, year, "was right to fear the ground", act.id, add, grudge=1)
    elif lost_rain:
        change(person, year, "began to think the planet is cruel", act.id, add, belief="cruel", grudge=1)
    elif wanted and person.grudge == 0 and person.belief in ("unsure", "forgetful"):
        change(person, year, "thought the planet was protecting them", act.id, add, belief="kind")


def feel_silence(person, year, act, silent_before, rng, add):
    if person.belief == "cruel":
        if person.grudge > 1:
            change(person, year, "slept a little easier", act.id, add, grudge=-1)
        else:
            change(person, year, "stopped fearing the ground", act.id, add, belief="unsure", grudge=-person.grudge)
    elif silent_before and person.belief == "unsure" and person.age >= 16 and person.side is None and rng.randint(1, 4) == 1:
        change(person, year, "decided the planet is only a rock", act.id, add, belief="a rock")


def feel_lift(person, year, act, sung, add):
    """A stone that moves when they sing is an answer. A stone that moves by itself is frightening."""
    if person.belief == "a rock":
        change(person, year, "couldn't explain the stone", act.id, add, belief="unsure")
    elif not sung:
        if person.belief in ("unsure", "forgetful"):
            change(person, year, "was afraid of the stone that moved by itself", act.id, add, belief="cruel", grudge=1)
    elif person.grudge > 0:
        change(person, year, "forgave the planet a little", act.id, add, grudge=-1)
    elif person.belief != "kind":
        change(person, year, "felt the planet had answered", act.id, add, belief="kind")


# ---- the end of the year ----

def teach_children(alive, year, rng, add):
    """At ten, a child usually takes on what a grown-up at home believes."""
    for child in alive:
        if child.age != 10 or child.belief != "unsure":
            continue
        grown = [person for person in alive if person.age >= 16 and person.belief != "unsure"]
        teachers = [person for person in grown if person.house == child.house]
        if teachers and rng.randint(1, 4) > 1:
            teacher = rng.choice(teachers)
            event = change(child, year, f"heard from {teacher.name} that the planet is {teacher.belief}", teacher.believed_since, add, belief=teacher.belief)
            event.details["teacher"] = teacher.name


def pick_habit(village, alive, year, rng, add):
    """A village takes up a habit when most of it agrees, and can keep it long after that."""
    if not alive:
        return
    believers = {belief: [person for person in alive if person.belief == belief] for belief in HABITS}
    for belief, habit in HABITS.items():
        if habit != village.habit and len(believers[belief]) > len(alive) / 2:
            latest = max(person.believed_since for person in believers[belief])
            village.habit = habit
            village.habit_since = add(year, village.name, village.name, f"began to {habit}", latest, {"habit": habit}).id
            return
    if village.habit is None:
        return
    # fewer than one in four still believe the reason, so now and then somebody asks why they bother
    belief = next(belief for belief in HABITS if HABITS[belief] == village.habit)
    if len(believers[belief]) < len(alive) / 4 and rng.randint(1, 10) == 1:
        add(year, village.name, village.name, f"stopped {DOING[village.habit]}", village.habit_since, {"habit": None})
        village.habit = None
        village.habit_since = None
