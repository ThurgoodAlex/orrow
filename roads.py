"""Roads, ships and airships: how trade makes the planet smaller.

A path over the hills takes a year for each valley. Each age finds a faster way to go, and everything uses it:
letters, traders, families and people who look for other villages. SPEED says how many valleys each of them
crosses in a year. Only armies don't use them yet (marches.py).

Road      From the Bronze Age on. When traders from a valley have come by a few times, a village builds a road
          there. That takes as long as walking there. A road belongs to both ends, so everyone in
          both valleys can use it. If there's water in the way, boats wait where the road stops.
          Shake a valley, and every road that comes into it breaks. Until somebody there mends it, everyone
          walks again, and nobody at the other end knows why the news has slowed down.
Ships     From the Renaissance on. They only go where the way is mostly sea (planet.SEA). They're also how
          people find villages that are too far away to walk to.
Airships  Steampunk villages open routes, one at a time, to places they like. If the engines stop, so do the routes.

Ships and airships belong to the village that has them. If the other village has none, its letters still walk.

News, traders and families give up after a number of years on the way, not a number of valleys. So with
faster ways, news gets further before it fades, and less of it is lost. Traders also go more often.

A village where traders keep coming becomes a market town. There's only one in each valley. When enough of its people
run low on food, they can buy some at the market. If the traders stop coming, that's the end of the market.
"""
from dataclasses import dataclass, field

import ages
import journeys
import planet
from journeys import one_in

FOOT, ROAD, SHIP, AIRSHIP = "foot", "road", "ship", "airship"
SPEED = {FOOT: 1, ROAD: 2, SHIP: 3, AIRSHIP: 4}  # how many valleys each of them crosses in a year

ROAD_REACH = 5     # nobody builds a road to somewhere further than this many valleys
ROAD_VISITS = 2    # traders have to have come from there this many times
REMEMBERED = 40    # in the last this many years
ROAD_CHANCE = 6    # then it's one in this many years
MEND_CHANCE = 6    # and the same for mending one that you broke
ROAD_TRUST = 2     # how much trust it's worth when a road gets to them
SHIP_CHANCE = 10   # one in this many years, a Renaissance village by the sea starts to build ships
ROUTE_CHANCE = 3   # and a Steampunk one opens another airship route

MARKET_VISITS = 8  # this many visits from traders
MARKET_YEARS = 25  # in this many years make a market town
MARKET_GROWN = 10  # if it has this many grown-ups
MARKET_ENDS = 25   # how long a market lasts without any traders
MARKET_EVERY = 5   # how often there's food to sell
MARKET_FOOD = 12   # and how much
LOW = 2            # anyone with less food than this needs some,
ENOUGH_LOW = 4     # and there have to be this many of them


@dataclass
class Way:
    """Something faster than walking. It works from the year after it opened until the end of the year it closed."""
    kind: str    # ROAD, SHIP or AIRSHIP
    event: int   # the event where they began it
    origin: str  # the village that made it
    to: str | None  # the village it goes to. Ships go anywhere over the sea, so they have None
    began: int
    opened: int | None = None  # a road isn't open until it gets there
    closed: int | None = None
    breaks: list = field(default_factory=list)  # for a road: [the valley where it broke, the year, the year it was mended or None]

    def joins(self, one, other):
        """Can this take someone from one village to the other?"""
        here, there = planet.VALLEY_OF[one], planet.VALLEY_OF[other]
        if self.kind == ROAD:
            return {here, there} == {planet.VALLEY_OF[self.origin], planet.VALLEY_OF[self.to]}
        if self.origin != one:
            return False
        return planet.by_sea(one, other) if self.kind == SHIP else self.to == other

    def works(self, year):
        """What happens in a year only counts from the next one on, so it doesn't matter which valley goes first."""
        return (self.opened is not None and self.opened < year and (self.closed is None or year <= self.closed)
                and not any(broke < year and (mended is None or year <= mended) for _, broke, mended in self.breaks))


