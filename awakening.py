"""The Awakening: people find out that the silver is your nerves, and can't agree about what to do.

Finding out   A Steampunk village that drills for your heat might hit a thick vein of silver, and run a current through it. The
              deeper it has dug, the likelier that is (vein_chance). Every vein you have lights up, in every valley. Then they
              wait ten years to see what you do. The first thing you do that they notice teaches them what you are:
                hurt   you shook, or did anything else that harmed them. You flinched, so you're alive and can be hurt
                kind   you sent rain, or did anything else gentle. You're alive, and you like them
              If you do nothing, their scholars write it off as a strange kind of metal, and nobody there tries it
              again for TRY_AGAIN years. So a village can miss it, and so can the whole planet.
              A village that finds out writes to everyone it knows. Not everyone believes the letter.

Two sides     Every grown-up in a village that knows picks a side:
                Listener   takes only what you offer
                Driller    goes and gets it
              pulls() adds up what moves them: how you've treated them, how you reacted to the current (the biggest pull),
              and whether they're hungry or at war. What you did or said lately counts too (SWAY_YEARS).
              The same reaction doesn't move everyone the same way. If you flinched, the kind ones feel sorry for you, and the
              others are scared. If you were kind, the others think that you won't mind.
              They can change their minds later. Two sides in one house don't always stay in one house, and
              when a village belongs to the other side, some people move to one that belongs to theirs.
              A village where most people agree lives by it. Listeners close the mine and shut down the engines, and Drillers dig.
              While they have a mine open, the Drillers there drain you (life.py). They have to stop as soon as there are enough
              Listeners in their village (shut_down in draining.py).

There are three things you can only do to somebody who knows you're there:

Offer    "offer:Low Tansy". You push silver up out of the ground. Tools are better for GIVEN_YEARS years, and more people want to be
         Listeners. But the Drillers might go and look for where it came from.
Go numb  "numb:Low Tansy". You stop feeling anything under one village for NUMB_YEARS years. Whatever they dig there costs you nothing,
         and the silver does nothing for them. Their lights go out, and the Listeners can't find you.
Answer   "answer:Low Tansy/yes" or "/no". In the last year of a turn, a village might ask you something through the silver
         (QUESTIONS). You don't have to tell the truth, and you don't have to say anything.

It has its own random numbers, so a world where nobody finds out goes on just as it would have.
"""
import ages
import beliefs
import customs
import draining
import faith
import planet
import silver
import whispers

LISTENER, DRILLER = "Listener", "Driller"
KIND, HURT = "kind", "hurt"
FOUND = {KIND: "found out that the planet is alive, and that it's kind", HURT: "found out that the planet is alive, and that it can be hurt"}
IS = {KIND: "alive and kind", HURT: "alive and can be hurt"}

HARDEST = 12        # each time they drill, they hit a vein one time in this many, less how hot and how deep they've dug
LIKELIEST = 3       # but never more than one time in this many
WAIT = 10           # how long they watch for what you'll do
TRY_AGAIN = 30
SAW_LIGHTS = 3      # one in this many people who thought you were a rock can't explain the lights
BELIEVED = {"dig wells": 1 / 6}  # how often a village believes a letter that says you're alive, if it isn't this:
BELIEVES = 1 / 3
SHOWN = 15          # one in this many years, a village sees for itself what its neighbors have found
TELLS = 4           # and one in this many, somebody who moved in from a place that knows persuades everyone

LESSON = 3          # how hard your reaction to the current pulls
TOLD = 2            # and how hard it pulls if they only heard about it
OWN_WAY = 1         # kind people feel sorry for you if you flinched, and the others think that a kind planet won't mind
TREATED = {"kind": 2, "cruel": -2, "forgetful": -1}
HEARS = 3           # someone who can hear you never has to wonder
HUNGRY, AT_WAR = 2, 1
SWAY = 2
SWAY_YEARS = 20
RETHINK = 12        # one in this many people thinks it over each year
MOVED_BY_YOU = 3    # and one in this many when you do something here
SURE = 2            # it takes this much to change sides

