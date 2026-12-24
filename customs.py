"""How customs start, spread, drift and die.

Nobody writes a custom here. Villagers do ordinary things (OCCASIONS), and each time they
pick a place, a time and a way of doing it. If something big happens that same year, they
decide it was because of how they did it, and that turns into a custom.

A custom is an event in the log. Its details say:
    topic       which choice it is about, like "marry where"
    custom      what they do, like "marry outdoors"
    way         the choice they always make now, like "outdoors"
    instead_of  the choice they avoid, like "indoors" (None if they are repeating good luck)
    reason      why they think they do it
    story       how far the reason has drifted: one of STORIES
    began       the id of the event where this custom first started
Each villager's customs dict remembers one event id for each topic they have a custom about.
"""

OCCASIONS = {
    "marry": {
        "where": ["indoors", "outdoors", "by the river"],
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["barefoot", "in silence", "holding bread"],
    },
    "name a baby": {
        "where": ["indoors", "outdoors", "by the river"],
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["in a whisper", "all together", "with wet hands"],
    },
    "bury the dead": {
        "where": ["on the hill", "by the river", "beside the houses"],
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["in silence", "with bread", "facing the mountain"],
    },
    "feast": {
        "where": ["indoors", "outdoors", "by the river"],
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["in silence", "standing up", "with one empty chair"],
    },
    "sing to the stone": {
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["barefoot", "holding hands", "with eyes shut"],
    },
    "dig for silver": {
        "when": ["at dawn", "at noon", "after dark"],
        "how": ["after knocking three times", "in silence", "singing"],
    },
}

# "marry" turns into "marrying", and so on
DOING = {"marry": "marrying", "name a baby": "naming a baby", "bury the dead": "burying the dead", "feast": "feasting", "sing to the stone": "singing to the stone", "dig for silver": "digging for silver"}

DOES = {"marry": "marries", "name a baby": "names a baby", "bury the dead": "buries the dead", "feast": "feasts", "sing to the stone": "sings to the stone", "dig for silver": "digs for silver"}

# how a reason drifts, one step at a time
STORIES = ["true", "mixed up", "luck", "sacred"]

# what people take as a sign, with the most shocking first
BAD_SIGNS = ["fell", "died of the sickness", "died in battle", "died in a raid", "starved"]
GOOD_SIGNS = ["lifted the stone", "sent rain", "trusted"]  # they trust the other village more after it sends them food

SIGNS = tuple(BAD_SIGNS + GOOD_SIGNS)

SINGING = "sing"  # the topic for whether someone sings to the stone at all


STONE_VILLAGE = "Low Tansy"  # the stone stands here, and these people already sing to it


def one_in(rng, n):
    return rng.randint(1, n) == 1


def adults(people):
    return [person for person in people if person.age >= 16]


def is_death(event):
    return event.what == "starved" or event.what.startswith("died")


def events_in(log, year):
    """This year's events. It walks back from the end of the log, so it stays quick in a long history."""
    found = []
    for event in reversed(log):
        if event.year < year:
            break
        if event.year == year:
            found.append(event)
    return found[::-1]


def sign_rank(event):
    """How shocking an event is, with 0 the most. None if nobody takes it as a sign."""
    if not event.what.startswith(SIGNS):
        return None  # almost every event ends here
    for rank, sign in enumerate(SIGNS):
        if event.what.startswith(sign):
            return rank
    return None


def tell(custom):
    """The reason someone gives for a custom, once the truth is lost."""
    occasion = custom["occasion"]
    if custom["story"] == "luck":
        if custom["instead_of"]:
            return f"it's bad luck to {occasion} {custom['instead_of']}"
        return f"it's good luck to {custom['custom']}"
    if custom["instead_of"]:
        return f"{DOING[occasion]} {custom['instead_of']} is a sin"
    return f"the planet wants them to {custom['custom']}"


def drift(custom, teller, log):
    """The same custom, with its reason moved one step further from the truth."""
    drifted = dict(custom)
    if custom["story"] not in STORIES[:-1]:
        return drifted
    drifted["story"] = STORIES[STORIES.index(custom["story"]) + 1]
    if drifted["story"] == "mixed up":
        # they blame something else the teller remembers
        if teller.memories:
            memory = log[teller.memories[-1]]
            drifted["reason"] = f"{memory.who} {memory.what} in year {memory.year}"
        else:
            drifted["reason"] = "something happened once, but nobody will say what"
    else:
        drifted["reason"] = tell(drifted)
    return drifted


