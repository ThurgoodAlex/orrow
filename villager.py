from dataclasses import dataclass, field
from itertools import combinations, permutations

import ages
import arms
import awakening
import beliefs
import customs
import digs
import nights
import faith
import famine
import journeys
import letters
import life
import marches
import planet
import powers
import roads
import settling
import silver
import surprises
import trade
import war
import whispers

# what each act looks like in the log
ACTS = {"rain": "sent rain", "shake": "shook the ground", "silence": "stayed silent", "lift": "lifted the stone",
        "storm": "sent a storm", "river": "melted the river", "mountain": "raised a mountain",
        "dream": "sent a dream", "sign": "left a sign", "forest": "grew a forest", "fog": "sent a fog", "sickness": "sent a sickness",
        "offer": "offered silver", "numb": "went numb", "answer": "answered"}

# losing food to one of your acts
PLANET_LOSSES = ["lost food due to earthquake", "lost food in the storm"]

# every way a life can end in the log
DEATHS = ["starved", "died of old age", "died in the collapse", "died in a raid", "died in the mine", "died of the sickness", "died in battle"]
# someone who died in another valley. Nobody at home knows
DIED_AWAY = "died far from home"

# the villages, and who lives there at the start. The first two share a valley, and planet.py has the map and the rest
VILLAGES = {
    "Low Tansy": ["Tamsin", "Toby", "Wren", "Rory", "Milo", "Luna", "Jasper", "Ivy", "Finn", "Eloise", "Dahlia", "Caspian", "Aurora", "Bram", "Celeste", "Dorian", "Elara", "Felix", "Gideon", "Hazel"],
    "Cutter's Rest": ["Alder", "Bryony", "Corin", "Della", "Edric", "Fern", "Garrick", "Hester", "Isolde", "Joss", "Kester", "Lorna", "Magnus", "Nell", "Osric", "Petra", "Quill", "Rowan", "Sable", "Thorne"],
    **planet.FAR_VILLAGES,
}

# the names each village picks from for its babies
NAMES = {**VILLAGES, settling.NEW_VILLAGE: settling.NEW_NAMES}

# trust goes from -20 to 20, and fear from 0 to 10. Both start at 0.
MOST_TRUST = 20
FIRST_IMPRESSION = 20  # how far the first meeting can move trust, up or down
TRADE_TRUST = 10       # this much trust or more: share food when asked
RAID_TRUST = -5        # this little trust or less: willing to raid
HIGH_FEAR = 5          # this much fear or more: leave them alone
RAID_HUNGER = 0.5      # raid when this share of the village has no food left
MEET_CHANCE = 0.1      # the chance each year that someone crosses the river

# how much each thing moves trust
QUIET_TRUST = 1
TRADE_GAIN = 2
THEFT_LOSS = 6
RAID_LOSS = 10
ENVY = 6  # when your storm hits them and not their neighbors

@dataclass
class Person:
    name: str
    age: int
    food: int
    status: str = "alive"
    last_gift: int | None = None
    kind: bool = True
    last_refusal: int | None = None
    last_shake: int | None = None  # food they lost to a shake or a storm
    last_robbed: int | None = None
    belief: str = "unsure"
    believed_since: int | None = None  # the event that made them believe it
    grudge: int = 0  # how many rains it takes to be forgiven
    house: int = 0
    village: str = "Low Tansy"
    married_to: str | None = None
    came_from: str | None = None  # the village they left to get married
    memories: list = field(default_factory=list)
    sick: int | None = None  # the event where they fell sick
    had_sickness: bool = False  # nobody catches it twice
    hears: int | None = None  # the event where they began to hear the planet
    prophet: int | None = None  # the event where people believed their dream about the planet
    side: str | None = None  # awakening.LISTENER or DRILLER, once they know what the silver is
    side_since: int | None = None
    customs: dict = field(default_factory=dict)  # what each custom is about, and the event where they took it up

# what one village feels about another one it has met
@dataclass
class Feeling:
    trust: int = 0
    fear: int = 0
    met: int | None = None  # the event where the villages met
    last_raid: int | None = None  # a raid they haven't answered yet

@dataclass
class Village:
    name: str
    feelings: dict = field(default_factory=dict)  # the name of each village they've met, and a Feeling
    need: int = 0  # how many people have no food left
    habit: str | None = None  # what they do because of what most of them believe: one of beliefs.HABITS
    habit_since: int | None = None  # the event where the habit began
    mine: bool = False  # are they digging for silver?
    mine_since: int | None = None
    depth: int = 0  # how much of the silver mountain they've dug out
    last_dig: int | None = None
    soil: int | None = None  # the last flood here, which leaves rich soil behind
    shadow: int | None = None  # the mountain that keeps the rain away
    cut_off: dict = field(default_factory=dict)  # each village they can't reach, and the mountain or flood in the way
    wars: dict = field(default_factory=dict)  # each village they're fighting, and a war.War
    age: str = ages.STONE  # what they make their tools out of
    age_since: int | None = None
    woods: int = ages.MOST_WOODS  # how much of the forest around them is left
    begging: int | None = None  # the event where they ran low on food, until they have enough again
    knows: dict = field(default_factory=dict)  # each faraway village they know about, and the event where they found out
    believes: dict = field(default_factory=dict)  # "war" or "peace" for a faraway village, whichever they heard last
    foes: dict = field(default_factory=dict)  # each faraway village they're at war with, and the event where they decided to be
    supply: int | None = None  # the last time traders from another valley brought metal they can use
    ideas: dict = field(default_factory=dict)  # each age that people from another valley told them about, and the event where they did
    measured: int | None = None  # the last time they measured the planet
    wrong: int | None = None  # and how many valleys they were off by
    powder: int | None = None  # the event where they learned to make gunpowder
    shut: int | None = None  # the shake that closed their sulfur mine
    heat: int = 0  # how hot the ground is from their wells
    last_drill: int | None = None
    holy: str | None = None  # the best thing they ever built for you: a shrine, a statue or a temple
    faith: str | None = None  # who they think you are: faith.GIVER, ANGRY or SLEEPER
    faith_since: int | None = None
    asked: int | None = None  # the last time they asked you for something, until they think it's been answered
    rites: int = 0  # how many times they've asked, how often it worked, and how many times in a row it hasn't
    worked: int = 0
    missed: int = 0
    rules: list = field(default_factory=list)  # everything they do while they ask, because of the times it didn't work
    lapsed: int | None = None  # the event where their last faith ended
    market: int | None = None  # the event where they became a market town, for as long as they are one
    horses: int | None = None  # the event where they learned to ride, until they lose their horses
    fort: int | None = None  # the event where they built it, until it falls
    fort_lost: int | None = None
    scar: int = 0  # how torn up the ground is where they last fought
    scar_since: int | None = None
    grove: int | None = None  # the forest you grew here, until it's old enough to be like any other
    sign: int | None = None  # the last strange thing you left here
    reading: str | None = None  # what most of them think it means, as the belief that goes with it: "kind", "cruel" or "a rock"
    current: int | None = None  # the event where they ran a current through you, while they wait to see what you do
    written_off: int | None = None  # the last time they decided that it was only a strange metal
    awake: int | None = None  # the event where they found out that you're alive
    lesson: str | None = None  # and what else they think they learned: awakening.KIND or HURT
    leans: str | None = None  # the side that most of them are on, if they agree
    leans_since: int | None = None
    swayed: int | None = None  # the last thing you did or said that moved people from one side to the other
    given: int | None = None  # the last time you gave them silver
    numb: int | None = None  # the event where you stopped feeling anything under them, until you do again
    question: int | None = None  # what they asked you, until they stop waiting
    sides: dict = field(default_factory=dict)  # each faraway village they've heard about, and which side it's on
    nights: dict = field(default_factory=dict)  # each night they keep because of something shameful, and the last event that changed it

