"""What faraway villages know about each other, and how late they find out.

Nobody can see from one valley into another. At the start, nobody even knows there are other valleys.
Now and then a village sends someone to look. If the traveler finds people, the two villages know each
other, and from then on each one writes when something big happens: you acted there, a war began or
ended, they're starving, or they learned to work metal, to study you, or to drill for your heat.

News fades with distance. If the ground shook, a mountain went up or there's a war, everyone they know
hears about it, however far away they are. Smaller news is only passed on for as many years as REACH says. It can also get
lost in the hills, and the longer it's on the way, the more often that happens. Nobody finds out that it was
lost. A letter meant for one village, like an answer or a plea for peace, always gets there.

People go over the hills too, to trade, to get away from a famine, to marry or to fight. That's in
trade.py and marches.py, and it starts from what the letters here say.

All of it goes through send() and deliver() in news.py. On foot, it takes a year for each valley in
between. Roads, ships and airships are faster (roads.py), so in later ages the same news gets further.
Until a letter arrives, a village only has old news, and it believes that. A village where everyone
has died doesn't write to say so. Its friends keep writing to it.

Hearing about you changes what some people think you are. Hearing about a war changes
village.believes, which is what this village last heard about the sender: "war" or "peace". What a
village does about it, when what it believes is out of date, is in act_on_old_news(). If the war is
with this very village, marches.py has the rest.
"""
import beliefs
import customs
import planet
import whispers

LOOK = 40       # one in this many years, a village sends someone to look for other people
EXPLORERS = 6   # it needs this many grown-ups to spare one
MOVED = 5       # one in this many grown-ups changes their mind about you because of a letter

# How many years old news can be before nobody passes it on. On foot, that's also how many valleys away people hear it. Anything that isn't here goes everywhere and never gets lost.
# News about wars has to stay that way, or a village could believe in a war for good after it ended
REACH = {
    "sent word that the planet sent rain": 4,
    "sent word that the planet sent a storm": 5,
    "sent word that the planet melted the river": 5,
    "sent word that the planet grew a forest": 4,
    "sent word that the planet left a sign": 5,
    "learned to make": 4,
    "began to study": 7,
    "drilled into": 7,
    "sent word that the planet offered silver": 5,
    "became a village of": 7,
}
HUNGER_REACH = 5  # the same, for a village that's starving
LOST = 10         # for each year it's on the way, one in this many of those letters gets lost
LOST_ON_THE_WAY = "the hills on the way to "  # and this is where it ends up

FRIGHTENING = ["shook the ground", "sent a storm", "melted the river", "raised a mountain"]
WONDERFUL = ["sent rain", "lifted the stone", "grew a forest", "left a sign", "offered silver"]
UNDENIABLE = ["raised a mountain", "lifted the stone"]  # even someone who thinks you're a rock has to wonder


def one_in(rng, n):
    return rng.randint(1, n) == 1


def grown(people):
    return [person for person in people if person.status == "alive" and person.age >= 16]


def post(world, event, year, to, by=None):
    """Put a letter in the mail. It takes the fastest way there is, unless by says which one."""
    import news  # not at the top, because news.py needs villager.py to have finished loading
    import roads
    by = by or roads.fastest(world.ways, event.place, to, year)
    news.send(world.mail, event, year, to, roads.years_by(by, event.place, to))


def reach(what, details):
    """How many years people pass something on for. None means until everyone has heard."""
    if details.get("begging"):
        return HUNGER_REACH
    for words in REACH:
        if what.startswith(words):
            return REACH[words]
    return None


def near_enough(ways, place, year, knows, what, details):
    """Which of the villages they know would hear about it."""
    import roads
    limit = reach(what, details)
    return [name for name in knows if limit is None or roads.years_between(ways, place, name, year) <= limit]


def tell_everyone(world, event, year, knows, rng):
    """Write to every faraway village they know that's near enough to hear about it. Some of the letters never arrive."""
    import news
    import roads
    fades = reach(event.what, event.details) is not None
    for name in near_enough(world.ways, event.place, year, knows, event.what, event.details):
        years = roads.years_between(world.ways, event.place, name, year)
        lost = next((gone for gone in range(1, years + 1) if one_in(rng, LOST)), None) if fades else None
        if lost is None:
            post(world, event, year, name)
        else:
            news.send(world.mail, event, year, LOST_ON_THE_WAY + name, lost)  # nobody lives there, so nobody reads it


def live_through(village, alive, act, year, rng, log, world, add, fog=None):
    """The end of one village's year: read the letters that came, and write the new ones. act is what you did here this year, or None."""
    import news
    if fog is not None:
        whispers.hold_letters(world.mail, village, year)
    for letter in news.deliver(world.mail, year, village.name):
        read(village, alive, letter.event, year, rng, log, world, add)
    if not grown(alive):
        return
    act_on_old_news(village, alive, year, rng, log, add)
    write(village, act, year, rng, log, world, add)
    look_around(village, alive, year, rng, log, world, add)


def act_on_old_news(village, alive, year, rng, log, add):
    """What a village does because of what it last heard, whether or not it's still true.

    village.believes has "war" or "peace" for each faraway village it has news of.
    """
    for sender in village.believes:
        if village.believes[sender] == "war":
            words = (f"got word from {sender} that it went to war", f"got word from {sender} that it took up arms")
            for event in reversed(log):  # the newest letter about it
                if event.place == village.name and event.what.startswith(words):
                    letter = event
                    break
            add(year, village.name, village.name, f"lit watch fires because of the war in {sender}", letter.id, {})

# ---- writing ----

