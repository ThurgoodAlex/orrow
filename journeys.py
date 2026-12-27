"""Things that cross the hills, besides letters: traders, families, and armies.

They all travel with send() and deliver() from news.py, just like a letter does, but on world.road
instead of in world.mail. A trader or a family goes as fast as a letter: one valley a year on foot, and faster
once there are roads, ships or airships (roads.py). An army on foot is slower (ARMY_PACE), because it carries
everything it eats. That difference is what makes a war between valleys go wrong: news can overtake
an army, and the army can't know that.

This file has what trade.py and marches.py both need. Nothing here looks into another valley. A
village only knows what has arrived.
"""
from dataclasses import dataclass, field
from typing import Any

import beliefs
import customs
import planet
import whispers

ARMY_PACE = 2     # how many years an army takes to cross one valley
MOST_TRUST = 10   # nobody trusts people they can't see any more than this
AWAY = "set out for "  # what the log says when a person leaves the valley. They're on the road until they turn up somewhere


@dataclass
class Trip:
    """One journey, for the page that draws them. begins and ends are how far along the way it is, from 0 to 1."""
    kind: str      # "traders", "family", "builders" or "army"
    event: int     # the event where they left
    origin: str
    to: str
    sent: int
    arrives: int
    begins: float = 0
    ends: float = 1
    until: int | None = None  # the year they turned around, if they never got there


@dataclass
class Faraway:
    """All that a village has of a faraway one is its name."""
    name: str


@dataclass
class Here:
    """One village in one year, and what it can do about it."""
    village: Any
    people: Any     # call this for everyone who lives here right now
    year: int
    rng: Any
    log: Any
    world: Any      # only for the road, the mail and the ways to go
    add: Any
    feel: Any       # villager.feel, for this year
    settle: Any     # give someone new a house
    come_home: Any  # give someone who was away a house again
    resettle: Any   # start again in an empty village
    fog: Any = None  # the event where it rolled into this valley, for as long as it stays

    @property
    def name(self):
        return self.village.name

    def note(self, what, caused_by, **details):
        """Log something that this village did."""
        return self.add(self.year, self.name, self.name, what, caused_by, details)

    def think(self, other, what, caused_by, trust=0, fear=0, **details):
        """Log something that changes what this village feels about a faraway one."""
        trust = min(trust, max(0, MOST_TRUST - self.trust(other)))
        event = self.feel(self.village, Faraway(other), what, caused_by, trust, fear)
        event.details.update(details)
        return event

    def trust(self, other):
        return self.village.feelings[other].trust if other in self.village.feelings else 0

    def grown(self):
        return [person for person in self.people() if person.age >= 16]


def one_in(rng, n):
    return rng.randint(1, n) == 1


def tell_everyone(here, event):
    """Write to the faraway villages they know about it. letters.py says how far it goes."""
    import letters
    letters.tell_everyone(here.world, event, here.year, here.village.knows, here.rng)


def tell(here, name, event):
    import letters
    letters.post(here.world, event, here.year, name)


def set_out(here, kind, event, to, pace=None, travelers=(), by=None):
    """Send someone over the hills. event is what they're doing, and it goes with them, like a letter.

    They take the fastest way there is, unless by says which one. Only an army has a pace, and it walks its own way.
    """
    import news  # not at the top, because news.py needs villager.py to have finished loading
    import roads
    if pace is not None:
        import marches
        years = marches.years_on_the_way(here.name, to, pace)
    else:
        by = by or roads.fastest(here.world.ways, here.name, to, here.year)
        years = roads.years_by(by, here.name, to)
        if by != roads.FOOT:
            event.details["by"] = by
    sick = whispers.yours(here.people(), here.log)
    if sick is not None:
        event.details["sickness"] = sick
    news.send(here.world.road, event, here.year, to, years)
    here.world.trips.append(Trip(kind, event.id, here.name, to, here.year, here.year + years))
    for person in travelers:
        here.add(here.year, here.name, person.name, AWAY + to, event.id, {"away": to})
        person.status = "traveling"
    if travelers:
        here.world.travelers[event.id] = list(travelers)


def arrivals(here):
    """The events that got here this year by road."""
    import news
    return [arrived.event for arrived in news.deliver(here.world.road, here.year, here.name)]


def arrival(here, event, what, **details):
    """Log that someone came over the hills. event is what they set out to do, and it may be years old."""
    found_out = event.place not in here.village.knows and here.people()
    if found_out:
        details["knows"] = event.place  # nobody here had heard of it until now
    if here.people() and "idea" in event.details:
        details["idea"] = event.details["idea"]  # they've seen how it's done where they come from
    came = here.note(what, event.id, sender=event.place, sent=event.year, **details)
    if "idea" in details:
        here.village.ideas[details["idea"]] = came.id
    if found_out:
        here.village.knows[event.place] = came.id
    whispers.catch_from(here, event, came)
    return came


def move_in(here, people, welcome, years):
    """Newcomers from another valley find a house. They bring what they believe about you and every custom they have.

    Everything that says where it came from points back over the hills. "carried_by" is the event where they got here.
    """
    names = [person.name for person in people]
    newcomers = []
    for old in people:
        person, came = here.settle(old, welcome.id, years, old.married_to if old.married_to in names else None)
        if old.belief != "unsure":
            why = here.add(here.year, here.name, person.name, f"still thought the planet is {old.belief}", old.believed_since, {"belief": old.belief, "carried_by": welcome.id})
            person.belief = old.belief
            person.believed_since = why.id
        for topic, event_id in old.customs.items():
            if topic == customs.SINGING:
                continue  # the stone is on the other side of the hills
            learned = here.log[event_id]
            details = {key: value for key, value in learned.details.items() if key not in ("occasion_id", "teacher")}
            details["carried_by"] = welcome.id
            customs.take(person, here.add(here.year, here.name, person.name, f"brought a way to {details['custom']}", learned.id, details))
        old.status = "moved"  # the one who lives here now is a new Person
        newcomers.append(person)
    return newcomers


def share_out(here, amount, welcome, what):
    """Give food to whoever has the least, a little at a time. Nobody takes more than they can store."""
    for person in sorted(here.people(), key=lambda person: person.food):
        part = min(amount, 4, beliefs.store_limit(here.village) - person.food)
        if part <= 0:
            continue
        person.food += part
        amount -= part
        here.add(here.year, here.name, person.name, what, welcome.id, {"food": part})
