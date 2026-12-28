"""Run every seed twice with its own mix of acts, and report any that breaks a promise.

Usage: python check.py        (1,000 seeds)
       python check.py 50     (the first 50 seeds)
"""
import contextlib
import io
import random
import sys
from multiprocessing import Pool

import ages
import arms
import awakening
import beliefs
import digs
import draining
import faith
import famine
import journeys
import letters
import life
import marches
import news
import nights
import planet
import powers
import roads
import settling
import villager
import whispers


def quiet_run(seed, acts, mail=None, trips=None, ways=None, lives=None):
    with contextlib.redirect_stdout(io.StringIO()):
        return villager.run(seed, acts, mail=mail, trips=trips, ways=ways, lives=lives)


def is_gone(event):
    """Did this person leave the valley, by dying or by setting out for another one?"""
    return event.what in villager.DEATHS or event.what.startswith(journeys.AWAY)


def moves_in(event):
    """Did this person start living somewhere? They were born, they moved, or they came over the hills."""
    return event.what in ("settled", "was born") or event.what.startswith(("moved to ", "came home from "))


def pick_acts(seed):
    """1 to 12 turns, and always the same ones for the same seed. About half of them have more than one act."""
    picker = random.Random(seed)
    acts = picker.choices(list(villager.ACTS), k=picker.randint(1, 12))
    for i, act in enumerate(acts):
        # two out of three acts are in the first valley, where the most can happen
        valley = picker.choice(planet.VALLEYS) if picker.random() < 1 / 3 else planet.HOME
        places = [name for name in (valley.west_bank, valley.east_bank, valley.plains) if name is not None]
        picker.shuffle(places)
        if act == "storm" or act == "mountain" and len(places) < 2:
            acts[i] = f"storm:{places[0]}"
        elif act == "mountain":
            acts[i] = f"mountain:{places[0]}/{places[1]}"
        elif act == "dream":
            acts[i] = f"dream:{places[0]}/{picker.choice(list(whispers.DREAMS))}"
        elif act in ("forest", "sickness", "sign", "offer", "numb"):
            acts[i] = f"{act}:{places[0]}"
        elif act == "answer":
            acts[i] = f"answer:{places[0]}/{picker.choice(['yes', 'no'])}"
        elif act not in ("silence", "lift") and valley is not planet.HOME:
            acts[i] = f"{act}:{valley.name}"
    # now and then, squeeze a few of them into one turn
    turns = []
    for act in acts:
        if turns and picker.random() < 0.4:
            turns[-1] += f";{act}"
        else:
            turns.append(act)
    return turns


def check_acts(log, acts, lives):
    """Every act is logged once, in the right year, and the right things follow from it."""
    problems = []
    logged = [(event.year, event.what, event.details.get("valley"), event.details["strength"]) for event in log if event.who == "the planet"]
    expected = []
    strength = powers.MOST_STRENGTH
    for i, turn in enumerate(acts):
        this_turn = []
        done = 0
        busy = {}  # how many acts each valley has felt so far
        for act in [act for act in turn.split(";") if act != "silence"]:
            kind, _, target = act.partition(":")
            place = target.split("/")[0]
            valley = planet.VALLEY_OF[place].name if place in planet.VALLEY_OF else place or planet.HOME.name
            tired = powers.COST[kind] + done * powers.EXTRA > strength
            lost = lives[i * 10][0] < draining.NEEDS[kind]  # by the end of the turn before
            failed = "had lost too much silver" if lost else "was too tired" if tired else None
            busy[valley] = busy.get(valley, 0) + 1
            this_turn.append((i * 10 + busy[valley], f"{failed} to {powers.TRIED[kind]}" if failed else villager.ACTS[kind], valley))
            if not failed:
                strength -= powers.COST[kind] + done * powers.EXTRA
                done += 1
        if done == 0:
            strength = min(powers.MOST_STRENGTH, strength + powers.SILENT_REST)
        if not this_turn:
            this_turn = [(i * 10 + 1, villager.ACTS["silence"], None)]
        expected += [(*felt, strength) for felt in this_turn]
        taken = sum(event.details.get("takes", 0) for event in log if i * 10 < event.year <= i * 10 + 10)
        strength = max(0, min(powers.MOST_STRENGTH, strength + powers.REST) - min(taken, powers.MOST_TAKEN))
    logged.sort(key=str)
    expected.sort(key=str)
    if logged != expected:
        problems.append("the acts in the log aren't the ones that were played")
    for event in log:
        if "belief" in event.details:
            step = event
            while step.caused_by is not None and step.who != "the planet":
                step = log[step.caused_by]
            # when it was a neighbor who let them starve, you had nothing to do with it
            # and when somebody runs a current through you, they find out by themselves
            if step.who != "the planet" and event.what not in ("found out that there had been food all along", "couldn't explain the lights in the ground", "couldn't call the planet a rock anymore"):
                problems.append(f"Year {event.year}: {event.who} changed belief without an act")
        if event.caused_by is not None and log[event.caused_by].what == "sent rain" and event.who == "the weather" and event.what != "was good":
            problems.append(f"Year {event.year}: it rained but the harvest was bad")
    return problems


def check_life(log, lives):
    """What's left of you goes down when there are Drillers with an open mine, comes back when there are none, and decides what you can do."""
    problems = []
    if set(draining.NEEDS) != set(powers.COST):
        problems.append("draining.py and powers.py don't have the same acts")
    home, side, mines, numb, awake = {}, {}, set(), set(), set()
    left, news = life.FULL, {}
    for event in log:
        if event.who == "the silver":
            news.setdefault(event.year, []).append(event.details)
    by_year = {}
    for event in log:
        by_year.setdefault(event.year, []).append(event)
    for year, (after, drilling) in enumerate(lives):
        for event in by_year.get(year, []):
            details = event.details
            if moves_in(event):
                home[event.who] = event.place
            if is_gone(event) or event.what.startswith(journeys.AWAY):
                home.pop(event.who, None)
            if "side" in details and "question" not in details:
                side[event.who] = details["side"]
            if event.what.startswith("was settled again by"):
                awake.discard(event.place)
            if "awake" in details:
                awake.add(event.place)
            if "mine" in details:
                (mines.add if details["mine"] else mines.discard)(event.place)
            if "numb" in details:
                (numb.add if details["numb"] else numb.discard)(event.place)
            if "outnumbered" in details and not draining.shut_down(*details["outnumbered"]):
                problems.append(f"Year {year}: {event.place} shut its drills down with too few Listeners")
        count = {}
        for name, place in home.items():
            if side.get(name) == awakening.DRILLER and place in (mines & awake) - numb:
                count[place] = count.get(place, 0) + 1
        before, left = left, draining.drain(left, sum(count.values()))
        if (after, drilling) != (left, count):
            problems.append(f"Year {year}: you have {after} left with {drilling} drilling, but it should be {left} with {count}")
            break
        told = news.get(year, [])
        lost = [act for details in told for act in details.get("cannot", [])]
        back = [act for details in told for act in details.get("can", [])]
        if lost != [act for act in draining.NEEDS if before >= draining.NEEDS[act] > left] or back != [act for act in draining.NEEDS if left >= draining.NEEDS[act] > before]:
            problems.append(f"Year {year}: the log has the wrong acts lost or back")
        if any(details["life"] != left for details in told):
            problems.append(f"Year {year}: the log has the wrong life")
    return problems


def good_reason(escape, log):
    """They were at an occasion this year that wasn't indoors, or their village sleeps outdoors, or they heard a storm coming."""
    cause = log[escape.caused_by]
    if escape.what.startswith("got out"):
        return cause.year == escape.year and cause.what == "sent a storm"
    if "ways" in cause.details:
        return cause.year == escape.year and cause.details["ways"].get("where") != "indoors"
    return cause.details.get("habit") == "sleep outdoors" and cause.place == escape.place


