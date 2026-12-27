"""Whispers: the acts that don't break anything right away. Dreams, forests, fog, sickness and signs.

Storms and earthquakes are easy to notice. These aren't, so people have to work out for themselves what
happened, and they often get it wrong.

Dream     "dream:Low Tansy/hills". One grown-up in the village wakes up with something you showed them. If there's
          anyone who can hear you, it's always one of them. What you can show them is in DREAMS:
            planet     you, breathing under the floor
            neighbors  the people next door, asleep in their beds
            hills      lamps, somewhere past the hills
          The village might laugh at them, and it's likelier to if it thinks you're a rock (BELIEVED). If it doesn't laugh,
          something happens. But someone who already thinks you're cruel takes every dream as a warning. Then
          a dream about you is a threat, and a dream about the neighbors means that they're coming.
          Someone who was believed about you becomes a prophet, and goes on persuading people until they die. If you
          hurt their village after they've said that you love it, that's the end of it.
Forest    "forest:Low Tansy". It takes FOREST_GROWS years to grow. After that, there's a little more to eat in bad years, and
          an army on the ground might walk straight past the village. The trees keep coming back for SPREADS years,
          even if somebody is burning them for iron.
Fog       "fog" or "fog:Candle Pass". It stays in a valley for FOG_YEARS years. Nobody inside the valley can find anyone to
          fight, most armies from outside get lost, war airships can't take off, and letters wait until it lifts.
Sickness  "sickness:Low Tansy". It's the same sickness as the one in surprises.py, but it starts with several people at once, and anyone
          who leaves for another valley might take it with them. Rain washes it away. Nobody catches it twice in their life.
          Most people never guess that it was you.
Sign      "sign:Low Tansy". Something strange, like a stone that's always warm (SIGNS). It does nothing at all. Everyone decides
          for themselves what it means, and they argue about it every ARGUE_EVERY years for as long as anyone lives
          there. When the two sides are about as big as each other, the losers might move out.

Each of these has its own random numbers, so a world where you never use them goes on just as it would have.
"""
import ages
import beliefs
import faith
import surprises
import war

PLANET, NEIGHBORS, HILLS = "planet", "neighbors", "hills"
DREAMS = {PLANET: "dreamed about something breathing under the floor", NEIGHBORS: "dreamed about the people next door", HILLS: "dreamed about lamps past the hills"}
BELIEVED = {"dig wells": 1 / 6, "keep small stores": 3 / 4}  # how often a village listens to a dream, if it isn't this:
LISTENS = 1 / 2
HEARER_BELIEVED = 9 / 10  # and this is for someone who can hear you
PREACHES = 3        # one in this many years, a prophet persuades somebody
DREAM_TRUST = 8     # how much a dream about the neighbors moves trust, one way or the other
STOPS_A_WAR = 2     # and one in this many ends a war with them

FOREST_GROWS = 5    # years until the trees are big enough to hide in
SPREADS = 20        # for this many years, the woods grow by 1 every SPREADS_EVERY years
SPREADS_EVERY = 2
FOREST_LASTS = 40   # after this, it's the same as any other forest
FOREST_FOOD = 1     # how much more a bad harvest brings
HIDDEN = 1 / 2      # how often an army walks past
THANKFUL = 4        # one in this many people thinks the forest was a present, once it has grown

FOG_YEARS = 3
LOST_IN_FOG = 2 / 3 # how often an army from another valley can't find its way
FOG_READ = 6        # one in this many people who aren't sure about you decide that the fog means something

FIRST_SICK = 3      # how many people your sickness starts with
CARRIED = 2         # one in this many groups of travelers gives it to somebody where they're going
BLAMES_YOU = 3      # and one in this many people thinks it was you

SIGNS = {"stone": "a stone that was always warm", "flowers": "a ring of flowers that never died", "spring": "a spring that hummed at night", "tree": "a tree with silver leaves"}
CALLED = {"stone": "the warm stone", "flowers": "the ring of flowers", "spring": "the humming spring", "tree": "the silver tree"}
READS_SIGN = 2      # one in this many people makes up their mind about a sign as soon as they see it
ARGUE_EVERY = 10
ENOUGH_SURE = 3     # nothing gets decided until this many people agree
PERSUADED = 4       # in each argument, one in this many people who weren't sure joins the bigger side
CLOSE = 1 / 3       # with this share of the grown-ups or more on the smaller side,
SPLIT_CHANCE = 4    # one in this many arguments ends with people moving out,
SPLIT_PEOPLE = 12   # if there are this many grown-ups
MEANS = {"kind": "a promise", "cruel": "a warning", "a rock": "nothing at all"}


