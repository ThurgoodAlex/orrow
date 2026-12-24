# Orrow

A single-player world sim where you are a living planet and a civilization grows on you.

## Step 0: the handwritten village

A text-only village in Python, written by hand. It starts with one villager, Tamsin, and grows to 20 people.

It's done when:

- The same seed prints exactly the same 100 years twice.
- The villagers do something unexpected, and the cause can be traced.

The full spec is the [Orrow world guide](https://claude.ai/artifact/QEpKPhCFHfXd77evruuQV3).

## Watch it in the browser

`index.html` plays a village back year by year. It runs `villager.py` in the browser with [Pyodide](https://pyodide.org), so it needs an internet connection. From this folder, run:

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000. Reload the page after you save `villager.py` to see your change. Press Ctrl+C to stop the server.