def check_habits(log):
    """A village's habit starts when most of it agrees, and people really do live by it."""
    problems = []
    habits = {}  # what each village does now
    homes = {}   # village and house
    belief = {}  # what everyone alive believes
    food = {}
    mines = set()
    babies = set()
    soil = {}  # the last flood in each village
    age = {}
    woods = {}
    scar = {}
    grove = {}  # the year you grew a forest around each village
    given = {}  # the last year you gave each village silver it could use
    numb = set()  # the villages you can't feel, where silver does nothing
    for event in log:
        details = event.details
        if "given" in details:
            given[event.place] = event.year
        if "numb" in details:
            (numb.add if details["numb"] else numb.discard)(event.place)
        if "grove" in details:
            grove[event.place] = event.year if details["grove"] else None
        if "scar" in details:
            scar[event.place] = details["scar"]
        if "soil" in details:
            soil[event.place] = details["soil"]
        if event.who == "the weather" or event.what == "sent rain":
            babies = {name for name in babies if name.endswith(f"of year {event.year}")}
        if event.what == "was born":
            babies.add(event.who)
        if event.what.startswith("was settled again by"):
            habits[event.place] = None  # the people who lived by it are gone
            given.pop(event.place, None)
        if "mine" in details:
            (mines.add if details["mine"] else mines.discard)(event.place)
        habit = habits.get(event.place)
        wrong = None
        if event.what == "settled" or event.what == "was born":
            homes[event.who] = (event.place, details["house"])
            belief[event.who] = "unsure"
            food[event.who] = details["food"]
        elif event.who in homes or event.what.startswith("came home from "):
            if moves_in(event):
                homes[event.who] = (event.place, details["house"])
            belief[event.who] = details.get("belief", belief[event.who])
            food[event.who] += details.get("food", 0)
            other = details.get("to") or details.get("from")
            if other is not None:
                food[other] -= details.get("food", 0)
            if event.what == "gathered food" and log[event.caused_by].what == "was bad":
                # babies born this year don't work, or count as a mouth to feed, until next year
                mouths = sum(home[0] == event.place and name not in babies for name, home in homes.items())
                best = 6 - (mouths > settling.CROWDED) + (event.place in mines - numb) + ages.HARVEST[age.get(event.place, ages.STONE)]
                if woods.get(event.place, ages.MOST_WOODS) <= ages.BARE:
                    best += ages.BARE_HARVEST
                if scar.get(event.place, 0) >= arms.DEEP:
                    best += arms.SCAR_HARVEST
                worst = beliefs.WORST_HARVEST.get(habit, 2)
                best = max(best, worst)
                if grove.get(event.place) is not None and event.year - grove[event.place] >= whispers.FOREST_GROWS and woods.get(event.place, ages.MOST_WOODS) > ages.BARE:
                    best, worst = best + whispers.FOREST_FOOD, worst + whispers.FOREST_FOOD
                if event.place in given and event.place not in numb and event.year - given[event.place] <= awakening.GIVEN_YEARS:
                    best, worst = best + awakening.GIVEN_FOOD, worst + awakening.GIVEN_FOOD
                if soil.get(event.place) is not None:
                    since = event.year - log[soil[event.place]].year
                    best, worst = (best + powers.RICH_SOIL, worst + powers.RICH_SOIL) if since else (powers.FLOOD_HARVEST, 0)
                    if since > powers.RICH_YEARS:
                        wrong = "still had rich soil after it should have run out"
                if not worst <= details["food"] <= best:
                    wrong = "gathered the wrong amount for their habit"
            if event.what == "lost food to rot" and food[event.who] != beliefs.STORES.get(habit, beliefs.MOST_FOOD):
                wrong = "stored the wrong amount for their habit"
            if event.what.startswith("fed ") and habit == "look after their own" and homes[event.who] != homes[other]:
                wrong = "fed someone outside their own house"
            if event.what.startswith("refused to feed") and habit == "keep small stores":
                wrong = "refused to share in a village that shares everything"
        if "age" in details and event.who == event.place:
            age[event.place] = details["age"]
        woods[event.place] = details.get("woods", woods.get(event.place, ages.MOST_WOODS))
        if "habit" in details:
            here = [name for name, home in homes.items() if home[0] == event.place]
            if details["habit"] is not None:
                reason = next(b for b, h in beliefs.HABITS.items() if h == details["habit"])
                if sum(belief[name] == reason for name in here) <= len(here) / 2:
                    wrong = "took up a habit that most of them have no reason for"
            habits[event.place] = details["habit"]
        if is_gone(event):
            homes.pop(event.who)
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_houses(log, people):
    """A shake brings down one house in each village, and everyone living in it either dies or has a reason to be outside."""
    problems = []
    homes = {}  # everyone alive, and the (village, house) they live in
    fallen = set()
    for event in log:
        if event.what == "settled" or event.what == "was born":
            home = (event.place, event.details["house"])
            if home in fallen or list(homes.values()).count(home) > 3:
                problems.append(f"Year {event.year}: {event.who} moved into a house with no room")
            homes[event.who] = home
        elif event.what in ("shook the ground", "sent a storm"):
            falls = [e for e in log if e.caused_by == event.id and e.what == "fell"]
            lived_in = {village for village, house in homes.values()}
            if event.what == "sent a storm":
                lived_in &= set(event.details["targets"])
            if sorted(fall.place for fall in falls) != sorted(lived_in):
                problems.append(f"Year {event.year}: a shake or a storm brought down the wrong number of houses")
        elif event.what == "fell":
            lived_there = [name for name, home in homes.items() if (event.place, event.who) == (home[0], f"house {home[1]}")]
            died = [e.who for e in log if e.caused_by == event.id and e.what in villager.DEATHS]
            escaped = [e for e in log if e.year == event.year and e.what.endswith(f"when {event.who} fell")]
            if not lived_there or sorted(died + [e.who for e in escaped]) != sorted(lived_there) or not all(good_reason(e, log) for e in escaped):
                problems.append(f"Year {event.year}: {event.who} fell on the wrong people")
            fallen.update(homes[name] for name in lived_there)
        elif moves_in(event):
            home = (event.place, event.details["house"])
            if home in fallen or list(homes.values()).count(home) > 3:
                problems.append(f"Year {event.year}: {event.who} moved into a house with no room")
            homes[event.who] = home
        elif is_gone(event):
            homes.pop(event.who, None)
    for person in people:
        if person.status == "alive" and homes[person.name] in fallen:
            problems.append(f"{person.name} lives in a house that fell")
    return problems


def check_villages(log):
    """Trades, thefts and raids only happen when trust, fear and hunger allow them."""
    problems = []
    feelings = {}  # (village, the other village): a Feeling
    need = {}
    homes = {}  # everyone alive, and their village
    for event in log:
        details = event.details
        place = event.place
        wrong = None
        living = list(homes.values())
        if moves_in(event):
            homes[event.who] = place
        elif is_gone(event):
            homes.pop(event.who)
        elif event.what.startswith("raided "):
            other = event.what[7:]
            feeling = feelings[place, other]
            revenge = log[event.caused_by].what.startswith("raided ")
            if feeling.trust > villager.RAID_TRUST or feeling.fear >= villager.HIGH_FEAR:
                wrong = "raided with too much trust or fear"
            elif not revenge and need.get(place, 0) < villager.RAID_HUNGER * living.count(place):
                wrong = "raided without being hungry"
            elif not living.count(place) or not living.count(other):
                wrong = "raided with nobody there"
            deaths = [e.place for e in log if e.caused_by == event.id and e.what == "died in a raid"]
            if not all(1 <= deaths.count(name) <= 3 for name in (place, other)) or len(set(deaths)) != 2:
                wrong = "raided, but not 1 to 3 people died on each side"
        elif event.what.startswith("traded with ") and feelings[place, event.what[12:]].trust < villager.TRADE_TRUST:
            wrong = "traded without enough trust"
        elif event.what.startswith("stole food"):
            other = homes[details["from"]]
            if feelings[other, place].trust >= villager.TRADE_TRUST or feelings[place, other].fear >= villager.HIGH_FEAR:
                wrong = "had someone steal when they could have traded, or were too afraid"
        if event.what.startswith("was settled again by"):
            if place in living:
                wrong = "was settled again while people lived there"
            feelings = {pair: feeling for pair, feeling in feelings.items() if pair[0] != place}
        if "about" in details:
            feeling = feelings.setdefault((place, details["about"]), villager.Feeling())
            feeling.trust += details.get("trust", 0)
            feeling.fear += details.get("fear", 0)
            if (details.get("trust") or details.get("fear")) and event.caused_by is None:
                wrong = "changed how they feel without a cause"
            if abs(feeling.trust) > villager.MOST_TRUST or not 0 <= feeling.fear <= 10:
                wrong = "went past the end of a scale"
        need[place] = need.get(place, 0) + details.get("need", 0)
        if need[place] < 0:
            wrong = "had less than nobody hungry"
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    return problems


