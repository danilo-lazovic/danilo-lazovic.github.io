# danilo-lazovic.github.io

Danilo Lazović's portfolio: https://danilo-lazovic.github.io

Plain HTML, CSS and JavaScript, no build step. Built on the "Danilo" design system
(https://claude.ai/artifact/K4KBMmuYkLCcNVZUqKnp5G): Courier Prime, Instrument Sans and Caveat,
Ozalid colours (the violet blue of an old diazo print on off-white paper), square corners, ASCII wherever possible.
The page is drawn as a sheet: section cuts between the parts, a title block for a footer, and on wide screens a frame with grid letters.

```
index.html              all content, English and Serbian (elements tagged data-l="en" / data-l="sr")
assets/css/tokens.css   colour, type, spacing tokens (Ozalid and Noc themes)
assets/css/ds.css       design system components (dn-*), copied from its bundle.css
assets/css/site.css     page layout only
assets/js/main.js       language and theme toggles, the nav brackets, and everything that moves (list below)
assets/img/             favicon and social preview
tools/site-plan.mjs     prints the site plan SVG in the info section (node tools/site-plan.mjs)
assets/Danilo_Lazovic_CV_EN.pdf
```

The ASCII drawings in the project cards are plain text inside `<pre>` tags, generated from each
project's own data and images (ramp ` .:-=+*#%@`, one character per 4 x 8 pixel cell).

What moves, all of it drawn in characters by `main.js`:

- the street cat in the hero (click it to pause)
- each case study's drawing prints line by line the first time it scrolls into view
- the clock in the Nem' kad drawing shows the visitor's real time (`<pre data-clock>`)
- the Café portal chart plays one day of sales, 07:00 to 22:00, on a loop (`<pre data-sales>`)

The print-in is skipped for visitors who ask for reduced motion. Without JavaScript every drawing is
simply there, as written in `index.html`.

A game is pictures only: its name and stack (`.dn-tags`) on one line, then the big shot with every
other shot in a grid of two beside it, and one caption line under the shot that is open. No description.
Thumbnails are `*-s.jpg`, 480 x 270; a game with five shots gets its clip as one tall tile (`class="tall"`).
Big shots are 1600 x 900, except Poštar's, which are 1440 x 810: the size its build renders at.

The scenes section uses the same block for work that is rendered and not played. Klisura's pictures are
1280 x 720, the size they were rendered at, in `assets/img/scenes/`; the Houdini Apprentice mark stays on
them as rendered.

The work section is a register: one line per project with its code (K-01), name and status. On a wide
screen the plate on the right shows the line you point at: its drawing, one sentence, what it does
(`<ul class="does">`) and the facts as a title block (`<dl class="rows facts">`). The case moves into the
plate and back, so live drawings keep running. On a phone every line opens in place.

On a phone a game's pictures are one row you swipe through, with a count and the caption of the one you
stopped on; a clip plays inside its own tile.

In info, pointing at a job or a school lights up its place on the site plan.

Preview locally: `python -m http.server` and open http://localhost:8000.
