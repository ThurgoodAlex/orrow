"""Run every seed twice and report any seed that breaks a promise.

Usage: python check.py        (1,000 seeds)
       python check.py 50     (the first 50 seeds)
"""
import contextlib
import io
import sys

import villager


def quiet_run(seed):
    with contextlib.redirect_stdout(io.StringIO()):
        return villager.run(seed)


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
    bad_seeds = 0
    for seed in range(count):
        log, people = quiet_run(seed)
        problems = villager.check_rules(log)
        # This check switches itself on once villager.py has a rebuild function.
        if hasattr(villager, "rebuild") and villager.rebuild(log) != people:
            problems.insert(0, "the village rebuilt from the log doesn't match the real one")
        if (log, people) != quiet_run(seed):
            problems.insert(0, "two runs gave different histories")
        if problems:
            bad_seeds += 1
            if bad_seeds <= 5:
                print(f"Seed {seed}: {problems[0]} ({len(problems)} problems)")
    print(f"Checked {count} seeds twice each. {bad_seeds} had problems.")
    return 1 if bad_seeds else 0


if __name__ == "__main__":
    sys.exit(main())
