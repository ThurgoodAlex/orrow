"""Ages: what a village makes its tools out of, and what it takes from you to do it.

An age is a label for what one village knows and uses. Each village has its own, and nobody
has to climb them in order. They can skip one, stay in one for good, or lose it again.

Stone    Everyone arrives here. You barely feel them.
Bronze   Copper is in the mountain by Cutter's Rest and tin is in the riverbank by Low Tansy, so
         neither can make bronze without a friend on the other side. Ninefold has no metal of its own,
         and has to be sent some. They dig every twenty years, and it takes some of your strength.
         Two faraway valleys have both metals too. High Candle and Thornapple are alone and have neither,
         so they only get bronze if traders bring it over the hills (trade.py). It lasts for SUPPLY_LASTS years.
Iron     Iron is everywhere, but melting it burns whole forests, so they only bother when they have
         someone to fear. When the trees run out, the forges go cold.

Better tools bring better harvests. A village with no trees left loses its soil, and does worse than before.
"""
import customs

STONE, BRONZE, IRON = "Stone", "Bronze", "Iron"

COPPER, TIN = "copper", "tin"
ORE = {"Cutter's Rest": COPPER, "Low Tansy": TIN, "Eelstrand": COPPER, "Greywater": TIN, "Hob's Ladder": COPPER, "Farrowby": TIN}  # what's in the ground beside each village
DIGS = {COPPER: "dug copper out of the mountain", TIN: "dug tin out of the riverbank"}

SMITHS = 8          # a village needs this many grown-ups before anyone has time to work metal
FEWEST_SMITHS = 3   # with fewer than this, nobody is left who knows how
FRIENDS = 10        # both villages need this much trust to start trading metal, and 0 to go on
OLD_NEIGHBORS = 10  # and must have known each other this many years
BRONZE_CHANCE = 60  # one in this many years, once they could
IRON_CHANCE = {BRONZE: 8, STONE: 40}  # it's harder to skip an age
FAR_CHANCE = 5      # with metal from another valley, one in this many years they learn to use it
SUPPLY_LASTS = 25   # how long a load of metal from another valley lasts
TRADE_ENDS = 6      # with nobody sending metal, one in this many years is the last of the bronze

DIG_EVERY = 20
DIG_TAKES = 1       # how much of your strength each dig takes

MOST_WOODS = 10
ENOUGH_WOODS = 6    # nobody starts a forge with fewer trees than this
BARE = 3            # with this few trees or fewer, the soil washes away
CUT_EVERY = 3
GROW_EVERY = 4

RIVAL_FEAR = 3      # this much fear of another village, or
RIVAL_TRUST = -5    # this little trust in it, is a reason to want iron
IRON_FEAR = 2       # how much a village's iron frightens its neighbors
WALL_FEAR = 2       # how much it frightens raiders to be turned back at its walls

HARVEST = {STONE: 0, BRONZE: 1, IRON: 2}  # how much better a bad harvest can be
BARE_HARVEST = -2
ARMS = {STONE: 1, BRONZE: 1.25, IRON: 1.6}  # how much each fighter counts for in a battle
SIEGE_FOOD = 2      # how much food a siege takes from each person

NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"]


def one_in(rng, n):
    return rng.randint(1, n) == 1


def grown(people):
    return [person for person in people if person.status == "alive" and person.age >= 16]


def better_harvest(village):
    """How much more, or less, the best bad harvest brings."""
    return HARVEST[village.age] + (BARE_HARVEST if village.woods <= BARE else 0)


# ---- who has metal, and who wants it ----

def can_trade(village, other, homes, trust):
    """Do these two get on well enough to send each other metal, and can they reach each other?"""
    return (bool(homes[other.name]) and other.name in village.feelings and village.name in other.feelings
            and other.name not in village.cut_off and other.name not in village.wars
            and min(village.feelings[other.name].trust, other.feelings[village.name].trust) >= trust)


