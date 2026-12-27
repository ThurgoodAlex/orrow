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
         someone to fear, or someone to show them how. When the trees run out, the forges go cold.

Renaissance   A long peace and curious people. If nobody has fought for LONG_PEACE years, and enough of
         them wonder what you are, a village with metal might start to study you. They stop cutting your
         trees. Every ten years they measure how far around you are, and they're a little less wrong each time.
         If they become afraid of someone, they dig sulfur and make gunpowder, which no wall can stop.
         Shake, and the sulfur mine falls in. It takes them a generation to dig another one.
Steampunk     Once they've measured you right, they know where your heat is, and they drill for it. A village
         that has just burned its last tree might do it too, without studying you first, and so might one that
         studies you and has met people who do it. You run a fever:
         the hotter the ground gets, the more good years turn dry for everyone in that valley. Rain cools
         it, and so does a flood. If nothing does, the boilers burst. Shaking can break the engines too.
         A village that has studied you goes back to doing that, and drills again when the ground has cooled.
         People argue about whether to stop, and sometimes the ones who want to stop win (faith.py).
         Their armies go by airship. Nobody can ever catch up with one.

Iron, studying you and drilling for your heat all spread from place to place. People learn from a friend in the
same valley, from traders, and from families who walk over the hills to live with them. A letter can say that
somebody studies you or drills, but nobody learns to melt iron from a letter. So an idea gets to the nearest villages
first, and it might never get to a village that nobody visits. If they don't try it in IDEA_LASTS years, they
forget it. Working something out alone takes much longer.

What each age does to war, besides better weapons and walls, is in arms.py: horses, forts and airships.

