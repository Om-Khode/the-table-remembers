# The Table Remembers

Two small photo puzzles a day. Nobody is in the photos, but the table remembers what happened.

**Play it in your browser: https://om-khode.github.io/the-table-remembers/**

![Photos on a wooden desk: a table without its lamp, and three moments of one evening](preview.jpg)

**Find the Lamp.** The lamp has been taken out of the photo, but its light is still there. Follow the shadows back and tap the spot where it stood. You get one guess.

**Six Moments.** Photos of one table, shuffled. Look at what burned, spilled, moved or got eaten, then drag them into the order they were taken. You get three tries and two clues.

Mondays are gentle. Sundays are not. New photos come at midnight, the same for everyone, and older days stay open. Every table you solve leaves one small thing on your own table. Everything is kept in your browser: no account, no server, no tracking.

There are thirty days of puzzles so far. After that they start again from the first week.

## The puzzles are fair

- Anything that happened unseen between two photos is said on the page.
- For the harder tables a program tries every order and makes sure that only one fits the rule.
- No photo starts in its right place.
- The lamps are real lights in a 3D scene, so every shadow is where it should be.

## Run it yourself

There is nothing to install. Open `index.html`, or serve the folder:

```
python -m http.server
node --test test/core.test.js
```

The page works from `days.js` and `photos/`. Both are written by `tools/build.py` from the texts in `tools/content.py` and the finished renders, which are not in this repository. Careful, `days.js` and `tools/content.py` hold the answers. After changing only `app.js`, `core.js` or `style.css`, run `python tools/stamp.py`, so that browsers fetch the new files.

The photos are made in Blender, with free models and surfaces from [Poly Haven](https://polyhaven.com). The fonts are Schibsted Grotesk and Reenie Beanie. Licences are in [licenses.txt](licenses.txt).

Made with [Claude Code](https://claude.com/claude-code).