def one_in(rng, n):
    return rng.randint(1, n) == 1


def grown(people):
    return [person for person in people if person.status == "alive" and person.age >= 16]


def rethink(person, belief, what, caused_by, year, add):
    """Someone changes their mind about you. Nobody can think you're kind and hold a grudge."""
    grudge = -person.grudge if belief == "kind" else 1 if belief == "cruel" and person.grudge == 0 else 0
    return beliefs.change(person, year, what, caused_by, add, belief=belief, grudge=grudge)


def could_be_kind(person):
    return person.belief in ("unsure", "forgetful") and person.grudge == 0


# ---- dreams ----

def dream(here, villages, homes, act, rng, go_and_see):
    """Somebody wakes up with an idea, and tells everyone. go_and_see sends a person over the hills, and returns the event."""
    village, people = here.village, grown(here.people())
    if not people:
        return
    about = act.details["dream"]
    dreamer = rng.choice([person for person in people if person.hears is not None] or people)
    woke = here.add(here.year, here.name, dreamer.name, DREAMS[about], act.id, {"dream": about})
    chance = HEARER_BELIEVED if dreamer.hears is not None else BELIEVED.get(village.habit, LISTENS)
    if rng.next() >= chance:
        here.add(here.year, here.name, dreamer.name, "told everyone about a dream, and they laughed", woke.id, {})
        return
    warning = dreamer.belief == "cruel"
    if about == PLANET:
        found = rethink(dreamer, "cruel" if warning else "kind", f"became a prophet, and said that the planet {'is angry' if warning else 'loves them'}", woke.id, here.year, here.add)
        found.details["prophet"] = True
        dreamer.prophet = found.id
    elif about == NEIGHBORS:
        dream_of_neighbors(here, villages, homes, dreamer, warning, woke, rng)
    elif go_and_see(woke.id) is None:
        here.add(here.year, here.name, dreamer.name, "told everyone about a dream, and they already knew who lived there", woke.id, {})


def dream_of_neighbors(here, villages, homes, dreamer, warning, woke, rng):
    """It's about whoever they're fighting, or else whoever they trust the least."""
    import marches  # not at the top, because marches.py needs this file
    village = here.village
    near = [other for other in villages if other.name in village.feelings and village.name in other.feelings and grown(homes[other.name])]
    if village.foes and not warning:
        name = next(iter(village.foes))  # the enemy they can't see. It's hard to hate them after you've seen them asleep
        if one_in(rng, STOPS_A_WAR) and not marches.just_left(here, name):
            marches.make_peace(here, name, f"made peace with {name}", woke.id)
        else:
            here.note(f"didn't want to hear a dream about {name}", woke.id)
        return
    if not near:
        here.add(here.year, here.name, dreamer.name, "told everyone about a dream, and nobody knew who it was about", woke.id, {})
        return
    other = min(near, key=lambda other: (other.name not in village.wars, village.feelings[other.name].trust))
    if warning:
        here.feel(village, other, f"was afraid that {other.name} was coming, because of a dream", woke.id, trust=-DREAM_TRUST, fear=1)
        return
    told = here.feel(village, other, f"felt sorry for {other.name}, because of a dream", woke.id, trust=DREAM_TRUST, fear=0)
    if other.name in village.wars and one_in(rng, STOPS_A_WAR):
        for one, two in [(village, other), (other, village)]:
            here.feel(one, two, f"made peace with {two.name}", told.id, trust=3 + max(0, -one.feelings[two.name].trust), fear=-3)
        war.stop(villages, village.wars[other.name].since, told.id, here.year, here.add)