Better tools bring better harvests. A village with no trees left loses its soil, and does worse than before.
"""
import customs

STONE, BRONZE, IRON, RENAISSANCE, STEAMPUNK = "Stone", "Bronze", "Iron", "Renaissance", "Steampunk"
GUNPOWDER = "Gunpowder"  # not an age, but what a Renaissance village fights with once it has sulfur

COPPER, TIN = "copper", "tin"
ORE = {"Cutter's Rest": COPPER, "Low Tansy": TIN, "Eelstrand": COPPER, "Greywater": TIN, "Hob's Ladder": COPPER, "Farrowby": TIN}  # what's in the ground beside each village
DIGS = {COPPER: "dug copper out of the mountain", TIN: "dug tin out of the riverbank"}

SMITHS = 8          # a village needs this many grown-ups before anyone has time to work metal
FEWEST_SMITHS = 3   # with fewer than this, nobody is left who knows how
FRIENDS = 10        # both villages need this much trust to start trading metal, and 0 to go on
OLD_NEIGHBORS = 10  # and must have known each other this many years
BRONZE_CHANCE = 15  # one in this many years, once they could
IRON_CHANCE = {BRONZE: 4, STONE: 12}  # it's harder to skip an age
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

SHOWN_CHANCE = 12   # one in this many years, they take up something they've been shown by people who do it
TOLD_CHANCE = 30    # and it's one in this many if they only read about it in a letter
IDEA_LASTS = 25     # how long they remember it if they don't
SHOWN_IRON = 10     # the same for iron, which is easier to copy once they've seen a forge
SPREADS = (IRON, RENAISSANCE, STEAMPUNK)

LONG_PEACE = 35     # how many years without a fight before people have time to wonder
CURIOUS = 1 / 2     # this share of the grown-ups has to wonder what you are, or be sure you're only a rock
STUDY_CHANCE = 100  # then it's one in this many years, if nobody gave them the idea
MEASURE_EVERY = 10
FIRST_GUESS = 3, 6  # how many valleys their first measurement is off by
BETTER_GUESS = 1, 3 # how much closer the next one is

POWDER_CHANCE = 3   # with someone to fear, one in this many years they learn to make gunpowder
SULFUR_SHUT = 25    # how long it takes to dig a new sulfur mine after you shake the old one down

HEAT_CHANCE = 20    # once they've measured you right, one in this many years they drill for your heat
LAST_TREE_CHANCE = 4  # how often a village that ran out of trees drills instead of letting its forges go cold
DRILL_EVERY = 10
DRILL_TAKES = 1     # how much of your strength each deeper well takes
DRILL_HEAT = 2      # and how much hotter it makes the ground
MOST_HEAT = 10      # at this much, the boilers burst
COOL_ENOUGH = 4     # and nobody starts drilling again until it has cooled down to this
RAIN_COOLS = 2
FLOOD_COOLS = 4
COOL_EVERY = 5      # when nobody is drilling, the ground cools by 1 this often
FEVER_DRY = 0.02    # for each step of heat in the valley, the chance that a good year turns dry
ENGINES_BREAK = 2   # shaking breaks their engines one time in this many
AIRSHIP_PACE = 1 / 2  # how many years an airship takes to cross one valley

HARVEST = {STONE: 0, BRONZE: 1, IRON: 2, RENAISSANCE: 2, STEAMPUNK: 3}  # how much better a bad harvest can be
BARE_HARVEST = -2
ARMS = {STONE: 1, BRONZE: 1.25, IRON: 1.6, RENAISSANCE: 1.4, GUNPOWDER: 2, STEAMPUNK: 2.4}  # how much each fighter counts for in a battle
WALLED = (IRON, RENAISSANCE, STEAMPUNK)          # who has walls
BREAKS_WALLS = (IRON, GUNPOWDER, STEAMPUNK)      # and who can get through them
SIEGE_FOOD = 2      # how much food a siege takes from each person

# how the log says that somebody fought, or stopped
FIGHTS = ("raided ", "went to war", "took up arms", "fought ", "was attacked by", "caught the army", "sent an army", "laid down its weapons", "besieged ")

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


# ---- ideas from other places ----

def carries(village):
    """What anyone who leaves this village can show to people somewhere else, for the details of the event where they leave."""
    return {"idea": village.age} if village.age in SPREADS else {}


def learned_from(village, age, villages, homes, year, log):
    """Who could teach them this? Returns the event it came from and the chance of taking it up each year, or None and None.

    It's a friend in the same valley who does it now, or else the last people from another valley who brought it.
    """
    for other in villages:
        if other is not village and other.age == age and can_trade(village, other, homes, FRIENDS):
            return other.age_since, SHOWN_CHANCE
    idea = village.ideas.get(age)
    if idea is None or year - log[idea].year > IDEA_LASTS:
        return None, None
    return idea, TOLD_CHANCE if log[idea].what.startswith("got word") else SHOWN_CHANCE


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
    village.powder = village.measured = village.wrong = None  # these only last as long as the age does
    village.age_since = add(year, village.name, village.name, what, caused_by, {"age": age, "before": before}).id


def change_woods(village, by, what, caused_by, year, add):
    village.woods += by
    return add(year, village.name, village.name, what, caused_by, {"woods": village.woods})


def last_fight(village, year, log):
    """The last time anyone fought here in the last LONG_PEACE years, or None."""
    for event in reversed(log):
        if event.year <= year - LONG_PEACE:
            return None
        if event.what == f"raided {village.name}" or event.place == village.name and event.what.startswith(FIGHTS):
            return event
    return None


def wonders(person):
    """Do they want to know what you really are?"""
    return person.belief in ("unsure", "a rock") or person.hears is not None


def what_made_them_curious(village, adults):
    """The last thing you did that made someone here wonder about you, or whatever began this age."""
    return max((person.believed_since for person in adults if wonders(person) and person.believed_since is not None), default=village.age_since)


def study(village, villages, homes, adults, act, year, rng, log, add, feel):
    """A year of the Renaissance."""
    if village.powder is not None and act is not None and act.what == "shook the ground":
        village.powder = None
        village.shut = add(year, village.name, village.name, "lost its sulfur mine when the ground shook", act.id, {"powder": False, "shut": True}).id
    if village.powder is None and (village.shut is None or year - log[village.shut].year > SULFUR_SHUT):
        reason = rival(village, villages, homes, log)
        if reason is not None and one_in(rng, POWDER_CHANCE):
            village.powder = add(year, village.name, village.name, "learned to make gunpowder", reason, {"powder": True}).id
            frighten(village, villages, homes, f"was afraid of the guns in {village.name}", village.powder, feel)
    cool = village.heat <= COOL_ENOUGH and village.leans != "Listener"
    idea, chance = learned_from(village, STEAMPUNK, villages, homes, year, log)
    if cool and idea is not None and one_in(rng, chance):
        tap(village, villages, homes, idea, year, log, add, feel)
    elif village.wrong == 0:
        if cool and one_in(rng, HEAT_CHANCE):
            tap(village, villages, homes, village.measured, year, log, add, feel)
    elif year % MEASURE_EVERY == 0:
        village.wrong = rng.randint(*FIRST_GUESS) if village.wrong is None else max(0, village.wrong - rng.randint(*BETTER_GUESS))
        off = "got it right" if village.wrong == 0 else f"was {village.wrong} valley{'s' if village.wrong > 1 else ''} off"
        village.measured = add(year, village.name, village.name, f"measured the planet, and {off}", village.measured or village.age_since, {"wrong": village.wrong}).id


def tap(village, villages, homes, caused_by, year, log, add, feel):
    """They drill down to your heat."""
    become(village, STEAMPUNK, "drilled into the planet's heat", caused_by, year, log, add)
    frighten(village, villages, homes, f"was afraid of the engines in {village.name}", village.age_since, feel)


def frighten(village, villages, homes, what, caused_by, feel, fear=IRON_FEAR):
    """The neighbors see what they've made, and friends don't mind."""
    for other in villages:
        if village.name in other.feelings and homes[other.name] and other.feelings[village.name].trust < FRIENDS:
            feel(other, village, what, caused_by, fear=fear)


def change_heat(village, by, what, caused_by, year, add, **details):
    village.heat = max(0, min(MOST_HEAT, village.heat + by))
    return add(year, village.name, village.name, what, caused_by, {"heat": village.heat, **details})


def cool_down(village, act, year, add):
    """Rain and floods cool the ground, and so does time once they've stopped drilling."""
    if village.heat == 0:
        return
    if act is not None and act.what == "sent rain":
        change_heat(village, -RAIN_COOLS, "felt the ground cool in the rain", act.id, year, add)
    elif act is not None and act.what == "melted the river":
        change_heat(village, -FLOOD_COOLS, "felt the river cool the ground", act.id, year, add)
    elif village.age != STEAMPUNK and year % COOL_EVERY == 0:
        change_heat(village, -1, "felt the ground cool a little", village.last_drill, year, add)


