def drain(life, drillers):
    if drillers == 0:
        return min(100,life + 1)
    return max(0,life - (drillers // 5))

print(drain(100, 5))
print(drain(100, 20))
print(drain(50, 0))
print(drain(100, 0))
print(drain(2, 20))


NEEDS = {"shake": 75, "storm": 50, "rain": 25, "dream": 0, "sign": 0}

def can_do(act, life):
    return life >= NEEDS[act] # True if you have at least as much life as this act needs


print(can_do("shake", 60))
print(can_do("rain", 60))
print(can_do("dream", 0))


def shut_down(listeners, drillers):
    return listeners >= (drillers * 2)

print(shut_down(20, 15))
print(shut_down(30, 15))
print(shut_down(40, 15))