@dataclass
class Event:
    id: int
    year: int
    place: str
    who: str
    what: str
    caused_by: int | None = None
    details: dict = field(default_factory=dict)

class Random:
    def __init__(self, seed):
        self.state = seed
        for i in range(10):
            self.next()
    def next(self):
        self.state = (self.state * 1664525 + 1013904223) % 2**32
        return self.state / 2**32
    def randint(self, a, b):
        return a + int(self.next() * (b - a + 1))
    def choice(self, items):
        return items[int(self.next() * len(items))]

# the pages ask for this through villager.py
strength_in = powers.strength_in

def check_rules(log):
    problems = []
    dead = []
    for event in log:
        if event.who in dead:
            problems.append(f"Year {event.year}: {event.who} is dead but did {event.what} after dying")
        if event.what in DEATHS or event.what == DIED_AWAY:
            dead.append(event.who)
        if event.caused_by is not None and event.caused_by >= event.id:
            problems.append(f"Year {event.year}: {event.what} came before its cause")
    return problems


def rebuild(log, until=None):
    people = {}
    for event in log:
        if until is not None and event.year > until:
            break
        if event.what == "settled" or event.what == "was born":
            people[event.who] = Person(event.who, event.details["age"], event.details["food"], kind=event.details["kind"], house=event.details["house"], village=event.place)
            if "away" in event.details:
                came_over(people[event.who], event)
        elif event.who in people:
            people[event.who].food += event.details.get("food", 0)
            people[event.who].grudge += event.details.get("grudge", 0)
            if "belief" in event.details:
                people[event.who].belief = event.details["belief"]
                people[event.who].believed_since = event.id
            if event.what.startswith(journeys.AWAY):
                people[event.who].status = "traveling"
            if event.what.startswith("came home from "):
                people[event.who].status = "alive"
                people[event.who].age += event.details["years"]
                people[event.who].house = event.details["house"]
            if event.what.startswith("moved to "):
                people[event.who].house = event.details["house"]
                people[event.who].village = event.place
            # food that one person gives or loses is food that another person gets
            other = event.details.get("to") or event.details.get("from")
            if other is not None:
                people[other].food -= event.details.get("food", 0)
            if event.what.startswith("stole food"):
                people[other].last_robbed = event.id
            if event.what in ("lost food to raiders", "lost food in the siege", "lost food to the army"):
                people[event.who].last_robbed = event.id
            if event.what.startswith("fed") or event.what.startswith("sent food"):
                people[event.who].last_gift = event.id
                people[event.who].memories.append(event.id)
            if event.what.startswith("refused to feed"):
                people[event.details["to"]].last_refusal = event.id
                people[event.details["to"]].memories.append(event.id)
            if event.what in PLANET_LOSSES:
                people[event.who].last_shake = event.id
                people[event.who].memories.append(event.id)
            if event.what.startswith("married"):
                people[event.who].married_to = other
                people[other].married_to = event.who
                if " from " in event.what:
                    people[event.who].came_from = event.place
            if "topic" in event.details:
                customs.take(people[event.who], event)
            if event.what == "became sick":
                people[event.who].sick = event.id
            if event.what.startswith("got better"):
                people[event.who].sick = None
                people[event.who].had_sickness = True
            if event.what == "began to hear the planet":
                people[event.who].hears = event.id
            if "side" in event.details:
                people[event.who].side = event.details["side"]
                people[event.who].side_since = event.id
            if "prophet" in event.details:
                people[event.who].prophet = event.id if event.details["prophet"] else None
        if event.what in DEATHS or event.what == DIED_AWAY and event.who in people:
            people[event.who].status = "dead"
        if event.who == "the weather":
            for person in people.values():
                if person.status == "alive" and person.village == event.place:
                    person.age += 1
                    if event.what == "was good":
                        person.last_refusal = person.last_gift = person.last_shake = person.last_robbed = None
    return list(people.values())


# the same idea as rebuild, but for what the villages feel
def rebuild_villages(log, until=None):
    villages = {name: Village(name) for name in VILLAGES}
    for event in log:
        if until is not None and event.year > until:
            break
        if event.what.startswith("was founded by"):
            villages[event.who] = Village(event.who)
        if event.place not in villages:
            continue
        village = villages[event.place]
        if event.what.startswith("was settled again by"):
            village.feelings = {}
            village.habit = village.habit_since = None
            village.knows = {}
            village.believes = {}
            village.foes = {}
            village.supply = None
            village.ideas = {}
            village.market = None
            village.reading = None
            awakening.forget(village)
            faith.forget(village)
            nights.forget(village)
        if "foe" in event.details:
            village.foes[event.details["foe"]] = event.id
        if "no_foe" in event.details:
            del village.foes[event.details["no_foe"]]
        if "supply" in event.details:
            village.supply = event.id
        if "market" in event.details:
            village.market = event.id if event.details["market"] else None
        if "knows" in event.details:
            village.knows[event.details["knows"]] = event.id
        if "believes" in event.details and "sender" in event.details:
            village.believes[event.details["sender"]] = event.details["believes"]
        if "about" in event.details:
            feeling = village.feelings.setdefault(event.details["about"], Feeling())
            feeling.trust += event.details.get("trust", 0)
            feeling.fear += event.details.get("fear", 0)
            feeling.met = event.details.get("met", feeling.met)
            feeling.last_raid = event.details.get("last_raid", feeling.last_raid)
        if "cut_off" in event.details:
            if event.details["by"] is not None:
                village.cut_off[event.details["cut_off"]] = event.details["by"]
            else:
                del village.cut_off[event.details["cut_off"]]
        if "war" in event.details:
            enemy = event.details["war"]
            dead = village.wars[enemy].dead if enemy in village.wars else 0
            village.wars[enemy] = war.War(event.details["since"], event.details["reason"], event.details["story"], dead)
        if "fallen" in event.details:
            village.wars[event.details["enemy"]].dead += event.details["fallen"]
        if "peace_with" in event.details:
            del village.wars[event.details["peace_with"]]
        village.soil = event.details.get("soil", village.soil)
        village.shadow = event.details.get("shadow", village.shadow)
        if "age" in event.details and event.who == village.name:
            village.age = event.details["age"]
            village.age_since = event.id
            village.powder = village.measured = village.wrong = None
        if "idea" in event.details and "sender" in event.details:  # whoever is setting out has one too
            village.ideas[event.details["idea"]] = event.id
        if "wrong" in event.details:
            village.wrong = event.details["wrong"]
            village.measured = event.id
        if "powder" in event.details:
            village.powder = event.id if event.details["powder"] else None
        if "shut" in event.details:
            village.shut = event.id
        if "heat" in event.details:
            village.heat = event.details["heat"]
            if "takes" in event.details:
                village.last_drill = event.id
        if "horses" in event.details:
            village.horses = event.id if event.details["horses"] else None
        if "fort" in event.details:
            village.fort = event.id if event.details["fort"] else None
            if village.fort is None:
                village.fort_lost = event.id
        if "grove" in event.details:
            village.grove = event.id if event.details["grove"] else None
        if "sign" in event.details:
            village.sign = event.id
        village.reading = event.details.get("reading", village.reading)
        if "scar" in event.details:
            if event.what.startswith("had its ground torn up"):
                village.scar_since = event.id
            village.scar = event.details["scar"]
        awakening.remember(village, event)
        faith.remember(village, event)
        nights.remember(village, event)
        village.woods = event.details.get("woods", village.woods)
        village.need += event.details.get("need", 0)
        if "begging" in event.details:
            village.begging = event.id if event.details["begging"] else None
        if "habit" in event.details:
            village.habit = event.details["habit"]
            village.habit_since = event.id if village.habit is not None else None
        if "mine" in event.details:
            village.mine = event.details["mine"]
            village.mine_since = event.id if village.mine else None
        if "depth" in event.details:
            village.depth = event.details["depth"]
            if event.who == village.name:
                village.last_dig = event.id
    return list(villages.values())


