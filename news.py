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



if __name__ == "__main__":
    mail = []
    send(mail, "peace", 20, "Ninefold", 3)
    send(mail, "peace", 20, "Cutter's Rest", 1)
    believes = {"Ninefold": "war", "Cutter's Rest": "war"}

    for year in range(20, 25):
        for village in believes:
            for letter in deliver(mail, year, village):
                believes[village] = letter.event
            if believes[village] == "war":
                print(year, village, "attacks!")