def check_silver(log):
    """Mines open for a reason, go one step deeper at a time, and only dry years they caused are blamed on them."""
    problems = []
    open_mines = set()
    depth = {}
    for event in log:
        place = event.place
        wrong = None
        if event.what == "opened a silver mine":
            if place in open_mines or event.caused_by is None:
                wrong = "opened a second mine, or had no reason to"
            open_mines.add(place)
        elif event.details.get("mine") is False:
            if place not in open_mines:
                wrong = "lost a mine it didn't have"
            open_mines.discard(place)
        elif event.what == "dug deeper into the silver mountain":
            if place not in open_mines or event.details["depth"] != depth.get(place, 0) + 1:
                wrong = "dug without a mine, or skipped a step"
        elif event.what == "healed a little" and (open_mines or event.details["depth"] != depth[place] - 1):
            wrong = "healed while somebody was still digging"
        elif event.what == "died in the mine" and log[event.caused_by].what != "fell in":
            wrong = "had someone die in a mine that didn't fall in"
        elif event.who == "the weather" and event.what == "was bad" and event.caused_by is not None and log[event.caused_by].what.startswith("dug deeper") and not sum(depth.values()):
            wrong = "had a dry year blamed on silver nobody took"
        if "depth" in event.details:
            depth[place] = event.details["depth"]
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    return problems


def check_land(log):
    """Nobody trades, raids or meets through a mountain or a flood, and dry years behind a mountain are blamed on the right one."""
    problems = []
    cut_off = {}  # (village, the other village): what's in the way
    shadow = {}
    for event in log:
        details = event.details
        place = event.place
        wrong = None
        if event.what.startswith(("raided ", "traded with ", "had a quiet year with ", "met ")) and (place, details["about"]) in cut_off:
            wrong = f"{event.what} through a mountain or a flood"
        elif event.who == "the weather" and event.caused_by is not None:
            cause = log[event.caused_by]
            if cause.what == "raised a mountain" and shadow.get(place) != cause.id:
                wrong = "had a dry year blamed on somebody else's mountain"
            if cause.what == "flooded" and (cause.year != event.year or event.what == "was good"):
                wrong = "had the wrong harvest for a flood"
        if "shadow" in details:
            shadow[place] = details["shadow"]
            if log[details["shadow"]].details["targets"][0] != place:
                wrong = "lost its rain, but it was on the other side"
        if "cut_off" in details:
            pair = (place, details["cut_off"])
            if details["by"] is not None:
                cut_off[pair] = details["by"]
            elif pair not in cut_off:
                wrong = "found a way past nothing"
            else:
                del cut_off[pair]
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    # every flood goes back down once, on time. If you melt the river again before that, there's only one flood
    years = [event.year for event in log if event.what == "flooded"]
    floods = [year + powers.FLOOD_YEARS for year in years if not any(year < later <= year + powers.FLOOD_YEARS for later in years)]
    if [event.year for event in log if event.what == "went back down"] != floods:
        problems.append("a flood didn't go back down when it should have")
    for pair, barrier in cut_off.items():
        if log[barrier].what == "flooded":
            problems.append(f"{pair[0]} is still cut off by a flood that ended")
        if (pair[1], pair[0]) not in cut_off:
            problems.append(f"{pair[0]} can't reach {pair[1]}, but {pair[1]} can reach {pair[0]}")
    return problems


def check_wars(log):
    """Villages only fight while they're at war and can reach each other, every war starts for a reason, and both sides stop together."""
    problems = []
    wars = {}  # (village, enemy): the event where the war began
    cut_off = set()
    homes = {}  # everyone alive, and their village
    dead_in = {}  # each battle, and where its dead came from
    lost = {}  # each battle, and how many people each village says it lost
    for event in log:
        details = event.details
        place = event.place
        wrong = None
        if moves_in(event):
            homes[event.who] = place
        elif is_gone(event):
            homes.pop(event.who)
        if "cut_off" in details:
            (cut_off.add if details["by"] is not None else cut_off.discard)((place, details["cut_off"]))
        if "war" in details:
            pair = (place, details["war"])
            if event.what.startswith(("went to war", "took")) and pair in wars:
                wrong = "went to war with someone it was already fighting"
            if event.what.startswith("went to war") and (event.caused_by is None or details["since"] != event.id):
                wrong = "went to war for no reason"
            if event.what.startswith("went to war") and not all(place_name in homes.values() for place_name in pair):
                wrong = "went to war with nobody there"
            wars[pair] = details["since"]
        elif "peace_with" in details:
            if wars.pop((place, details["peace_with"]), None) is None:
                wrong = "stopped a war it wasn't in"
        elif event.what.startswith("fought "):
            start = log[event.caused_by]
            pair = (place, start.details["war"])
            if wars.get(pair) != start.id or wars.get(pair[::-1]) != start.id or pair in cut_off:
                wrong = "fought someone it wasn't at war with, or couldn't reach"
            if details["winner"] not in pair:
                wrong = "had a battle won by somebody who wasn't in the war"
            dead_in[event.id] = []
            lost[event.id] = {}
        elif event.what == "died in battle":
            if not {"surprised", "caught"} & set(log[event.caused_by].details):  # check_roads counts the ones against another valley
                dead_in[event.caused_by].append(place)
        elif "fallen" in details:
            lost[event.caused_by][place] = details["fallen"]
            if (place, details["enemy"]) not in wars:
                wrong = "lost people in a war it isn't in"
        elif event.what.startswith(("raided ", "traded with ", "had a quiet year with ")) and (place, details["about"]) in wars:
            wrong = f"{event.what} in the middle of a war"
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    for battle, places in dead_in.items():
        if not 2 <= len(places) or lost[battle] != {name: places.count(name) for name in places}:
            problems.append(f"Year {log[battle].year}: a battle lost count of its dead")
    for one, other in wars:
        if (other, one) not in wars:
            problems.append(f"{one} is at war with {other}, but {other} isn't at war with {one}")
    return problems