# someone from another valley. What they still have with them came over the hills too
def came_over(person, arrival):
    person.grudge = arrival.details["grudge"]
    person.had_sickness = arrival.details["had_sickness"]
    person.married_to = arrival.details["married_to"]
    person.hears = arrival.id if arrival.details["hears"] else None
    if "side" in arrival.details:
        person.side = arrival.details["side"]
        person.side_since = arrival.id


def record(log, year, place, who, what, caused_by=None, details=None):
    event = Event(id = len(log), year = year, place = place, who = who, what = what, caused_by = caused_by, details = details or {})
    log.append(event)
    return event


def living(people):
    return [person for person in people if person.status == "alive"]


def adults(people):
    return [person for person in living(people) if person.age >= 16]


def richest(people):
    return max(living(people), key=lambda person: person.food)


# robbed, still short from a shake or a storm, or just a bad year?
def why_hungry(person, weather_choice):
    if person.last_robbed is not None:
        return person.last_robbed
    if person.last_shake is not None:
        return person.last_shake
    return weather_choice.id


# move a village's trust and fear toward another one, without going past the ends of the scale
def feel(log, year, village, other, what, caused_by, trust=0, fear=0):
    feeling = village.feelings.setdefault(other.name, Feeling())
    trust = max(-MOST_TRUST, min(MOST_TRUST, feeling.trust + trust)) - feeling.trust
    fear = max(0, min(10, feeling.fear + fear)) - feeling.fear
    feeling.trust += trust
    feeling.fear += fear
    return record(log, year, village.name, village.name, what, caused_by, {"about": other.name, "trust": trust, "fear": fear})


# does this village distrust any of these others?
def enemies(village, names):
    return any(name in village.feelings and village.feelings[name].trust < 0 for name in names)


# two villages meet, or old neighbors part as friends
def meet(village, other, meeting, caused_by):
    meeting.details["met"] = caused_by
    village.feelings[other.name].met = caused_by


def raid(log, rng, year, village, other, here, there, caused_by):
    if ages.held_by_walls(ages.arms_of(village), other):
        turned_back = feel(log, year, village, other, f"was turned back at the walls of {other.name}", caused_by, fear=ages.WALL_FEAR)
        turned_back.details["last_raid"] = None
        village.feelings[other.name].last_raid = None
        return
    if arms.held_by_fort(ages.arms_of(village), other):
        turned_back = feel(log, year, village, other, f"was turned back at the fort of {other.name}", caused_by, fear=ages.WALL_FEAR)
        turned_back.details["last_raid"] = None
        village.feelings[other.name].last_raid = None
        return

    attack = record(log, year, village.name, village.name, f"raided {other.name}", caused_by, {"about": other.name, "last_raid": None})
    village.feelings[other.name].last_raid = None

    # a few people die on both sides
    for side in [adults(here), living(there)]:
        for i in range(min(rng.randint(1, 3), len(side))):
            person = rng.choice(living(side))
            person.status = "dead"
            record(log, year, person.village, person.name, "died in a raid", attack.id)
            print(f"Year {year}: {person.name} died in a raid at {person.age}")

    loot(log, year, village, here, there, attack)

    hurt = feel(log, year, other, village, f"lost trust in {village.name}", attack.id, trust=-RAID_LOSS, fear=3)
    hurt.details["last_raid"] = attack.id
    other.feelings[village.name].last_raid = attack.id


# the winners take food home, and the hungriest families eat first
def loot(log, year, village, here, there, attack):
    for person in sorted(living(here), key=lambda person: person.food):
        if not living(there):
            break
        victim = richest(there)
        amount = min(5, victim.food, beliefs.store_limit(village) - person.food)
        if amount <= 0:
            break
        victim.food -= amount
        person.food += amount
        loss = record(log, year, victim.village, victim.name, "lost food to raiders", attack.id, {"food": -amount, "to": person.name})
        victim.last_robbed = loss.id


# One village's turn to deal with the other. Returns True if it wasn't a quiet year.
def visit(log, rng, year, village, other, here, there, hunger, add, change):
    if not living(here) or not living(there):
        return False
    ours = village.feelings[other.name]
    theirs = other.feelings[village.name]

    # raided before now? go to war, raid back, or decide not to
    if ours.last_raid is not None and log[ours.last_raid].year < year:
        if ours.trust <= RAID_TRUST and war.is_enough(village, other, here, there, log, rng):
            last = log[ours.last_raid]
            start = war.declare(village, other, last.id, f"They raided us in year {last.year}", year, add, change)
            start.details["about"] = other.name
            start.details["last_raid"] = None
            ours.last_raid = None
            return True
        if ours.trust <= RAID_TRUST and ours.fear < HIGH_FEAR and adults(here):
            raid(log, rng, year, village, other, here, there, ours.last_raid)
            return True
        what = "was too afraid to raid back" if ours.fear >= HIGH_FEAR else "chose not to raid back"
        record(log, year, village.name, village.name, what, ours.last_raid, {"about": other.name, "last_raid": None})
        ours.last_raid = None

    # half the village has no food left, and there's no trust
    if village.need >= RAID_HUNGER * len(living(here)) and ours.trust <= RAID_TRUST and ours.fear < HIGH_FEAR and adults(here):
        raid(log, rng, year, village, other, here, there, hunger.id)
        return True

    # about to starve? ask for food
    starving = [person for person in living(here) if person.food < 0]
    if not starving:
        return False
    ask = record(log, year, village.name, village.name, f"asked {other.name} for food", hunger.id)
    if theirs.trust >= TRADE_TRUST:
        helped = [person for person in starving if richest(there).food >= -person.food]
        if not helped:
            record(log, year, other.name, other.name, "had no food to spare", ask.id)
            return True
        trade = feel(log, year, other, village, f"traded with {village.name}", ask.id, trust=TRADE_GAIN)
        for person in helped:
            neighbor = richest(there)
            needed = -person.food
            if neighbor.food >= needed:
                neighbor.food -= needed
                person.food += needed
                gift = record(log, year, neighbor.village, neighbor.name, f"sent food to {person.name}", trade.id, {"food": -needed, "to": person.name})
                neighbor.last_gift = gift.id
                neighbor.memories.append(gift.id)
        feel(log, year, village, other, f"trusted {other.name} more", trade.id, trust=TRADE_GAIN)
        return True

    no = record(log, year, other.name, other.name, f"turned {village.name} away", ask.id)
    if ours.fear >= HIGH_FEAR:
        record(log, year, village.name, village.name, "was too afraid to steal", no.id)
        return True
    thieves = [person for person in adults(starving) if richest(there).food >= -person.food]
    if thieves:
        thief = min(thieves, key=lambda person: person.food)
        victim = richest(there)
        needed = -thief.food
        thief.food += needed
        victim.food -= needed
        theft = record(log, year, thief.village, thief.name, f"stole food from {victim.name}", no.id, {"food": needed, "from": victim.name})
        victim.last_robbed = theft.id
        feel(log, year, other, village, f"lost trust in {village.name}", theft.id, trust=-THEFT_LOSS, fear=1)
    return True



