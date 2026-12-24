from dataclasses import dataclass, field

# what each act looks like in the log
ACTS = {"rain": "sent rain", "shake": "shook the ground", "silence": "stayed silent"}

# every way a life can end in the log
DEATHS = ["starved", "died of old age", "died in the collapse"]

@dataclass
class Person:
    name: str
    age: int
    food: int
    status: str = "alive"
    last_gift: int | None = None
    kind: bool = True
    last_refusal: int | None = None
    last_shake: int | None = None
    belief: str = "unsure"
    grudge: int = 0  # how many rains it takes to be forgiven
    house: int = 0
    memories: list = field(default_factory=list)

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

def check_rules(log):
    problems = []
    dead = []
    for event in log:
        if event.who in dead:
            problems.append(f"Year {event.year}: {event.who} is dead but did {event.what} after dying")
        if event.what in DEATHS:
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
            people[event.who] = Person(event.who, event.details["age"], event.details["food"], kind=event.details["kind"], house=event.details["house"])
        elif event.who in people:
            people[event.who].food += event.details.get("food", 0)
            people[event.who].grudge += event.details.get("grudge", 0)
            people[event.who].belief = event.details.get("belief", people[event.who].belief)
            if event.what.startswith("fed"):
                people[event.details["to"]].food -= event.details["food"]
                people[event.who].last_gift = event.id
                people[event.who].memories.append(event.id)
            if event.what.startswith("refused to feed"):
                people[event.details["to"]].last_refusal = event.id
                people[event.details["to"]].memories.append(event.id)
            if event.what == "lost food due to earthquake":
                people[event.who].last_shake = event.id
                people[event.who].memories.append(event.id)
        if event.what in DEATHS:
            people[event.who].status = "dead"
        if event.who == "the weather":
            for person in people.values():
                if person.status == "alive":
                    person.age += 1
                    if event.what == "was good":
                        person.last_refusal = person.last_gift = person.last_shake = None
    return list(people.values())