def check_customs(log):
    """Every custom has a real reason behind it, and people do things the way their customs say."""
    problems = []
    keeps = {}  # each person's customs, as topic: event
    for event in log:
        details = event.details
        wrong = None
        if "ways" in details:
            for custom_id in details["kept"]:
                custom = log[custom_id].details
                if custom_id not in [kept for host in details["hosts"] for kept in keeps.get(host, {}).values()]:
                    wrong = "followed a custom that none of the hosts keep"
                if custom["way"] != details["ways"][custom["topic"].split()[-1]]:
                    wrong = f"didn't {custom['custom']}, though they always do"
        if "topic" in details:
            mine = keeps.setdefault(event.who, {})
            if "custom" not in details:
                mine.pop(details["topic"], None)
            else:
                if event.caused_by is None and details["story"] != "old":
                    wrong = f"took up a custom ({details['custom']}) for no reason"
                if "teacher" in details:
                    learned = log[event.caused_by]
                    if "carried_by" not in details and keeps.get(details["teacher"], {}).get(details["topic"]) != learned.id:
                        wrong = f"learned a custom from {details['teacher']}, who doesn't keep it"
                    if learned.details["custom"] != details["custom"] or learned.details["began"] != details["began"]:
                        wrong = "learned a different custom from the one they were shown"
                # following the causes back always reaches the event where the custom began
                step = event
                while step.id > details["began"] and step.caused_by is not None and ("teacher" in step.details or "carried_by" in step.details):
                    step = log[step.caused_by]
                if step.id != details["began"] and step.caused_by != details["began"] and step.caused_by != log[details["began"]].caused_by and "unearthed" not in log[step.caused_by].details:
                    wrong = "has a custom that can't be traced back to its start"
                mine[details["topic"]] = event.id
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_surprises(log):
    """Only sick people die of the sickness, nobody catches it twice, and nobody hears the planet before they're ten."""
    problems = []
    sick = set()
    caught = set()
    age = {}
    hears = set()
    homes = {}
    for event in log:
        wrong = None
        if event.what in ("settled", "was born"):
            age[event.who] = event.year - event.details["age"]
            # what they brought with them from another valley
            if event.details.get("had_sickness"):
                caught.add(event.who)
            if event.details.get("hears"):
                hears.add(event.who)
        if moves_in(event):
            homes[event.who] = event.place
        if event.what == "became sick":
            if event.who in caught or event.caused_by is None:
                wrong = "caught the sickness twice, or from nowhere"
            sick.add(event.who)
            caught.add(event.who)
        elif event.what.startswith("got better") or event.what == "died of the sickness":
            if event.who not in sick:
                wrong = "wasn't sick"
            sick.discard(event.who)
        elif event.what == "began to hear the planet":
            if event.year - age[event.who] != 10 or log[event.caused_by].who != "the planet":
                wrong = "began to hear the planet at the wrong time"
            hears.add(event.who)
        elif event.what in ("told everyone what the planet meant", "said what the planet meant, and nobody believed it") and event.who not in hears:
            wrong = "can't hear the planet"
        elif event.what.startswith("married ") and " from " in event.what and homes[event.who] == homes[event.details["to"]]:
            wrong = "married across the river without leaving home"
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_ages(log):
    """Metal comes from somewhere: bronze needs both ores and a friend to trade with, and iron needs trees and a rival.
    Studying you takes a long peace, and nobody finds your heat before they've measured you or burned every tree."""
    problems = []
    fought = {}  # the last year there was fighting in each village
    wrong_by = {}  # how far off each village's last measurement was
    powder = set()  # who has gunpowder
    shut = {}  # the last year each village lost its sulfur mine
    heat = {}
    told = {}  # (village, age): the last year somebody from another valley told them about it
    age = {}
    woods = {}
    trust = {}  # (village, the other village)
    supply = {}  # the last year traders from another valley brought each village metal it can use
    homes = {}  # everyone alive, and their village
    for event in log:
        details = event.details
        place = event.place
        wrong = None
        now = age.get(place, ages.STONE)
        trees = woods.get(place, ages.MOST_WOODS)
        if moves_in(event):
            homes[event.who] = place
        elif is_gone(event):
            homes.pop(event.who)
        if event.what.startswith("was settled again by"):
            trust = {pair: amount for pair, amount in trust.items() if pair[0] != place}
        if "about" in details:
            trust[place, details["about"]] = trust.get((place, details["about"]), 0) + details.get("trust", 0)
        if "supply" in details:
            supply[place] = event.year
        if event.what.startswith("raided "):
            fought[event.what[7:]] = event.year
        if event.who == place and event.what.startswith(ages.FIGHTS):
            fought[place] = event.year
        if "idea" in details and "sender" in details:
            told[place, details["idea"]] = event.year
            if details["idea"] != log[event.caused_by].details.get("idea", log[event.caused_by].details.get("age")):
                wrong = "learned something that nobody there knew"
        if "before" in details:
            cause = log[event.caused_by]
            friend = cause.details.get("age") == details["age"] and cause.place != place and min(trust.get((place, cause.place), 0), trust.get((cause.place, place), 0)) >= ages.FRIENDS
            taught = friend or event.year - told.get((place, details["age"]), -99) <= ages.IDEA_LASTS and cause.details.get("idea") == details["age"]
            if details["age"] in ages.SPREADS and ("idea" in cause.details or cause.details.get("age") == details["age"]) and not taught:
                wrong = "learned something from people who couldn't have shown them"
            if event.caused_by is None or details["age"] == now:
                wrong = "changed age for no reason, or didn't change"
            if event.what.startswith("began to study") and (now == ages.STONE or event.year - fought.get(place, 0) < ages.LONG_PEACE):
                wrong = "began to study the planet without metal, or without a long peace"
            if event.what.startswith("drilled into") and not (now == ages.RENAISSANCE and (wrong_by.get(place) == 0 or taught) or now == ages.IRON and trees == 0):
                wrong = "drilled for heat without knowing where it was, or needing it"
            if event.what.startswith("burst its boilers") and heat.get(place, 0) < ages.MOST_HEAT:
                wrong = "burst its boilers while the ground was cool"
            wrong_by.pop(place, None)
            powder.discard(place)
            if event.what.startswith(("learned to make bronze", "was given bronze")):
                friends = [other for other in ages.ORE if ages.ORE[other] != ages.ORE.get(place) and other in homes.values()
                           and min(trust.get((place, other), 0), trust.get((other, place), 0)) >= ages.FRIENDS]
                supplied = place in supply and event.year - supply[place] <= ages.SUPPLY_LASTS
                if not friends and not supplied:
                    wrong = "made bronze without anyone to trade with"
            if event.what.startswith("learned to make iron") and trees < ages.ENOUGH_WOODS:
                wrong = "made iron without enough trees"
            if event.what.startswith("ran out of trees") and trees != 0:
                wrong = "ran out of trees with some still standing"
            age[place] = details["age"]
        if "woods" in details:
            step = details["woods"] - trees
            yours = "grove" in log[event.caused_by].details  # your forest grows whatever they do
            if step != (-1 if now == ages.IRON and not yours else 1) or not 0 <= details["woods"] <= ages.MOST_WOODS:
                wrong = "has the wrong number of trees"
            woods[place] = details["woods"]
        if "takes" in details and not (now == ages.STEAMPUNK and "heat" in details or now == ages.BRONZE and place in ages.ORE):
            wrong = "dug for something it doesn't use"
        if "wrong" in details:
            if now != ages.RENAISSANCE or not 0 <= details["wrong"] < wrong_by.get(place, ages.FIRST_GUESS[1] + 1):
                wrong = "measured the planet badly"
            wrong_by[place] = details["wrong"]
        if "powder" in details:
            if details["powder"] and (now != ages.RENAISSANCE or place in powder or event.year - shut.get(place, -99) <= ages.SULFUR_SHUT):
                wrong = "made gunpowder without any sulfur"
            if not details["powder"]:
                shut[place] = event.year
            (powder.add if details["powder"] else powder.discard)(place)
        if "heat" in details:
            if (details["heat"] > heat.get(place, 0)) != ("takes" in details) or not 0 <= details["heat"] <= ages.MOST_HEAT:
                wrong = "has ground that's too hot or too cold"
            heat[place] = details["heat"]
        breaks_walls = now in (ages.IRON, ages.STEAMPUNK) or place in powder
        if event.what.startswith("raided ") and age.get(event.what[7:]) in ages.WALLED and not breaks_walls:
            wrong = "raided a village through its walls"
        if event.what.startswith("was turned back at the walls") and (age.get(details["about"]) not in ages.WALLED or breaks_walls):
            wrong = "was turned back by walls that weren't there"
        if event.what.startswith("besieged ") and (not breaks_walls or log[event.caused_by].details["winner"] != place):
            wrong = "besieged someone without the tools for it, or without winning"
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    for place, now in age.items():
        if now != ages.STONE and place not in homes.values():
            problems.append(f"{place} is empty, but still works metal")
    return problems


def check_faith(log):
    """Nobody asks twice before they've had an answer, a faith only ends for a reason, and what they built never gets smaller."""
    problems = []
    now = {}     # who each village thinks you are
    asked = {}   # the last time each village asked, if it's still waiting
    missed = {}  # how many times in a row it hasn't worked
    holy = {}
    age = {}
    ended = {}   # the last year a faith ended in each village
    for event in log:
        details = event.details
        place = event.place
        wrong = None
        if event.what.startswith("was settled again by"):
            now[place] = asked[place] = None
            ended.pop(place, None)
        if "asks" in details:
            if now.get(place) is None or asked.get(place) is not None or event.year % faith.ASK_EVERY:
                wrong = "asked for something at the wrong time"
            asked[place] = event
        if "answered" in details:
            request = asked.get(place)
            if request is None or not request.year < event.year <= request.year + faith.ASK_EVERY:
                wrong = "had an answer to something it didn't ask"
            elif event.year < request.year + faith.ASK_EVERY and log[event.caused_by].who != "the planet":
                wrong = "stopped waiting too early"
            elif details["answered"] and now[place] == faith.GIVER and not details.get("luck") and log[event.caused_by].what not in faith.GENTLE:
                wrong = "thanked you for something you didn't do"
            asked[place] = None
            missed[place] = 0 if details["answered"] else missed[place] + 1
        if "holy" in details:
            if details["holy"] is not None and faith.SIZES.index(details["holy"]) < faith.SIZES.index(holy.get(place)):
                wrong = "built something smaller than what it had"
            if details["holy"] == faith.TEMPLE and age.get(place, ages.STONE) in faith.BUILDS and holy.get(place) != faith.TEMPLE:
                wrong = "built a temple without iron"
            holy[place] = details["holy"]
        if "faith" in details:
            if event.caused_by is None or details["faith"] == now.get(place):
                wrong = "changed its faith for no reason, or didn't change it"
            if details["faith"] is not None and now.get(place) is None and event.year - ended.get(place, -99) <= faith.FORGET_YEARS:
                wrong = "started a faith too soon after the last one"
            if event.what.startswith("gave up on") and missed[place] != faith.PATIENCE[holy[place]]:
                wrong = "gave up at the wrong time"
            if details["faith"] is None:
                ended[place] = event.year
            now[place] = details["faith"]
            asked[place] = None
            missed[place] = 0
        if "rule" in details and details["rule"] not in faith.RULES:
            wrong = "made up a rule"
        if "counted" in details and age.get(place) != ages.RENAISSANCE:
            wrong = "had scholars before the Renaissance"
        if "quenchers" in details and age.get(place) != ages.STEAMPUNK:
            wrong = "argued about a fever it didn't cause"
        if "priests" in details and holy.get(details["priests"]) != faith.TEMPLE:
            wrong = "had priests come from a village with no temple"
        if "age" in details and event.who == place:
            age[place] = details["age"]
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    return problems