def take(person, event):
    """Remember a custom, or drop it. The log already has the rest."""
    if "custom" in event.details:
        person.customs[event.details["topic"]] = event.id
    else:
        person.customs.pop(event.details["topic"], None)


def singing(reason, story):
    return {"topic": SINGING, "occasion": "sing to the stone", "custom": "sing to the stone", "way": None, "instead_of": None, "reason": reason, "story": story}


def old_songs(people, log, add):
    """The first people of Low Tansy arrive already singing."""
    for person in people:
        if person.village == STONE_VILLAGE:
            event = add(0, person.village, person.name, "already sang to the stone", None, singing("they always have", "old"))
            event.details["began"] = event.id
            take(person, event)


# ---- the start of the year: weddings, names, burials, feasts and songs ----

def hold(occasion, hosts, what, cause, year, place, rng, log, add):
    """Do something the way the hosts always do it, and pick anything they have no custom about."""
    details = {"occasion": occasion, "hosts": [host.name for host in hosts], "house": hosts[0].house, "ways": {}, "kept": []}
    for part, choices in OCCASIONS[occasion].items():
        way = None
        for host in hosts:
            custom = host.customs.get(f"{occasion} {part}")
            if custom is not None:
                way = log[custom].details["way"]
                details["kept"].append(custom)
                break
        if way is None:
            way = rng.choice(choices)
        details["ways"][part] = way
    return add(year, place, hosts[0].name, f"{what} {' '.join(details['ways'].values())}", cause, details)


def hold_occasions(alive, year, village, acting, rng, log, add):
    held = []
    place = village.name
    grown = adults(alive)
    last_year = [event for event in events_in(log, year - 1) if event.place == place]

    # marry
    taken = [person.name for person in alive]
    single = [person for person in alive if person.age >= 18 and person.married_to not in taken]
    first = rng.choice(single) if single and one_in(rng, 3) else None
    matches = [person for person in single if first is not None and person is not first and abs(person.age - first.age) <= 15]
    if matches:
        second = rng.choice(matches)
        wedding = hold("marry", [first, second], f"married {second.name}", None, year, place, rng, log, add)
        wedding.details["to"] = second.name
        first.married_to = second.name
        second.married_to = first.name
        held.append(wedding)

    # name the babies, bury the dead, and feast if the harvest was good
    died = [event for event in last_year if is_death(event)]
    if grown:
        for event in last_year:
            if event.what == "was born":
                held.append(hold("name a baby", [rng.choice(grown)], f"named {event.who}", event.id, year, place, rng, log, add))
        if died:
            names = " and ".join(event.who for event in died)
            held.append(hold("bury the dead", [rng.choice(grown)], f"buried {names}", died[-1].id, year, place, rng, log, add))
        for event in last_year:
            if event.who == "the weather" and event.what == "was good":
                held.append(hold("feast", [rng.choice(grown)], "held a feast", event.id, year, place, rng, log, add))

    # sing to the stone, just before you act
    singers = [person for person in alive if SINGING in person.customs]
    if acting and singers:
        leader = max(singers, key=lambda person: person.age)
        held.append(hold("sing to the stone", [leader], "sang to the stone", leader.customs[SINGING], year, place, rng, log, add))
    # dig for silver
    if village.mine and grown and year % 5 == 1:
        held.append(hold("dig for silver", [rng.choice(grown)], "dug for silver", village.mine_since, year, place, rng, log, add))
    return held


def who_is_outside(alive, held):
    """Who is out of the house this year, and the occasion they're at. A wedding or a feast takes the whole household."""
    outside = {}
    for event in held:
        if event.details["ways"].get("where", "somewhere else") == "indoors":
            continue
        for person in alive:
            household = event.details["occasion"] in ("marry", "feast") and person.house == event.details["house"]
            if household or person.name in event.details["hosts"]:
                outside[person.name] = event.id
    return outside


