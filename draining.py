def drain(life, drillers):
    if drillers == 0:
        return min(100,life + 1)
    return max(0,life - (drillers // 5))

NEEDS = {
    "mountain": 85, "shake": 75, "river": 65,
    "storm": 50, "sickness": 45, "offer": 40,
    "fog": 30, "forest": 30, "rain": 25,
    "lift": 15, "numb": 10, "answer": 5,
    "dream": 0, "sign": 0, "silence": 0,
}

def can_do(act, life):
    return life >= NEEDS[act] # True if you have at least as much life as this act needs

def shut_down(listeners, drillers):
    return listeners >= (drillers * 2)

if __name__ == "__main__":
    print(drain(100, 5))
    print(drain(100, 20))
    print(drain(50, 0))
    print(drain(100, 0))
    print(drain(2, 20))
    print(can_do("shake", 60))
    print(can_do("rain", 60))
    print(can_do("dream", 0))
    print(shut_down(20, 15))
    print(shut_down(30, 15))
    print(shut_down(40, 15))