MOST = 2 / 3        # when this share of the grown-ups agrees, it's what the village is
NO_LONGER = 1 / 2   # until fewer than this do
QUARREL = 8         # one in this many years, a house with both sides in it breaks up
MOVE_OUT = 12       # and one in this many years, some people go and live with their own side
FEWEST_MOVE = 3
MOST_MOVE = 8
STAY = 6            # nobody leaves if there would be fewer grown-ups than this
STOPS = 3           # one in this many years, Listeners close the mine or shut down the engines
SAME, DIFFERENT = 3, 6  # how much trust moves when the neighbors turn out to be on your side, or not

GIVEN_YEARS = 10
GIVEN_FOOD = 1      # how much more a bad harvest brings
MORE = 3            # one in this many times, the Drillers go and look for the rest
NUMB_YEARS = 20
LOST = 2            # one in this many Listeners thinks you've forgotten them

ASKERS = 5
ASKS = 3            # one in this many turns, a village asks you something
REMEMBERS = 60      # they'll ask about something you did up to this many years ago
QUESTIONS = {"hurt": "Does it hurt when we dig?", "meant": "Did you mean to hurt us?", "war": "Are we right to fight {against}?",
             "sides": "Are the {side}s right?", "hungry": "Did you know that we're hungry?", "dead": "Do our dead go back to you?",
             "love": "Do you love us?", "miss": "Would you miss us if we left?", "others": "Are there others like you?"}
WHAT_YOU_FEEL = ("love", "miss", "dead", "hungry")  # "yes" makes some people think you're kind, and "no" hurts


def one_in(rng, n):
    return rng.randint(1, n) == 1


def grown(people):
    return ages.grown(people)


# ---- what a village knows ----

def forget(village):
    """New people in an empty village don't know any of it."""
    village.awake = village.lesson = village.current = village.leans = village.leans_since = village.swayed = village.given = village.question = None
    village.sides = {}


def remember(village, event):
    """Change what a village knows the way this event says. The simulation and rebuild_villages both use it."""
    details = event.details
    if "current" in details:
        village.current = event.id if details["current"] else None
        if not details["current"]:
            village.written_off = event.id
    if "awake" in details:
        village.awake, village.lesson, village.current = event.id, details["awake"], None
    if "leans" in details:
        village.leans, village.leans_since = details["leans"], event.id
    if "sways" in details:
        village.swayed = event.id
    if "given" in details:
        village.given = event.id
    if "numb" in details:
        village.numb = event.id if details["numb"] else None
    if "question" in details:
        village.question = event.id
    if "heard" in details:
        village.question = None
    if "side_of" in details:
        village.sides[details["side_of"]] = details["their_side"]


def happen(here, what, caused_by, **details):
    event = here.note(what, caused_by, **details)
    remember(here.village, event)
    return event


def more_food(village, year, log):
    return GIVEN_FOOD if village.given is not None and village.numb is None and year - log[village.given].year <= GIVEN_YEARS else 0


# ---- finding out ----

def vein_chance(village):
    return max(LIKELIEST, HARDEST - village.heat - village.depth)


def drill(here, rng):
    """They've just dug deeper. Is there anything down there?"""
    village = here.village
    drilled = village.last_drill
    if village.age != ages.STEAMPUNK or drilled is None or here.log[drilled].year != here.year or village.numb is not None:
        return
    if village.written_off is not None and here.year - here.log[village.written_off].year < TRY_AGAIN or not one_in(rng, vein_chance(village)):
        return
    vein = here.note("hit a thick vein of silver", drilled)
    here.world.currents.append(happen(here, "ran a current through the silver", vein.id, current=True))


def see_the_lights(here, rng):
    """The year after somebody somewhere ran a current through you. You're lit up under this village too."""
    for current in here.world.currents:
        if current.year != here.year - 1 or current.place == here.name or not grown(here.people()):
            continue
        lit = here.note("saw the ground light up, and didn't know why" if here.village.awake is None else "saw the ground light up", current.id, lights=current.place)
        for person in grown(here.people()):
            if person.belief == "a rock" and one_in(rng, SAW_LIGHTS):
                beliefs.change(person, here.year, "couldn't explain the lights in the ground", lit.id, here.add, belief="unsure")


