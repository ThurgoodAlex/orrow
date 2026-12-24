from dataclasses import dataclass, field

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
        if event.what == "starved" or event.what == "died of old age":
            dead.append(event.who)
        if event.caused_by is not None and event.caused_by >= event.id:
            problems.append(f"Year {event.year}: {event.what} came before its cause")
    return problems


def rebuild(log, until=100):
    people = {}
    for event in log:
        if event.year > until:
            break
        if event.what == "settled" or event.what == "was born":
            people[event.who] = Person(event.who, event.details["age"], event.details["food"], kind=event.details["kind"])
        elif event.who in people:
            people[event.who].food += event.details.get("food", 0)
            if event.what.startswith("fed"):
                people[event.details["to"]].food -= event.details["food"]
                people[event.who].last_gift = event.id
                people[event.who].memories.append(event.id)
            if event.what.startswith("refused to feed"):
                people[event.details["to"]].last_refusal = event.id
                people[event.details["to"]].memories.append(event.id)
            if event.what == "lost food due to earthquake":
                people[event.who].belief = "cruel"
                people[event.who].last_shake = event.id
                people[event.who].memories.append(event.id)
        if event.what == "starved" or event.what == "died of old age":
            people[event.who].status = "dead"
        if event.who == "the weather":
            for person in people.values():
                if person.status == "alive":
                    person.age += 1
                    if event.what == "was good":
                        person.last_refusal = person.last_gift = person.last_shake = None
    return list(people.values())



def run(seed):
    rng = Random(seed)

    names = ["Tamsin", "Toby", "Wren", "Rory", "Milo", "Luna", "Jasper", "Ivy", "Finn", "Eloise", "Dahlia", "Caspian", "Aurora", "Bram", "Celeste", "Dorian", "Elara", "Felix", "Gideon", "Hazel"]
    people = []
    for name in names:
        people.append(Person(name, rng.randint(18, 50), rng.randint(3, 10), kind=rng.choice([True, False])))

    log = []
    for person in people:
        log.append(Event(id = len(log), year = 0, place = "Low Tansy", who = person.name, what = "settled", details = {"age": person.age, "food": person.food, "kind": person.kind}))
    shake_years = [4]

    def show(event):
        if event.caused_by is None:
            print(f"Year {event.year}: {event.who} {event.what}")
        else:
            cause = log[event.caused_by]
            print(f"Year {event.year}: {event.who} {event.what}, because {cause.who} {cause.what}")

    for year in range(1, 101):
        alive = [person for person in people if person.status == "alive"]
        weather = rng.choice(["good", "bad", "bad"])
        weather_choice = Event(id = len(log), year = year, place = "Low Tansy", who = "the weather", what = f"was {weather}")
        log.append(weather_choice)
        if weather == "good" and 0 < len(alive) < 20:
            baby = Person(f"{rng.choice(names)} of year {year}", 0, 5, kind=rng.choice([True, False]))
            people.append(baby)
            log.append(Event(id = len(log), year = year, place = "Low Tansy", who = baby.name, what = "was born", caused_by = weather_choice.id, details = {"age": baby.age, "food": baby.food, "kind": baby.kind}))
        if year in shake_years:
            shake = Event(id = len(log), year = year, place = "Low Tansy", who = "the planet", what = "shook the ground")
            log.append(shake)

        for person in alive:
            # age
            person.age += 1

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
            if year in shake_years:
                person.food -= 3
                person.belief = "cruel"
                loss = Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "lost food due to earthquake", caused_by = shake.id, details = {"food": -3})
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
                for neighbor in alive:
                    if neighbor.food >= needed and neighbor.kind:
                        neighbor.food -= needed
                        person.food += needed
                        gift = Event(id = len(log), year = year, place = "Low Tansy", who = neighbor.name, what = f"fed {person.name}", caused_by = weather_choice.id, details = {"food": -needed, "to": person.name})
                        log.append(gift)
                        neighbor.last_gift = gift.id
                        neighbor.memories.append(gift.id)
                        break
                    elif neighbor.food >= needed:
                        refusal = Event(id = len(log), year = year, place = "Low Tansy", who = neighbor.name, what = f"refused to feed {person.name}", caused_by = weather_choice.id, details = {"to": person.name})
                        log.append(refusal)
                        person.last_refusal = refusal.id
                        person.memories.append(refusal.id)

        # check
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
                log.append(Event(id = len(log), year = year, place = "Low Tansy", who = person.name, what = "starved", caused_by = cause))
                print(f"Year {year}: {person.name} starved at {person.age}")

    print("\nEvent Log:")
    for event in log:
        show(event)

    print("\nWhy they died:")
    for event in log:
        if event.what == "starved":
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