def preach(village, people, act, year, rng, add):
    """What a prophet does for the rest of their life. act is what you did here this year, or None."""
    for prophet in people:
        if prophet.prophet is None or prophet.status != "alive":
            continue
        loving = prophet.belief != "cruel"
        if act is not None and loving and faith.hurts(act, village):
            # they said that you loved everyone
            add(year, village.name, prophet.name, "wasn't a prophet anymore, because the planet had hurt them", act.id, {"prophet": False})
            prophet.prophet = None
            continue
        if not one_in(rng, PREACHES):
            continue
        listening = [person for person in people if person is not prophet and person.status == "alive" and person.age >= 10 and (could_be_kind(person) if loving else person.belief in ("unsure", "forgetful"))]
        if listening:
            rethink(rng.choice(listening), "kind" if loving else "cruel", f"believed in {prophet.name}'s dream", prophet.prophet, year, add)


# ---- forests ----

def plant(village, act, year, add):
    village.grove = add(year, village.name, village.name, "saw a forest begin to grow around it", act.id, {"grove": True}).id


def is_deep(village, year, log):
    """Is your forest big enough to feed people and to hide in? If they've cut down most of the trees, it isn't."""
    return village.grove is not None and year - log[village.grove].year >= FOREST_GROWS and village.woods > ages.BARE


def more_food(village, year, log):
    return FOREST_FOOD if is_deep(village, year, log) else 0


def grow(village, people, year, rng, log, add):
    if village.grove is None:
        return
    old = year - log[village.grove].year
    if old >= FOREST_LASTS:
        add(year, village.name, village.name, "couldn't tell the planet's forest from the rest of the trees anymore", village.grove, {"grove": False})
        village.grove = None
        return
    if 0 < old <= SPREADS and old % SPREADS_EVERY == 0 and village.woods < ages.MOST_WOODS:
        ages.change_woods(village, 1, "saw the planet's forest spread", village.grove, year, add)
    if old == FOREST_GROWS:
        for person in people:
            if person.grudge > 0:
                beliefs.change(person, year, "forgave the planet a little", village.grove, add, grudge=-1)
            elif could_be_kind(person) and one_in(rng, THANKFUL):
                rethink(person, "kind", "thought the forest was a present from the planet", village.grove, year, add)


# ---- fog ----

def roll_in(act, year, add):
    return add(year, "Orrow", "the fog", "rolled in", act.id, {"valley": act.details["valley"], "fog": True})


def lift(fog, year, add):
    """The fog is gone. Returns what's in the valley now, which is None."""
    add(year, "Orrow", "the fog", "lifted", fog.id, {"valley": fog.details["valley"], "fog": False})


def feel_fog(village, people, act, year, rng, add):
    """People who have an enemy think you're hiding them. People who don't wonder what's out there."""
    hiding = bool(village.wars or village.foes)
    for person in people:
        if person.belief in ("unsure", "forgetful") and one_in(rng, FOG_READ):
            if not hiding:
                rethink(person, "cruel", "was sure that something was out there in the fog", act.id, year, add)
            elif person.grudge == 0:
                rethink(person, "kind", "thought the planet was hiding them", act.id, year, add)


def hold_letters(mail, village, year):
    """Nobody can find the village, so whoever has a letter for it waits another year."""
    for letter in mail:
        if letter.arrives == year and letter.to == village.name:
            letter.arrives += 1


def loses_its_way(here, army):
    """Does an army that should have got here today never find the village? Returns what hid it, and the event that began that, or None."""
    if here.fog is not None and here.rng.next() < LOST_IN_FOG:
        return "fog", here.fog.id
    if army.pace != ages.AIRSHIP_PACE and is_deep(here.village, here.year, here.log) and here.rng.next() < HIDDEN:
        return "forest", here.village.grove
    return None


def thank_you(here, hidden_by, caused_by):
    for person in grown(here.people()):
        if could_be_kind(person) and one_in(here.rng, THANKFUL):
            rethink(person, "kind", f"thought the planet had hidden them in the {hidden_by}", caused_by, here.year, here.add)


# ---- sickness ----

def make_sick(village, people, act, year, rng, add):
    well = [person for person in people if surprises.can_catch_it(person)]
    if people and not well:
        add(year, village.name, village.name, "had nobody left who could catch the sickness", act.id, {})
        return
    for i in range(min(FIRST_SICK, len(well))):
        surprises.fall_sick(rng.choice([person for person in well if person.sick is None]), act.id, year, add)
    for person in people:
        if not one_in(rng, BLAMES_YOU) or person.age < 10:
            continue
        if person.belief == "a rock":
            beliefs.change(person, year, "said that people just get sick", act.id, add)
        elif person.belief == "kind":
            beliefs.change(person, year, "wondered why the planet had let them get sick", act.id, add, belief="unsure", grudge=1)
        elif person.belief == "cruel":
            beliefs.change(person, year, "was right to fear the planet", act.id, add, grudge=1)
        else:
            rethink(person, "cruel", "was sure that the planet had made them sick", act.id, year, add)


