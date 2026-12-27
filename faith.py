"""Faith: what a village does about you once it has made up its mind, and how that grows with the ages.

When most of a village believes the same thing about you, it might build you somewhere to be talked to.
There are three things they can think you are, and each one asks you for something different:

The Giver       They think you're kind, and ask you for rain.
The Angry One   They think you're cruel, and leave out bread so that you'll stay still.
The Sleeper     They think you've forgotten them, and ring a bell to wake you.

They ask in the last year of every turn, so you can see it before you choose. Then they wait ten years.
Rain answers the Giver's people, and anything you do in their valley wakes the Sleeper. The Angry One's
people only want nothing to happen, so if you leave them alone, they think the bread worked. The Giver's
people make mistakes too: with LUCKY good harvests they thank you for it, even if you never sent a drop.

When it works, more people believe. When it doesn't, some stop. If there's a way to go on believing, they
take it: they decide they did it wrong, and add a rule, so an old faith ends up asking barefoot, before
dawn, walking backward. When it has failed too many times in a row, the faith ends, however old it is,
and some of them decide that nobody was ever listening. The Angry One's people don't. They still think
you're cruel, and bread didn't help, so they go and dig for your heart.

What they build, and who argues about it, depends on the age:

Stone        A shrine: a few stones with a bowl on top.
Bronze       A statue of what they think you look like.
Iron         A temple. Its priests can explain one more failure than anyone else can, and they
             visit the other villages of the valley to tell them what you are. A village that
             believes something else doesn't like that.
Renaissance  Scholars write down every time they asked, and count how often it worked. If that's less
             than SURE of the time, they start telling people you're only a rock. If it's more,
             the ones who were sure of that can't explain it.
Steampunk    They argue about your fever. The Quenchers want the drilling to stop, and the Stokers want
             it to go on. If there are more Quenchers, they can shut the engines down. If there aren't,
             they might fill in a well at night. The Stokers might pull down a temple for its bricks.

A faith can also end quietly, when hardly anyone believes it and somebody forgets to ask.
Nobody pulls down a building just because they stopped believing. It stays there, and you grow over it.
"""
from dataclasses import dataclass

import ages
import customs
import planet
import silver

GIVER, ANGRY, SLEEPER = "the Giver", "the Angry One", "the Sleeper"
FAITHS = {"kind": GIVER, "cruel": ANGRY, "forgetful": SLEEPER}  # what someone has to believe for each
BELIEF = {faith: belief for belief, faith in FAITHS.items()}
ASKS = {GIVER: "asked the Giver for rain", ANGRY: "left out bread so that the Angry One would stay still", SLEEPER: "rang a bell to wake the Sleeper"}

SHRINE, STATUE, TEMPLE = "shrine", "statue", "temple"
BUILDS = {ages.STONE: SHRINE, ages.BRONZE: STATUE}  # and a temple in every age after that
SIZES = [None, SHRINE, STATUE, TEMPLE]
BUILT = {SHRINE: "built a shrine to", STATUE: "put up a statue of", TEMPLE: "built a temple to"}

ENOUGH = 6          # a village needs this many grown-ups before it builds anything
FOUND_CHANCE = 5    # one in this many years, once most of them agree
GROW_CHANCE = 6     # and to build something bigger, once they know how
FORGET_YEARS = 20   # how long after a faith ends before they'd start another one

ASK_EVERY = 10
LUCKY = 5           # this many good harvests in ten years look like an answer
JOIN = {GIVER: 3, SLEEPER: 3, ANGRY: 10}  # when it works, one in this many who weren't sure starts to believe. Quiet years scare fewer people
DOUBT = 4           # when it doesn't, one in this many believers stops
PATIENCE = {SHRINE: 2, STATUE: 2, TEMPLE: 3}  # it ends after failing this many times in a row
LOST = 2            # one in this many decides you're only a rock when it ends
FEWEST = 1 / 4      # with a smaller share of believers than this, they might stop asking
FADE_CHANCE = 3     # and it's one in this many turns that they do
RULES = ["barefoot", "before dawn", "in silence", "walking backward", "holding hands", "with wet hair"]

PREACH_CHANCE = 2   # one in this many turns, the priests visit each neighbor
CONVERT = 4         # and one in this many who weren't sure believes them
OFFENDED = 3        # how much trust it costs if the neighbors believe something else
AGREED = 2

