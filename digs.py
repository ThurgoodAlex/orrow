"""Digs: what's still in the ground, who finds it, and what the truth does to them.

People forget what happened, or tell it wrong, but the ground keeps it. After OLD years, anything that left
a mark is buried under the village where it happened:

house    A house you brought down.
raid     The ashes of the first raid by a neighbor.
theft    A store that a neighbor broke into, after they'd been turned away.
battle   The place where two villages fought. It's under both of them.
hunger   The graves of people who starved, often because somebody had food and wouldn't share it.
diary    Someone who began a custom wrote down why. This is for everything else that customs come from, like rain.
sacks    What a village carried home from a raid, if it still keeps Carrying Night (see nights.py). It's under the
         ones who did it.
holy     Whatever people left for you at a shrine, statue or temple, back when they believed something else.

People dig it up from the Iron Age on. In Iron it's by accident, when they dig out the bottom of a wall.
In the Renaissance they do it on purpose. In Steampunk the drills go deeper than anyone else can reach.

You can do it too, or stop them:

Shake             The ground splits open over the newest thing buried in each village of that valley.
Melt the river    It leaves mud over everything buried on both banks. Only drills go that deep.
Raise a mountain  It lands on top of every raid and battle between its two villages. Nobody will ever find those.

What they find is always true, and it works against whatever they think now. If they've been enemies for as long
as anyone knows, they find out who really started it, or who lies next to whom, and the feud gets smaller.
If they've been friends, they find out about the raid that nobody mentions. If they keep a night because of it, half of
them stop, and the others know what it's for now, and try to put it right. Half the people who keep a custom
without knowing why stop when they see where it came from. And people who were sure about you find out what you did.

Anyone old enough to remember it already knew, so it doesn't change their mind. If nobody in the village has it
wrong, there's nothing to find out, so it doesn't count as buried until somebody does.
"""
from dataclasses import dataclass, field

import ages
import customs
import faith
import nights
import planet
import war

OLD = 25          # years until something is buried, because by then hardly anyone talks about it
DIG_CHANCE = {ages.IRON: 15, ages.RENAISSANCE: 6, ages.STEAMPUNK: 8}  # one in this many years, for each village
DIGGERS = 6       # and it needs this many grown-ups

MUD, MOUNTAIN = "mud", "mountain"  # what can be on top of it

HOUSE, RAID, THEFT, BATTLE, HUNGER, DIARY, HOLY, SACKS = "house", "raid", "theft", "battle", "hunger", "diary", "holy", "sacks"
FEUDS = (RAID, THEFT, BATTLE)
FEUDS_FIRST = 3   # they're this many times as likely to come across one of these, or whatever a night is hiding, because so many people had a part in it

SHOCK = 2         # one in this many people who were sure about you changes their mind
FRIGHT = 4        # one in this many who weren't sure decides you're cruel
HOPE = 3          # and one in this many decides you're kind, if you used to answer
DROP = 2          # one in this many gives up a custom once they know where it came from. The rest keep it, and know why

ASHAMED = 12      # how much more a village trusts a neighbor after finding out that it started the feud itself
SORRY = 7         # or that the raiders were starving
ONE_GRAVE = 8     # or that both sides are buried together
BETRAYED = 22     # and how much less, after finding out about a friend's raid
ROBBED = 6        # or about something a friend stole
FURIOUS = 2       # one in this many of those turns into a war, if there's no trust left
KEEP_IT = 2       # one in this many villages keeps its night after finding out what it hides
LAY_DOWN = 2      # one in this many wars ends when they dig up what it was about


def one_in(rng, n):
    return rng.randint(1, n) == 1


@dataclass
class Site:
    """Something in the ground."""
    kind: str
    event: object   # what happened
    places: tuple   # the villages it's under
    last: int       # when people start to forget it. That's when it happened, or when they stopped using it
    causes: set = field(default_factory=set)  # every event that this is the truth about
    under: str | None = None  # MUD or MOUNTAIN, if you've put something on top of it
    found: list = field(default_factory=list)  # the villages that have already found it
    faith: str | None = None  # for HOLY, who it was for
    ended: bool = True        # and whether they've stopped using it


# ---- what's in the ground ----

