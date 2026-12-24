"""Tests for news.py. Run them with: python test_news.py"""
import news
from villager import Event

PEACE = Event(id=0, year=20, place="Low Tansy", who="Low Tansy", what="made peace with Ninefold")
WAR = Event(id=1, year=20, place="Low Tansy", who="Low Tansy", what="went to war with Ninefold")
SURRENDER = Event(id=3, year=20, place="Low Tansy", who="Low Tansy", what="laid down its weapons against Ninefold")
TOOK_UP_ARMS = Event(id=4, year=20, place="Low Tansy", who="Low Tansy", what="took up arms against Ninefold")
BIRTH = Event(id=2, year=20, place="Low Tansy", who="Bram of year 20", what="was born")


def years_attacking(event, distance, belief):
    """Send one letter to Ninefold in year 20. Which years from 20 to 24 does it attack in?"""
    mail = []
    news.send(mail, event, 20, "Ninefold", distance)
    attacks = []
    for year in range(20, 25):
        for letter in news.deliver(mail, year, "Ninefold"):
            belief = news.update_belief(letter.event, belief)
        if belief == "war":
            attacks.append(year)
    return attacks


def expect_attacks(event, distance, belief, years):
    attacks = years_attacking(event, distance, belief)
    assert attacks == years, f"it should attack in {years}, but it attacked in {attacks}"


def test_letter_arrives_on_time():
    mail = []
    news.send(mail, PEACE, 20, "Ninefold", 3)
    assert news.deliver(mail, 22, "Ninefold") == [], "it arrived a year early"
    assert [letter.event for letter in news.deliver(mail, 23, "Ninefold")] == [PEACE], "it should arrive in year 23"


def test_letter_goes_to_the_right_village():
    mail = []
    news.send(mail, PEACE, 20, "Ninefold", 3)
    assert news.deliver(mail, 23, "Cutter's Rest") == [], "Cutter's Rest got Ninefold's letter"


def test_peace_stops_the_attacks():
    expect_attacks(PEACE, 3, "war", years=[20, 21, 22])


def test_war_starts_the_attacks():
    expect_attacks(WAR, 3, "peace", years=[23, 24])


def test_war_letter_keeps_a_war_going():
    expect_attacks(WAR, 3, "war", years=[20, 21, 22, 23, 24])


def test_surrender_stops_the_attacks():
    expect_attacks(SURRENDER, 3, "war", years=[20, 21, 22])


def test_being_attacked_starts_the_attacks():
    expect_attacks(TOOK_UP_ARMS, 3, "peace", years=[23, 24])


def test_other_news_changes_nothing():
    expect_attacks(BIRTH, 3, "war", years=[20, 21, 22, 23, 24])
    expect_attacks(BIRTH, 3, "peace", years=[])


if __name__ == "__main__":
    failed = 0
    for name, test in list(globals().items()):
        if not name.startswith("test_"):
            continue
        try:
            test()
            print("ok    ", name)
        except Exception as problem:
            failed += 1
            print("FAILED", name, "-", f"{type(problem).__name__}: {problem}".rstrip(": "))
    print("All passed." if failed == 0 else f"{failed} failed.")
