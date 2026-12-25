"""Trade between valleys, families who walk away from a famine, and weddings that cross the hills.

Traders go to villages they've heard of and don't mind. They carry something their village is known
for, any metal it has, and food if the last news was that the other village was hungry. They also
carry one custom each way, because people talk, and they can show how things are made where they come from. If two customs clash, somebody is offended.
In later ages there are roads, ships and airships (roads.py), so traders get further and go more often.

When a village is starving, some of its households walk to another valley and stay there. They bring
every custom they have, and what they think of you.

Now and then someone goes to be married to a stranger. If they won't do it the way their hosts do,
the hosts can take it as an insult, and that can start a war (marches.py). Nobody there will know
that you once shook, and a roof came down.
"""
import ages
import customs
import journeys
import marches
import roads
from journeys import one_in

GOODS = {"Low Tansy": "baskets", "Cutter's Rest": "cut stone", "Ninefold": "goat's wool", "Greywater": "salt", "Eelstrand": "smoked eel",
         "High Candle": "candles", "Farrowby": "barley seed", "Hob's Ladder": "rope", "Thornapple": "dried apples"}

TRADERS = {roads.FOOT: 24, roads.ROAD: 18, roads.SHIP: 18, roads.AIRSHIP: 14}  # one in this many years, a village sends traders to each village it knows
TRADE_REACH = 7   # traders won't be on the way for longer than this many years
WALK_REACH = 5    # and families won't be for longer than this
TOO_FEW = 6       # with fewer grown-ups than this, nobody can be spared
SPARE = 6         # someone with this much food can give some to the traders
GIVE = 3          # how much each of them gives
GIVERS = 5        # and how many of them do
GOOD_TRADE = 3    # how much trust a visit from traders is worth
ROBBED = 9        # and how much is lost when they're robbed

LEAVE_HUNGER = 3  # one in this many years, a starving village sees some people leave
FAMILY = 4        # at least this many leave together
MOST_LEAVE = 8
STAY = 3          # and at least this many grown-ups stay behind
TAKEN_IN = 6      # how much trust it's worth to take people in

SUITORS = 120      # one in this many years, for each village they trust, someone goes to be married there
SUIT_TRUST = 4
MATCH = 5         # how much trust a wedding is worth
INSULT = 15       # how much is lost when someone won't marry the way their hosts do


# ---- meeting ----

def first_impressions(here):
    """What they think of a faraway village as soon as they know there is one."""
    for name, found_out in here.village.knows.items():
        if name in here.village.feelings:
            continue
        trust = here.rng.randint(-4, 8)
        opinion = "liked" if trust > 0 else "didn't like" if trust < 0 else "wasn't sure about"
        here.think(name, f"{opinion} what it heard of {name}", found_out, trust=trust, met=found_out)
        here.village.feelings[name].met = found_out


# ---- traders setting out ----

def metal_from(village):
    """What metal a village has to trade: bronze if it makes any, or else the ore in its ground."""
    return "bronze" if village.age == ages.BRONZE else ages.ORE.get(village.name)


def pack(here, hungry):
    """What the traders take with them. Food comes out of real stores."""
    metal = metal_from(here.village)
    load = {"goods": GOODS[here.name], **ages.carries(here.village)}
    if metal is not None:
        load["metal"] = metal
    givers = sorted((person for person in here.people() if person.food >= SPARE), key=lambda person: -person.food)[:GIVERS] if hungry else []
    if givers:
        load["load"] = GIVE * len(givers)
    # one of the traders has a custom
    keepers = [(person, topic) for person in here.grown() for topic in person.customs if topic != customs.SINGING]
    if keepers:
        person, topic = here.rng.choice(keepers)
        load["carries"] = person.customs[topic]
    return load, givers


def goods_in(load):
    things = [load["goods"]] + ([load["metal"]] if "metal" in load else []) + (["food"] if "load" in load else [])
    return " and ".join([", ".join(things[:-1])] + things[-1:]) if len(things) > 1 else things[0]


def take_from_stores(here, givers, caused_by):
    for person in givers:
        person.food -= GIVE
        here.add(here.year, here.name, person.name, "gave food to the traders", caused_by, {"food": -GIVE})


def send_traders(here, to, caused_by, hungry=False):
    load, givers = pack(here, hungry)
    event = here.note(f"sent traders to {to} with {goods_in(load)}", caused_by, **load)
    take_from_stores(here, givers, event.id)
    journeys.set_out(here, "traders", event, to)


def can_spare_anyone(here):
    return len(here.grown()) >= TOO_FEW and not here.village.wars


def years_to(here, name):
    return roads.years_between(here.world.ways, here.name, name, here.year)