def everything_in_the_ground(log):
    """Every site in one valley, found by reading its log from the start."""
    order = []
    sites = {}  # the newest site for each key, so that one feud is one site
    where = {}  # each event, and the site it belongs to
    refused = set()
    using = {}  # the site each village is still leaving things at

    def bury(key, kind, event, places, **more):
        site = sites.get(key)
        if site is None or site.found:  # once it's been dug up, whatever comes next starts a new one
            site = sites[key] = Site(kind, event, places, event.year, **more)
            order.append(site)
        site.causes.add(event.id)
        where[event.id] = site
        return site

    for event in log:
        what, details = event.what, event.details
        if what == "fell" and event.who.startswith("house "):
            bury(event.id, HOUSE, event, (event.place,))
        elif what.startswith("raided "):
            bury((RAID, event.who, what[7:]), RAID, event, (what[7:],))
        elif what.startswith("lost trust in ") and log[event.caused_by].what.startswith("stole food from "):
            theft = log[event.caused_by]
            bury((THEFT, details["about"], event.place), THEFT, theft, (event.place,))
        elif what.startswith("fought ") and "field" in details:
            war_id = event.caused_by
            bury((BATTLE, war_id), BATTLE, event, (event.who, log[war_id].details["war"]))
        elif what == "starved":
            site = bury((HUNGER, event.place, event.year), HUNGER, event, (event.place,))
            if log[event.caused_by].what.startswith("refused to feed") and site.event.id not in refused:
                site.event = event  # the one that somebody could have stopped
                refused.add(event.id)
        elif details.get("began") == event.id and details["story"] == "true" and event.caused_by is not None and event.caused_by not in where:
            bury(event.id, DIARY, event, (event.place,)).causes.add(event.caused_by)
        elif what.startswith("died") and event.caused_by in where:
            where[event.caused_by].causes.add(event.id)
        if details.get("night") == nights.CARRYING and details["telling"] == nights.HUSHED:
            bury(event.id, SACKS, event, (event.place,))
        if "faith" in details:
            if event.place in using:
                using.pop(event.place).ended = True
            if details["faith"] is not None:
                using[event.place] = bury(event.id, HOLY, event, (event.place,), faith=details["faith"], ended=False)
        if event.place in using:
            using[event.place].last = event.year
        if "unearthed" in details:
            where[details["unearthed"]].found.append(event.place)
        for hidden in details.get("covered", []):
            where[hidden].under = details["under"]
    return order


def forgotten(site, person, log):
    """The customs this person keeps because of what's in the ground, if they don't know that anymore."""
    kept = []
    for topic, event_id in person.customs.items():
        custom = log[event_id].details
        start = log[custom["began"]]
        if custom["story"] not in ("true", "old") and start.caused_by in site.causes and start.details["story"] == "true":
            kept.append((topic, custom, start))
    return kept


def hidden_night(site, village, log):
    """The night this village keeps because of what's in the ground, if nobody there knows that anymore."""
    for night, event_id in village.nights.items():
        now = log[event_id].details
        if now["telling"] == nights.HALF and (site.event.details.get("shame") == now["shame"] if site.kind == SACKS else night != nights.CARRYING and now["shame"] in site.causes):
            return night
    return None


def too_young(people, then, year):
    """Everyone who can't remember that year."""
    return [person for person in people if person.age - (year - then) < 8]


def was_refused(site, log):
    return log[site.event.caused_by].what.startswith("refused to feed")


def is_a_secret(site, village, villages, homes, year, log):
    """Is there anyone here who has it wrong?"""
    people = [person for person in homes[village.name] if person.status == "alive"]
    if any(forgotten(site, person, log) for person in people):
        return True
    if hidden_night(site, village, log):
        return True
    if site.kind in FEUDS:
        other = nights.neighbor(village, villages, homes, other_side(site, village.name))
        if other is None:
            return False
        return site.kind != BATTLE or other.name in village.wars or village.feelings[other.name].trust < war.ALLY_TRUST
    if site.kind in (DIARY, SACKS):
        return False
    beliefs = {person.belief for person in too_young(people, site.last, year)}
    if site.kind == HOUSE:
        return bool(beliefs & {"kind", "unsure"})
    if site.kind == HUNGER:
        return was_refused(site, log) and "forgetful" in beliefs
    if site.faith == faith.ANGRY or not answers(site, log):
        return "kind" in beliefs
    return bool(beliefs & {"a rock", "unsure", "forgetful"})


