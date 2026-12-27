"""Rare things that turn a village's story: a sickness, a stranger, a child who hears you, and love across a feud.

Most villages go decades without one. Each still has a cause in the log, and each works through
things the simulation already has: customs, beliefs, trust and who lives where.
"""

import customs

SICKNESS = 400       # one in this many years, for each village. Crowding makes it four times as likely
CROWD = 22           # more people than this is a crowd
STRANGER = 200       # one in this many weddings and feasts brings a stranger
HEARS = 120          # one in this many ten-year-olds can hear you
LOVE = 20            # one in this many years, for each pair of villages that don't trust each other


def one_in(rng, n):
    return rng.randint(1, n) == 1


# ---- sickness ----

def fall_sick(person, caused_by, year, add):
    person.sick = add(year, person.village, person.name, "became sick", caused_by, {}).id


def get_better(person, caused_by, year, add, what="got better"):
    add(year, person.village, person.name, what, caused_by, {})
    person.sick = None
    person.had_sickness = True


def can_catch_it(person):
    return person.status == "alive" and person.sick is None and not person.had_sickness


def carry_sickness(villages, homes, year, rng, log, add):
    """Sacks of food, raiders and battles can carry it from one village to another."""
    for event in customs.events_in(log, year):
        if event.what.startswith("sent food to"):
            places = [event.place, next((name for name in homes if any(p.name == event.details["to"] for p in homes[name])), None)]
        elif event.what.startswith("raided "):
            places = [event.place, event.what[7:]]
        elif event.what.startswith("fought "):
            places = [event.place, log[event.caused_by].details["war"]]
        else:
            continue
        for here, there in [places, places[::-1]]:
            well = [person for person in homes.get(there, []) if can_catch_it(person)]
            already = any(person.sick is not None for person in homes.get(there, []))
            if any(person.sick is not None for person in homes.get(here, [])) and well and not already and one_in(rng, 3):
                fall_sick(rng.choice(well), event.id, year, add)


def sickness(village, alive, weather, rain, year, rng, add):
    """One village's year of sickness. Rain that you send washes it away."""
    sick = [person for person in alive if person.sick is not None]
    if not sick:
        chance = SICKNESS // 4 if len(alive) > CROWD else SICKNESS
        well = [person for person in alive if can_catch_it(person)]
        if rain is None and weather.what == "was bad" and well and one_in(rng, chance):
            fall_sick(rng.choice(well), weather.id, year, add)
        return
    if rain is not None:
        for person in sick:
            get_better(person, rain.id, year, add, "got better in the rain")
        return
    for person in alive:
        if not can_catch_it(person):
            continue
        at_home = [other for other in sick if other.house == person.house]
        if at_home and one_in(rng, 2):
            fall_sick(person, at_home[0].sick, year, add)
        elif not at_home and rng.next() < 0.04 * len(sick):
            fall_sick(person, rng.choice(sick).sick, year, add)
    for person in sick:
        # hungry people and old people are the least likely to get through it
        if one_in(rng, 2 if person.food < 3 or person.age > 55 else 5):
            person.status = "dead"
            add(year, village.name, person.name, "died of the sickness", person.sick, {})
        else:
            get_better(person, person.sick, year, add)


# ---- a stranger ----

def stranger_comes(alive, held, people, strangers, rng):
    """The occasion that a stranger followed the sound of, and the stranger's name. None if nobody comes.

    strangers is everyone who might walk into this valley, from planet.py."""
    loud = [event for event in held if event.details["occasion"] in ("marry", "feast")]
    if not alive or not loud or not one_in(rng, STRANGER):
        return None
    used = [person.name for person in people]
    names = [name for name in strangers if name not in used]
    if not names:
        return None
    return rng.choice(loud), rng.choice(names)


def bring_custom(stranger, arrival, year, rng, add):
    """They already do something their own way, and nobody here will ever know why."""
    occasion = rng.choice(["marry", "name a baby", "bury the dead", "feast"])
    part = rng.choice(list(customs.OCCASIONS[occasion]))
    way = rng.choice(customs.OCCASIONS[occasion][part])
    details = {"topic": f"{occasion} {part}", "occasion": occasion, "custom": f"{occasion} {way}", "way": way, "instead_of": None, "story": "luck"}
    details["reason"] = customs.tell(details)
    event = add(year, stranger.village, stranger.name, f"brought a way to {details['custom']}", arrival.id, details)
    event.details["began"] = event.id
    customs.take(stranger, event)


# ---- a child who can hear you ----

def start_hearing(alive, last_act, year, rng, add):
    for child in alive:
        if child.age == 10 and one_in(rng, HEARS):
            child.hears = add(year, child.village, child.name, "began to hear the planet", last_act.id, {}).id


def explain(village, alive, act, year, log, add):
    """When you act, they tell people what you meant. A village that's afraid of you doesn't want to know."""
    if village.numb is not None:
        return  # they can't hear you
    for speaker in alive:
        if speaker.hears is None or speaker.hears == act.id or log[speaker.hears].year == year:
            continue
        if village.habit == "sleep outdoors":
            add(year, village.name, speaker.name, "said what the planet meant, and nobody believed it", act.id, {})
            continue
        said = add(year, village.name, speaker.name, "told everyone what the planet meant", act.id, {})
        for person in alive:
            if person.belief in ("cruel", "forgetful", "a rock"):
                person.belief = "unsure"
                person.believed_since = add(year, village.name, person.name, f"believed {speaker.name} about the planet", said.id, {"belief": "unsure"}).id
        remember(alive, speaker, year, log, add)


def remember(alive, speaker, year, log, add):
    """You were there, so they can tell people the real reason for one of their customs."""
    topics = [topic for topic, event_id in speaker.customs.items() if log[event_id].details["story"] in ("mixed up", "luck", "sacred")]
    for topic in topics:
        start = log[log[speaker.customs[topic]].details["began"]]
        if start.details.get("story") != "true":
            continue
        for person in alive:
            mine = person.customs.get(topic)
            if mine is not None and log[mine].details["began"] == start.id and log[mine].details["story"] != "true":
                details = {key: value for key, value in start.details.items() if key != "occasion_id"}
                customs.take(person, add(year, person.village, person.name, f"learned the real reason they {details['custom']}", start.id, details))
        return


# ---- love across a feud ----

def find_lovers(here, there, feeling, feeling_back, rng):
    """Two single people from villages that don't trust each other, or None."""
    if min(feeling.trust, feeling_back.trust) >= 0 or not one_in(rng, LOVE):
        return None
    return pick_couple(here, there, rng)


def pick_couple(here, there, rng):
    """Two single people of about the same age, one from each village, or None."""
    everyone = [person.name for person in here + there]
    single = [[person for person in side if 18 <= person.age <= 45 and person.married_to not in everyone] for side in (here, there)]
    if not single[0]:
        return None
    one = rng.choice(single[0])
    matches = [person for person in single[1] if abs(person.age - one.age) <= 15]
    if not matches:
        return None
    return one, rng.choice(matches)