def can_use(village, metal):
    """Is this metal from another valley any use to them? Bronze always is, and ore is if it's the kind they're missing."""
    return metal == "bronze" or metal is not None and village.name in ORE and metal != ORE[village.name]


def has_supply(village, year, log):
    """Do they still have metal that traders brought from another valley?"""
    return village.supply is not None and year - log[village.supply].year <= SUPPLY_LASTS


def suppliers(village, villages):
    """The villages that have what this one is missing, whether they're friends or not."""
    others = [other for other in villages if other is not village and other.name in ORE]
    if village.name in ORE:
        return [other for other in others if ORE[other.name] != ORE[village.name]]
    return [other for other in others if other.age != STONE]


def missing(village):
    return {COPPER: TIN, TIN: COPPER}.get(ORE.get(village.name), "bronze")


def why_friends(village, friend, log):
    """The last thing that made them trust each other more, apart from quiet years."""
    for event in reversed(log):
        if event.place == village.name and event.details.get("about") == friend.name and event.details.get("trust", 0) > 0 and not event.what.startswith("had a quiet year"):
            return event.id
    return village.feelings[friend.name].met


def why_no_trade(village, homes, others, log):
    """What ended the trade: a mountain, a flood, a war, an empty village, or lost trust. Or the last load just ran out."""
    if village.supply is not None and village.supply > village.age_since or not others:
        return village.supply if village.supply is not None else village.age_since
    for other in others:
        if other.name in village.cut_off:
            return village.cut_off[other.name]
        if other.name in village.wars:
            return village.wars[other.name].since
    for event in reversed(log):
        for other in others:
            if not homes[other.name]:
                if event.place == other.name and customs.is_death(event):
                    return event.id
                if event.what.startswith("moved to ") and event.place != other.name:
                    return event.id
            pair = (event.place, event.details.get("about"))
            if event.details.get("trust", 0) < 0 and pair in [(village.name, other.name), (other.name, village.name)]:
                return event.id
    return village.age_since


def rival(village, villages, homes, log):
    """The event that gave them someone to fear, or None."""
    for other in villages:
        if other.name not in village.feelings or not homes[other.name]:
            continue
        if other.name in village.wars:
            return village.wars[other.name].since
        feeling = village.feelings[other.name]
        if feeling.fear < RIVAL_FEAR and feeling.trust > RIVAL_TRUST:
            continue
        for event in reversed(log):
            if event.place == village.name and event.details.get("about") == other.name and (event.details.get("fear", 0) > 0 or event.details.get("trust", 0) < 0):
                return event.id
    if village.foes:
        return next(iter(village.foes.values()))  # someone they can't even see
    return None


# ---- one year ----

def name_the_past(village, year, log):
    """What they call the twenty years that just ended, from what really happened in them."""
    past = []
    for event in reversed(log):
        if event.year <= year - 20:
            break
        past.append(event)
    here = [event for event in past if event.place == village.name]
    if any(event.what.startswith("lost ") and "fallen" in event.details for event in here):
        return "the War Years"
    if any(event.what == f"raided {village.name}" for event in past):
        return "the Years of Torches"
    if any(event.what == "fell" for event in here):
        return "the Years of Broken Roofs"
    if sum(event.what == "starved" for event in here) >= 3:
        return "the Hungry Years"
    good = sum(event.who == "the weather" and event.what == "was good" for event in here)
    if 5 <= good < len(NUMBERS):
        return f"the {NUMBERS[good]} Good Harvests"
    return "the Quiet Years"


def become(village, age, what, caused_by, year, log, add):
    if age != STONE and any(event.place == village.name and event.what == what for event in log):
        what += " again"
    before = name_the_past(village, year, log)
    village.age = age
    village.age_since = add(year, village.name, village.name, what, caused_by, {"age": age, "before": before}).id


def change_woods(village, by, what, caused_by, year, add):
    village.woods += by
    return add(year, village.name, village.name, what, caused_by, {"woods": village.woods})