def under_village(village, villages, homes, year, log):
    """What's buried under one village and still waiting to be found, with the oldest first."""
    found = [site for site in everything_in_the_ground(log)
             if village.name in site.places and village.name not in site.found and year - site.last >= OLD and site.ended
             and not (site.kind == HOLY and site.faith == village.faith)  # they already know about that one
             and is_a_secret(site, village, villages, homes, year, log)]
    return sorted(found, key=lambda site: (site.last, site.event.id))


def shakes_loose(sites):
    """The one that a shake would open up: the newest, because it's closest to the top."""
    near = [site for site in sites if site.under is None]
    return near[-1] if near else None


def call(site, village):
    """What this village would call it."""
    if site.kind == HOUSE:
        return f"what was left of {site.event.who}"
    if site.kind == RAID:
        return f"the ashes of a raid by {site.event.who}"
    if site.kind == THEFT:
        return "an old store with a broken door"
    if site.kind == BATTLE:
        return f"the place where it fought {other_side(site, village)}"
    if site.kind == HUNGER:
        return "the graves of a hungry year"
    if site.kind == DIARY:
        return f"the diary of {site.event.who}"
    if site.kind == SACKS:
        return "a pile of old sacks from another village"
    return f"old offerings to {site.faith}"


def other_side(site, village):
    """The other village in a raid, a theft or a battle."""
    return {RAID: site.event.who, THEFT: site.event.place}.get(site.kind) or next(name for name in site.places if name != village)


def buried(log, people, villages, year):
    """For the page: what's in the ground in each village, and which of it the next shake would open up."""
    homes = {village.name: [person for person in people if person.village == village.name] for village in villages}
    found = []
    for village in villages:
        sites = under_village(village, villages, homes, year, log)
        for site in sites:
            found.append({"town": village.name, "kind": site.kind, "event": site.event.id, "causes": sorted(site.causes), "year": site.event.year,
                          "name": call(site, village.name), "under": site.under, "next": site is shakes_loose(sites)})
    return found


# ---- finding it ----

@dataclass
class Here:
    """One village's year: everything the rules below need to know."""
    village: object
    villages: list
    homes: dict
    year: int
    rng: object
    log: object
    add: object
    feel: object

    @property
    def people(self):
        return [person for person in self.homes[self.village.name] if person.status == "alive"]

    def too_young(self, site):
        return too_young(self.people, site.last, self.year)

    def rethink(self, person, belief, what, caused_by):
        """Someone changes their mind about you."""
        details = {"belief": belief}
        if belief == "cruel" and person.grudge == 0:
            details["grudge"] = person.grudge = 1
        person.belief = belief
        person.believed_since = self.add(self.year, person.village, person.name, what, caused_by, details).id


def find(here, site, how, opened_by):
    """They see what really happened. how is "dug" or "shake"."""
    name = call(site, here.village.name)
    what = f"found {name} where the ground split open" if how == "shake" else f"dug up {name}"
    truth = here.add(here.year, here.village.name, here.village.name, what, site.event.id, {"unearthed": site.event.id, "site": site.kind, "how": how, "opened_by": opened_by})
    learn_why(here, site, truth)
    come_out(here, site, truth)
    if site.kind not in (DIARY, SACKS):
        {HOUSE: find_house, RAID: find_raid, THEFT: find_theft, BATTLE: find_battle, HUNGER: find_hunger, HOLY: find_holy}[site.kind](here, site, truth)


def learn_why(here, site, truth):
    """Customs that began with this, and whose reason has drifted since."""
    for person in here.people:
        for topic, custom, start in forgotten(site, person, here.log):
            if one_in(here.rng, DROP):
                customs.take(person, here.add(here.year, person.village, person.name, f"saw no reason to {custom['custom']} anymore", truth.id, {"topic": topic, "dropped": custom["custom"]}))
            else:
                details = {key: value for key, value in start.details.items() if key != "occasion_id"}
                customs.take(person, here.add(here.year, person.village, person.name, f"learned the real reason they {custom['custom']}", truth.id, details))