SURE = 2 / 3
CONVINCED = 4       # one in this many grown-ups who hear the scholars changes their mind

FEVER = 4           # how hot the ground gets before they argue about it
SHUT_CHANCE = 2     # with more Quenchers than Stokers, one in this many arguments stops the engines
FILL_CHANCE = 3     # with fewer, one in this many fills in a well
FILL_COOLS = 2
BRICKS_CHANCE = 3   # with twice as many Stokers, one in this many costs the temple

GENTLE = ("sent rain", "lifted the stone")
QUIET = ("sent a dream", "grew a forest", "sent a sickness", "left a sign", "offered silver", "went numb", "answered")  # nobody in the other villages knows about these


def one_in(rng, n):
    return rng.randint(1, n) == 1


@dataclass
class Here:
    """One village's year: everything the rules below need to know."""
    village: object
    adults: list
    act: object  # what you did in this valley this year, or None
    year: int
    rng: object
    log: object
    add: object

    def happen(self, what, caused_by, **details):
        event = self.add(self.year, self.village.name, self.village.name, what, caused_by, details)
        remember(self.village, event)
        return event

    def believe(self, person, belief, what, caused_by):
        """Change someone's mind about you."""
        if belief == "a rock" and person.side is not None:
            belief = "forgetful"  # they know what the silver is, so it can't be that nobody's there
        details = {"belief": belief}
        if belief == "cruel" and person.grudge == 0:
            details["grudge"] = person.grudge = 1
        person.belief = belief
        person.believed_since = self.add(self.year, person.village, person.name, what, caused_by, details).id


def forget(village):
    """New people in an empty village don't know what the old building was for."""
    village.faith = village.faith_since = village.asked = village.lapsed = None
    village.rites = village.worked = village.missed = 0
    village.rules = []


def remember(village, event):
    """Change what a village believes the way this event says. The simulation and rebuild_villages both use it."""
    details = event.details
    if "faith" in details:
        forget(village)
        village.faith = details["faith"]
        if village.faith is None:
            village.lapsed = event.id
        else:
            village.faith_since = event.id
    if "holy" in details:
        village.holy = details["holy"]
    if "asks" in details:
        village.asked = event.id
        village.rites += 1
    if "answered" in details:
        village.asked = None
        village.worked += details["answered"]
        village.missed = 0 if details["answered"] else village.missed + 1
    if "rule" in details:
        village.rules = village.rules + [details["rule"]]


def most_believe(adults):
    """What more than half of them think you are, or None."""
    for belief in [*FAITHS, "a rock"]:
        if sum(person.belief == belief for person in adults) > len(adults) / 2:
            return belief
    return None


def why_they_believe(adults, belief):
    """The last time one of them came to believe it. Following it back always leads to something you did."""
    return max(person.believed_since for person in adults if person.belief == belief)


# ---- building ----

def best_building(village):
    """They never go back to something smaller, even if they lose the age they built it in."""
    return max(village.holy, BUILDS.get(village.age, TEMPLE), key=SIZES.index)


def start(here, belief):
    holy = best_building(here.village)
    here.happen(f"{BUILT[holy]} {FAITHS[belief]}", why_they_believe(here.adults, belief), faith=FAITHS[belief], holy=holy)


# ---- asking, and waiting for an answer ----

def ask(here):
    village = here.village
    here.happen(" ".join([ASKS[village.faith], *village.rules]), village.faith_since, asks=True)


def sees(act, village):
    """Did this village notice what you did this year? Only the people beside the stone ever see it move, and quiet things only reach one village."""
    if act is not None and act.what in QUIET and village.name not in act.details["targets"]:
        return False
    return act is not None and act.what != "stayed silent" and (act.what != "lifted the stone" or village.name == customs.STONE_VILLAGE)


def hurts(act, village):
    """Did this act of yours do any harm in this village?"""
    if act.what in ("sent a storm", "raised a mountain", "sent a sickness"):
        return village.name in act.details["targets"]
    return act.what == "shook the ground" or act.what == "melted the river" and village.name != planet.VALLEY_OF[village.name].plains