# the few things that every valley shares
@dataclass
class World:
    log: list = field(default_factory=list)   # everything that happens, in every valley
    mail: list = field(default_factory=list)  # every letter ever sent
    road: list = field(default_factory=list)  # the same, for everyone who ever set out to another valley
    travelers: dict = field(default_factory=dict)  # who is with each of them, by the event where they set out
    armies: list = field(default_factory=list)
    trips: list = field(default_factory=list)  # every journey, for a page that wants to draw them
    ways: list = field(default_factory=list)  # every road, and everyone who has ships or airships
    visits: dict = field(default_factory=dict)  # each time traders from another valley came to a village, or came home to it
    currents: list = field(default_factory=list)  # each time somebody ran a current through your silver
    newest_house: int = 0
    last_act: Event | None = None  # wherever it happened
    logs: list = field(default_factory=list)  # each valley's part of the log
    you: life.Life = field(default_factory=life.Life)  # how much of you is left
    turn: powers.Turn = field(default_factory=powers.Turn)  # what you're doing in these ten years


# each of the acts is one turn of ten years, so the number of turns decides how long the run is
# powers.py explains how to write a turn with several acts in it, and an act that needs a target
# print_all also prints every villager every year and the whole log, which is slow in the browser
# mail, trips and ways are only for a page that wants to see what's on its way: hand it empty lists, and they get filled
# lives is the same, with how much of you was left after each year, and who was drilling (life.py)
def run(seed, acts=("silence",) * 10, print_all=False, mail=None, trips=None, ways=None, lives=None):
    world = World(mail=[] if mail is None else mail, trips=[] if trips is None else trips, ways=[] if ways is None else ways)
    if lives is not None:
        world.you.years = lives
    log = world.log

    # Each valley lives by itself, and they take turns: every valley finishes a year before any starts the next.
    # live_in stops at each yield, and next() lets it carry on until the one after.
    people = []
    villages = []
    valley_lives = [live_in(valley, world, people, villages, seed, acts, print_all) for valley in planet.VALLEYS]
    # something about your silver, which every valley is a part of
    def everywhere(year, what, caused_by, details):
        event = record(log, year, "Orrow", "the silver", what, caused_by, details)
        for valley_log in world.logs:
            valley_log.here.append(event)

    for year in range(len(acts) * 10 + 1):  # the first turn is year 0, when everyone settles
        if year % 10 == 1:
            world.turn = powers.plan_turn(acts[(year - 1) // 10], strength_in(log, year), world.you.left)
        for valley_life in valley_lives:
            next(valley_life)
        life.one_year(world.you, [village for valley in villages for village in valley], [person for valley in people for person in valley], year, log, everywhere)

    # in the same order as rebuild and rebuild_villages, which read the log from the start
    arrived = {}
    for event in log:
        if event.what in ("settled", "was born"):
            arrived.setdefault(event.who, event.id)
    # someone who moved to another valley is a new Person there, so leave the old one out
    people = sorted((person for valley in people for person in valley if person.status != "moved"), key=lambda person: arrived[person.name])
    villages = [village for valley in villages for village in valley]
    villages.sort(key=lambda village: village.name not in VILLAGES)  # the ones that were founded later go last

    if print_all:
        print("\nEvent Log:")
        for event in log:
            show(log, event)

        print("\nWhy they died:")
        for event in log:
            if event.what in DEATHS and event.caused_by is not None:
                event_id = event.id
                while event_id is not None:
                    show(log, log[event_id])
                    event_id = log[event_id].caused_by

    print(f"\nAlive at the end: {len(living(people))}")
    return log, people, villages


def show(log, event):
    if event.caused_by is None:
        print(f"Year {event.year}: {event.who} {event.what}")
    else:
        cause = log[event.caused_by]
        print(f"Year {event.year}: {event.who} {event.what}, because {cause.who} {cause.what}")


# Everything that happens in one valley. It never looks at the others. It only sees its own part of the log
# (planet.ValleyLog), your last act, and the letters that reach it.
def live_in(valley, world, everyone, every_village, seed, acts, print_all):
    seed += valley.number * 10000000  # so each valley has its own luck, and the first one has the seed you typed
    rng = Random(seed)

    villages = [Village(name) for name in valley.first_villages]
    people = []
    every_village.append(villages)
    everyone.append(people)
    first_house = world.newest_house + 1
    for village in villages:
        for name in VILLAGES[village.name]:
            # four to a house, in order: the first four in house 1, the next four in house 2
            people.append(Person(name, rng.randint(18, 50), rng.randint(3, 10), kind=rng.choice([True, False]), house=len(people) // 4 + first_house, village=village.name))
    # the houses still standing in each village
    houses = {village.name: sorted({person.house for person in people if person.village == village.name}) for village in villages}
    world.newest_house += len(people) // 4

    log = planet.ValleyLog(world.log)
    world.logs.append(log)
    for person in people:
        log.append(Event(id = len(log), year = 0, place = person.village, who = person.name, what = "settled", details = {"age": person.age, "food": person.food, "kind": person.kind, "house": person.house}))

    # customs get their own random numbers, so they never change the weather or who lives
    custom_rng = Random(seed + 1000000)
    def add(year, place, who, what, caused_by, details):
        return record(log, year, place, who, what, caused_by, details)
    customs.old_songs(people, log, add)
    # and so do the ages, so a world where nobody finds metal goes on just as it would have
    age_rng = Random(seed + 2000000)
    letter_rng = Random(seed + 3000000)
    road_rng = Random(seed + 4000000)
    faith_rng = Random(seed + 5000000)
    digs_rng = Random(seed + 6000000)
    nights_rng = Random(seed + 7000000)
    ways_rng = Random(seed + 8000000)
    arms_rng = Random(seed + 9000000)
    whispers_rng = Random(seed + 500000)
    awakening_rng = Random(seed + 600000)

    def living_in(place):
        return [person for person in living(people) if person.village == place]

    def move(person, place, year, caused_by):
        home = find_room(place, living_in(place), year, caused_by)
        person.village = place
        person.house = home
        record(log, year, place, person.name, f"moved to {place}", caused_by, {"house": home})

    # someone who can't stay where they are. They go to one of these houses if there's room, or anywhere but home
    def move_house(person, houses_they_like, year, caused_by):
        alive = [other for other in living_in(person.village) if other is not person]
        homes = [other.house for other in alive]
        with_room = [house for house in houses_they_like if house != person.house and homes.count(house) < 4]
        person.house = with_room[0] if with_room else find_room(person.village, alive, year, caused_by, without=person.house)
        record(log, year, person.village, person.name, f"moved to house {person.house}", caused_by, {"house": person.house})

    # someone who followed the sound of a wedding or a feast, and stayed
    def take_in(village, occasion, name, year):
        welcome = record(log, year, village.name, village.name, "took in a stranger", occasion.id)
        stranger = Person(name, rng.randint(20, 45), 5, kind=rng.choice([True, False]), village=village.name)
        stranger.house = find_room(village.name, living_in(village.name), year, welcome.id)
        people.append(stranger)
        arrival = record(log, year, village.name, name, "settled", welcome.id, {"age": stranger.age, "food": stranger.food, "kind": stranger.kind, "house": stranger.house})
        surprises.bring_custom(stranger, arrival, year, custom_rng, add)

    def wed_across(village, other, one, two, caused_by, year):
        wedding = record(log, year, village.name, one.name, f"married {two.name} from {other.name}", caused_by, {"to": two.name})
        one.married_to = two.name
        two.married_to = one.name
        one.came_from = village.name
        return wedding

    # two people from villages that don't trust each other. It can end the feud, or make it worse
    def marry_across(village, other, one, two, year):
        love = record(log, year, village.name, one.name, f"began to love {two.name}", village.feelings[other.name].met)
        wedding = wed_across(village, other, one, two, love.id, year)
        if rng.randint(1, 3) > 1:
            for side, neighbor in [(village, other), (other, village)]:
                feel(log, year, side, neighbor, f"made peace with {neighbor.name}", wedding.id, trust=TRADE_TRUST, fear=-3)
            if other.name in village.wars:
                war.stop(villages, village.wars[other.name].since, wedding.id, year, add)
        else:
            feel(log, year, village, other, f"blamed {other.name} for taking {one.name}", wedding.id, trust=-RAID_LOSS)
        move(one, other.name, year, wedding.id)

    # some households leave for an empty village, or start a new one
    def leave(village, year, why="had more people than its fields could feed", caused_by=None, leavers=None):
        place = settling.somewhere_to_go(villages, people, valley.plains)
        if place is None or place in village.cut_off:
            return
        leavers = leavers or settling.pick_leavers(living_in(village.name))
        if caused_by is None:
            # the baby who made it one too many, or just the last one to come
            births = [event.id for event in customs.events_in(log, year) if event.what == "was born" and event.place == village.name]
            caused_by = births[-1] if births else None
        crowd = record(log, year, village.name, village.name, why, caused_by)
        if place in houses:
            new = next(other for other in villages if other.name == place)
            start = settle_again(new, village.name, crowd.id, year)
        else:
            new = Village(place)
            villages.append(new)
            houses[place] = []
            start = record(log, year, place, place, f"was founded by people from {village.name}", crowd.id)
        for person in leavers:
            move(person, place, year, start.id)
        for one, other in [(village, new), (new, village)]:
            before = one.feelings.get(other.name, Feeling()).trust
            goodbye = feel(log, year, one, other, f"parted as friends with {other.name}", start.id, trust=settling.OLD_FRIENDS - before)
            meet(one, other, goodbye, start.id)

    # the fullest house that has room, so nobody ends up living alone. If they're all full, build one.
    def find_room(place, alive, year, caused_by, without=None):
        homes = [person.house for person in alive]
        with_room = [house for house in houses[place] if homes.count(house) < 4 and house != without]
        if not with_room:
            world.newest_house += 1
            houses[place].append(world.newest_house)
            with_room = [world.newest_house]
            record(log, year, place, f"house {world.newest_house}", "was built", caused_by)
        return max(with_room, key=homes.count)

    # new people in an empty village. Whatever the old ones felt and knew is gone
    def settle_again(village, origin, caused_by, year):
        village.feelings = {}
        village.habit = village.habit_since = None
        village.knows = {}
        village.believes = {}
        village.foes = {}
        village.supply = None
        village.ideas = {}
        village.market = None
        village.reading = None
        world.visits.pop(village.name, None)
        awakening.forget(village)
        faith.forget(village)
        nights.forget(village)
        return record(log, year, village.name, village.name, f"was settled again by people from {origin}", caused_by)

    # everything that trade.py and marches.py need to know about one village this year
    def here_in(village, year):
        def think(village, other, what, caused_by, trust, fear):
            return feel(log, year, village, other, what, caused_by, trust, fear)

        # someone from another valley moves in, years older than when they left
        def settle(old, caused_by, years, married_to):
            person = Person(old.name, old.age + years, max(0, min(3, old.food)), kind=old.kind, village=village.name)
            person.house = find_room(village.name, living_in(village.name), year, caused_by)
            people.append(person)
            arrival = record(log, year, village.name, person.name, "settled", caused_by, {
                "age": person.age, "food": person.food, "kind": person.kind, "house": person.house, "away": old.village,
                "grudge": old.grudge, "had_sickness": old.had_sickness, "married_to": married_to, "hears": old.hears is not None,
                **({"side": old.side} if old.side is not None else {})})
            came_over(person, arrival)
            return person, arrival

        # someone who was away is back. They've eaten what they took with them
        def come_home(person, caused_by, years, plunder):
            home = find_room(village.name, living_in(village.name), year, caused_by)
            food = min(beliefs.store_limit(village), 3 + plunder)
            record(log, year, village.name, person.name, f"came home from {log[log[caused_by].details['returned']].details['marching_to']}", caused_by, {"house": home, "years": years, "food": food - person.food})
            person.food = food
            person.house = home
            person.age += years
            person.status = "alive"

        return journeys.Here(village, lambda: living_in(village.name), year, road_rng, log, world, add, think, settle, come_home,
                             lambda origin, caused_by: settle_again(village, origin, caused_by, year), fog)

    # the same as feel, for the other files to use
    def change(village, other, what, caused_by, trust=0, fear=0):
        return feel(log, year, village, other, what, caused_by, trust, fear)

    prayers = []  # what the villages at war asked you for
    act_event = None  # the last thing you did that this valley felt
    fog = None  # the event where it rolled in, until it lifts
    yield  # everyone has settled, so that was year 0
    for year in range(1, len(acts) * 10 + 1):
        # what you do here this year. If you do several things in one valley, they come one year after another
        coming = world.turn.acts[valley.name]
        acting = (year - 1) % 10 < len(coming)
        act, targets, able, lost = None, [], True, False
        if acting:
            now = coming[(year - 1) % 10]
            act, targets, able, lost = now.kind, now.targets, now.able, now.lost

        # customs: weddings, names, burials, feasts and songs
        held = {}
        outside = {}  # who is out of the house, and the occasion they're at
        customs_before = {}
        for village in villages:
            alive = living_in(village.name)
            customs_before[village.name] = customs.customs_of(alive, log)
            held[village.name] = customs.hold_occasions(alive, year, village, acting or year % 10 == 1, custom_rng, log, add)
            outside[village.name] = customs.who_is_outside(alive, held[village.name])

        # act
        silent_before = year > 10 and powers.is_silent(acts[(year - 1) // 10 - 1])
        if acting and act == "silence" and valley is not planet.HOME:
            act_event = world.last_act  # you said nothing, and the first valley has already logged it
            log.here.append(act_event)
        elif acting:
            act_event = Event(id = len(log), year = year, place = "Orrow", who = "the planet", what = ACTS[act], details = {"strength": world.turn.strength})
            if act != "silence":
                act_event.details["valley"] = valley.name
            if act == "dream":
                # "dream:Low Tansy/hills" goes to one village, and the rest is what it's about
                targets, about = targets[:1], targets[1:]
                act_event.details["dream"] = about[0] if about and about[0] in whispers.DREAMS else whispers.PLANET
            if act == "answer":
                targets, said = targets[:1], targets[1:]
                act_event.details["answer"] = said[0] if said and said[0] in ("yes", "no") else "yes"
            if act != "silence" and targets != [valley.name]:
                act_event.details["targets"] = targets
            if not able:
                act_event.what = f"{'had lost too much silver' if lost else 'was too tired'} to {powers.TRIED[act]}"
                act = "nothing"
            if act == "lift":
                # moving the stone answers the song, if anyone sang this year
                for songs in held.values():
                    for event in songs:
                        if event.details["occasion"] == "sing to the stone" and event.place == customs.STONE_VILLAGE:
                            act_event.caused_by = event.id
            if act == "storm":
                # a storm on the enemy answers the prayer
                for prayer in prayers:
                    if prayer.details["strike"] in targets:
                        act_event.caused_by = prayer.id
            log.append(act_event)
            world.last_act = act_event

        if acting and act == "silence":
            silver.heal(villages, act_event, year, add)
        if acting and act == "river":
            powers.flood(villages, act_event, year, add)
        if fog is not None and year - log[fog.caused_by].year >= whispers.FOG_YEARS and not (acting and act == "fog"):
            fog = whispers.lift(fog, year, add)
        if acting and act == "fog":
            fog = whispers.roll_in(act_event, year, add)
        sides = []  # the two villages a new mountain stands between
        if acting and act == "mountain":
            sides = powers.raise_mountain(villages, targets, act_event, year, add)

        alive_in = {}  # who was alive in each village when the year began
        weathers = {}
        hunger = {}
        for village in villages:
            alive = living_in(village.name)
            hit = acting and act == "storm" and village.name in targets
            powers.wear_out_soil(village, year, log, add)

            # collapse
            if (hit or acting and act == "shake") and alive:
                fallen = rng.choice(sorted({person.house for person in alive}))
                houses[village.name].remove(fallen)
                fall = Event(id = len(log), year = year, place = village.name, who = f"house {fallen}", what = "fell", caused_by = act_event.id)
                log.append(fall)
                homeless = []
                for person in alive:
                    if person.house == fallen:
                        # out at a wedding, or sleeping outdoors because they're afraid of you?
                        if person.name in outside[village.name]:
                            homeless.append(person)
                            record(log, year, village.name, person.name, f"was outside when house {fallen} fell", outside[village.name][person.name])
                            continue
                        if village.habit == "sleep outdoors" and rng.randint(1, 2) == 1:
                            homeless.append(person)
                            record(log, year, village.name, person.name, f"was asleep outdoors when house {fallen} fell", village.habit_since)
                            continue
                        # you can hear a storm coming
                        if hit and rng.randint(1, 2) == 1:
                            homeless.append(person)
                            record(log, year, village.name, person.name, f"got out when house {fallen} fell", act_event.id)
                            continue
                        person.status = "dead"
                        log.append(Event(id = len(log), year = year, place = village.name, who = person.name, what = "died in the collapse", caused_by = fall.id))
                        print(f"Year {year}: {person.name} died in the collapse at {person.age}")
                alive = [person for person in alive if person.status == "alive"]
                for person in homeless:
                    person.house = find_room(village.name, alive, year, fall.id)
                    record(log, year, village.name, person.name, f"moved to house {person.house}", fall.id, {"house": person.house})

                if village.mine and act == "shake":
                    silver.fall_in(village, alive, act_event.id, year, rng, add)
                    alive = living(alive)

            # weather
            weather = rng.choice(["good", "bad", "bad"])
            weather_cause = None
            if weather == "good" and silver.turns_dry(villages, rng):
                weather = "bad"
                weather_cause = max(other.last_dig for other in villages if other.last_dig is not None and other.numb is None)
            if weather == "good" and village.shadow is not None and rng.next() < powers.SHADOW_CHANCE:
                weather = "bad"
                weather_cause = village.shadow
            if weather == "good" and ages.turns_dry(villages, rng):
                weather = "bad"
                weather_cause = max(other.last_drill for other in villages if other.last_drill is not None)
            if powers.is_flooded(village, year, log):
                weather = "bad"
                weather_cause = village.soil
            if acting and act == "rain":
                weather = "good"
                weather_cause = act_event.id
            weather_choice = Event(id = len(log), year = year, place = village.name, who = "the weather", what = f"was {weather}", caused_by = weather_cause)
            log.append(weather_choice)
            if weather == "good":
                newborn = []
                for i in range(settling.babies_due(alive)):
                    names = [f"{name} of year {year}" for name in NAMES[village.name]]
                    baby = Person(rng.choice([name for name in names if name not in newborn]), 0, 5, kind=rng.choice([True, False]), village=village.name)
                    newborn.append(baby.name)
                    # join the fullest house that has room, so babies don't end up living alone
                    baby.house = find_room(village.name, living_in(village.name), year, weather_choice.id)
                    people.append(baby)
                    log.append(Event(id = len(log), year = year, place = village.name, who = baby.name, what = "was born", caused_by = weather_choice.id, details = {"age": baby.age, "food": baby.food, "kind": baby.kind, "house": baby.house}))

            best_harvest = 6
            if len(alive) > settling.CROWDED:
                best_harvest -= 1
            if village.mine and village.numb is None:
                best_harvest += 1
            best_harvest += ages.better_harvest(village) + arms.spoiled_harvest(village)
            worst_harvest = beliefs.worst_harvest(village)
            best_harvest += powers.richer(village, year, log)
            worst_harvest += powers.richer(village, year, log)
            best_harvest += whispers.more_food(village, year, log)
            worst_harvest += whispers.more_food(village, year, log)
            best_harvest += awakening.more_food(village, year, log)
            worst_harvest += awakening.more_food(village, year, log)
            best_harvest = max(best_harvest, worst_harvest)
            if powers.is_flooded(village, year, log):
                worst_harvest = 0
                best_harvest = powers.FLOOD_HARVEST

            for person in alive:
                # age
                person.age += 1

                # what they make of the act
                if acting and act == "rain":
                    beliefs.feel_rain(person, year, act_event, add)
                if acting and act == "shake":
                    beliefs.feel_shake(person, year, act_event, add)
                if acting and act == "silence":
                    beliefs.feel_silence(person, year, act_event, silent_before, rng, add)
                if acting and act == "lift" and village.name == customs.STONE_VILLAGE:
                    beliefs.feel_lift(person, year, act_event, act_event.caused_by is not None, add)
                if hit:
                    beliefs.feel_storm(person, year, act_event, add)
                if acting and act == "storm" and not hit:
                    beliefs.feel_spared(person, year, act_event, enemies(village, targets), add)
                if acting and act == "river" and powers.is_flooded(village, year, log):
                    beliefs.feel_flood(person, year, act_event, add)
                if acting and act == "mountain":
                    beliefs.feel_mountain(person, year, act_event, village in sides[:1], village in sides[1:] and enemies(village, targets), add)
                if village.soil is not None and log[village.soil].year == year - 1:
                    beliefs.feel_rich_soil(person, year, log[village.soil], add)

                # gather
                if weather == "good":
                    amount = 10
                    person.last_refusal = person.last_gift = person.last_shake = person.last_robbed = None
                else:
                    amount = rng.randint(worst_harvest, best_harvest)
                person.food += amount
                harvest = Event(id = len(log), year = year, place = village.name, who = person.name, what = "gathered food", caused_by = weather_choice.id, details = {"food": amount})
                log.append(harvest)

                # shake, or a storm
                if hit or acting and act == "shake":
                    amount = powers.STORM_FOOD if hit else 2
                    person.food -= amount
                    loss = record(log, year, village.name, person.name, "lost food in the storm" if hit else "lost food due to earthquake", act_event.id, {"food": -amount})
                    person.last_shake = loss.id
                    person.memories.append(loss.id)

                # eat
                person.food -= 5
                log.append(Event(id = len(log), year = year, place = village.name, who = person.name, what = "ate", caused_by = harvest.id, details = {"food": -5}))
                if person.food > beliefs.store_limit(village):
                    spoiled = person.food - beliefs.store_limit(village)
                    person.food -= spoiled
                    log.append(Event(id = len(log), year = year, place = village.name, who = person.name, what = "lost food to rot", caused_by = harvest.id, details = {"food": -spoiled}))
                if print_all:
                    print(f"Year {year} ({weather}): {person.name} is {person.age}, food {person.food}, thinks you are {person.belief}, memories {[log[m].what for m in person.memories]}")

            # share
            for person in alive:
                if person.food < 0:
                    needed = -person.food
                    hunger_cause = why_hungry(person, weather_choice)
                    for neighbor in alive:
                        if neighbor.food >= needed and beliefs.will_feed(neighbor, person, village):
                            neighbor.food -= needed
                            person.food += needed
                            gift = Event(id = len(log), year = year, place = village.name, who = neighbor.name, what = f"fed {person.name}", caused_by = hunger_cause, details = {"food": -needed, "to": person.name})
                            log.append(gift)
                            neighbor.last_gift = gift.id
                            neighbor.memories.append(gift.id)
                            break
                        elif neighbor.food >= needed:
                            refusal = Event(id = len(log), year = year, place = village.name, who = neighbor.name, what = f"refused to feed {person.name}", caused_by = hunger_cause, details = {"to": person.name})
                            log.append(refusal)
                            person.last_refusal = refusal.id
                            person.memories.append(refusal.id)

            # need
            hungry = [person for person in alive if person.food < 1]
            if hungry or village.need > 0:
                what = f"had no food for {len(hungry)} of its people" if hungry else "had enough to eat again" if alive else "had nobody left to feed"
                cause = why_hungry(hungry[0], weather_choice) if hungry else weather_choice.id
                hunger[village.name] = record(log, year, village.name, village.name, what, cause, {"need": len(hungry) - village.need})
                village.need = len(hungry)
            alive_in[village.name] = alive
            weathers[village.name] = weather_choice

        # the neighbors notice who the storm missed
        if acting and act == "storm":
            for village, other in permutations(villages, 2):
                if village.name not in targets or other.name in targets or not living(alive_in[village.name]) or not living(alive_in[other.name]):
                    continue
                # friends don't mind, but anybody else wonders why it was only them
                if other.name in village.feelings and village.feelings[other.name].trust < TRADE_TRUST:
                    feel(log, year, village, other, f"resented {other.name}, where no storm came", act_event.id, trust=-ENVY)
                if village.name in other.feelings and other.feelings[village.name].fear > 0:
                    feel(log, year, other, village, f"was less afraid of {village.name} after the storm", act_event.id, fear=-3)
                if war.sees_a_chance(other, village, alive_in, rng, RAID_TRUST):
                    war.declare(other, village, act_event.id, f"The planet struck them first, in year {year}", year, add, change)

        # the neighbors: take turns to go first
        for pair in combinations(villages, 2):
            first, second = pair if year % 2 == 1 else reversed(pair)
            here, there = alive_in[first.name], alive_in[second.name]
            if not living(here) or not living(there):
                continue
            # a mountain or a flood in the way?
            if second.name in first.cut_off:
                powers.find_a_way(first, second, adults(here), year, rng, log, add)
                continue
            if second.name in first.wars:
                continue
            if second.name not in first.feelings or first.name not in second.feelings:
                if rng.next() < MEET_CHANCE and adults(here):
                    way = "river" if planet.across_river(first.name, second.name) else "plain"
                    crossing = record(log, year, first.name, rng.choice(adults(here)).name, f"crossed the {way} and found {second.name}", None, {"found": second.name})
                    for village, other in [(first, second), (second, first)]:
                        impression = rng.randint(-FIRST_IMPRESSION, FIRST_IMPRESSION)
                        opinion = "liked" if impression > 0 else "distrusted" if impression < 0 else "wasn't sure about"
                        meet(village, other, feel(log, year, village, other, f"met {other.name} and {opinion} them", crossing.id, trust=impression), crossing.id)
                continue
            busy = False
            for village, other in [(first, second), (second, first)]:
                # the first one may have started a war just now
                if other.name in village.wars:
                    busy = True
                elif visit(log, rng, year, village, other, alive_in[village.name], alive_in[other.name], hunger.get(village.name), add, change):
                    busy = True
            if busy:
                continue
            for village, other in [(first, second), (second, first)]:
                seen = customs.watch_neighbors(alive_in[village.name], held[other.name], custom_rng, log)
                if seen is not None:
                    event, custom, trust = seen
                    what = f"liked how {other.name}" if trust > 0 else f"was offended by how {other.name}"
                    opinion = feel(log, year, village, other, f"{what} {customs.DOES[event.details['occasion']]}", event.id, trust=trust)
                    opinion.details["compared_with"] = custom.id
                    busy = True
            if busy:
                continue
            for village, other in [(first, second), (second, first)]:
                feeling = village.feelings[other.name]
                if feeling.trust < MOST_TRUST or feeling.fear > 0:
                    feel(log, year, village, other, f"had a quiet year with {other.name}", feeling.met, trust=QUIET_TRUST, fear=-1)

        powers.go_back_down(villages, year, log, add)

        # whoever got here from another valley: traders, families, and armies
        for village in villages:
            here = here_in(village, year)
            marches.on_the_road(here)
            marches.watch_the_hills(here, act_event if acting and act != "nothing" else None)
            for arrived in journeys.arrivals(here):
                if "army" in arrived.details:
                    marches.army_comes(here, arrived)
                elif "marched" in arrived.details:
                    marches.army_returns(here, arrived)
                elif "road_to" in arrived.details:
                    roads.road_comes(here, arrived)
                else:
                    trade.arrive(here, arrived)

        # the wars
        def take_food(village, here, there, attack):
            loot(log, year, village, here, there, attack)
        treaties = war.go_on(villages, alive_in, act_event if acting else None, year, rng, log, add, change, take_food, fog)

        for village in villages:
            alive = living(alive_in[village.name])

            # check
            starved = []
            for person in alive:
                if person.age > 70:
                    person.status = "dead"
                    log.append(Event(id = len(log), year = year, place = village.name, who = person.name, what = "died of old age"))
                    print(f"Year {year}: {person.name} died of old age at {person.age}")
                elif person.food < 0:
                    if person.last_refusal is not None:
                        cause = person.last_refusal
                    elif person.last_gift is not None:
                        cause = person.last_gift
                    else:
                        cause = why_hungry(person, weathers[village.name])
                    person.status = "dead"
                    starved.append(person)
                    log.append(Event(id = len(log), year = year, place = village.name, who = person.name, what = "starved", caused_by = cause))
                    print(f"Year {year}: {person.name} starved at {person.age}")

            # silence
            if world.turn.silent and starved:
                for person in alive:
                    if person.status == "alive" and person.belief not in ("forgetful", "a rock"):
                        beliefs.change(person, year, f"felt forgotten when {starved[0].name} starved", act_event.id, add, belief="forgetful")

        # beliefs: what children hear, and what the whole village does about it
        for village in villages:
            alive = living_in(village.name)
            beliefs.teach_children(alive, year, rng, add)
            beliefs.pick_habit(village, alive, year, rng, add)

        # sickness
        homes = {village.name: living_in(village.name) for village in villages}
        if acting and act == "sickness":
            for village in villages:
                if village.name in targets:
                    whispers.make_sick(village, homes[village.name], act_event, year, whispers_rng, add)
        surprises.carry_sickness(villages, homes, year, rng, log, add)
        for village in villages:
            rain = act_event if acting and act == "rain" else None
            surprises.sickness(village, homes[village.name], weathers[village.name], rain, year, rng, add)

        # customs: what people make of the year, and what they pass on
        for village in villages:
            alive = living_in(village.name)
            customs.make_sense(alive, held[village.name], year, village.name, custom_rng, log, add)
        customs.cross_river(people, year, custom_rng, log, add)
        for village in villages:
            alive = living_in(village.name)
            customs.forget(customs_before[village.name], alive, year, village.name, log, add)

        # a child who can hear you, a stranger, and love across a feud
        for village in villages:
            alive = living_in(village.name)
            if acting and act != "nothing":
                surprises.explain(village, alive, act_event, year, log, add)
            surprises.start_hearing(alive, act_event or world.last_act, year, rng, add)
            guest = surprises.stranger_comes(alive, held[village.name], people, valley.strangers, rng)
            if guest is not None:
                take_in(village, *guest, year)
        for village, other in combinations(villages, 2):
            if other.name in village.feelings and village.name in other.feelings and other.name not in village.cut_off:
                lovers = surprises.find_lovers(living_in(village.name), living_in(other.name), village.feelings[other.name], other.feelings[village.name], rng)
                if lovers is not None:
                    marry_across(village, other, *lovers, year)

        # some of this year's peace deals are sealed with a wedding
        for village, other, treaty in treaties:
            couple = surprises.pick_couple(living_in(village.name), living_in(other.name), rng) if rng.randint(1, 2) == 1 else None
            if couple is not None:
                wedding = wed_across(village, other, *couple, treaty.id, year)
                move(couple[0], other.name, year, wedding.id)

        # silver, and leaving
        for village in villages:
            alive = living_in(village.name)
            if alive or village.mine:
                silver.work_the_mine(village, alive, weathers[village.name], year, rng, add)

        # grief for the ones who married away, and the wars that ran out of people
        homes = {village.name: living_in(village.name) for village in villages}
        by_name = {person.name: person for person in people if person.came_from is not None}
        dead = [(by_name[event.who], event) for event in customs.events_in(log, year) if event.what in DEATHS and event.who in by_name]
        war.grieve(villages, homes, dead, year, rng, add, change, RAID_TRUST)
        war.end_empty(villages, homes, year, log, add)
        for village in list(villages):
            if settling.wants_to_leave(living_in(village.name), rng):
                leave(village, year)

        # the dreams, forests, fog and signs that you send, and whatever people are still making of the old ones
        homes = {village.name: living_in(village.name) for village in villages}
        for village in list(villages):
            def go_and_see(caused_by):
                return letters.go_and_see(village, caused_by, year, whispers_rng, log, world, add)
            whispers.live_through(here_in(village, year), villages, homes, act_event if acting and act != "nothing" else None, year, whispers_rng, log, leave, go_and_see)

        # what they've learned to make, and what they take from you to make it
        homes = {village.name: living_in(village.name) for village in villages}
        for village in villages:
            ages.live_through(village, villages, homes, act_event if acting else None, year, age_rng, log, add, change)

        # the ones who find out that you're alive, and what they can't agree about
        homes = {village.name: living_in(village.name) for village in villages}
        for village in list(villages):
            awakening.live_through(here_in(village, year), villages, homes, act_event if acting and act != "nothing" else None, awakening_rng, move, move_house, leave)

        # their horses and forts, and the ground where they fought
        homes = {village.name: living_in(village.name) for village in villages}
        for village in villages:
            arms.live_through(village, villages, homes, act_event if acting and act != "nothing" else None, year, arms_rng, log, add, change)

        # what they've built for you, what they ask you for, and whether they think you answered
        for village in villages:
            faith.live_through(village, villages, homes, act_event if acting and act != "nothing" else None, year, faith_rng, log, add, change)

        # the nights they keep because of something they won't talk about
        for village in villages:
            nights.live_through(village, villages, homes, year, nights_rng, log, add, change)

        # what's buried under them, who finds it, and what the truth does to them
        felt = act_event if acting and act != "nothing" else None
        if felt is not None:
            digs.cover(villages, felt, year, log, add)
        for village in villages:
            digs.live_through(village, villages, homes, felt, year, digs_rng, log, add, change)

        # the roads, ships and airships that take them to other valleys, and the market towns
        if felt is not None and felt.what == "shook the ground":
            roads.break_apart(valley, world.ways, homes, felt, year, add)
        for village in villages:
            roads.live_through(here_in(village, year), villages, ways_rng)

        # the letters that reached this valley, and the ones they write
        for village in villages:
            felt = act_event if acting and act != "nothing" else None
            letters.live_through(village, living_in(village.name), felt, year, letter_rng, log, world, add, fog)

        # what they do about it, and who sets out for another valley
        for village in villages:
            if not adults(living_in(village.name)):
                continue
            here = here_in(village, year)
            trade.first_impressions(here)
            for got in customs.events_in(log, year):
                if got.place == village.name and got.what.startswith("got word from"):
                    marches.hear(here, got, log[got.caused_by])
                    trade.hear(here, got, log[got.caused_by])
                    awakening.hear(here, got, log[got.caused_by], awakening_rng)
            marches.decide(here, act_event if acting and act != "nothing" else None)
            trade.decide(here)

        # the villages that are running out of food. One that was founded this year has had no harvest yet
        homes = {village.name: living_in(village.name) for village in villages}
        for village in villages:
            if village.name in weathers:
                cause = hunger.get(village.name, weathers[village.name])
                famine.beg(village, villages, homes, TRADE_TRUST, cause.id, year, add)
                trade.cry_for_help(here_in(village, year))

        if year % 10 == 0:
            prayers = war.pray(villages, {village.name: living_in(village.name) for village in villages}, year, log, add)
        yield

if __name__ == "__main__":
    log, people, villages = run(1, print_all=True)
    print(check_rules(log))
    rebuilt = rebuild(log)
    print(rebuilt == people)
    print(rebuild_villages(log) == villages)
    for person in rebuild(log, 4)[:3]:
        print(person.name, person.age, person.food)