def wait_for_you(here, act):
    """They're watching to see what you do. The first thing they notice is the answer."""
    village = here.village
    current = here.log[village.current]
    if here.year == current.year:
        return
    if faith.sees(act, village):
        lesson = HURT if faith.hurts(act, village) or act.what in ("shook the ground", "sent a fog", "went numb") else KIND
        wake(here, FOUND[lesson], lesson, act.id)
    elif here.year >= current.year + WAIT:
        silences = [event.id for event in here.log if event.what == "stayed silent" and event.year > current.year]
        happen(here, "wrote off the silver as a strange kind of metal", silences[0] if silences else current.id, current=False)


def wake(here, what, lesson, caused_by, **details):
    """From now on, everyone here knows. Nobody can say that you're a rock anymore."""
    woke = happen(here, what, caused_by, awake=lesson, **details)
    for person in here.people():
        if person.belief == "a rock":
            beliefs.change(person, here.year, "couldn't call the planet a rock anymore", woke.id, here.add, belief="unsure")


def hear(here, got, event, rng):
    """A letter says that you're alive, or which side a faraway village is on. event is what they did, years ago."""
    village = here.village
    if "leans" in event.details:
        got.details.update(side_of=event.place, their_side=event.details["leans"])
        remember(village, got)
    if "awake" not in event.details or village.awake is not None or village.current is not None:
        return
    if rng.next() < BELIEVED.get(village.habit, BELIEVES):
        wake(here, f"believed {event.place}, that the planet is {IS[event.details['awake']]}", event.details["awake"], got.id, told=event.place)
    else:
        here.note(f"didn't believe what {event.place} said about the planet", got.id)


def learn_from_others(here, villages, homes, rng):
    """From the neighbors, who can show them, or from somebody who came from a place that knows."""
    village = here.village
    if village.current is not None:
        return
    adults = grown(here.people())
    knowing = [person for person in adults if person.side is not None]
    if knowing and (len(knowing) >= len(adults) / 2 or one_in(rng, TELLS)):
        teller = rng.choice(knowing)
        lesson = KIND if teller.side == LISTENER else HURT
        wake(here, f"heard from {teller.name} that the planet is {IS[lesson]}", lesson, teller.side_since, told=teller.name)
        return
    for other in villages:
        if other is not village and other.awake is not None and other.numb is None and ages.can_trade(village, other, homes, 0) and one_in(rng, SHOWN):
            wake(here, f"was shown by {other.name} that the planet is {IS[other.lesson]}", other.lesson, other.awake, told=other.name)
            return


# ---- two sides ----

def pulls(person, village, year, log):
    """Everything that moves this person: how much, what kind of thing it is, and the event. More than 0 pulls toward the Listeners."""
    found = []
    lesson = TOLD if "told" in log[village.awake].details else LESSON
    if village.lesson == KIND:
        found.append((lesson if person.kind else -OWN_WAY, "lesson", village.awake))
    else:
        found.append((OWN_WAY if person.kind else -lesson, "lesson", village.awake))
    if person.belief in TREATED:
        found.append((TREATED[person.belief], "you", person.believed_since))
    if person.hears is not None:
        found.append((HEARS, "hears", person.hears))
    if village.begging is not None:
        found.append((-HUNGRY, "hunger", village.begging))
    war = next((war.since for war in village.wars.values()), None) or next(iter(village.foes.values()), None)
    if war is not None:
        found.append((-AT_WAR, "war", war))
    if village.swayed is not None and year - log[village.swayed].year <= SWAY_YEARS:
        found.append((log[village.swayed].details["sways"], "lately", village.swayed))
    return found


def take_side(here, person, side, found, what):
    """The strongest thing that pulled them that way is the reason."""
    way = 1 if side == LISTENER else -1
    amount, because, event = max(found, key=lambda pull: pull[0] * way)
    if amount * way <= 0:
        because, event = "themselves", here.village.awake  # nothing did, so it's just who they are
    person.side = side
    person.side_since = here.add(here.year, here.name, person.name, what, event, {"side": side, "because": because}).id