def last_cut(village, log):
    return next(event.id for event in reversed(log) if event.place == village.name and event.what == "cut down its trees for charcoal")


def live_through(village, villages, homes, act, year, rng, log, add, feel):
    """One village's year. act is what you did this year, or None."""
    adults = grown(homes[village.name])
    friends = [other for other in suppliers(village, villages) if can_trade(village, other, homes, 0)]

    if village.age != IRON and village.woods < MOST_WOODS:
        if act is not None and act.what == "sent rain":
            change_woods(village, 1, "saw young trees come up in the rain", act.id, year, add)
        elif year % GROW_EVERY == 0:
            change_woods(village, 1, "saw some of its trees grow back", last_cut(village, log), year, add)

    if village.age != STONE and len(adults) < FEWEST_SMITHS:
        ends = [event for event in customs.events_in(log, year) if event.place == village.name and customs.is_death(event)]
        become(village, STONE, "had nobody left who could work metal", ends[-1].id if ends else village.age_since, year, log, add)
        return

    # iron
    if village.age == IRON:
        after = BRONZE if friends or has_supply(village, year, log) else STONE
        if village.habit == "keep small stores":
            become(village, after, "put out its forges to spare the trees", village.habit_since, year, log, add)
        elif village.woods == 0:
            become(village, after, "ran out of trees, and its forges went cold", last_cut(village, log), year, log, add)
        elif year % CUT_EVERY == 0:
            change_woods(village, -1, "cut down its trees for charcoal", village.age_since, year, add)
        return
    if len(adults) >= SMITHS and village.woods >= ENOUGH_WOODS and village.habit != "keep small stores":
        reason = rival(village, villages, homes, log)
        if reason is not None and one_in(rng, IRON_CHANCE[village.age]):
            become(village, IRON, "learned to make iron", reason, year, log, add)
            for other in villages:
                if village.name in other.feelings and homes[other.name] and other.feelings[village.name].trust < FRIENDS:
                    feel(other, village, f"was afraid of the iron in {village.name}", village.age_since, fear=IRON_FEAR)
            return

    # bronze
    if village.age == BRONZE:
        if not friends and not has_supply(village, year, log) and one_in(rng, TRADE_ENDS):
            others = suppliers(village, villages) or [other for other in villages if other.name in ORE and other is not village]
            become(village, STONE, f"ran out of {missing(village)}", why_no_trade(village, homes, others, log), year, log, add)
        elif village.name in ORE and year % DIG_EVERY == 0:
            add(year, village.name, village.name, DIGS[ORE[village.name]], village.age_since, {"takes": DIG_TAKES})
        return
    friends = [other for other in friends if can_trade(village, other, homes, FRIENDS) and log[village.feelings[other.name].met].year <= year - OLD_NEIGHBORS]
    if friends and len(adults) >= SMITHS and one_in(rng, BRONZE_CHANCE):
        become(village, BRONZE, "learned to make bronze" if village.name in ORE else "was given bronze", why_friends(village, friends[0], log), year, log, add)
    elif not friends and has_supply(village, year, log) and len(adults) >= SMITHS and one_in(rng, FAR_CHANCE):
        become(village, BRONZE, "learned to make bronze" if village.name in ORE else "was given bronze", village.supply, year, log, add)


# ---- fighting ----

def held_by_walls(attacker, defender):
    """Only iron gets through the walls of a village that has iron."""
    return defender.age == IRON and attacker.age != IRON


def besiege(winner, loser, there, fight, year, add):
    """After an iron village wins a battle, it camps around the losers until their food runs low."""
    siege = add(year, winner.name, winner.name, f"besieged {loser.name}", fight.id, {})
    for person in there:
        if person.status == "alive":
            person.food -= SIEGE_FOOD
            person.last_robbed = add(year, loser.name, person.name, "lost food in the siege", siege.id, {"food": -SIEGE_FOOD}).id
