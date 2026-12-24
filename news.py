from dataclasses import dataclass
from villager import Event

@dataclass
class News:
    id: int
    arrives: int
    to: str
    event: Event



def send(mail, event, year, to, distance):
    arrival_year = year + distance
    letter = News(len(mail), arrival_year, to, event)
    mail.append(letter)


def deliver(mail, year, village):
    arrived_mail = []
    for letter in mail:
        if letter.arrives == year and letter.to == village:
            arrived_mail.append(letter)
    return arrived_mail

def update_belief(event, belief):
    if event.what.startswith("made peace"):
        belief = "peace"
    if event.what.startswith("went to war"):
        belief = "war"
    if event.what.startswith("took up arms"):
        belief = "war"
    if event.what.startswith("laid down its weapons"):
        belief = "peace"
    return belief


if __name__ == "__main__":
    peace = Event(id=0, year=20, place="Low Tansy", who="Low Tansy", what="made peace with Ninefold")
    mail = []
    send(mail, peace, 20, "Ninefold", 3)
    send(mail, peace, 20, "Cutter's Rest", 1)
    believes = {"Ninefold": "war", "Cutter's Rest": "war"}

    for year in range(20, 25):
        for village in believes:
            for letter in deliver(mail, year, village):
                believes[village] = update_belief(letter.event, believes[village])
            if believes[village] == "war":
                print(year, village, "attacks!")