def years_by(kind, one, other):
    """How many years it takes to get there like this. Even an airship needs one."""
    return -(-planet.distance(one, other) // SPEED[kind])


def fastest(ways, one, other, year):
    """The best way to get from one village to another: FOOT, ROAD, SHIP or AIRSHIP."""
    return max((way.kind for way in ways if way.joins(one, other) and way.works(year)), key=SPEED.get, default=FOOT)


def years_between(ways, one, other, year):
    return years_by(fastest(ways, one, other, year), one, other)


# ---- roads ----

def joining(ways, valley):
    """Every road that comes into a valley."""
    return [way for way in ways if way.kind == ROAD and way.opened is not None and valley in (planet.VALLEY_OF[way.origin], planet.VALLEY_OF[way.to])]


def other_end(way, valley):
    ends = planet.VALLEY_OF[way.origin], planet.VALLEY_OF[way.to]
    return ends[1] if ends[0] is valley else ends[0]


def break_apart(valley, ways, homes, act, year, add):
    """You shook this valley, so its roads are gone. homes has everyone who lives in each village."""
    place = next((name for name in homes if homes[name]), valley.first_villages[0])
    for way in joining(ways, valley):
        if any(where is valley and mended is None for where, _, mended in way.breaks):
            continue
        there = other_end(way, valley).name
        add(year, place, f"the road to {there}", "broke when the ground shook", act.id, {"road_broke": there})
        way.breaks.append([valley, year, None])


def mend(here, rng):
    valley = planet.VALLEY_OF[here.name]
    for way in joining(here.world.ways, valley):
        for broken in way.breaks:
            if broken[0] is valley and broken[2] is None and broken[1] < here.year and one_in(rng, MEND_CHANCE):
                there = other_end(way, valley).name
                fell = next(event for event in reversed(here.log) if event.details.get("road_broke") == there)
                here.note(f"mended the road to {there}", fell.id, road_mended=there)
                broken[2] = here.year


def visits(here, years):
    """The times traders came here, or came home, in the last few years."""
    return [event for event in here.world.visits.get(here.name, []) if event.year > here.year - years]


def build(here, rng):
    """Traders have come from there often enough that it's worth a road."""
    mine = planet.VALLEY_OF[here.name]
    came = {}  # each valley, and the traders who came from there
    for event in visits(here, REMEMBERED):
        came.setdefault(planet.VALLEY_OF[event.details["sender"]].number, []).append(event)
    for number, traders in came.items():
        there, to = planet.VALLEYS[number], traders[-1].details["sender"]
        # they'd see a road that got here, and one their neighbors are building, but not one that's still on its way to them
        known = any(way.kind == ROAD and (planet.VALLEY_OF[way.origin] is mine and planet.VALLEY_OF[way.to] is there
                                         or way.opened is not None and {planet.VALLEY_OF[way.origin], planet.VALLEY_OF[way.to]} == {mine, there}) for way in here.world.ways)
        if known or len(traders) < ROAD_VISITS or planet.distance(here.name, to) > ROAD_REACH or not is_welcome(here, to) or not one_in(rng, ROAD_CHANCE):
            continue
        event = here.note(f"began a road to {to}", traders[-1].id, road_to=to)
        here.world.ways.append(Way(ROAD, event.id, here.name, to, here.year))
        journeys.set_out(here, "builders", event, to, by=FOOT)
        return


def road_comes(here, event):
    """The people building a road have got here, and the road is behind them."""
    sender, way = event.place, next(way for way in here.world.ways if way.event == event.id)
    there = planet.VALLEY_OF[sender]
    if any(there is other_end(road, planet.VALLEY_OF[here.name]) for road in joining(here.world.ways, planet.VALLEY_OF[here.name])):
        # both valleys had the same idea, and neither could know
        here.world.ways.remove(way)
        journeys.arrival(here, event, f"saw road builders come from {sender}, and there was a road already", unread=not here.people())
        return
    way.opened = here.year
    if not here.people():
        journeys.arrival(here, event, f"had a road come from {sender}, and nobody was there", road_from=there.name, unread=True)
        return
    came = journeys.arrival(here, event, f"saw a road come over the hills from {sender}", road_from=there.name)
    here.think(sender, f"was glad of the road from {sender}", came.id, trust=ROAD_TRUST)


# ---- ships and airships ----

def is_welcome(here, name):
    """Do they like the other village, as far as they know, and are the two of them at peace?"""
    return here.trust(name) >= 0 and name in here.village.feelings and name not in here.village.foes and here.village.believes.get(name) != "war"


def launch(here, rng):
    if here.village.age not in (ages.RENAISSANCE, ages.STEAMPUNK) or not planet.has_sea(here.name):
        return
    if any(way.kind == SHIP and way.origin == here.name for way in here.world.ways) or not one_in(rng, SHIP_CHANCE):
        return
    event = here.note("built ships that can cross the sea", here.village.age_since, ships=True)
    here.world.ways.append(Way(SHIP, event.id, here.name, None, here.year, here.year))


def flying(here):
    return [way for way in here.world.ways if way.kind == AIRSHIP and way.origin == here.name and way.closed is None]


def fly(here, rng):
    if here.village.age != ages.STEAMPUNK or not one_in(rng, ROUTE_CHANCE):
        return
    already = [way.to for way in flying(here)]
    places = [name for name in here.village.knows if name not in already and is_welcome(here, name)]
    if places:
        to = rng.choice(places)
        event = here.note(f"opened an airship route to {to}", here.village.age_since, route=to)
        here.world.ways.append(Way(AIRSHIP, event.id, here.name, to, here.year, here.year))


def land(here):
    """The engines have stopped, or there's nobody left to run them."""
    routes = flying(here)
    if routes and here.village.age != ages.STEAMPUNK:
        for way in routes:
            way.closed = here.year
        here.note("couldn't fly its airships anymore", here.village.age_since, grounded=True)


# ---- market towns ----

def trade_at_market(here, villages):
    village, came = here.village, visits(here, MARKET_YEARS)
    if village.market is None:
        if village.age != ages.STONE and len(came) >= MARKET_VISITS and len(here.grown()) >= MARKET_GROWN and not village.wars and not any(other.market is not None for other in villages):
            village.market = here.note("became a market town", came[-1].id, market=True).id
        return
    if not visits(here, MARKET_ENDS) or not here.people():
        last = here.world.visits[here.name][-1]
        here.note("closed its market, because nobody came to it anymore" if here.people() else "had nobody left to keep its market", last.id, market=False)
        village.market = None
        return
    if here.year % MARKET_EVERY == 0 and sum(person.food < LOW for person in here.people()) >= ENOUGH_LOW:
        sold = here.note("sold the traders' food at its market", village.market, market_food=MARKET_FOOD)
        journeys.share_out(here, MARKET_FOOD, sold, "got food at the market")


# ---- one year ----

def live_through(here, villages, rng):
    """What one village builds, mends and loses this year. villages are the ones in its valley, which it can see."""
    land(here)
    trade_at_market(here, villages)
    if here.village.age == ages.STONE or len(here.grown()) < ages.SMITHS or here.village.wars:
        return
    mend(here, rng)
    build(here, rng)
    launch(here, rng)
    fly(here, rng)
