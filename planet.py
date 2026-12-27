"""The map of Orrow: which valleys there are, who lives in them, and how far apart they are.

You are AROUND valleys around. Each valley has a spot on you, written like a place on Earth:
north is how far it is above your middle, from -90 to 90, and east is how far around it is.

Villages in the same valley can see each other's smoke, so they're 0 valleys apart. Between two
valleys, distance() measures the shortest way over the ground and counts how many valleys fit in it.

Every valley goes through its own year without looking at the others. The only things that pass
between valleys are your acts, the letters in letters.py, and people: traders and families
(trade.py) and armies (marches.py). They all take years to get there, but later ages find
faster ways to go (roads.py).
"""
from dataclasses import dataclass
from math import acos, cos, degrees, radians, sin

import settling

AROUND = 24                 # how many valleys fit around you
VALLEY_WIDE = 360 / AROUND  # so this is how many degrees each one covers


@dataclass(frozen=True)
class Valley:
    number: int
    name: str
    north: float
    east: float
    west_bank: str | None  # the village on the west side of its river
    east_bank: str | None  # the village on the east side, by the mountain
    plains: str | None = None  # a village that isn't there yet, but could be
    strangers: tuple = ()  # who might walk in one day

    @property
    def first_villages(self):
        """The villages that are there from the start."""
        return [name for name in (self.west_bank, self.east_bank) if name is not None]


VALLEYS = [
    Valley(0, "Tansy Vale", 14, 0, "Low Tansy", "Cutter's Rest", settling.NEW_VILLAGE,
           ("Moss", "Tarn", "Sedge", "Rue", "Linden", "Cove", "Bracken", "Yarrow", "Hale", "Wick", "Sparrow", "Thistle")),
    Valley(1, "The Long Shallows", -14, 34, "Greywater", "Eelstrand", None, ("Brine", "Cray", "Dunlin", "Oriel")),
    Valley(2, "Candle Pass", 58, 64, None, "High Candle", None, ("Ash", "Crag", "Frost", "Skerry")),
    Valley(3, "Farrow Deep", 32, -66, "Farrowby", "Hob's Ladder", None, ("Barley", "Clover", "Flax", "Tilly")),
    Valley(4, "The Quiet Coast", -34, 158, "Thornapple", None, None, ("Echo", "Hush", "Lull", "Solace")),
]
HOME = VALLEYS[0]

# who lives in the faraway villages at the start. Nobody on the planet shares a name
FAR_VILLAGES = {
    "Greywater": ["Alma", "Bastian", "Calla", "Dov", "Esme", "Fisk", "Greta", "Hollis", "Imogen", "Jory", "Keziah", "Lachlan", "Maren", "Nils", "Odette", "Perrin", "Runa", "Silas", "Tova", "Wendell"],
    "Eelstrand": ["Anders", "Birgit", "Conrad", "Dagny", "Eskil", "Freya", "Gunnar", "Hedda", "Ivar", "Jorunn", "Knut", "Liv", "Mikkel", "Nanna", "Olaf", "Ragna", "Sten", "Thyra", "Ulf", "Vigdis"],
    "High Candle": ["Aurelio", "Benedetta", "Cosimo", "Delfina", "Enzo", "Fiora", "Gaspar", "Ilaria", "Jacopo", "Leona", "Matteo", "Nerina", "Orsino", "Pia", "Renzo", "Serafina", "Tullio", "Ursa", "Vito", "Zita"],
    "Farrowby": ["Abel", "Beatrix", "Cuthbert", "Dorcas", "Edmund", "Florence", "Gilbert", "Harriet", "Isaac", "Josephine", "Kenelm", "Lettice", "Mabel", "Ned", "Opal", "Percy", "Rosalind", "Simeon", "Tabitha", "Walter"],
    "Hob's Ladder": ["Agate", "Basil", "Cinder", "Dirk", "Enid", "Fergus", "Gwen", "Hob", "Ines", "Jago", "Kerra", "Lowen", "Morwenna", "Nessa", "Orla", "Piran", "Rhys", "Senara", "Talan", "Wenna"],
    "Thornapple": ["Amara", "Bodhi", "Chandra", "Devi", "Elio", "Farah", "Gita", "Hari", "Indira", "Jaya", "Kiran", "Leela", "Mira", "Naveen", "Omar", "Priya", "Ravi", "Samira", "Tariq", "Yasmin"],
}

VALLEY_OF = {name: valley for valley in VALLEYS for name in (valley.west_bank, valley.east_bank, valley.plains) if name is not None}


# the valleys with mostly sea between them, so ships can go from one to the other. It matches the sea in globe.js
SEA = [{"Tansy Vale", "The Long Shallows"}, {"Tansy Vale", "Candle Pass"}, {"The Long Shallows", "Candle Pass"}, {"Candle Pass", "The Quiet Coast"}]


def by_sea(one, other):
    return {VALLEY_OF[one].name, VALLEY_OF[other].name} in SEA


def has_sea(name):
    return any(VALLEY_OF[name].name in pair for pair in SEA)


def valley_named(name):
    return next(valley for valley in VALLEYS if valley.name == name)


def distance(one, other):
    """How many valleys lie between two villages. On foot, news crosses one of them each year. roads.py has the faster ways."""
    here, there = VALLEY_OF[one], VALLEY_OF[other]
    if here is there:
        return 0
    # the angle between two places on a ball, as seen from the middle of it
    north, other_north = radians(here.north), radians(there.north)
    angle = acos(sin(north) * sin(other_north) + cos(north) * cos(other_north) * cos(radians(here.east - there.east)))
    return max(1, round(degrees(angle) / VALLEY_WIDE))


def across_river(one, other):
    """Do these two villages of the same valley stand on different sides of its river?"""
    east = VALLEY_OF[one].east_bank
    return (one == east) != (other == east)


def where_act(kind, targets):
    """The valley an act happens in. None means all of them, because everyone hears you say nothing."""
    if kind == "silence":
        return None
    if not targets:
        return HOME
    if targets[0] in VALLEY_OF:
        return VALLEY_OF[targets[0]]  # everything else that has a target names a village first
    return valley_named(targets[0])


class ValleyLog:
    """The planet's log, as one valley sees it. Looking through it only finds what happened in this
    valley, but log[id] finds any event on the planet, so a cause can be traced from anywhere."""

    def __init__(self, everything):
        self.everything = everything
        self.here = []

    def __getitem__(self, event_id):
        return self.everything[event_id]

    def __len__(self):
        return len(self.everything)  # so the next event gets a number nobody else has

    def __iter__(self):
        return iter(self.here)

    def __reversed__(self):
        return reversed(self.here)

    def append(self, event):
        self.everything.append(event)
        self.here.append(event)


def logs_by_valley(log):
    """Take a finished log apart again, one ValleyLog for each valley."""
    logs = {valley.name: ValleyLog(log) for valley in VALLEYS}
    for event in log:
        if event.place in VALLEY_OF:
            logs[VALLEY_OF[event.place].name].here.append(event)
        else:
            # your acts and the rivers say which valley they were in. Silence doesn't, because it's everywhere
            for name in [event.details["valley"]] if "valley" in event.details else logs:
                logs[name].here.append(event)
    return logs