def pick_sides(here, act, rng):
    village = here.village
    noticed = faith.sees(act, village)
    for person in grown(here.people()):
        first = person.side is None
        if not first and not one_in(rng, MOVED_BY_YOU if noticed else RETHINK):
            continue
        found = pulls(person, village, here.year, here.log)
        score = sum(amount for amount, _, _ in found) + rng.randint(-1, 1)
        side = LISTENER if score > 0 or score == 0 and person.kind else DRILLER
        if first:
            take_side(here, person, side, found, f"became a {side}")
        elif side != person.side and abs(score) >= SURE:
            take_side(here, person, side, found, f"went over to the {side}s")


def lean(here, villages, homes):
    """What the village is, when most of it agrees."""
    village = here.village
    adults = grown(here.people())
    share = {side: sum(person.side == side for person in adults) / len(adults) for side in (LISTENER, DRILLER)}
    side = next((side for side in share if share[side] >= MOST), None)
    if side == village.leans or side is None and share[village.leans] >= NO_LONGER:
        return
    last = max(person.side_since for person in adults if side is None or person.side == side)
    if side is None:
        happen(here, f"wasn't a village of {village.leans}s anymore", last, leans=None)
        return
    leaning = happen(here, f"became a village of {side}s", last, leans=side)
    for other in villages:
        if other is village or other.leans is None or not ages.can_trade(village, other, homes, -20):
            continue
        for one, two in [(village, other), (other, village)]:
            if other.leans == side:
                here.feel(one, two, f"was glad that {two.name} felt the same about the silver", leaning.id, trust=SAME, fear=0)
            else:
                here.feel(one, two, f"couldn't stand what {two.name} thought about the silver", leaning.id, trust=-DIFFERENT, fear=0)


def live_by_it(here, villages, homes, rng):
    """Listeners stop taking. What Drillers do is in silver.py, because digging is what mines are for."""
    village = here.village
    sides = [person.side for person in here.people()]
    drillers = sides.count(DRILLER)
    if village.mine and drillers and draining.shut_down(sides.count(LISTENER), drillers):
        why = max(person.side_since for person in here.people() if person.side == LISTENER)
        shut = silver.close(village, "shut its drills down", village.name, why, here.year, here.add)
        shut.details["outnumbered"] = [sides.count(LISTENER), drillers]
    if village.leans != LISTENER:
        return
    if village.mine and one_in(rng, STOPS):
        silver.close(village, "closed its silver mine", village.name, village.leans_since, here.year, here.add)
    if village.age == ages.STEAMPUNK and one_in(rng, STOPS):
        after = ages.without_engines(village, ages.can_still_make(village, villages, homes, here.year, here.log), here.log)
        ages.become(village, after, "shut down its engines, because the Listeners asked", village.leans_since, here.year, here.log, here.add)


def break_up(here, rng, move_house):
    """One house with both sides in it. Whoever has fewer people there on their side leaves."""
    if not one_in(rng, QUARREL):
        return
    houses = {}
    for person in grown(here.people()):
        houses.setdefault(person.house, []).append(person)
    split = [people for people in houses.values() if len({person.side for person in people}) == 2]
    if not split:
        return
    people = rng.choice(split)
    sides = [[person for person in people if person.side == side] for side in (LISTENER, DRILLER)]
    few, many = sorted(sides, key=len)
    leaver, other = rng.choice(few), rng.choice(many)
    couple = next(((one, two) for one in few for two in many if one.married_to == two.name), None)
    if couple is not None:
        leaver, other = couple
    quarrel = here.add(here.year, here.name, leaver.name, f"couldn't live with a {other.side} anymore, and left {other.name}", max(leaver.side_since, other.side_since), {"left": other.name})
    # with their own side, if anyone has room
    friends = [house for house in houses if house != leaver.house and all(person.side == leaver.side for person in houses[house])]
    move_house(leaver, friends, here.year, quarrel.id)