def check_arms(log):
    """Horses and forts belong to people who could have them, forts stop whoever they should, and scars only come from battles and heal slowly."""
    problems = []
    age, powder, horses, forts, lost, scar = {}, set(), set(), set(), {}, {}
    def fights_with(place):
        return ages.GUNPOWDER if place in powder else age.get(place, ages.STONE)
    for event in log:
        details, place = event.details, event.place
        wrong = None
        now = age.get(place, ages.STONE)
        cause = log[event.caused_by] if event.caused_by is not None else None
        if "age" in details and event.who == place:
            age[place] = details["age"]
            powder.discard(place)
        if "powder" in details:
            (powder.add if details["powder"] else powder.discard)(place)
        if "horses" in details:
            if details["horses"] == (place in horses) or details["horses"] and now in (ages.STONE, ages.STEAMPUNK):
                wrong = "learned to ride when it couldn't, or lost horses it didn't have"
            (horses.add if details["horses"] else horses.discard)(place)
        if "fort" in details:
            if details["fort"] == (place in forts) or details["fort"] and (now not in ages.WALLED or event.year - lost.get(place, -99) < arms.REBUILD):
                wrong = "built a fort when it couldn't, or lost one it didn't have"
            if not details["fort"]:
                lost[place] = event.year
                if cause.what != "shook the ground" and not set(cause.details["arms"].values() if "surprised" not in cause.details else [log[cause.caused_by].details["arms"]]) & set(arms.BREAKS_FORTS):
                    wrong = "lost its fort to people without guns"
            (forts.add if details["fort"] else forts.discard)(place)
        if event.what.startswith("was turned back at the fort") and (details["about"] not in forts or fights_with(place) in arms.BREAKS_FORTS):
            wrong = "was turned back by a fort that couldn't stop it"
        if event.what.startswith("raided ") and event.what[7:] in forts and fights_with(place) not in arms.BREAKS_FORTS:
            wrong = "raided a village through its fort"
        if event.what.startswith("besieged ") and event.what[9:] in forts:
            wrong = "besieged a village that still had its fort"
        if "riders" in details and event.what.startswith("fought "):
            if details["riders"] and (details["field"] != "on the plains" or not set(details["riders"]) <= horses):
                wrong = "charged across a river, or without any horses"
        if "scar" in details:
            before = scar.get(place, 0)
            if details["scar"] > before:
                right = "winner" in cause.details and cause.year == event.year
            else:
                right = details["scar"] >= arms.OLD_SCAR and (before - details["scar"] == 1 or before == arms.DEEPEST == details["scar"] or cause.what == "melted the river")
            if not right:
                wrong = "had a scar that got deeper or healed for no reason"
            scar[place] = details["scar"]
        if wrong:
            problems.append(f"Year {event.year}: {place} {wrong}")
    return problems


def check_digs(log):
    """Nothing gets dug up too soon, too deep, twice, or by people who don't know how, and only you put things on top of it."""
    problems = []
    age = {}
    found = set()
    under = {}
    for event in log:
        details = event.details
        wrong = None
        if "age" in details and event.who == event.place:
            age[event.place] = details["age"]
        if "covered" in details:
            act = log[event.caused_by]
            act = act if act.who == "the planet" else log[act.caused_by]
            if act.year != event.year or act.what != {digs.MUD: "melted the river", digs.MOUNTAIN: "raised a mountain"}[details["under"]]:
                wrong = "had its ruins covered by nothing"
            under.update(dict.fromkeys(details["covered"], details["under"]))
        if "unearthed" in details:
            truth, opened = log[details["unearthed"]], log[details["opened_by"]]
            if event.caused_by != truth.id:
                wrong = "found something that didn't come from what really happened"
            if event.year - truth.year < digs.OLD:
                wrong = "dug up something that everyone still remembered"
            if (event.place, truth.id) in found:
                wrong = "found the same thing twice"
            found.add((event.place, truth.id))
            if details["how"] == "shake":
                if opened.what != "shook the ground" or opened.year != event.year or truth.id in under:
                    wrong = "had the ground split open for no reason, or too deep"
            elif age.get(event.place) not in digs.DIG_CHANCE or truth.id in under and (under[truth.id], age[event.place]) != (digs.MUD, ages.STEAMPUNK):
                wrong = "dug something up without the tools for it"
        if "dropped" in details and "unearthed" not in log[event.caused_by].details:
            wrong = "gave up a custom for no reason"
        if wrong:
            problems.append(f"Year {event.year}: {event.place} {wrong}")
    return problems


def check_nights(log):
    """Every night hides something that really happened there, nobody forgets it while someone who was there is alive,
    and it only comes out if they dig it up."""
    problems = []
    now = {}  # what each village says about each of its nights
    for event in log:
        details = event.details
        wrong = None
        if event.what.startswith("was settled again by"):
            now = {key: telling for key, telling in now.items() if key[0] != event.place}
        if "night" in details:
            key = (event.place, details["night"])
            before, telling, shame = now.get(key), details["telling"], log[details["shame"]]
            if telling == nights.HUSHED:
                source = log[event.caused_by]
                if before is not None or source.year != event.year - 1 or source.place != event.place and source.place != details["wronged"] or shame.id != source.id:
                    wrong = "started a night over nothing"
            elif telling == nights.HALF:
                if before != nights.HUSHED:
                    wrong = "forgot what a night was for twice"
            elif before != nights.HALF or "unearthed" not in log[event.caused_by].details:
                wrong = "found out what a night was for without digging it up"
            now[key] = telling
        if "keeps" in details and now.get((event.place, details["keeps"])) is None:
            wrong = "kept a night it doesn't have"
        if wrong:
            problems.append(f"Year {event.year}: {event.place} {wrong}")
    return problems