def turns_dry(villages, rng):
    """Does your fever dry out a good year for this valley?"""
    heat = sum(village.heat for village in villages)
    return heat > 0 and rng.next() < heat * FEVER_DRY


def can_still_make(village, villages, homes, year, log):
    """What's left if they lose everything better than bronze."""
    friends = any(can_trade(village, other, homes, 0) for other in suppliers(village, villages))
    return BRONZE if friends or has_supply(village, year, log) else STONE


def without_engines(village, after, log):
    """What they go back to when the engines break. If they've ever studied you, they still know how to do that."""
    studied = any(event.place == village.name and event.details.get("age") == RENAISSANCE for event in log)
    return RENAISSANCE if studied and village.habit != "keep small stores" else after


def last_cut(village, log):
    return next(event.id for event in reversed(log) if event.place == village.name and event.what == "cut down its trees for charcoal")


def live_through(village, villages, homes, act, year, rng, log, add, feel):
    """One village's year. act is what you did this year, or None."""
    adults = grown(homes[village.name])
    friends = [other for other in suppliers(village, villages) if can_trade(village, other, homes, 0)]

    cool_down(village, act, year, add)
    if village.age != IRON and village.woods < MOST_WOODS:
        if act is not None and act.what == "sent rain":
            change_woods(village, 1, "saw young trees come up in the rain", act.id, year, add)
        elif year % GROW_EVERY == 0:
            change_woods(village, 1, "saw some of its trees grow back", last_cut(village, log), year, add)

    if village.age != STONE and len(adults) < FEWEST_SMITHS:
        ends = [event for event in customs.events_in(log, year) if event.place == village.name and customs.is_death(event)]
        become(village, STONE, "had nobody left who could work metal", ends[-1].id if ends else village.age_since, year, log, add)
        return

    after = can_still_make(village, villages, homes, year, log)

    # steampunk
    if village.age == STEAMPUNK:
        if act is not None and act.what == "shook the ground" and one_in(rng, ENGINES_BREAK):
            become(village, without_engines(village, after, log), "lost its engines when the ground shook", act.id, year, log, add)
        elif village.heat >= MOST_HEAT:
            become(village, without_engines(village, after, log), "burst its boilers", village.last_drill, year, log, add)
        elif year % DRILL_EVERY == 0:
            village.last_drill = change_heat(village, DRILL_HEAT, "drilled deeper into the planet's heat", village.age_since, year, add, takes=DRILL_TAKES if village.numb is None else 0).id
        return

    # renaissance
    if village.age == RENAISSANCE:
        if village.habit == "keep small stores":
            become(village, after, "stopped asking what the planet is", village.habit_since, year, log, add)
        else:
            study(village, villages, homes, adults, act, year, rng, log, add, feel)
        return
    if village.age != STONE and len(adults) >= SMITHS and village.habit != "keep small stores" and not village.wars and not village.foes and sum(map(wonders, adults)) >= CURIOUS * len(adults):
        idea, chance = learned_from(village, RENAISSANCE, villages, homes, year, log)
        if one_in(rng, chance or STUDY_CHANCE) and year >= LONG_PEACE and last_fight(village, year, log) is None:
            become(village, RENAISSANCE, "began to study the planet", idea if idea is not None else what_made_them_curious(village, adults), year, log, add)
            return

    # iron
    if village.age == IRON:
        if village.habit == "keep small stores":
            become(village, after, "put out its forges to spare the trees", village.habit_since, year, log, add)
        elif village.woods == 0 and village.heat <= COOL_ENOUGH and village.leans != "Listener" and one_in(rng, LAST_TREE_CHANCE):
            tap(village, villages, homes, last_cut(village, log), year, log, add, feel)
        elif village.woods == 0:
            become(village, after, "ran out of trees, and its forges went cold", last_cut(village, log), year, log, add)
        elif year % CUT_EVERY == 0:
            change_woods(village, -1, "cut down its trees for charcoal", village.age_since, year, add)
        return
    if len(adults) >= SMITHS and village.woods >= ENOUGH_WOODS and village.habit != "keep small stores":
        reason = rival(village, villages, homes, log)
        chance = IRON_CHANCE[village.age]
        if reason is None:
            reason = learned_from(village, IRON, villages, homes, year, log)[0]
            chance = SHOWN_IRON
        if reason is not None and one_in(rng, chance):
            become(village, IRON, "learned to make iron", reason, year, log, add)
            frighten(village, villages, homes, f"was afraid of the iron in {village.name}", village.age_since, feel)
            return

    # bronze
    if village.age == BRONZE:
        if not friends and not has_supply(village, year, log) and one_in(rng, TRADE_ENDS):
            others = suppliers(village, villages) or [other for other in villages if other.name in ORE and other is not village]
            become(village, STONE, f"ran out of {missing(village)}", why_no_trade(village, homes, others, log), year, log, add)
        elif village.name in ORE and year % DIG_EVERY == 0:
            add(year, village.name, village.name, DIGS[ORE[village.name]], village.age_since, {"takes": DIG_TAKES if village.numb is None else 0})
        return
    friends = [other for other in friends if can_trade(village, other, homes, FRIENDS) and log[village.feelings[other.name].met].year <= year - OLD_NEIGHBORS]
    if friends and len(adults) >= SMITHS and one_in(rng, BRONZE_CHANCE):
        become(village, BRONZE, "learned to make bronze" if village.name in ORE else "was given bronze", why_friends(village, friends[0], log), year, log, add)
    elif not friends and has_supply(village, year, log) and len(adults) >= SMITHS and one_in(rng, FAR_CHANCE):
        become(village, BRONZE, "learned to make bronze" if village.name in ORE else "was given bronze", village.supply, year, log, add)


# ---- fighting ----

def arms_of(village):
    """What they fight with."""
    return GUNPOWDER if village.powder is not None else village.age


def held_by_walls(arms, defender):
    """Villages have had walls since iron, and only iron, gunpowder and engines get through them. arms is what the attacker fights with."""
    return defender.age in WALLED and arms not in BREAKS_WALLS


def besiege(winner, loser, there, fight, year, add):
    """After a village that can break walls wins a battle, it camps around the losers until their food runs low."""
    siege = add(year, winner.name, winner.name, f"besieged {loser.name}", fight.id, {})
    for person in there:
        if person.status == "alive":
            person.food -= SIEGE_FOOD
            person.last_robbed = add(year, loser.name, person.name, "lost food in the siege", siege.id, {"food": -SIEGE_FOOD}).id
