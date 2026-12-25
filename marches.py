"""Wars between valleys. On foot, a letter crosses a valley in one year, and an army takes two.

A village with engines sends an airship instead. It's heavy, so it only crosses one valley a year, but that's as
fast as anyone can walk, and nobody can ever call it back. Armies don't use roads or ships (roads.py) yet.

Nobody can see over the hills, so each village has its own war. A village is at war with X from the
year it says so until the year it says it isn't, and X only finds out from a letter. Both go by what
they last heard, which is never what's true now.

So a peace letter can get somewhere before the army it's about. When a village changes its mind, it
sends the letter, and it sends someone after its army on the same road. If the army is less than halfway
there, the messenger can catch up. But there's more than one path through the hills, and half of the
time (MISSED) they walk right past each other. Then the army attacks a village that has already heard
it's forgiven. Both sides remember being wronged, and both are right.

You can't command an army, but you can stop one. If you shake, flood, storm or raise a mountain where it's
going while it's on its way, most armies turn around when they see it. Shaking the ground at home can
frighten the ones who sent it into peace.
"""
from dataclasses import dataclass, field

import ages
import journeys
import planet
import war
from journeys import one_in

MARCH = 5          # an army won't walk further than this many valleys
ANGRY = -5         # this little trust or less: willing to go to war
ENOUGH = 9         # a village needs this many fighters to send some of them away
FEWEST, MOST = 4, 8  # how many go
MISSED = 1 / 2     # how often the messenger never finds the army
SURPRISED = 0.5    # how well a village fights when it thought there was peace
BETRAYED = 20      # how much trust is lost when an army comes
WARNED = 8         # and when a letter says that one will
TURNS_BACK = 2 / 3   # how often an army goes home when it sees what you did to the place it was sent to
CARRY = 5          # how much food each of them can carry home
TAKE = 4           # and the most they take from one person
STILL_ANGRY = 15   # one in this many years, a village that's still at war sends another army
WAITING = 12       # one in this many years, a village thinks better of a war
TIRED = 4          # and it's one in this many once its army is home, or lost

VIOLENT = ["shook the ground", "sent a storm", "melted the river", "raised a mountain"]


@dataclass
class Army:
    """Where an army really is. The village that sent it can't see this, and only knows it left."""
    event: int       # the event where it set out
    home: str
    to: str
    left: int
    pace: int        # how many years it takes to cross one valley
    people: list = field(default_factory=list)
    state: str = "marching"  # then "going home", then "home" or "lost"
    noticed: bool = False    # does its village know how it ended?

    @property
    def address(self):
        """Where to send a letter so it finds the army and not a village."""
        return f"the army that left {self.home} in year {self.left}, number {self.event}"


def fighters(here):
    return [person for person in war.fighters(here.people()) if person.sick is None]


def my_armies(here):
    return [army for army in here.world.armies if army.home == here.name]


# ---- how one starts ----

def take_offense(here, name, caused_by, reason):
    """Something made them angrier. Is it enough to go to war over?"""
    if here.trust(name) > ANGRY or name in here.village.foes or not can_march(here, name) or not one_in(here.rng, 2):
        return
    start = here.note(f"went to war with {name}", caused_by, foe=name, reason=reason)
    here.village.foes[name] = start.id
    journeys.tell_everyone(here, start)
    march(here, name, start.id)


def can_march(here, name):
    return (len(fighters(here)) >= ENOUGH and not here.village.wars and planet.distance(here.name, name) <= MARCH
            and not any(army.state in ("marching", "going home") and not army.noticed for army in my_armies(here)))