def check_whispers(log):
    """Dreams, forests, fog, sickness and signs only do what they should, for as long as they should."""
    problems = []
    fog = None  # the event where it rolled in
    prophets = set()
    grove, sign, reading = {}, {}, {}
    begun = {}  # each act that makes people sick, and how many it started with
    for event in log:
        details, place = event.details, event.place
        cause = log[event.caused_by] if event.caused_by is not None else None
        wrong = None
        if "fog" in details:
            if details["fog"]:
                if cause.what != "sent a fog":
                    wrong = "came from nowhere"
                fog = event
            else:
                if fog is None or event.year != fog.year + whispers.FOG_YEARS:
                    wrong = "lifted at the wrong time"
                fog = None
        elif fog is not None and event.year >= fog.year + whispers.FOG_YEARS and event.who != "the planet":
            if not (event.year == fog.year + whispers.FOG_YEARS and ("occasion" in details)):
                wrong = "was still in the fog after it should have lifted"
        if fog is not None and (event.what.startswith(("fought ", "caught the army")) or details.get("army") and details["arms"] == ages.STEAMPUNK):
            wrong = f"{event.what} in the fog"
        if event.what.endswith("in the fog") and "couldn't find" in event.what and fog is None:
            wrong = "got lost in a fog that wasn't there"
        if "dream" in details and event.who != "the planet" and (cause.what != "sent a dream" or cause.year != event.year or cause.details["targets"] != [place]):
            wrong = "had a dream that you didn't send"
        if "prophet" in details:
            if details["prophet"] == (event.who in prophets) or details["prophet"] and "dream" not in cause.details:
                wrong = "became a prophet for no reason, or stopped being one twice"
            (prophets.add if details["prophet"] else prophets.discard)(event.who)
        if event.what.startswith("believed in ") and event.what.endswith("'s dream") and cause.who not in prophets:
            wrong = "believed somebody who isn't a prophet"
        if "grove" in details:
            if details["grove"] and cause.what != "grew a forest" or not details["grove"] and event.year != grove[place] + whispers.FOREST_LASTS:
                wrong = "had a forest come or go at the wrong time"
            grove[place] = event.year if details["grove"] else None
        if "hidden" in details:
            if details["hidden"] == "fog" and fog is None or details["hidden"] == "forest" and (grove.get(place) is None or event.year < grove[place] + whispers.FOREST_GROWS):
                wrong = "was hidden by nothing"
        if "sign" in details and event.who == place:
            if cause.what != "left a sign" or details["sign"] == sign.get(place, (None, 0))[0]:
                wrong = "found a sign that you didn't leave, or the same one twice"
            sign[place] = (details["sign"], event.year)
        if "sides" in details and (event.year - sign[place][1]) % whispers.ARGUE_EVERY:
            wrong = "argued about a sign at the wrong time"
        if event.what.startswith("was settled again by"):
            reading[place] = None
        if "reading" in details:
            if "sides" in details and details["reading"] == reading.get(place):
                wrong = "changed its mind to what it already thought"
            reading[place] = details["reading"]
        if event.what == "became sick" and cause.what == "sent a sickness":
            begun[cause.id] = begun.get(cause.id, 0) + 1
            if begun[cause.id] > whispers.FIRST_SICK or cause.details["targets"] != [place] or cause.year != event.year:
                wrong = "caught your sickness in the wrong place, or too many people did"
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_awakening(log):
    """Villages only find out that you're alive if somebody shows them, only people who know it take sides, and the silver
    only does what it should while you can feel them."""
    problems = []
    age, heat, homes, side, hears = {}, {}, {}, {}, set()
    current, tried, awake, leans, numb, question, given = {}, {}, {}, {}, {}, {}, {}
    for event in log:
        details, place = event.details, event.place
        cause = log[event.caused_by] if event.caused_by is not None else None
        wrong = None
        if "sender" not in details and "age" in details and event.who == place:
            age[place] = details["age"]
        if moves_in(event):
            homes[event.who] = place
            if "side" in details:
                side[event.who] = details["side"]
        elif is_gone(event):
            homes.pop(event.who)
        if event.what.startswith("was settled again by"):
            for known in (current, awake, leans, question, given):
                known.pop(place, None)
        if "current" in details:
            if details["current"]:
                if age.get(place) != ages.STEAMPUNK or cause.what != "hit a thick vein of silver" or place in awake or place in numb or event.year - tried.get(place, -99) < awakening.TRY_AGAIN:
                    wrong = "ran a current through silver it couldn't have found"
                current[place] = event.year
            else:
                if current.pop(place, None) != event.year - awakening.WAIT:
                    wrong = "stopped waiting for you too early, or too late"
                tried[place] = event.year
        if "awake" in details:
            if place in awake:
                wrong = "found out twice"
            if "told" in details:
                told = details["told"]
                if told in planet.VALLEY_OF and planet.VALLEY_OF[told] is planet.VALLEY_OF[place]:
                    fair = told in awake and told not in numb
                elif told in planet.VALLEY_OF:
                    fair = "awake" in log[cause.caused_by].details and cause.details["sender"] == told
                else:
                    fair = homes.get(told) == place and told in side
                if not fair:
                    wrong = "was told by someone who doesn't know, or isn't there"
            elif cause.who != "the planet" or not current.get(place, 999999) < event.year <= current[place] + awakening.WAIT:
                wrong = "found out by itself, without a current or without you"
            current.pop(place, None)
            awake[place] = event.id
        if "because" in details:
            if place not in awake or homes.get(event.who) != place or details["side"] == side.get(event.who):
                wrong = "picked a side without knowing about it, or picked the same one again"
            side[event.who] = details["side"]
        if "leans" in details:
            grown = [name for name in homes if homes[name] == place and name in side]
            if details["leans"] == leans.get(place) or place not in awake:
                wrong = "changed to what it already was"
            if details["leans"] and sum(side[name] == details["leans"] for name in grown) < awakening.MOST * len(grown):
                wrong = "leans to a side that most people there aren't on"
            leans[place] = details["leans"]
        if event.what.startswith("couldn't live with a ") and (side[event.who] == side[details["left"]] or homes[details["left"]] != place):
            wrong = "left somebody on their own side, or who wasn't there"
        if "numb" in details:
            if details["numb"] and cause.what != "went numb" or not details["numb"] and event.year != numb.pop(place) + awakening.NUMB_YEARS:
                wrong = "went numb without you, or for the wrong number of years"
            if details["numb"]:
                numb[place] = event.year
        if details.get("takes") and place in numb:
            wrong = "took strength from you where you can't feel it"
        if "given" in details and (cause.what != "offered silver" or cause.details["targets"] != [place] or place not in awake):
            wrong = "got silver that you didn't offer"
        if "question" in details:
            if place in question or place not in awake or place in numb or event.year % 10:
                wrong = "asked you something at the wrong time"
            question[place] = event.year
        if "heard" in details:
            asked = question.pop(place, None)
            if asked is None or (event.year < asked + awakening.WAIT if details["heard"] == "nothing" else cause.what != "answered" or cause.details["targets"] != [place] or details["heard"] != cause.details["answer"]):
                wrong = "heard an answer to nothing, or the wrong one"
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_famine(log):
    """A village begs when half of it could starve in a bad year and no friend can feed it, and stops only when
    most have enough again or a friend can."""
    problems = []
    food = {}
    trust = {}  # (village, other): how much it trusts the other one
    blocked = {}  # (village, other): "cut_off" and "war", when they're in the way
    homes = {}  # everyone alive, and their village
    begging = set()

    def has_help(place, low):
        for giver, taker in trust:
            if taker == place and trust[giver, taker] >= villager.TRADE_TRUST and not blocked.get((place, giver)):
                if sum(food[name] for name, home in homes.items() if home == giver) >= famine.PLENTY * famine.LOW_STORES * low:
                    return True
        return False

    def end_year(year, harvested):
        for place in harvested:
            here = [name for name, home in homes.items() if home == place]
            low = sum(food[name] < famine.LOW_STORES for name in here)
            helped = bool(here) and has_help(place, low)
            if here and low >= famine.BEG * len(here) and not helped and place not in begging:
                problems.append(f"Year {year}: {place} is running out of food and nobody said so")
            if low <= famine.ENOUGH * len(here) and place in begging:
                problems.append(f"Year {year}: {place} is still begging, but has enough food")
            elif helped and place in begging:
                problems.append(f"Year {year}: {place} is still begging, but a friend can feed it")

    year = 0
    harvested = set()
    for event in log:
        if event.year != year:
            end_year(year, harvested)
            year, harvested = event.year, set()
        details = event.details
        if event.who == "the weather":
            harvested.add(event.place)
        if event.what.startswith("was settled again by"):
            trust = {pair: amount for pair, amount in trust.items() if pair[0] != event.place}
        if "about" in details:
            pair = (event.place, details["about"])
            trust[pair] = trust.get(pair, 0) + details.get("trust", 0)
        if "cut_off" in details:
            ways = blocked.setdefault((event.place, details["cut_off"]), set())
            (ways.discard if details["by"] is None else ways.add)("cut_off")
        if "war" in details:
            blocked.setdefault((event.place, details["war"]), set()).add("war")
        if "peace_with" in details:
            blocked[event.place, details["peace_with"]].discard("war")
        if event.what in ("settled", "was born"):
            homes[event.who] = event.place
            food[event.who] = details["food"]
        elif event.who in homes or event.what.startswith("came home from "):
            food[event.who] += details.get("food", 0)
            other = details.get("to") or details.get("from")
            if other is not None:
                food[other] -= details.get("food", 0)
            if moves_in(event):
                homes[event.who] = event.place
            if is_gone(event):
                homes.pop(event.who)
        if "begging" in details:
            if details["begging"] == (event.place in begging):
                problems.append(f"Year {event.year}: {event.place} began or stopped begging twice")
            (begging.add if details["begging"] else begging.discard)(event.place)
    end_year(year, harvested)
    return problems