def move_out(here, villages, homes, rng, move, found_village):
    """Some of the smaller side go and live with people who think like them, or start again somewhere empty."""
    import journeys
    village = here.village
    if village.leans is None or not one_in(rng, MOVE_OUT):
        return
    side = DRILLER if village.leans == LISTENER else LISTENER
    unhappy = [person for person in grown(here.people()) if person.side == side and person.sick is None]
    if len(unhappy) < FEWEST_MOVE or len(grown(here.people())) - len(unhappy[:MOST_MOVE]) < STAY:
        return
    leavers = unhappy[:MOST_MOVE]
    why = max(person.side_since for person in leavers)
    count = f"{len(leavers)} of its {side}s"
    for other in villages:
        if other is not village and other.leans == side and ages.can_trade(village, other, homes, 0):
            left = here.note(f"saw {count} leave to live in {other.name}", why, sided=side)
            for person in leavers:
                move(person, other.name, here.year, left.id)
            return
    far = [name for name in village.sides if village.sides[name] == side and name not in village.foes]
    if far:
        to = min(far, key=lambda name: planet.distance(village.name, name))
        left = here.note(f"saw {count} leave for {to}", why, leaving=len(leavers), sided=side, **ages.carries(village))
        journeys.set_out(here, "family", left, to, travelers=leavers)
        return
    found_village(village, here.year, f"saw {count} leave to live by themselves", why, leavers)


# ---- what you can do, now that they know ----

def offer(here, act, rng):
    village, year = here.village, here.year
    if village.awake is None:
        here.note("found silver lying on the ground, and didn't know what it was for", act.id)
        return
    gift = happen(here, "was given silver by the planet", act.id, given=True, sways=SWAY)
    for person in grown(here.people()):
        if person.grudge > 0:
            beliefs.change(person, year, "forgave the planet a little", gift.id, here.add, grudge=-1)
        elif whispers.could_be_kind(person) and one_in(rng, 2):
            whispers.rethink(person, "kind", "thought the planet must love them, to give them silver", gift.id, year, here.add)
    adults = grown(here.people())
    drillers = sum(person.side == DRILLER for person in adults)
    if drillers >= len(adults) / 3 and len(adults) >= ages.SMITHS and not village.mine and village.depth < silver.DEEPEST and village.leans != LISTENER and one_in(rng, MORE):
        more = here.note("went looking for where the silver had come from", gift.id)
        village.mine = True
        village.mine_since = here.note("opened a silver mine", more.id, mine=True).id


def go_numb(here, act, rng):
    village = here.village
    numb = happen(here, "couldn't feel the planet anymore" if village.awake is not None else "went quiet underfoot, and nobody noticed", act.id, numb=True, sways=-SWAY)
    for person in here.people():
        if person.side == LISTENER and person.belief in ("kind", "unsure") and one_in(rng, LOST):
            whispers.rethink(person, "forgetful", "listened, and there was nothing there", numb.id, here.year, here.add)


def answer(here, villages, act, rng):
    village, said, year = here.village, act.details["answer"], here.year
    if village.question is None:
        here.note(f"heard the planet say {said}, and nobody had asked it anything", act.id)
        return
    asked = here.log[village.question].details
    about, yes = asked["question"], said == "yes"
    toward = {"hurt": yes, "meant": not yes, "sides": yes == (asked.get("side") == LISTENER), "others": not yes}  # does this answer make people want to stop digging?
    toward.update(dict.fromkeys(WHAT_YOU_FEEL, yes))
    sways = {} if about == "war" else {"sways": SWAY if toward[about] else -SWAY}
    heard = happen(here, f"heard the planet say {said}", act.id, heard=said, asked=village.question, **sways)
    if about == "war":
        about_the_war(here, villages, asked["against"], yes, heard)
    for person in grown(here.people()):
        if about == "meant" and yes:
            if person.belief != "cruel" and one_in(rng, 2):
                whispers.rethink(person, "cruel", "would never forget what the planet had said", heard.id, year, here.add)
        elif about == "meant" and person.grudge > 0:
            beliefs.change(person, year, "believed that the planet hadn't meant to hurt them", heard.id, here.add, belief="unsure" if person.grudge == 1 and person.belief == "cruel" else None, grudge=-1)
        elif about in WHAT_YOU_FEEL and yes or about == "others":
            if whispers.could_be_kind(person) and one_in(rng, 3):
                whispers.rethink(person, "kind", "felt sorry for the planet, all by itself" if not yes else "believed what the planet had said", heard.id, year, here.add)
        elif about in WHAT_YOU_FEEL and person.belief in ("kind", "unsure") and one_in(rng, 2):
            whispers.rethink(person, "forgetful", "would never forget what the planet had said", heard.id, year, here.add)


