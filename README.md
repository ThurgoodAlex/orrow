# Orrow

**You are a living planet, and a civilization is growing on you.**

**[Play it in your browser](https://alexthurgood.com/orrow/world.html).** There's nothing to install. The first load takes a little while, because the browser has to download Python.

![The painted world: three villages around a river and a snowy mountain, with the acts you can choose along the bottom](docs/valley.jpg)

Send rain, shake the ground, raise a mountain or stay silent, then let ten years go by. People make up their own reasons for what you did. They turn them into customs, trade, feuds and wars, and they write it all down in their diaries. You can look back at what really happened, and go back to choose differently.

Every event remembers what caused it, so you can ask "Why?" and follow the answer back through the years. The same seed and the same acts always give the same history.

Orrow is a work in progress. So far there are five valleys, and villages that can get from the Stone Age to Bronze, Iron, the Renaissance and Steampunk. After that, some of them find out that you're alive.

![The whole planet from far away, with the number of people living in each valley](docs/planet.jpg)

## Run it yourself

You need [Python](https://www.python.org/downloads/), a browser and an internet connection. There's nothing else to install. Download or clone this repo, and from its folder run:

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000/world.html. The first load takes a little while, because the browser has to download Python too. Press Ctrl+C to stop the server.

## The painted world

`world.html` is the game. It starts at a wedding, and then you're the planet. You act, look back at what really happened, and read people's diaries.

"See all of Orrow" pulls out to the whole planet, and so does scrolling out. There are five valleys. Tap one to look at it, then go down into it to act there.

- `globe.js` paints the planet and the zoom, and `atlas.js` works out what you see from up there.
- `paint.js` paints one valley and the old paintings underneath.
- `travelers.js` paints everyone who's between valleys, for both `globe.js` and `paint.js`: armies, traders, families and boats.
- `works.js` paints what the later ages build, for both `globe.js` and `paint.js`: observatories, sulfur pits, wells, engines and airships.
- `temples.js` paints the shrines, statues and temples people build for you, and their ruins.
- `ruins.js` paints the pits people dig, the cracks you open, and what's at the bottom.
- `ways.js` paints roads, market towns, ships and carts, for both `globe.js` and `paint.js`.
- `forts.js` paints horses, forts and the ground armies have fought on, for both `globe.js` and `paint.js`.
- `homes.js` paints the houses each age builds after the first huts.
- `wonders.js` paints your quieter acts: dreams, forests, fog, sickness and signs.
- `nerves.js` paints your silver lighting up, and what the Listeners and the Drillers build, for both `globe.js` and `paint.js`.
- `drained.js` takes the paint off you when people drill, puts it back when you heal, and says what you've lost.
- `story.js` works out the stories, sayings and diaries from the event log.
- `sim.js` runs the Python in the browser.
- `warning.js` words the warning when a village is running out of food, and says what people are asking you for. `famine.py` and `faith.py` decide when.
- `moments.js` picks what's worth telling you about the places you aren't looking at. To add a new kind of news, add an entry to its `KINDS` list.
- `world.js` ties them together: the opening, acting, looking back. The acts you can pick are sorted into groups in `GROUPS`, and `DOES` says what each one does. A new act needs both.

It only reads the log, so it can't change history.

## The plain view

`index.html` lets you play the planet. A turn is ten years. Send rain, shake or raise a mountain as often as you have the strength for, in any valley, or stay silent. Then end your turn, watch the ten years go by, and act again or go back and choose differently. It's at http://localhost:8000. It also says when a village became a market town.

Both pages run the simulation (`villager.py` and the files it imports) in the browser with [Pyodide](https://pyodide.org). Reload the page after you change a Python file to see the difference.

## The planet and its news

`planet.py` is the map: the valleys, who lives in them, and how far apart they are. Each valley lives through every year by itself, and nobody in it can see the others. They only find out what happened somewhere else when a letter gets there. On foot, that's one valley per year. News fades with distance: an earthquake, a new mountain or a war is heard about everywhere, but a little rain only reaches the nearest valleys, and some letters get lost on the way.

`news.py` sends and delivers the letters. `letters.py` decides who writes, how far each kind of news goes (`REACH`), what they write about, and what people make of it. What a village does because of old news goes in `act_on_old_news()`: while it believes a faraway village is at war, it lights watch fires, even if the war is long over.

Later ages find faster ways to go, and `roads.py` has the rules. From the Bronze Age on, villages build roads to places that traders keep coming from. The Renaissance builds ships that can cross the sea, and Steampunk villages open airship routes. News, traders and families all use them, so an earthquake that took ten years to hear about in the Stone Age can take three. Smaller news gets further before it fades, too. Villages where enough traders come become market towns. If you shake a valley, its roads break, and the news slows down until somebody mends them.

![The planet in year 100, with roads, a ship's wake and airship routes between the valleys](docs/roads.jpg)

People cross between valleys too, and the planet shows each of them where they really are that year. `journeys.py` keeps track of who is on the way. `trade.py` has the traders, the customs and metal they carry, the families who leave a famine, and the weddings between valleys. `marches.py` has the wars. An army on foot takes two years per valley, so peace can be made while it's still walking, and the messenger sent after it doesn't always find it.

## Turns and strength

`powers.py` has what each act costs, how much strength comes back each turn, and how a turn is written. In a link, `;` goes between the acts of one turn and `,` goes between turns: `world.html?seed=1604&acts=rain;storm:Low Tansy,silence`.

## Dreams, forests, fog, sickness and signs

These acts don't knock anything down, so people have to work out for themselves what happened, and they often get it wrong. `whispers.py` has the rules.

- **Send a dream** to one person. You pick what it's about. The village might laugh at them, or they might become a prophet, end a war, or send someone over the hills. Anyone who already thinks you're cruel takes it as a warning.
- **Grow a forest** around a village. It takes five years. After that it brings wood back, gives a little more food in bad years, and can hide the village from an army on foot.
- **Send fog** into a valley. For three years nobody can fight there, most armies can't find their way in, letters wait, and war airships stay on the ground.
- **Send a sickness** to a village. Travelers can carry it to other valleys. Rain washes it away.
- **Leave a sign**, like a stone that's always warm. It does nothing, and they'll argue about it for generations.

In a link they look like `dream:Low Tansy/hills`, `forest:Low Tansy`, `fog:Candle Pass`, `sickness:Low Tansy` and `sign:Low Tansy`. A dream can be about `planet`, `neighbors` or `hills`.

![Six pictures of one valley: a dream of something breathing under the floor, a dream of lamps past the hills, fog, a forest, a sickness, and a silver tree with stakes around it](docs/whispers.jpg)

## Ages

Every village starts in the Stone Age. The later ages are Bronze, Iron, the Renaissance and Steampunk. `ages.py` decides who gets to each one, what they take from the planet to do it, and how they lose it again. Ideas spread from place to place: villages learn from friendly neighbors, traders, families and letters, so the nearest ones get them first. Its top comment has the rules, and the numbers just below it are the ones to change.

![One valley in years 12, 60, 93 and 119, as its villages go from huts to engines and airships](docs/ages.jpg)

## War

Wars change with the ages. From the Bronze Age on, villages learn to ride, and riders are twice as fast and win battles in the open. From the Iron Age on, they build forts, which stop anyone without guns. Steampunk airships fly over forts, and they catch armies that are still on the way, unless it rains. Every kind of army is good against one thing and no use against another.

Battles tear up the ground. After a bad one, nothing much grows there for years, and people who have to look at it are quicker to make peace. Rain and floods help it heal, but you can always see where it was. `arms.py` has the rules, `war.py` has the wars inside a valley, and `marches.py` has the ones between valleys.

![Riders on the plains, a stone fort with cannons, a river bank full of craters, and an airship catching an army at sea](docs/war.jpg)

## The Awakening

The silver in the ground is your nerves. `awakening.py` has what happens when they find that out.

A Steampunk village that drills for heat might hit a thick vein, and run a current through it. Every vein on the planet lights up. Then they wait to see what you do.

- If you **shake**, they learn that you're alive, and that you can be hurt.
- If you **send rain**, they learn that you're alive, and that you're kind.
- If you do **nothing**, their scholars decide that it's only a strange kind of metal. Some villages never find out.

Then everyone has to pick a side. Listeners only take what you offer, and they build curved spires. Drillers go and get it, and they build straight pink towers. What you did when the current ran through you matters most, but so does how you've treated them, and whether they're hungry or at war. Families split up over it, and some people move away to live with their own side.

There are three things you can only do to a village that knows you're there:

- **Offer silver.** It helps with their harvests and makes more of them Listeners, but the Drillers might go looking for more.
- **Go numb** under one village for twenty years. Their digging can't hurt you, but the Listeners there will think you've gone.
- **Answer** a question they asked you through the silver. Say yes or no, or don't say anything. It doesn't have to be true.

### Being drained

The Drillers in any village with an open silver mine are draining you. You have 100 life, and every five Drillers take 1 of it a year. As it drops, you lose your acts, the biggest ones first: a mountain goes below 85, and rain below 25. In the end you only have dreams and signs. The paint comes off you too, until there's mostly bare canvas.

It isn't the end of the game. In a year when nobody drills, 1 life grows back, and so do the acts. The new paint never quite matches. You can go numb under the village that's drilling, or win over more Listeners: once a village has twice as many Listeners as Drillers, they shut the drills down. `draining.py` has these rules, and `life.py` connects them to the world.

![One valley in four pictures: whole, with half its paint gone, down to bare canvas, and painted in again in colors that don't match](docs/draining.jpg)

In a link the three acts look like `offer:Low Tansy`, `numb:Low Tansy` and `answer:Low Tansy/yes`.

![Four pictures of one valley: every vein lights up, a village with spires and a tower asks a question, silver comes up out of the ground, and a village goes dark](docs/awakening.jpg)

## Faith

Once most of a village agrees on what you are, it builds you somewhere to be talked to: a shrine in the Stone Age, a statue in Bronze, a temple from Iron on. Every ten years they ask you for something, and then they wait. `faith.py` decides what they make of your answer, or your silence, and when they stop believing. Renaissance scholars count how often asking worked, and Steampunk villages argue about your fever. Its top comment has the rules.

![People kneeling at two temples and a statue, in year 90 of a world where the planet kept sending rain](docs/faith.jpg)

## Digging up the past

People forget what happened, or tell it wrong, but the ground keeps it. From the Iron Age on, villages dig up fallen houses, burned stores, old battlefields and diaries, and find out what really happened. That can take the reason out of a custom, change what they think of you, and end a war or start one. A shake opens the ground early. Mud and mountains hide things, so whether they find out is partly up to you. "Trace it back" on a find leads to what really happened. `digs.py` decides what's buried, who finds it and what it does to them, and its top comment has the rules.

![A village around a pit in year 41, looking at the ashes of a raid that their neighbors never told them about](docs/digs.jpg)

## Nights that hide something

Some things are too shameful to talk about. After a raid, a village may start to carry bread to its edge once a year and leave it there. After somebody starves outside a shut door, every door stays open for a night. After a lost battle, they may celebrate as if they'd won. The children only get told half of it, and once everyone who was there is gone, nobody knows the real reason. If they ever dig it up, some villages stop, and others keep the night and try to put things right. `nights.py` has the rules.

When you rub the painting to look back, there can be more than one story under it: first one side's version, then the other's, and then what really happened. The bigger the lie, the longer you have to rub.

![Three layers of old paint: what the raiders say, what their neighbors say, and what really happened](docs/layers.jpg)

## Check that nothing broke

`python check.py` plays 1,000 worlds with different acts, which takes a few minutes. `python check.py 50` is quicker. It reports any that breaks a rule, can't be rebuilt from its log, or changes when it's run again.

## License

[MIT](LICENSE). You can use and change the code, as long as you keep the copyright notice.