def yours(people, log):
    """The event where one of these people fell sick, if it goes back to something you did. None if nobody did."""
    for person in people:
        step = log[person.sick] if person.sick is not None else None
        while step is not None:
            if step.what == "sent a sickness":
                return person.sick
            step = log[step.caused_by] if step.caused_by is not None else None
    return None


def catch_from(here, event, came):
    """Travelers who left a sick village got here, and somebody might catch it from them."""
    if "sickness" not in event.details:
        return
    well = [person for person in here.people() if surprises.can_catch_it(person)]
    if well and one_in(here.rng, CARRIED):
        person = here.rng.choice(well)
        surprises.fall_sick(person, came.id, here.year, here.add)
        here.log[person.sick].details["carried"] = event.place  # where it came from


# ---- signs ----

def leave_sign(village, people, act, year, rng, log, add):
    before = log[village.sign].details["sign"] if village.sign is not None else None
    kind = rng.choice([kind for kind in SIGNS if kind != before])
    village.reading = None
    village.sign = add(year, village.name, village.name, f"found {SIGNS[kind]}", act.id, {"sign": kind, "reading": None}).id
    for person in people:
        if person.age < 10 or not one_in(rng, READS_SIGN):
            continue
        if person.belief == "a rock":
            rethink(person, "unsure", f"couldn't explain {CALLED[kind]}", village.sign, year, add)
        elif person.belief in ("unsure", "forgetful"):
            if person.grudge == 0 and one_in(rng, 2):
                rethink(person, "kind", f"said that {CALLED[kind]} was a promise", village.sign, year, add)
            else:
                rethink(person, "cruel", f"said that {CALLED[kind]} was a warning", village.sign, year, add)


def argue(village, people, year, rng, log, add, move_out):
    """What does it mean? Whoever lives there now has to decide again."""
    if village.sign is None or year == log[village.sign].year or (year - log[village.sign].year) % ARGUE_EVERY:
        return
    adults = grown(people)
    sides = sorted(((sum(person.belief == belief for person in adults), belief) for belief in MEANS), reverse=True)
    (most, belief), (fewer, _) = sides[:2]
    if most < ENOUGH_SURE or most == fewer and belief != village.reading:
        return  # nobody has won
    called = CALLED[log[village.sign].details["sign"]]
    counts = {MEANS[side]: count for count, side in sides}
    if belief != village.reading:
        again = "" if village.reading is None else " after all"
        event = add(year, village.name, village.name, f"decided that {called} was {MEANS[belief]}{again}", village.sign, {"reading": belief, "sides": counts})
        village.reading = belief
    elif fewer:
        event = add(year, village.name, village.name, f"argued about what {called} meant", village.sign, {"sides": counts})
    else:
        return
    for person in adults:
        if person.belief == "unsure" and (belief != "kind" or person.grudge == 0) and one_in(rng, PERSUADED):
            rethink(person, belief, f"was persuaded that {called} was {MEANS[belief]}", event.id, year, add)
    if fewer >= CLOSE * len(adults) and len(adults) >= SPLIT_PEOPLE and one_in(rng, SPLIT_CHANCE):
        move_out(village, year, f"couldn't agree about {called}, and some of them moved out", event.id)


# ---- one year ----

def live_through(here, villages, homes, act, year, rng, log, move_out, go_and_see):
    """One village's year. act is what you did in this valley this year, or None."""
    village, people, add = here.village, here.people(), here.add
    if act is not None and village.name in act.details.get("targets", []):
        if act.what == "sent a dream":
            dream(here, villages, homes, act, rng, go_and_see)
        elif act.what == "grew a forest":
            plant(village, act, year, add)
        elif act.what == "left a sign" and people:
            leave_sign(village, people, act, year, rng, log, add)
    if act is not None and act.what == "sent a fog":
        feel_fog(village, people, act, year, rng, add)
    preach(village, people, act, year, rng, add)
    grow(village, people, year, rng, log, add)
    argue(village, people, year, rng, log, add, move_out)