def watch_neighbors(alive, held, rng, log):
    """Do these people mind how the other village did something this year?

    Returns the occasion, their own custom about it, and how much trust moves. The further
    their reason has drifted from the truth, the more it offends them to see it broken.
    """
    if not held or not one_in(rng, 3):
        return None
    event = rng.choice(held)
    grown = [person for person in alive if person.status == "alive" and person.age >= 16]
    for part, way in event.details["ways"].items():
        mine = [person.customs[f"{event.details['occasion']} {part}"] for person in grown if f"{event.details['occasion']} {part}" in person.customs]
        # it only matters if at least a third of them do it
        if not mine or len(mine) < len(grown) / 3:
            continue
        custom = log[rng.choice(mine)]
        if custom.details["way"] == way:
            return event, custom, 2
        return event, custom, -2 * (1 + STORIES.index(custom.details["story"]))
    return None


# ---- the end of the year: what people make of it ----

def answer_song(alive, held, lift, year, place, rng, add):
    """If the stone moved, everyone sings. If it didn't, some singers give up."""
    songs = [event for event in held if event.details["occasion"] == "sing to the stone"]
    if lift is not None:
        # the other village is across the river, so nobody there sees it
        for person in alive if place == STONE_VILLAGE else []:
            details = singing(f"the stone moved in year {year}", "true")
            details["began"] = lift.id
            take(person, add(year, place, person.name, "saw the stone move", lift.id, details))
    elif songs:
        for person in alive:
            if SINGING in person.customs and one_in(rng, 4):
                take(person, add(year, place, person.name, "stopped singing to the stone", songs[0].id, {"topic": SINGING}))


def start_custom(alive, held, signs, year, place, rng, log, add):
    """Something big happened in the same year as an occasion, so they blame how they did it."""
    if not held or not signs or not alive:
        return
    sign = min(signs, key=sign_rank)
    saved_by = [event.caused_by for event in events_in(log, year) if event.what.startswith("was outside when")]
    bad = sign_rank(sign) < len(BAD_SIGNS)
    occasion = rng.choice(held)
    sure = False
    if sign.what == "lifted the stone":
        songs = [event for event in held if event.details["occasion"] == "sing to the stone"]
        if songs:
            occasion = songs[0]
            sure = True
    for event in held:
        # the roof came down on the very house they were in
        if event.details["ways"].get("where") == "indoors" and sign.who == f"house {event.details['house']}":
            occasion = event
            sure = True
        # the mine fell in while they were digging
        if event.details["occasion"] == "dig for silver" and sign.who == "the silver mine":
            occasion = event
            sure = True
    # being out at an occasion is what saved them, so they do it the same way from now on
    saved = [event for event in held if event.id in saved_by and "where" in event.details["ways"]]
    if saved:
        occasion = saved[0]
        bad = False
        sure = True
    if not sure and one_in(rng, 2):
        return  # nobody sees a connection

    name = occasion.details["occasion"]
    part = rng.choice(list(OCCASIONS[name]))
    if saved or (sure and bad):
        part = "where" if "where" in OCCASIONS[name] else "how"
    way = occasion.details["ways"][part]
    instead_of = None
    if bad:
        instead_of = way
        way = rng.choice([choice for choice in OCCASIONS[name][part] if choice != instead_of])
    topic = f"{name} {part}"
    reason = f"{sign.who} {sign.what} in year {year}, when {occasion.who} {occasion.what}"
    details = {"topic": topic, "occasion": name, "custom": f"{name} {way}", "way": way, "instead_of": instead_of, "reason": reason, "story": "true"}

    # it starts with the people who were there: the hosts and whoever lives with them
    homes = [person.house for person in alive if person.name in occasion.details["hosts"]]
    founders = [person for person in alive if person.house in homes] or [rng.choice(alive)]
    began = None
    for person in founders:
        old = person.customs.get(topic)
        if old is not None and log[old].details["way"] == way:
            continue
        event = add(year, place, person.name, f"began to {details['custom']}", sign.id, dict(details))
        if began is None:
            began = event.id
        event.details["began"] = began
        event.details["occasion_id"] = occasion.id
        take(person, event)


def pass_on(teller, learner, topic, words, drifts, year, place, log, add):
    """One person picks up a custom from another."""
    learned = log[teller.customs[topic]]
    custom = {key: value for key, value in learned.details.items() if key not in ("occasion_id", "through", "carried_by")}
    if drifts:
        custom = drift(custom, teller, log)
    custom["teacher"] = teller.name
    event = add(year, place, learner.name, f"{words} {custom['custom']} from {teller.name}", learned.id, custom)
    take(learner, event)
    return event