def march(here, to, caused_by):
    able = fighters(here)
    going = []
    for i in range(min(MOST, max(FEWEST, len(able) // 3))):
        going.append(here.rng.choice([person for person in able if person not in going]))
    pace = ages.AIRSHIP_PACE if here.village.age == ages.STEAMPUNK else journeys.ARMY_PACE
    event = here.note(f"sent an army of {len(going)} to {to}", caused_by, army=len(going), marching_to=to, arms=ages.arms_of(here.village), pace=pace)
    journeys.set_out(here, "army", event, to, pace, going)
    here.world.armies.append(Army(event.id, here.name, to, here.year, pace, going))


# ---- on the road ----

def on_the_road(here):
    """Did a messenger find any of this village's armies this year? The army is nowhere near home, so nobody here knows."""
    import news
    for army in my_armies(here):
        for letter in news.deliver(here.world.mail, here.year, army.address):
            # a messenger who gets there in the same year as the army is too late
            if army.state != "marching" or here.year >= army.left + planet.distance(here.name, army.to) * army.pace:
                continue
            if here.rng.next() < MISSED:
                here.note(f"never found the army on its way to {army.to}", letter.event.id, missed=True)
                continue
            # it has walked for this many years, so that's how long it takes to walk back
            turned = here.add(here.year, here.name, f"the army from {here.name}", "heard about the peace, and turned back", letter.event.id, {"army_of": here.name, "marched": army.event, "soldiers": len(army.people)})
            for sent in here.world.road:
                if sent.event.id == army.event:
                    here.world.road.remove(sent)
                    break
            trip = next(trip for trip in here.world.trips if trip.event == army.event)
            trip.until = here.year
            walked = here.year - army.left
            news.send(here.world.road, turned, here.year, here.name, walked)
            here.world.trips.append(journeys.Trip("army", turned.id, here.name, army.to, here.year, here.year + walked, walked / (trip.arrives - trip.sent), 0))
            army.state = "going home"


def call_back(here, name, peace):
    """Send someone after the army. They walk twice as fast, so if it's been gone for a few years, it takes as long again to catch up."""
    import news
    for army in my_armies(here):
        if army.to == name and army.state == "marching" and army.left < here.year and not army.noticed:
            if army.pace == ages.AIRSHIP_PACE:
                here.note(f"had no way to call its airship back from {name}", peace.id, too_fast=army.event)
                continue
            runner = here.note(f"sent someone after its army, to call it back from {name}", peace.id, called=army.event)
            news.send(here.world.mail, runner, here.year, army.address, here.year - army.left)


# ---- getting there ----

def army_comes(here, event):
    """An army from another valley got here. It does what it was sent to do, whatever has happened since."""
    army = next(army for army in here.world.armies if army.event == event.id)
    sender, soldiers = army.home, army.people
    here.world.travelers.pop(event.id)
    if not here.people():
        came = journeys.arrival(here, event, f"had an army come from {sender}, and nobody was there", unread=True)
        return go_home(here, army, came.id)
    done = [seen for seen in here.log if seen.who == "the planet" and seen.year > army.left and seen.what in VIOLENT and here.name in seen.details.get("targets", [here.name])]
    if done and here.rng.next() < TURNS_BACK:
        came = journeys.arrival(here, event, f"saw the army from {sender} stop in the hills, and turn around", spared=done[-1].id)
        return go_home(here, army, came.id)

    surprised = here.village.believes.get(sender) != "war"
    attack = journeys.arrival(here, event, f"was attacked by the army from {sender}", surprised=surprised, soldiers=len(soldiers), winner=None)
    if ages.held_by_walls(event.details["arms"], here.village):
        attack.details["winner"] = here.name
        here.note(f"shut its gates on the army from {sender}", attack.id)
    else:
        fight(here, army, attack, event.details["arms"], surprised)
    here.think(sender, f"will never forget what {sender} did", attack.id, trust=-BETRAYED, fear=3)
    if sender in here.village.knows:
        journeys.tell_everyone(here, attack)
    go_home(here, army, attack.id)
    if sender in here.village.knows and sender not in here.village.foes:
        reason = f"They came for us in year {here.year}, and we thought there was peace" if surprised else f"They came for us in year {here.year}"
        strike_back(here, sender, attack.id, reason)


def fight(here, army, attack, arms, surprised):
    """The same kind of battle as in war.py, but one side has walked for years and the other is at home."""
    home = war.fighters(here.people())
    ours = sum(10 + max(0, person.food) for person in home) * ages.ARMS[ages.arms_of(here.village)] * (SURPRISED if surprised else 1)
    theirs = sum(10 + max(0, person.food) for person in army.people) * ages.ARMS[arms] * 2  # they're the best fighters their village had
    won = here.rng.next() * (ours + theirs) < theirs
    attack.details["winner"] = army.home if won else here.name
    fall(here, home, here.rng.randint(1, max(2, len(home) // 5)) if won else here.rng.randint(0, 2), "died in battle", attack)
    fall(here, army.people, here.rng.randint(0, 1) if won else here.rng.randint(len(army.people) // 3, len(army.people)), "died far from home", attack)
    army.people = [person for person in army.people if person.status != "dead"]
    if won:
        plunder(here, army, attack)


def fall(here, people, count, what, attack):
    for i in range(min(count, len(people))):
        person = here.rng.choice([person for person in people if person.status != "dead"])
        person.status = "dead"
        here.add(here.year, here.name, person.name, what, attack.id, {})


def plunder(here, army, attack):
    room = CARRY * len(army.people)
    for person in sorted(here.people(), key=lambda person: -person.food):
        amount = min(TAKE, person.food, room)
        if amount <= 0:
            continue
        person.food -= amount
        room -= amount
        person.last_robbed = here.add(here.year, here.name, person.name, "lost food to the army", attack.id, {"food": -amount}).id
    attack.details["plunder"] = CARRY * len(army.people) - room


def strike_back(here, name, caused_by, reason):
    start = here.note(f"took up arms against {name}", caused_by, foe=name, reason=reason)
    here.village.foes[name] = start.id
    journeys.tell_everyone(here, start)
    if can_march(here, name) and one_in(here.rng, 2):
        march(here, name, start.id)


# ---- going home ----

def go_home(here, army, caused_by):
    """Whoever is left walks back. It takes as long as it took to get here."""
    import news
    if not army.people:
        army.state = "lost"
        here.note(f"buried the army from {army.home}, and there was nobody left to go home", caused_by)
        return
    army.state = "going home"
    count = len(army.people)
    left = here.add(here.year, here.name, f"the army from {army.home}", f"started home with {count} of its people" if count > 1 else "started home, and only one of them was left", caused_by, {"army_of": army.home, "marched": army.event, "soldiers": count, "arms": here.log[army.event].details["arms"], "plunder": here.log[caused_by].details.get("plunder", 0)})
    years = planet.distance(here.name, army.home) * army.pace
    news.send(here.world.road, left, here.year, army.home, years)
    here.world.trips.append(journeys.Trip("army", left.id, here.name, army.home, here.year, here.year + years))


def army_returns(here, event):
    army = next(army for army in here.world.armies if army.event == event.details["marched"])
    army.state, army.noticed = "home", True
    turned = event.place == here.name
    count = len(army.people)
    what = f"saw its army come home from {army.to}" if count > 1 else f"saw one person come home from {army.to}"
    came = here.note(what + (", and nobody had fought" if turned else ""), event.id, returned=army.event)
    each = event.details.get("plunder", 0) // count
    for person in army.people:
        here.come_home(person, came.id, here.year - army.left, each)


def stop_waiting(here):
    """An army that was lost doesn't send word. One day, they stop looking at the road."""
    for army in my_armies(here):
        due = army.left + 2 * army.pace * planet.distance(here.name, army.to)
        if army.state == "lost" and not army.noticed and here.year > due + 2:
            army.noticed = True
            here.note(f"stopped waiting for the army it sent to {army.to}", army.event, gave_up=army.event)


# ---- peace, as far as one side knows ----

def make_peace(here, name, what, caused_by):
    trust = here.trust(name)
    peace = here.think(name, what, caused_by, trust=max(0, 2 - trust), fear=-3, no_foe=name)
    del here.village.foes[name]
    journeys.tell_everyone(here, peace)
    call_back(here, name, peace)


def just_left(here, name):
    """Did an army leave for there this year? Nobody changes their mind while they can still see them walking."""
    return any(army.to == name and army.left == here.year for army in my_armies(here))


def hear(here, got, event):
    """A letter came that's about a war with this village. event is years old, and they may have changed their minds since."""
    sender, me, foes = event.place, here.name, here.village.foes
    if event.what == f"went to war with {me}":
        here.think(sender, f"heard that {sender} was coming for them", got.id, trust=-WARNED, fear=2)
        if sender in foes:
            return
        # each of these is as likely as the others
        choice = here.rng.choice(["fight", "ask", "wait"])
        if choice == "fight":
            strike_back(here, sender, got.id, f"They said they were coming, in year {event.year}")
        elif choice == "ask":
            journeys.tell(here, sender, here.note(f"asked {sender} for peace", got.id))
    elif event.what == f"took up arms against {me}" and sender not in foes:
        journeys.tell(here, sender, here.note(f"asked {sender} for peace", got.id))
    elif event.what == f"asked {me} for peace" and sender in foes:
        if not just_left(here, sender) and one_in(here.rng, 2):
            make_peace(here, sender, f"made peace with {sender}", got.id)
        else:
            here.note(f"wouldn't hear of peace with {sender}", got.id)
    elif event.what == f"made peace with {me}":
        if sender not in foes:
            here.think(sender, f"was glad it was over with {sender}", got.id, trust=2)
        elif not just_left(here, sender) and not one_in(here.rng, 3):
            make_peace(here, sender, f"made peace with {sender}", got.id)


def decide(here, act):
    """One year of being at war with somebody nobody here can see. act is what you did here this year, or None."""
    stop_waiting(here)
    for name in list(here.village.foes):
        if not here.grown():
            return
        since = here.village.foes[name]
        if just_left(here, name) or here.log[since].year == here.year:
            continue
        if act is not None and act.what == "shook the ground" and one_in(here.rng, 2):
            afraid = here.note(f"feared the planet more than {name}", act.id)
            make_peace(here, name, f"made peace with {name}", afraid.id)
            continue
        ended = [army for army in my_armies(here) if army.to == name and army.event > since and army.noticed]
        if one_in(here.rng, TIRED if ended else WAITING):
            make_peace(here, name, f"made peace with {name}", since)
        elif can_march(here, name) and one_in(here.rng, STILL_ANGRY):
            march(here, name, since)