def came_over_the_hills(event, log):
    """Was this carried here from another valley by the people who got here this year?"""
    if "returned" in event.details:
        return True  # check_roads looks at these
    if "carried_by" not in event.details:
        return False
    # the traders or the family can only bring something that was there before they left
    way = log[event.details["carried_by"]]
    if "sender" not in way.details:
        way = log[way.caused_by]  # they found an empty village, and settled it
    return way.year == event.year and way.place == event.place and "sender" in way.details and event.caused_by < log[way.caused_by].id


def check_roads(log, trips, ways):
    """Everyone who sets out gets somewhere, on time, and nobody is in two places. Armies are slower than letters, and only turn back for a reason."""
    problems = []
    age = {}
    away = {}  # everyone who's on the road, and the journey they're on
    food = {}
    at_war = {}  # (village, a faraway village): the event where it went to war
    heard = {}  # the same: "war" or "peace", whichever it heard last
    last = log[-1].year
    by_event = {trip.event: trip for trip in trips}
    got_there = {event.caused_by: event for event in log if "returned" in event.details or "sender" in event.details and event.caused_by in by_event}
    for trip in trips:
        left = log[trip.event]
        army = log[left.details["marched"]] if "marched" in left.details else left  # an army goes home the way it came
        by = left.details.get("by", roads.FOOT)
        years = marches.years_on_the_way(trip.origin, trip.to, army.details["pace"]) if trip.kind == "army" else roads.years_by(by, trip.origin, trip.to)
        wrong = None
        if "home_from" in left.details:
            if by != log[log[left.caused_by].caused_by].details.get("by", roads.FOOT) and "robbed" not in left.details:
                wrong = "didn't go home the way it came"
        elif trip.kind != "army" and by != (roads.FOOT if trip.kind == "builders" else roads.fastest(ways, trip.origin, trip.to, trip.sent)):
            wrong = "didn't take the fastest way there was"
        if trip.until is not None:
            if trip.kind != "army" or trip.event in got_there or not trip.sent < trip.until < trip.arrives:
                wrong = "turned back at the wrong time"
        elif "army_of" in left.details and trip.ends == 0:
            if trip.arrives - trip.sent != round(trip.begins * years, 6):
                wrong = "didn't take as long to walk back as it took to get there"
        elif trip.arrives - trip.sent != years:
            wrong = "walked at the wrong speed"
        if trip.until is None and trip.arrives <= last and (trip.event not in got_there or got_there[trip.event].year != trip.arrives):
            wrong = "never got there, or got there in the wrong year"
        if wrong:
            problems.append(f"Year {trip.sent}: the {trip.kind} from {trip.origin} to {trip.to} {wrong}")
    for event in log:
        details = event.details
        pair = (event.place, details.get("foe") or details.get("no_foe") or details.get("sender"))
        wrong = None
        if event.what.startswith("was settled again by"):
            at_war = {key: start for key, start in at_war.items() if key[0] != event.place}
            heard = {key: news for key, news in heard.items() if key[0] != event.place}
        if "age" in details and event.who == event.place:
            age[event.place] = details["age"]
        if "believes" in details:
            heard[pair] = details["believes"]
        if event.what.startswith(journeys.AWAY):
            if event.who in away:
                wrong = "set out twice"
            away[event.who] = event.caused_by
        elif event.who in away:
            if event.what == "settled":
                if details.get("away") is None:
                    wrong = "turned up from nowhere"
                away.pop(event.who)
            elif event.what.startswith("came home from "):
                if log[event.caused_by].details["returned"] != away.pop(event.who):
                    wrong = "came home with the wrong army"
            elif event.what == villager.DIED_AWAY:
                if log[event.caused_by].caused_by != away.pop(event.who):
                    wrong = "died in a battle they weren't in"
            else:
                wrong = f"{event.what} while on the road"
        if "foe" in details:
            if pair in at_war or event.caused_by is None or planet.distance(*pair) == 0:
                wrong = "went to war for no reason, or twice"
            at_war[pair] = event.id
        if "no_foe" in details and at_war.pop(pair, None) is None:
            wrong = "made peace without a war"
        if "marching_to" in details:
            if (event.place, details["marching_to"]) not in at_war or sum(e.caused_by == event.id and e.what.startswith(journeys.AWAY) for e in log[event.id:event.id + 20]) != details["army"]:
                wrong = "sent an army without a war, or lost count of it"
        if "surprised" in details:
            if details["surprised"] != (heard.get(pair) != "war"):
                wrong = "was surprised by something it had heard about, or the other way around"
            if details["winner"] not in pair:
                wrong = "had a battle won by somebody who wasn't there"
        if "caught" in details:
            army = log[event.caused_by]
            arrives = army.year + marches.years_on_the_way(army.place, event.place, army.details["pace"])
            if age.get(event.place) != ages.STEAMPUNK or army.details["pace"] == ages.AIRSHIP_PACE or not army.year < event.year < arrives or heard.get((event.place, army.place)) != "war" and (event.place, army.place) not in at_war:
                wrong = "caught an army without an airship, at the wrong time, or without knowing about the war"
            if details["winner"] == army.place and army.details["arms"] not in arms.GUNS:
                wrong = "had its airship shot down by people without guns"
            if (by_event[army.id].until is None) != (details["winner"] == army.place):
                wrong = "caught an army, and it went on as if nothing had happened"
        if "marched" in details and event.place == details["army_of"]:
            recall = log[event.caused_by]
            if recall.details.get("called") != details["marched"] or event.year != 2 * recall.year - log[details["marched"]].year:
                wrong = "turned back without a message, or before one could have caught up"
        if event.what == "gave food to the traders":
            food[event.caused_by] = food.get(event.caused_by, 0) - details["food"]
        if event.what == "got food from the traders":
            load = log[event.caused_by].caused_by
            food[load] -= details["food"]
            if food[load] < 0:
                wrong = "got more food than the traders were given"
        if wrong:
            problems.append(f"Year {event.year}: {event.who} {wrong}")
    return problems