# one act every ten years, so the number of acts decides how long the run is
def run(seed, acts=("silence",) * 10):
    rng = Random(seed)

    names = ["Tamsin", "Toby", "Wren", "Rory", "Milo", "Luna", "Jasper", "Ivy", "Finn", "Eloise", "Dahlia", "Caspian", "Aurora", "Bram", "Celeste", "Dorian", "Elara", "Felix", "Gideon", "Hazel"]
    people = []
    for name in names:
        # four to a house, in order: the first four in house 1, the next four in house 2
        people.append(Person(name, rng.randint(18, 50), rng.randint(3, 10), kind=rng.choice([True, False]), house=len(people) // 4 + 1))
    houses = [1, 2, 3, 4, 5]  # the ones still standing
    newest_house = 5

    log = []
    for person in people:
        log.append(Event(id = len(log), year = 0, place = "Low Tansy", who = person.name, what = "settled", details = {"age": person.age, "food": person.food, "kind": person.kind, "house": person.house}))

    def show(event):
        if event.caused_by is None:
            print(f"Year {event.year}: {event.who} {event.what}")
        else:
            cause = log[event.caused_by]
            print(f"Year {event.year}: {event.who} {event.what}, because {cause.who} {cause.what}")

    for year in range(1, len(acts) * 10 + 1):
        alive = [person for person in people if person.status == "alive"]

        # act
        acting = year % 10 == 1
        if acting:
            act = acts[year // 10]
            act_event = Event(id = len(log), year = year, place = "Low Tansy", who = "the planet", what = ACTS[act])
            log.append(act_event)

        # collapse
        if acting and act == "shake" and alive:
            fallen = rng.choice(sorted({person.house for person in alive}))
            houses.remove(fallen)
            fall = Event(id = len(log), year = year, place = "Low Tansy", who = f"house {fallen}", what = "fell", caused_by = act_event.id)
            log.append(fall)
            for person in alive:
                if person.house == fallen:
                    person.status = "dead"
                    log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "died in the collapse", caused_by = fall.id))
                    print(f"Year {year}: {person.name} died in the collapse at {person.age}")
            alive = [person for person in alive if person.status == "alive"]

        # weather
        weather = rng.choice(["good", "bad", "bad"])
        weather_cause = None
        if acting and act == "rain":
            weather = "good"
            weather_cause = act_event.id
        weather_choice = Event(id = len(log), year = year, place = "Low Tansy", who = "the weather", what = f"was {weather}", caused_by = weather_cause)
        log.append(weather_choice)
        if weather == "good" and 0 < len(alive) < 20:
            baby = Person(f"{rng.choice(names)} of year {year}", 0, 5, kind=rng.choice([True, False]))
            # join the fullest house that has room, so babies don't end up living alone
            living_in = [person.house for person in alive]
            with_room = [house for house in houses if living_in.count(house) < 4]
            if not with_room:
                newest_house += 1
                houses.append(newest_house)
                with_room = [newest_house]
                log.append(Event(id = len(log), year = year, place = "Low Tansy", who = f"house {newest_house}", what = "was built", caused_by = weather_choice.id))
            baby.house = max(with_room, key=living_in.count)
            people.append(baby)
            log.append(Event(id = len(log), year = year, place = "Low Tansy", who = baby.name, what = "was born", caused_by = weather_choice.id, details = {"age": baby.age, "food": baby.food, "kind": baby.kind, "house": baby.house}))

        for person in alive:
            # age
            person.age += 1

            # rain
            if acting and act == "rain":
                hungry = person.food < 5
                if person.grudge > 0:
                    person.grudge -= 1
                    log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "forgave the planet a little", caused_by = act_event.id, details = {"grudge": -1}))
                if person.grudge == 0 and hungry and person.belief != "kind":
                    person.belief = "kind"
                    log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "began to think the planet is kind", caused_by = act_event.id, details = {"belief": "kind"}))
                elif person.grudge == 0 and person.belief == "cruel":
                    person.belief = "unsure"
                    log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "stopped thinking the planet is cruel", caused_by = act_event.id, details = {"belief": "unsure"}))

            # gather
            if weather == "good":
                amount = 10
                person.last_refusal = person.last_gift = person.last_shake = None
            else:
                amount = rng.randint(2, 6)
            person.food += amount
            harvest = Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "gathered food", caused_by = weather_choice.id, details = {"food": amount})
            log.append(harvest)

            # shake
            if acting and act == "shake":
                person.food -= 2
                person.belief = "cruel"
                person.grudge += 2
                loss = Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "lost food due to earthquake", caused_by = act_event.id, details = {"food": -2, "belief": "cruel", "grudge": 2})
                log.append(loss)
                person.last_shake = loss.id
                person.memories.append(loss.id)

            # eat
            person.food -= 5
            log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "ate", caused_by = harvest.id, details = {"food": -5}))
            if person.food > 10:
                spoiled = person.food - 10
                person.food -= spoiled
                log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "lost food to rot", caused_by = harvest.id, details = {"food": -spoiled}))
            print(f"Year {year} ({weather}): {person.name} is {person.age}, food {person.food}, thinks you are {person.belief}, memories {[log[m].what for m in person.memories]}")

        # share
        for person in alive:
            if person.food < 0:
                needed = -person.food
                # still short from an earthquake, or just a bad year?
                hunger_cause = weather_choice.id if person.last_shake is None else person.last_shake
                for neighbor in alive:
                    if neighbor.food >= needed and neighbor.kind:
                        neighbor.food -= needed
                        person.food += needed
                        gift = Event(id = len(log), year = year, place = "Low Tansy", who = neighbor.name, what = f"fed {person.name}", caused_by = hunger_cause, details = {"food": -needed, "to": person.name})
                        log.append(gift)
                        neighbor.last_gift = gift.id
                        neighbor.memories.append(gift.id)
                        break
                    elif neighbor.food >= needed:
                        refusal = Event(id = len(log), year = year, place = "Low Tansy", who = neighbor.name, what = f"refused to feed {person.name}", caused_by = hunger_cause, details = {"to": person.name})
                        log.append(refusal)
                        person.last_refusal = refusal.id
                        person.memories.append(refusal.id)

        # check
        starved = []
        for person in alive:
            if person.age > 70:
                person.status = "dead"
                log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "died of old age"))
                print(f"Year {year}: {person.name} died of old age at {person.age}")
            elif person.food < 0:
                if person.last_refusal is not None:
                    cause = person.last_refusal
                elif person.last_gift is not None:
                    cause = person.last_gift
                elif person.last_shake is not None:
                    cause = person.last_shake
                else:
                    cause = weather_choice.id
                person.status = "dead"
                starved.append(person)
                log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "starved", caused_by = cause))
                print(f"Year {year}: {person.name} starved at {person.age}")

        # silence
        if act == "silence" and starved:
            for person in alive:
                if person.status == "alive" and person.belief != "forgetful":
                    person.belief = "forgetful"
                    log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = f"felt forgotten when {starved[0].name} starved", caused_by = act_event.id, details = {"belief": "forgetful"}))

    print("\nEvent Log:")
    for event in log:
        show(event)

    print("\nWhy they died:")
    for event in log:
        if event.what in DEATHS and event.caused_by is not None:
            event_id = event.id
            while event_id is not None:
                show(log[event_id])
                event_id = log[event_id].caused_by

    print(f"\nAlive at the end: {sum(1 for person in people if person.status == 'alive')}")
    return log, people

if __name__ == "__main__":
    log, people = run(1)
    print(check_rules(log))
    rebuilt = rebuild(log)
    print(rebuilt == people)
    for person in rebuild(log, 4)[:3]:
        print(person.name, person.age, person.food)