def come_out(here, site, truth):
    """A night that was hiding this. They stop, or they keep it and mean it this time."""
    village = here.village
    night = hidden_night(site, village, here.log)
    if night is None:
        return
    shame, name = (here.log[village.nights[night]].details[key] for key in ("shame", "wronged"))
    if not one_in(here.rng, KEEP_IT):
        nights.tell(village, night, f"stopped keeping {night}", None, shame, name, truth.id, here.year, here.add)
        return
    known = nights.tell(village, night, f"found out what {night} was for, and kept it", nights.KNOWN, shame, name, truth.id, here.year, here.add)
    other = nights.neighbor(village, here.villages, here.homes, name) if name else None
    if other is not None and night == nights.CARRYING:
        here.feel(other, village, f"was told what {village.name} had done, and got its bread back", known.id, trust=ASHAMED)
        make_up(here, other, f"carried the bread back to {other.name}", ASHAMED, known)
    elif other is not None:
        here.feel(other, village, f"heard {village.name} admit that it had lost", known.id, trust=ONE_GRAVE)


def find_house(here, site, truth):
    """The beams are all broken the same way. That was you."""
    for person in here.too_young(site):
        if person.belief == "kind" and one_in(here.rng, SHOCK):
            here.rethink(person, "unsure", "found out that the planet had brought a house down", truth.id)
        elif person.belief == "unsure" and one_in(here.rng, FRIGHT):
            here.rethink(person, "cruel", "found out that the planet had brought a house down", truth.id)


def find_hunger(here, site, truth):
    """Somebody had food the whole time, so it wasn't you who forgot them."""
    if not was_refused(site, here.log):
        return
    for person in here.too_young(site):
        if person.belief == "forgetful" and one_in(here.rng, SHOCK):
            here.rethink(person, "unsure", "found out that there had been food all along", truth.id)


def answers(site, log):
    """How often you really did what they asked for, back then."""
    count = 0
    for event in log:
        if event.id <= site.event.id or event.place != site.event.place:
            continue
        if "faith" in event.details:
            break
        if event.details.get("answered") and not event.details.get("luck"):
            act = log[event.caused_by]
            count += act.who == "the planet" and act.what != "stayed silent"
    return count


def find_holy(here, site, truth):
    """Their great-grandparents asked you for something else, and thought you were somebody else."""
    answered = answers(site, here.log)
    truth.details["answers"] = answered
    for person in here.too_young(site):
        if site.faith == faith.ANGRY:
            if person.belief == "kind" and one_in(here.rng, SHOCK):
                here.rethink(person, "unsure", "found out that people used to be afraid of the planet", truth.id)
        elif answered:
            if person.belief == "a rock" and one_in(here.rng, SHOCK):
                here.rethink(person, "unsure", "found out that the planet used to answer", truth.id)
            elif person.belief in ("unsure", "forgetful") and person.grudge == 0 and one_in(here.rng, HOPE):
                here.rethink(person, "kind", "found out that the planet used to answer", truth.id)
        elif person.belief == "kind" and one_in(here.rng, SHOCK):
            here.rethink(person, "unsure", "found out that asking the planet had never worked", truth.id)


def first_raid(here, other):
    """The raid that began it all, whichever of the two did it."""
    pair = (here.village.name, other.name)
    return next(event for event in here.log if event.what.startswith("raided ") and event.who in pair and event.what[7:] in pair)


def make_up(here, other, what, trust, truth):
    """The feud gets smaller, and if they were at war over it, that might end too."""
    sorry = here.feel(here.village, other, what, truth.id, trust=trust)
    fight = here.village.wars.get(other.name)
    if fight is not None and one_in(here.rng, LAY_DOWN):
        end = here.feel(here.village, other, f"wouldn't fight {other.name} over that", sorry.id, trust=3 + max(0, -here.village.feelings[other.name].trust))
        here.feel(other, here.village, f"made peace with {here.village.name}", end.id, trust=3 + max(0, -other.feelings[here.village.name].trust))
        war.stop(here.villages, fight.since, end.id, here.year, here.add)