def check_ways(log, ways):
    """Every road, ship and airship in the list is in the log too. They're made by people who know how, for a reason, and break when they should."""
    problems = []
    listed = {}  # everything the ways say happened: (year, valley or village, what)
    def expect(year, where, what):
        listed[year, where, what] = listed.get((year, where, what), 0) + 1
    for way in ways:
        if way.kind == roads.ROAD:
            if way.opened is not None:
                if way.opened != way.began + planet.distance(way.origin, way.to):
                    problems.append(f"Year {way.began}: the road from {way.origin} to {way.to} took the wrong time to build")
                expect(way.opened, way.to, "road_from")
            for valley, broke, mended in way.breaks:
                expect(broke, valley.name, "road_broke")
                if mended is not None:
                    expect(mended, valley.name, "road_mended")
        else:
            expect(way.began, way.origin, "ships" if way.kind == roads.SHIP else "route")
            if way.closed is not None:
                listed[way.closed, way.origin, "grounded"] = 1  # they all stop at once
    roads_between = [frozenset((planet.VALLEY_OF[way.origin].name, planet.VALLEY_OF[way.to].name)) for way in ways if way.kind == roads.ROAD and way.opened is not None]
    if len(set(roads_between)) != len(roads_between):
        problems.append("two valleys have two roads between them")
    logged = {}
    age = {}
    markets = {}  # each valley, and its market town
    visits = {}  # the years traders came to each village, or came home
    for event in log:
        details = event.details
        wrong = None
        if "age" in details and event.who == event.place:
            age[event.place] = details["age"]
        if event.what.startswith("was settled again by"):
            markets = {valley: name for valley, name in markets.items() if name != event.place}
            visits[event.place] = []
        if "sender" in details and not details.get("unread") and "goods" in log[event.caused_by].details and "robbed" not in log[event.caused_by].details:
            visits.setdefault(event.place, []).append((event.year, details["sender"]))
        for what in ("road_from", "road_broke", "road_mended", "ships", "route", "grounded"):
            if what in details:
                where = planet.VALLEY_OF[event.place].name if what in ("road_broke", "road_mended") else event.place
                logged[event.year, where, what] = logged.get((event.year, where, what), 0) + 1
        now = age.get(event.place, ages.STONE)
        if "road_to" in details:
            came = [year for year, sender in visits.get(event.place, []) if planet.VALLEY_OF[sender] is planet.VALLEY_OF[details["road_to"]] and year > event.year - roads.REMEMBERED]
            if now == ages.STONE or len(came) < roads.ROAD_VISITS or planet.distance(event.place, details["road_to"]) > roads.ROAD_REACH:
                wrong = "began a road without a reason, or without the tools for it"
        if "road_broke" in details and log[event.caused_by].what != "shook the ground":
            wrong = "lost a road, and you hadn't shaken it"
        if "road_mended" in details and (now == ages.STONE or log[event.caused_by].details.get("road_broke") != details["road_mended"]):
            wrong = "mended a road that wasn't broken"
        if "ships" in details and (now not in (ages.RENAISSANCE, ages.STEAMPUNK) or not planet.has_sea(event.place)):
            wrong = "built ships too early, or too far from the sea"
        if "route" in details and now != ages.STEAMPUNK or "grounded" in details and now == ages.STEAMPUNK:
            wrong = "flew without engines, or stopped while it had them"
        if "market" in details:
            valley = planet.VALLEY_OF[event.place].name
            if details["market"] and (valley in markets or now == ages.STONE or sum(year > event.year - roads.MARKET_YEARS for year, _ in visits.get(event.place, [])) < roads.MARKET_VISITS):
                wrong = "became a market town for no reason, or when there was one already"
            if not details["market"] and markets.get(valley) != event.place:
                wrong = "closed a market it didn't have"
            if details["market"]:
                markets[valley] = event.place
            else:
                markets.pop(valley, None)
        if "market_food" in details and markets.get(planet.VALLEY_OF[event.place].name) != event.place:
            wrong = "sold food at a market it didn't have"
        if wrong:
            problems.append(f"Year {event.year}: {event.place} {wrong}")
    if logged != listed:
        problems.append("the roads, ships and airships don't match the log")
    return problems


def check_letters(log, mail, trips, ways):
    """No village knows anything about another valley before a letter could have got there, and every letter gets there once."""
    problems = []
    arrived = {}  # each letter's event and who got it, and the year they did
    knows = set()  # (village, a village it knows about)
    homes = {}  # everyone alive, and their village
    walks = {trip.event for trip in trips}
    foggy = {(event.details["valley"], event.year + i) for event in log if event.what == "sent a fog" for i in range(whispers.FOG_YEARS)}

    def after_fog(place, year):
        """A letter that should get there this year waits for the fog to lift."""
        while (planet.VALLEY_OF[place].name, year) in foggy:
            year += 1
        return year

    for event in log:
        details = event.details
        wrong = None
        if moves_in(event):
            homes[event.who] = event.place
        elif is_gone(event):
            homes.pop(event.who)
        if event.what.startswith("was settled again by"):
            knows = {pair for pair in knows if pair[0] != event.place}
        if "sender" in details:
            sent = log[event.caused_by]
            if "pace" in sent.details:
                years = marches.years_on_the_way(sent.place, event.place, sent.details["pace"])
            elif sent.id in walks or "answers" in sent.details:
                years = roads.years_by(sent.details.get("by", roads.FOOT), sent.place, event.place)
            else:
                years = roads.years_between(ways, sent.place, event.place, sent.year)
            if sent.place != details["sender"] or sent.year != details["sent"] or event.year != (sent.year + years if sent.id in walks else after_fog(event.place, sent.year + years)):
                wrong = "got a letter too early, too late, or from the wrong village"
            if planet.VALLEY_OF[sent.place] is planet.VALLEY_OF[event.place]:
                wrong = "got a letter from its own valley"
            if (sent.id, event.place) in arrived:
                wrong = "got the same letter twice"
            if sent.id not in walks:
                arrived[sent.id, event.place] = event.year
            if "knows" in details:
                knows.add((event.place, details["knows"]))
            if not details.get("unread") and event.place not in homes.values():
                wrong = "read a letter with nobody there"
        elif "words" in details and not any(place == event.place for place, other in knows):
            wrong = "wrote a letter without knowing anybody"
        # nothing else may reach across the hills
        elif event.caused_by is not None and event.place in planet.VALLEY_OF and "caught" not in details and not came_over_the_hills(event, log):  # check_roads looks at armies in the hills
            cause = log[event.caused_by]
            there = planet.VALLEY_OF[cause.place].name if cause.place in planet.VALLEY_OF else cause.details.get("valley")
            # a child can hear you from anywhere, and then you can tell them where a custom really came from
            hears = event.what == "began to hear the planet" or event.what.startswith("learned the real reason they ") or "lights" in details  # and the light gets there through you
            if there not in (None, planet.VALLEY_OF[event.place].name) and not hears:
                wrong = f"{event.what}, because of something in another valley"
        if wrong:
            problems.append(f"Year {event.year}: {event.place} {wrong}")
    for letter in mail:
        event = letter.event
        limit = letters.reach(event.what, event.details)
        to = letter.to.removeprefix(letters.LOST_ON_THE_WAY)
        if to in planet.VALLEY_OF and limit is not None and roads.years_between(ways, event.place, to, event.year) > limit:
            problems.append(f"Year {event.year}: news from {event.place} went too far")
        if to != letter.to and (limit is None or not event.year < letter.arrives <= event.year + roads.years_between(ways, event.place, to, event.year)):
            problems.append(f"Year {event.year}: a letter from {event.place} got lost that shouldn't have, or in the wrong place")
        if to != letter.to and news.update_belief(event, None) is not None:
            problems.append(f"Year {event.year}: news from {event.place} about war or peace got lost")
    last = log[-1].year
    if sorted((letter.event.id, letter.to) for letter in mail if letter.arrives <= last and letter.to in planet.VALLEY_OF) != sorted(arrived):
        problems.append("a letter got lost, or came from nowhere")
    return problems


def check_valley(log, people, name):
    """Everything that has to be true inside one valley."""
    people = [person for person in people if planet.VALLEY_OF[person.village].name == name]
    checks = [check_villages, check_customs, check_habits, check_silver, check_land, check_surprises, check_wars, check_ages, check_arms, check_faith, check_digs, check_nights, check_whispers, check_awakening, check_famine]
    return check_houses(log, people) + [problem for check in checks for problem in check(log)]


def check_seed(seed):
    acts = pick_acts(seed)
    mail = []
    trips = []
    ways = []
    lives = []
    log, people, villages = quiet_run(seed, acts, mail, trips, ways, lives)
    problems = villager.check_rules(log) + check_acts(log, acts, lives) + check_life(log, lives) + check_letters(log, mail, trips, ways) + check_roads(log, trips, ways) + check_ways(log, ways)
    for name, valley_log in planet.logs_by_valley(log).items():
        problems += check_valley(valley_log, people, name)
    if villager.rebuild(log) != people or villager.rebuild_villages(log) != villages:
        problems.insert(0, "the villages rebuilt from the log don't match the real ones")
    if (log, people, villages) != quiet_run(seed, acts):
        problems.insert(0, "two runs gave different histories")
    # Going back relies on this: a new act must never change the years before it.
    years_before = (len(acts) - 1) * 10
    if quiet_run(seed, acts[:-1])[0] != [event for event in log if event.year <= years_before]:
        problems.insert(0, "the last act changed the years before it")
    return seed, acts, problems


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    bad_seeds = 0
    with Pool() as pool:  # one worker for each CPU core
        for seed, acts, problems in pool.imap(check_seed, range(count), chunksize=10):
            if problems:
                bad_seeds += 1
                if bad_seeds <= 5:
                    print(f"Seed {seed}, acts {', '.join(acts)}: {problems[0]} ({len(problems)} problems)")
    print(f"Checked {count} seeds twice each, with varied acts. {bad_seeds} had problems.")
    return 1 if bad_seeds else 0


if __name__ == "__main__":
    sys.exit(main())
