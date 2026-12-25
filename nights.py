"""Nights: a custom that hides something the whole village is ashamed of.

It takes three things: something shameful, children who only get told half of it, and a habit that outlives
the reason. Once a year, everyone in the village does the same thing on the same night:

Carrying Night   They raided a neighbor, or stole from it, and carried its food home. Now they carry bread to the edge of the
                 village and leave it there.
Open Door Night  Somebody starved because a neighbor wouldn't share. Now every door stays open until morning.
Winners' Supper  They lost a battle and said they'd won it. Now they celebrate.

A night starts the year after, and it goes through these tellings:

hushed  Somebody who was there is still alive. They keep the night, and won't say why.
half    Everyone who was there is gone. The children only ever heard the nice half, so that's the story now.
known   They dug up the truth (see digs.py), and they still keep it. The others stop when they find out.

It matters while they keep it. The neighbor they robbed finds bread on its side and trusts them a little more,
without anyone knowing why. The neighbor that really won has to listen to the singing.

Every event about a night has these in its details:
    night    which one it is, or, in the years they keep it, "keeps" instead
    telling  how much they know now, or None if it's over
    shame    the id of the event that it hides
    wronged  the neighbor they did it to, or None if it was one of their own
"""
import ages
import customs

CARRYING, DOORS, SUPPER = "Carrying Night", "Open Door Night", "Winners' Supper"
HUSHED, HALF, KNOWN = "hushed", "half", "known"

RAIDED, STOLE, REFUSED, LIED = 1, 3, 8, 1  # one in this many times, each of these turns into a night
KEEPERS = 5   # it takes this many grown-ups
EVERY = 5     # they do it every year, but the log only has every fifth one
OLD_ENOUGH = 8  # anyone who was at least this old knows what really happened
BREAD = 1     # how much more a neighbor trusts them after finding bread
SINGING = 1   # and how much less after hearing them celebrate


def forget(village):
    """Whoever settles an empty village doesn't know about its nights."""
    village.nights = {}


def remember(village, event):
    """What an event in the log changed about a village's nights."""
    if "night" in event.details:
        if event.details["telling"] is None:
            del village.nights[event.details["night"]]
        else:
            village.nights[event.details["night"]] = event.id


def neighbor(village, villages, homes, name):
    """The other village, if it's still there and they know each other. Nobody can be angry with an empty one."""
    other = next((other for other in villages if other.name == name), None)
    if other is None or not ages.grown(homes[name]) or name not in village.feelings or village.name not in other.feelings:
        return None
    return other


def tell(village, night, what, telling, shame, wronged, caused_by, year, add):
    event = add(year, village.name, village.name, what, caused_by, {"night": night, "telling": telling, "shame": shame, "wronged": wronged})
    remember(village, event)
    return event


def shameful(event, village, log):
    """What this event would make them hide, if it's anything to be ashamed of: the night, the event it's really
    about, the neighbor they did it to, and how rarely it turns into a night."""
    if event.what == f"lost trust in {village.name}" and log[event.caused_by].what.startswith("stole food from "):
        return CARRYING, log[event.caused_by], event.place, STOLE
    if event.place != village.name:
        return None
    if event.who == village.name and event.what.startswith("raided "):
        return CARRYING, event, event.what.removeprefix("raided "), RAIDED
    if event.who == village.name and event.what == "claimed it won the battle":
        fight = log[event.caused_by]
        return SUPPER, fight, fight.details["winner"], LIED
    if event.what == "starved" and log[event.caused_by].what.startswith("refused to feed") and log[event.caused_by].place == village.name:
        return DOORS, event, None, REFUSED
    return None


def live_through(village, villages, homes, year, rng, log, add, feel):
    """One village's year."""
    people = [person for person in homes[village.name] if person.status == "alive"]
    if not ages.grown(people):
        return
    for night, event_id in list(village.nights.items()):
        now = log[event_id]
        shame = log[now.details["shame"]]
        if now.details["telling"] == HUSHED and not any(person.age - (year - shame.year) >= OLD_ENOUGH for person in people):
            gone = [event for event in customs.events_in(log, year) if event.place == village.name and customs.is_death(event)]
            tell(village, night, f"forgot what {night} was for", HALF, shame.id, now.details["wronged"], gone[-1].id if gone else now.id, year, add)
        if (year - shame.year) % EVERY == 0:
            kept = add(year, village.name, village.name, f"kept {night}", village.nights[night], {"keeps": night, "shame": shame.id})
            name = now.details["wronged"]
            other = neighbor(village, villages, homes, name) if name else None
            if other is None or other.name in village.wars or other.name in village.cut_off:
                continue
            if night == CARRYING:
                feel(other, village, f"found bread that {village.name} had left", kept.id, trust=BREAD)
            else:
                feel(other, village, f"heard {village.name} celebrating", kept.id, trust=-SINGING)
    if len(ages.grown(people)) < KEEPERS:
        return
    for event in customs.events_in(log, year - 1):
        found = shameful(event, village, log)
        if found is None:
            continue
        night, shame, wronged, rarely = found
        if night not in village.nights and rng.randint(1, rarely) == 1:
            tell(village, night, f"began to keep {night}", HUSHED, shame.id, wronged, shame.id, year, add)