def is_friendly(here, name, reach, trust=0):
    """Would they send someone there? They go by the last they heard, and it may be out of date."""
    return (name in here.village.feelings and here.trust(name) >= trust and name not in here.village.foes
            and here.village.believes.get(name) != "war" and years_to(here, name) <= reach)


# ---- traders arriving ----

def traders_come(here, event):
    """Traders got here, or came back. event is what was packed for them, in another valley."""
    sender, load = event.place, event.details
    back = "home_from" in load
    if not here.people():
        journeys.arrival(here, event, f"had traders come from {sender}, and nobody was there", unread=True)
        return
    if load.get("robbed"):
        came = journeys.arrival(here, event, f"saw its traders come back from {sender} with nothing")
        lost = here.think(sender, f"was angry that {sender} robbed its traders", came.id, trust=-ROBBED)
        marches.take_offense(here, sender, lost.id, f"They robbed our traders in year {event.year}")
        return
    what = f"saw its traders come home from {sender} with {goods_in(load)}" if back else f"had traders come from {sender} with {goods_in(load)}"
    usable = ages.can_use(here.village, load.get("metal"))
    came = journeys.arrival(here, event, what, **({"supply": load["metal"]} if usable else {}))
    here.world.visits.setdefault(here.name, []).append(came)
    if usable:
        here.village.supply = came.id
    if not back and sender in here.village.foes:
        # someone from over there is standing right in front of them
        robbed = here.note(f"robbed the traders from {sender}", here.village.foes[sender], goods=load["goods"], home_from=here.name, robbed=True)
        journeys.set_out(here, "traders", robbed, sender, by=load.get("by", roads.FOOT))
        return
    if "load" in load:
        journeys.share_out(here, load["load"], came, "got food from the traders")
    here.think(sender, f"was glad of the traders from {sender}" if not back else f"heard good things about {sender}", came.id, trust=GOOD_TRADE)
    offense = swap_customs(here, event, came) if "carries" in load else None
    if not back:
        gift, givers = pack(here, False)
        home = here.note(f"sent the traders home to {sender} with {goods_in(gift)}", came.id, home_from=here.name, **gift)
        journeys.set_out(here, "traders", home, sender, by=load.get("by", roads.FOOT))  # they go home the way they came
    if offense is not None:
        marches.take_offense(here, sender, offense.id, f"They mocked how we do things, in year {here.year}")


def swap_customs(here, event, came):
    """Someone here picks up the trader's custom, or minds it. Returns the event where they were offended, or None."""
    custom = here.log[event.details["carries"]]
    topic, sender = custom.details["topic"], event.place
    mine = [here.log[person.customs[topic]] for person in here.grown() if topic in person.customs]
    if len(mine) >= max(1, len(here.grown()) / 3):
        own = here.rng.choice(mine)
        does = customs.DOES[custom.details["occasion"]]
        if own.details["way"] == custom.details["way"]:
            here.think(sender, f"liked how {sender} {does}", came.id, trust=2, compared_with=own.id)
            return None
        # the less they know about where their custom came from, the more they mind
        loss = 3 * (1 + customs.STORIES.index(own.details["story"]))
        return here.think(sender, f"was offended by how {sender} {does}", came.id, trust=-loss, compared_with=own.id)
    learners = [person for person in here.grown() if topic not in person.customs]
    if learners:
        details = {key: value for key, value in custom.details.items() if key not in ("occasion_id", "teacher")}
        details.update(teacher=f"a trader who'd been to {sender}" if "home_from" in event.details else f"a trader from {sender}", carried_by=came.id)
        person = here.rng.choice(learners)
        customs.take(person, here.add(here.year, here.name, person.name, f"learned to {details['custom']} from {details['teacher']}", custom.id, details))
    return None


# ---- families ----

def who_leaves(here):
    """Whole households, the hungriest first. Nobody who's sick can walk that far."""
    homes = {}
    for person in here.people():
        homes.setdefault(person.house, []).append(person)
    leavers = []
    for home in sorted(homes.values(), key=lambda home: sum(person.food for person in home) / len(home)):
        if any(person.sick is not None for person in home) or not any(person.age >= 16 for person in home):
            continue
        staying = len(here.grown()) - sum(person.age >= 16 for person in leavers + home)
        if len(leavers) + len(home) <= MOST_LEAVE and staying >= STAY:
            leavers += home
        if len(leavers) >= FAMILY:
            break
    return leavers


def flee(here):
    """A village that's running out of food loses the people who'd rather walk than wait."""
    if here.village.begging is None or not one_in(here.rng, LEAVE_HUNGER):
        return
    places = [name for name in here.village.knows if is_friendly(here, name, WALK_REACH)]
    leavers = who_leaves(here) if places else []
    if not leavers:
        return
    to = min(places, key=lambda name: (years_to(here, name), -here.trust(name)))
    event = here.note(f"saw {len(leavers)} of its people leave for {to}", here.village.begging, leaving=len(leavers), **ages.carries(here.village))
    journeys.set_out(here, "family", event, to, travelers=leavers)


