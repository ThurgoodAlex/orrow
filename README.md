# Orrow

A single-player world sim where you are a living planet and a civilization grows on you.

## Step 0: the handwritten village

A text-only village in Python, written by hand. It starts with one villager, Tamsin, and grows to 20 people.

It's done when:

- The same seed prints exactly the same 100 years twice.
- The villagers do something unexpected, and the cause can be traced.

The full spec is the [Orrow world guide](https://claude.ai/artifact/QEpKPhCFHfXd77evruuQV3).

## Play it

`world.html` is the painted world. It starts at a wedding, and then you're the planet. You act, look back at what really happened, and read people's diaries. Start the server below, then open http://localhost:8000/world.html.

"See all of Orrow" pulls out to the whole planet, and so does scrolling out. There are five valleys. Tap one to look at it, then go down into it to act there.

- `globe.js` paints the planet and the zoom, and `atlas.js` works out what you see from up there.
- `paint.js` paints one valley and the old paintings underneath.
- `story.js` works out the stories, sayings and diaries from the event log.
- `sim.js` runs the Python in the browser.
- `warning.js` words the warning when a village is running out of food. `famine.py` decides when.
- `moments.js` picks what's worth telling you about the places you aren't looking at. To add a new kind of news, add an entry to its `KINDS` list.
- `world.js` ties them together: the opening, acting, looking back.

It only reads the log, so it can't change history.

## Watch it in the plain view

`index.html` lets you play the planet. A turn is ten years. Send rain, shake or raise a mountain as often as you have the strength for, in any valley, or stay silent. Then end your turn, watch the ten years go by, and act again or go back and choose differently. It runs the simulation (`villager.py` and the files it imports) in the browser with [Pyodide](https://pyodide.org), so it needs an internet connection. From this folder, run:

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000. Reload the page after you save `villager.py` to see your change. Press Ctrl+C to stop the server.

## The planet and its news

`planet.py` is the map: the valleys, who lives in them, and how far apart they are. Each valley lives through every year by itself, and nobody in it can see the others. They only find out what happened somewhere else when a letter gets there, one valley per year.

`news.py` sends and delivers the letters. `letters.py` decides who writes, what they write about, and what people make of it. What a village does because of old news goes in `act_on_old_news()`: while it believes a faraway village is at war, it lights watch fires, even if the war is long over.

## Turns and strength

`powers.py` has what each act costs, how much strength comes back each turn, and how a turn is written. In a link, `;` goes between the acts of one turn and `,` goes between turns: `world.html?seed=1604&acts=rain;storm:Low Tansy,silence`.

## Ages

Every village starts in the Stone Age. `ages.py` decides who finds bronze or iron, what they take from the planet to make it, and how they lose it again. Its top comment has the rules, and the numbers just below it are the ones to change.

## Check that nothing broke

`python check.py` plays 1,000 worlds with different acts, which takes a few minutes. `python check.py 50` is quicker. It reports any that breaks a rule, can't be rebuilt from its log, or changes when it's run again.