def about_the_war(here, villages, enemy, right, heard):
    """If you say that they're right, they hate the other side more. If you say that they're wrong, it might be the end of the war."""
    import marches
    import war
    village = here.village
    if enemy in village.foes:
        if not right and not marches.just_left(here, enemy):
            marches.make_peace(here, enemy, f"made peace with {enemy}", heard.id)
    elif enemy in village.wars:
        other = next(other for other in villages if other.name == enemy)
        if right:
            here.feel(village, other, f"was sure that it was right to fight {enemy}", heard.id, trust=-SWAY, fear=-SWAY)
            return
        for one, two in [(village, other), (other, village)]:
            here.feel(one, two, f"made peace with {two.name}", heard.id, trust=3 + max(0, -one.feelings[two.name].trust), fear=-3)
        war.stop(villages, village.wars[enemy].since, heard.id, here.year, here.add)


def ask(here, rng):
    """One question, in the last year of a turn, so that you can answer it in the next one."""
    village, log = here.village, here.log
    if len(grown(here.people())) < ASKERS or not one_in(rng, ASKS):
        return
    causes = dict.fromkeys(["love", "miss", "others"], village.awake)
    if village.mine or village.age == ages.STEAMPUNK:
        causes["hurt"] = village.mine_since if village.mine else village.age_since
    harm = next((event for event in reversed(log) if event.who == "the planet" and event.what in ("shook the ground", "sent a storm", "melted the river", "raised a mountain", "sent a sickness") and faith.hurts(event, village)), None)
    if harm is not None and here.year - harm.year <= REMEMBERS:
        causes["meant"] = harm.id
    enemies = {**{name: war.since for name, war in village.wars.items()}, **village.foes}
    if enemies:
        causes["war"] = next(iter(enemies.values()))
    if village.begging is not None:
        causes["hungry"] = village.begging
    if village.leans is None:
        causes["sides"] = village.leans_since or village.awake
    buried = [event for event in reversed(log) if event.year > here.year - 10 and event.place == village.name and customs.is_death(event)]
    if buried:
        causes["dead"] = buried[0].id
    before = [event.details["question"] for event in log if event.place == village.name and "question" in event.details][-3:]
    about = rng.choice([about for about in QUESTIONS if about in causes and about not in before] or ["others"])
    details = {"against": next(iter(enemies))} if about == "war" else {"side": rng.choice([LISTENER, DRILLER])} if about == "sides" else {}
    happen(here, f"asked the planet, “{QUESTIONS[about].format(**details)}”", causes[about], question=about, **details)


# ---- one year ----

def live_through(here, villages, homes, act, rng, move, move_house, found_village):
    """One village's year. act is what you did in this valley this year, or None."""
    village, year = here.village, here.year
    see_the_lights(here, rng)
    if village.numb is not None and year - here.log[village.numb].year >= NUMB_YEARS:
        happen(here, "felt the planet under it again" if village.awake is not None else "wasn't so quiet underfoot anymore", village.numb, numb=False)
    if not grown(here.people()):
        return
    if village.current is not None:
        wait_for_you(here, act)
    if act is not None and village.name in act.details.get("targets", []):
        if act.what == "offered silver":
            offer(here, act, rng)
        elif act.what == "went numb":
            go_numb(here, act, rng)
        elif act.what == "answered":
            answer(here, villages, act, rng)
    if village.awake is None:
        learn_from_others(here, villages, homes, rng)
    if village.awake is None:
        if village.current is None:
            drill(here, rng)
        return
    pick_sides(here, act, rng)
    lean(here, villages, homes)
    live_by_it(here, villages, homes, rng)
    break_up(here, rng, move_house)
    move_out(here, villages, homes, rng, move, found_village)
    if not grown(here.people()):
        return
    if village.question is not None and year >= here.log[village.question].year + WAIT:
        silences = [event.id for event in customs.events_in(here.log, year - WAIT + 1) if event.what == "stayed silent"]
        happen(here, "listened for ten years, and heard nothing", silences[0] if silences else village.question, heard="nothing", asked=village.question, sways=-1)
    if year % 10 == 0 and village.numb is None:
        ask(here, rng)