def family_comes(here, event):
    people = here.world.travelers.pop(event.id)
    sender, count = event.place, len(people)
    who = f"{count} people" if count > 1 else "one person"
    if not here.people():
        # they walked all that way, and the lamps were out. So they lit them
        came = journeys.arrival(here, event, f"had {who} come from {sender}, and nobody was there", unread=True)
        start = here.resettle(sender, came.id)
        journeys.move_in(here, people, start, here.year - event.year)
        return
    came = journeys.arrival(here, event, f"took in {who} from {sender}", took_in=count)
    journeys.move_in(here, people, came, here.year - event.year)
    if sender in here.village.knows:
        journeys.tell(here, sender, came)


# ---- a wedding over the hills ----

def send_suitor(here, to):
    names = [person.name for person in here.people()]
    single = [person for person in here.people() if 18 <= person.age <= 35 and person.married_to not in names and person.sick is None]
    if not single:
        return
    person = here.rng.choice(single)
    event = here.note(f"sent {person.name} to be married in {to}", here.village.knows[to], suitor=person.name, **ages.carries(here.village))
    journeys.set_out(here, "family", event, to, travelers=[person])


def suitor_comes(here, event):
    """They came to be married. The hosts have already decided how."""
    if not here.people():
        family_comes(here, event)
        return
    sender = event.place
    came = journeys.arrival(here, event, f"welcomed {event.details['suitor']} from {sender}", took_in=1)
    suitor = journeys.move_in(here, here.world.travelers.pop(event.id), came, here.year - event.year)[0]
    names = [person.name for person in here.people()]
    matches = [person for person in here.people() if person is not suitor and person.age >= 18 and abs(person.age - suitor.age) <= 15 and person.married_to not in names]
    if not matches:
        return
    partner = here.rng.choice(matches)
    for part, choices in customs.OCCASIONS["marry"].items():
        if f"marry {part}" not in suitor.customs:
            continue
        own = here.log[suitor.customs[f"marry {part}"]]
        theirs = [here.log[person.customs[f"marry {part}"]].details["way"] for person in here.grown() if person is not suitor and f"marry {part}" in person.customs]
        planned = theirs[0] if theirs else here.rng.choice(choices)
        if planned != own.details["way"]:
            refusal = here.add(here.year, here.name, suitor.name, f"wouldn't marry {partner.name} {planned}", own.id, {})
            insult = here.think(sender, f"took it as an insult from {sender}", refusal.id, trust=-INSULT)
            marches.take_offense(here, sender, insult.id, f"{suitor.name} wouldn't marry {partner.name} {planned}, in year {here.year}")
            return
    wedding = customs.hold("marry", [suitor, partner], f"married {partner.name}", came.id, here.year, here.name, here.rng, here.log, here.add)
    wedding.details["to"] = partner.name
    suitor.married_to = partner.name
    partner.married_to = suitor.name
    joined = here.think(sender, f"celebrated a wedding with {sender}", wedding.id, trust=MATCH)
    if sender in here.village.knows:
        journeys.tell(here, sender, joined)


# ---- one year ----

def arrive(here, event):
    """Traders, a family or someone to marry got here."""
    if "goods" in event.details:
        traders_come(here, event)
    elif "suitor" in event.details:
        suitor_comes(here, event)
    else:
        family_comes(here, event)


def hear(here, got, event):
    """A letter came that's about trade, hunger or a wedding. event is years old."""
    sender = event.place
    if event.details.get("begging") and can_spare_anyone(here) and is_friendly(here, sender, TRADE_REACH) and one_in(here.rng, 2):
        send_traders(here, sender, got.id, hungry=True)
    elif "took_in" in event.details and event.what.endswith(f" from {here.name}"):
        here.think(sender, f"was grateful to {sender}", got.id, trust=TAKEN_IN)
    elif event.what == f"celebrated a wedding with {here.name}":
        here.think(sender, f"felt closer to {sender}", got.id, trust=MATCH)


def decide(here):
    """Who sets out this year."""
    flee(here)
    for name in list(here.village.knows):
        if can_spare_anyone(here) and is_friendly(here, name, TRADE_REACH) and one_in(here.rng, TRADERS[roads.fastest(here.world.ways, here.name, name, here.year)]):
            send_traders(here, name, here.village.knows[name])
        if can_spare_anyone(here) and is_friendly(here, name, WALK_REACH, SUIT_TRUST) and one_in(here.rng, SUITORS):
            send_suitor(here, name)


def cry_for_help(here):
    """The year a village starts to beg you for food, it writes to everyone it knows too."""
    if here.village.begging is not None and here.log[here.village.begging].year == here.year:
        journeys.tell_everyone(here, here.log[here.village.begging])