def look_for_an_answer(here):
    """Has anything happened that looks like an answer? They stop waiting after ten years."""
    village, act = here.village, here.act
    asked, faith = village.asked, village.faith
    if sees(act, village):
        if faith == GIVER and act.what in GENTLE:
            return answered(here, "got what it had asked the Giver for", act.id)
        if faith == SLEEPER:
            return answered(here, "thought the bell had woken the Sleeper", act.id)
        if faith == ANGRY and hurts(act, village):
            return unanswered(here, "was hurt by the Angry One, after all that bread", act.id)
    if here.year < here.log[asked].year + ASK_EVERY:
        return
    since = asked
    good = 0
    for event in reversed(here.log):
        if event.id <= asked:
            break
        good += event.place == village.name and event.who == "the weather" and event.what == "was good"
        if event.what == "stayed silent":
            since = event.id  # so it's you saying nothing that did it
    if faith == ANGRY:
        return answered(here, "thought the bread had kept the Angry One still", since)
    if faith == GIVER and good >= LUCKY:
        return answered(here, "had good harvests, and thanked the Giver for them", asked, luck=True)
    unanswered(here, "waited for the Giver to send rain, and none came" if faith == GIVER else "rang its bell for ten years, and the Sleeper didn't wake", since)


def answered(here, what, caused_by, **details):
    result = here.happen(what, caused_by, answered=True, **details)
    belief = "kind" if here.village.faith == SLEEPER else BELIEF[here.village.faith]  # if you woke up, you must care
    for person in here.adults:
        if person.belief in ("unsure", "forgetful") and (belief == "cruel" or person.grudge == 0) and one_in(here.rng, JOIN[here.village.faith]):
            here.believe(person, belief, "believed it, because asking had worked", result.id)
    count_them_up(here, result)


def unanswered(here, what, caused_by):
    village, rng = here.village, here.rng
    result = here.happen(what, caused_by, answered=False)
    if village.missed >= PATIENCE[village.holy]:
        give_up(here, result.id)
        return
    if village.faith != ANGRY:  # being hurt doesn't make anyone less afraid
        for person in here.adults:
            if person.belief == BELIEF[village.faith] and one_in(rng, DOUBT):
                here.believe(person, "unsure", "wasn't so sure anymore, because asking hadn't worked", result.id)
    unused = [rule for rule in RULES if rule not in village.rules]
    if unused:
        rule = rng.choice(unused)
        here.happen(f"decided it should have asked {rule}", result.id, rule=rule)
    count_them_up(here, result)


# ---- how a faith ends, or turns into another one ----

def end(here, what, caused_by, **details):
    village = here.village
    return here.happen(what, caused_by, faith=None, was=village.faith, lasted=here.year - here.log[village.faith_since].year, asked_times=village.rites, worked_times=village.worked, **details)


def give_up(here, caused_by):
    village, faith = here.village, here.village.faith
    ended = end(here, f"gave up on {faith}", caused_by)
    if faith == ANGRY:
        if not village.mine and village.depth < silver.DEEPEST and len(here.adults) >= ages.SMITHS:
            village.mine = True
            village.mine_since = here.add(here.year, village.name, village.name, "opened a silver mine", ended.id, {"mine": True}).id
        return
    for person in here.adults:
        if person.belief == BELIEF[faith] and one_in(here.rng, LOST):
            here.believe(person, "a rock", "decided that nobody had ever been listening", ended.id)


# ---- scholars and priests ----

def count_them_up(here, result):
    """In the Renaissance, somebody has been writing it all down."""
    village = here.village
    if village.age != ages.RENAISSANCE or village.rites < 2:
        return
    count = here.happen(f"counted how often asking had worked, and it was {village.worked} times out of {village.rites}".replace(" 1 times", " 1 time"), result.id, counted=village.worked, out_of=village.rites)
    for person in here.adults:
        if village.worked < SURE * village.rites:
            if person.belief != "a rock" and person.side is None and one_in(here.rng, CONVINCED):
                here.believe(person, "a rock", "heard a scholar say the planet is only a rock", count.id)
        elif person.belief == "a rock" and one_in(here.rng, CONVINCED):
            here.believe(person, "unsure", "couldn't explain what the scholars had counted", count.id)