def talk(alive, year, place, rng, log, add):
    """Grown villagers pick up customs from each other. Nobody drops a custom they already have."""
    grown = adults(alive)
    if len(grown) < 2:
        return
    for person in grown:
        other = rng.choice(grown)
        new = [topic for topic in other.customs if topic not in person.customs and topic != SINGING]
        if new and one_in(rng, 4):
            pass_on(other, person, rng.choice(new), "learned to", False, year, place, log, add)


def teach_children(alive, year, place, rng, log, add):
    """At ten, a child learns from a grown-up at home.

    A teacher who was alive when the custom began tells it straight half the time.
    A teacher who only ever heard the story always gets it a little more wrong.
    """
    for child in alive:
        if child.age != 10:
            continue
        grown = adults(alive)
        teachers = [person for person in grown if person.house == child.house] or grown
        if not teachers:
            continue
        teacher = rng.choice(teachers)
        for topic in list(teacher.customs):
            if topic not in child.customs and not one_in(rng, 5):
                began = log[log[teacher.customs[topic]].details["began"]]
                was_alive = teacher.age >= year - began.year
                drifts = not was_alive or one_in(rng, 2)
                pass_on(teacher, child, topic, "was taught to", drifts, year, place, log, add)


def cross_river(people, year, rng, log, add):
    """When someone crosses the river or sends food over it, a custom can cross each way."""
    alive = {person.name: person for person in people if person.status == "alive"}
    for event in events_in(log, year):
        if event.who not in alive:
            continue
        one = alive[event.who]
        if "found" in event.details:
            others = [person for person in adults(alive.values()) if person.village == event.details["found"]]
        elif event.what.startswith("sent food to"):
            others = [alive[event.details["to"]]] if event.details["to"] in alive else []
        else:
            continue
        if not others:
            continue
        other = rng.choice(others)
        for teller, learner in [(one, other), (other, one)]:
            new = [topic for topic in teller.customs if topic not in learner.customs]
            if new:
                learned = pass_on(teller, learner, rng.choice(new), "learned to", False, year, learner.village, log, add)
                learned.details["through"] = event.id


def customs_of(alive, log):
    """Every custom these people keep, as (person, custom event) pairs."""
    return [(person, log[event_id]) for person in alive for event_id in person.customs.values()]


def forget(before, alive, year, place, log, add):
    """Notice when the last person who kept a custom, or knew its real reason, is gone."""
    after = customs_of(alive, log)
    kept = [event.details["custom"] for person, event in after]
    understood = [event.details["custom"] for person, event in after if event.details["story"] == "true"]
    done = []
    for person, old in before:
        custom = old.details["custom"]
        if custom in done:
            continue
        # look at each custom once, however many people keep it
        done.append(custom)
        knew = [p for p, event in before if event.details["custom"] == custom and event.details["story"] == "true"]
        if custom not in kept:
            what = f"no longer had anyone who would {custom}"
            lost = [p for p, event in before if event.details["custom"] == custom]
        elif knew and custom not in understood:
            what = f"forgot why they {custom}"
            lost = knew
        else:
            continue
        # the last thing that happened to those people this year: a death, a change of mind, or setting out for another valley
        names = [p.name for p in lost]
        topic = old.details["topic"]
        ends = [event for event in events_in(log, year) if event.who in names and (is_death(event) or "away" in event.details or event.details.get("topic") == topic)]
        add(year, place, place, what, ends[-1].id, {"lost": custom, "began": old.details["began"]})


def make_sense(alive, held, year, place, rng, log, add):
    """The end of one village's year."""
    this_year = events_in(log, year)
    signs = [event for event in this_year if sign_rank(event) is not None and event.place in (place, "Orrow")]
    lift = None
    for event in this_year:
        if event.what == "lifted the stone":
            lift = event
    if lift is not None and place != STONE_VILLAGE:
        signs.remove(lift)
    answer_song(alive, held, lift, year, place, rng, add)
    start_custom(alive, held, signs, year, place, rng, log, add)
    talk(alive, year, place, rng, log, add)
    teach_children(alive, year, place, rng, log, add)