def find_raid(here, site, truth):
    village = here.village
    other = nights.neighbor(village, here.villages, here.homes, site.event.who)
    if other is None:
        return
    first = first_raid(here, other)
    if first.who == village.name:
        truth.details["first"] = first.id
        make_up(here, other, f"found out that it had raided {other.name} first", ASHAMED, truth)
    elif other.name in village.wars or village.feelings[other.name].trust < 0:
        make_up(here, other, f"found out that {other.name} had been starving", SORRY, truth)
    else:
        blame = here.feel(village, other, f"never knew that {other.name} had raided it", truth.id, trust=-BETRAYED)
        ready = min(len(ages.grown(here.homes[name])) for name in (village.name, other.name)) >= war.ENOUGH_TO_START and other.name not in village.cut_off
        if ready and village.feelings[other.name].trust < 0 and one_in(here.rng, FURIOUS):
            war.declare(village, other, blame.id, f"They raided us in year {site.event.year}, and never told us", here.year, here.add, here.feel)


def find_theft(here, site, truth):
    """They were turned away first. That part got left out."""
    village = here.village
    other = nights.neighbor(village, here.villages, here.homes, site.event.place)
    if other is None:
        return
    if other.name in village.wars or village.feelings[other.name].trust < war.ALLY_TRUST:
        make_up(here, other, f"found out that it had let {other.name} starve", SORRY, truth)
    else:
        here.feel(village, other, f"never knew that {other.name} had stolen from it", truth.id, trust=-ROBBED)


def find_battle(here, site, truth):
    """The dead of both sides are in one grave, and nobody can tell which are whose."""
    village = here.village
    other = nights.neighbor(village, here.villages, here.homes, other_side(site, village.name))
    if other is not None and (other.name in village.wars or village.feelings[other.name].trust < war.ALLY_TRUST):
        make_up(here, other, f"found its dead in one grave with the dead of {other.name}", ONE_GRAVE, truth)


# ---- what you do to it ----

def bury_deeper(village, sites, under, what, caused_by, year, add):
    if sites:
        add(year, village.name, village.name, what, caused_by, {"covered": [site.event.id for site in sites], "under": under})


def cover(villages, act, year, log, add):
    """A flood or a new mountain hides things. Even something that isn't old enough to be forgotten yet."""
    if act.what == "melted the river":
        for village in villages:
            if village.name != planet.VALLEY_OF[village.name].plains:
                # a battlefield is under two villages, so only the first of them says so
                sites = [site for site in everything_in_the_ground(log) if site.places[0] == village.name and not set(site.places) <= set(site.found) and site.under is None and site.ended and site.event.details.get("field") != "on the plains"]
                bury_deeper(village, sites, MUD, "lost its old ruins under the mud", village.soil, year, add)
    elif act.what == "raised a mountain":
        pair = set(act.details["targets"])
        for village in villages:
            sites = [site for site in everything_in_the_ground(log) if site.kind in (RAID, BATTLE) and site.places[0] == village.name and not set(site.places) <= set(site.found) and site.under != MOUNTAIN and {site.event.who, *site.places} == pair]
            bury_deeper(village, sites, MOUNTAIN, "had a mountain land on its old battlefields", act.id, year, add)


def live_through(village, villages, homes, act, year, rng, log, add, feel):
    """One village's year. act is what you did in this valley this year, or None."""
    here = Here(village, villages, homes, year, rng, log, add, feel)
    if not ages.grown(here.people):
        return  # it stays in the ground
    if act is not None and act.what == "shook the ground":
        site = shakes_loose(under_village(village, villages, homes, year, log))
        if site is not None:
            find(here, site, "shake", act.id)
        return
    if village.age not in DIG_CHANCE or len(ages.grown(here.people)) < DIGGERS or not one_in(rng, DIG_CHANCE[village.age]):
        return
    drills = village.age == ages.STEAMPUNK
    sites = [site for site in under_village(village, villages, homes, year, log) if site.under is None or drills and site.under == MUD]
    if sites:
        likely = [site for site in sites for i in range(FEUDS_FIRST if site.kind in FEUDS or hidden_night(site, village, log) else 1)]
        find(here, rng.choice(likely), "dug", village.last_drill if drills and village.last_drill is not None and village.last_drill > village.age_since else village.age_since)