def preach(here, villages, homes, feel):
    """The priests visit everyone in the valley who'll let them in. Any other priests there don't like it."""
    village = here.village
    for other in villages:
        adults = ages.grown(homes[other.name])
        if other is village or not adults or not ages.can_trade(village, other, homes, 0) or not one_in(here.rng, PREACH_CHANCE):
            continue
        visit = here.add(here.year, other.name, other.name, f"had priests come from {village.name} to talk about {village.faith}", village.faith_since, {"priests": village.name})
        if other.faith == village.faith:
            feel(other, village, f"asked together with the priests from {village.name}", visit.id, trust=AGREED)
        elif other.faith is not None:
            feel(other, village, f"was offended by the priests from {village.name}", visit.id, trust=-OFFENDED)
            feel(village, other, f"was offended that {other.name} wouldn't listen", visit.id, trust=-OFFENDED)
            continue
        for person in adults:
            if person.belief == "unsure" and (village.faith == ANGRY or person.grudge == 0) and one_in(here.rng, CONVERT):
                here.believe(person, BELIEF[village.faith], "believed what the priests said about the planet", visit.id)


# ---- the fever ----

def wants_it_cooler(person):
    """Is this person a Quencher? The rest are Stokers. Someone who isn't sure what you are goes by how kind they are."""
    return person.hears is not None or person.belief == "kind" or person.belief == "unsure" and person.kind


def argue(here, villages, homes):
    village, rng = here.village, here.rng
    quenchers = sum(map(wants_it_cooler, here.adults))
    stokers = len(here.adults) - quenchers
    if not quenchers or not stokers:
        return
    quarrel = here.happen("argued about whether to stop drilling", village.last_drill, quenchers=quenchers, stokers=stokers)
    if quenchers > stokers:
        if one_in(rng, SHUT_CHANCE):
            after = ages.without_engines(village, ages.can_still_make(village, villages, homes, here.year, here.log), here.log)
            ages.become(village, after, "shut down its engines to cool the planet", quarrel.id, here.year, here.log, here.add)
    elif village.faith is not None and stokers >= 2 * quenchers and one_in(rng, BRICKS_CHANCE):
        end(here, f"pulled down its {village.holy} for the bricks", quarrel.id, holy=None)
    elif one_in(rng, FILL_CHANCE):
        ages.change_heat(village, -FILL_COOLS, "had a well filled in at night by the Quenchers", quarrel.id, here.year, here.add)


# ---- one year ----

def live_through(village, villages, homes, act, year, rng, log, add, feel):
    """One village's year. act is what you did here this year, or None."""
    adults = ages.grown(homes[village.name])
    here = Here(village, adults, act, year, rng, log, add)
    if village.faith is not None:
        if not adults:
            ends = [event for event in customs.events_in(log, year) if event.place == village.name and (customs.is_death(event) or "away" in event.details)]
            end(here, f"had nobody left to look after its {village.holy}", ends[-1].id if ends else village.faith_since)
            return
        believed = most_believe(adults)
        if believed == "a rock":
            end(here, f"decided there was no {village.faith.removeprefix('the ')}", why_they_believe(adults, believed))
        elif believed is not None and believed != BELIEF[village.faith]:
            here.happen(f"decided {village.faith} was really {FAITHS[believed]}", why_they_believe(adults, believed), faith=FAITHS[believed], was=village.faith)
        elif village.asked is not None and log[village.asked].year < year:
            look_for_an_answer(here)
        if village.faith is not None and best_building(village) != village.holy and one_in(rng, GROW_CHANCE):
            holy = best_building(village)
            here.happen(f"{BUILT[holy]} {village.faith}", village.age_since, holy=holy)
        if village.faith is not None and village.asked is None and year % ASK_EVERY == 0:
            if sum(person.belief == BELIEF[village.faith] for person in adults) < FEWEST * len(adults) and one_in(rng, FADE_CHANCE):
                end(here, f"forgot to ask {village.faith} for anything", village.faith_since)
            else:
                ask(here)
                if village.holy == TEMPLE:
                    preach(here, villages, homes, feel)
    elif len(adults) >= ENOUGH and (village.lapsed is None or year - log[village.lapsed].year > FORGET_YEARS):
        believed = most_believe(adults)
        if believed in FAITHS and one_in(rng, FOUND_CHANCE):
            start(here, believed)
    if village.age == ages.STEAMPUNK and village.heat >= FEVER and year % ages.DRILL_EVERY == 0:
        argue(here, villages, homes)