def look_around(village, alive, year, rng, log, world, add):
    """Now and then, someone walks out of the valley to see what's there."""
    if one_in(rng, LOOK) and len(grown(alive)) >= EXPLORERS:
        go_and_see(village, None, year, rng, log, world, add)


def go_and_see(village, caused_by, year, rng, log, world, add):
    """Send someone out of the valley. Of two places they could end up, it's usually the nearer one. Returns None if there's nowhere left to find."""
    import roads
    unknown = [name for name in planet.FAR_VILLAGES if name not in village.knows and planet.distance(village.name, name) > 0]
    if planet.VALLEY_OF[village.name] is not planet.HOME:
        unknown += [name for name in planet.HOME.first_villages if name not in village.knows]
    # and nobody else goes to a place while they're waiting for someone to get home from it
    waiting = {event.details["to_village"] for event in log if event.place == village.name and "to_village" in event.details and year - event.year <= 2 * planet.distance(village.name, event.details["to_village"])}
    unknown = [name for name in unknown if name not in waiting]
    if not unknown:
        return None
    there = min(rng.choice(unknown), rng.choice(unknown), key=lambda name: planet.distance(village.name, name))
    by = roads.fastest(world.ways, village.name, there, year)
    trip = add(year, village.name, village.name, "sent someone to see what's past the hills", caused_by, {"to_village": there} | ({"by": by} if by != roads.FOOT else {}))
    post(world, trip, year, there, by)
    return trip


def big_news(village, act, year, log, world, add):
    """This year's events that are worth a letter. The letter carries the event itself."""
    found = []
    if act is not None and act.what in FRIGHTENING + WONDERFUL and village.name in act.details.get("targets", [village.name]):
        # you did this one, so the village writes down what it saw
        words = f"the planet {act.what} in {planet.VALLEY_OF[village.name].name}"
        what, details = f"sent word that {words}", {"words": words}
        if near_enough(world.ways, village.name, year, village.knows, what, details):
            found.append(add(year, village.name, village.name, what, act.id, details))
    mine = [event for event in customs.events_in(log, year) if event.who == village.name]
    for event in mine:
        if "war" in event.details and event.details["story"] == "true":
            found.append(event)
        elif "peace_with" in event.details and not village.wars:
            treaties = [other for other in mine if other.what == f"made peace with {event.details['peace_with']}"]
            found.append(treaties[0] if treaties else event)
        elif "before" in event.details and event.what.startswith(("learned to make", "began to study", "drilled into")):
            found.append(event)
        elif "awake" in event.details and "told" not in event.details or event.details.get("leans"):
            found.append(event)  # only the ones who saw it for themselves write to say that you're alive
    return found


def write(village, act, year, rng, log, world, add):
    if not village.knows:
        return
    for event in big_news(village, act, year, log, world, add):
        tell_everyone(world, event, year, village.knows, rng)


# ---- reading ----

def read(village, alive, event, year, rng, log, world, add):
    """A letter came, or a traveler did. event is what the other village did when they set out, and it may be years old."""
    import news
    sender = event.place
    if not grown(alive):
        what = "had a traveler come" if "to_village" in event.details else "got a letter"
        add(year, village.name, village.name, f"{what}, and nobody was there", event.id, {"unread": True, "sender": sender, "sent": event.year})
        return
    details = {"sender": sender, "sent": event.year}
    if sender not in village.knows:
        details["knows"] = sender
    if "to_village" in event.details:
        what = f"gave a bed to a traveler from {sender}"
    elif "answers" in event.details:
        what = f"got word that there are people in {sender}"
    else:
        details["words"] = event.details.get("words", f"it {event.what}")
        what = f"got word from {sender} that {details['words']}"
        # villages only write about their own wars and raids on them, so this is whether the sender is at war
        details["believes"] = news.update_belief(event, village.believes.get(sender, "peace"))
        if event.what.startswith(("began to study", "drilled into")):
            details["idea"] = event.details["age"]  # maybe they should too
    got = add(year, village.name, village.name, what, event.id, details)
    if "knows" in details:
        village.knows[sender] = got.id
    if "believes" in details:
        village.believes[sender] = details["believes"]
    if "idea" in details:
        village.ideas[details["idea"]] = got.id

    if "to_village" in event.details:
        by = event.details.get("by", "foot")  # they go home the way they came
        answer = add(year, village.name, village.name, f"sent the traveler home to {sender}", got.id, {"answers": sender} | ({"by": by} if by != "foot" else {}))
        post(world, answer, year, sender, by)
        return
    if "words" not in event.details:
        return  # it isn't about something you did
    # two villages may both write about the same thing you did, and it's only news once
    act = log[event.caused_by]
    already = any("sender" in old.details and old.place == village.name and old.id != got.id and log[old.caused_by].caused_by == act.id for old in log)
    if not already:
        make_of_it(alive, act, got, year, rng, add)


def make_of_it(alive, act, got, year, rng, add):
    """Some people change their minds about you, because of something you did to somebody else years ago."""
    for person in grown(alive):
        if not one_in(rng, MOVED):
            continue
        if person.belief == "a rock":
            if act.what in UNDENIABLE:
                beliefs.change(person, year, "couldn't explain what was in the letter", got.id, add, belief="unsure")
        elif act.what in FRIGHTENING:
            if person.belief == "kind":
                beliefs.change(person, year, "wondered if the planet is only kind to them", got.id, add, belief="unsure")
            elif person.belief == "unsure":
                beliefs.change(person, year, "was afraid it would happen here too", got.id, add, belief="cruel", grudge=1)
        elif person.belief == "unsure" and person.grudge == 0:
            beliefs.change(person, year, "hoped the planet would do the same for them", got.id, add, belief="kind")
