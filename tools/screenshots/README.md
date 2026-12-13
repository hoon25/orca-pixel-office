# Screenshot kit

Takes the pictures in `assets/` from the real panel code with made-up bots, in headless Chrome. Every name, task and pull request in `data.js` is made up; `avatars.js` holds the six made-up animal profile images.

The exception is the demo GIF (`assets/demo.gif`, `assets/demo-ko.gif`). It was recorded from a site built the same way, with the author's own bot names, bot images, settings and background image in place of the made-up bots, while the work shown is still the made-up text in `data.js`. A small script, kept out of this repository because it holds those, moves the story on (one bot starts needing you, another finishes) and takes timed frames, and ffmpeg turns the frames into the GIF.

- `build.mjs` copies the panel into a folder that runs in a browser: it strips the types from `src/*.ts` (Node 22.13+) and puts `mock.js`, a stand-in for Orca's panel host, in front.
- `stage.html` lays out one or more panels side by side (`?p=theme:width[:scene[:character]],…&lang=en|ko&ui=dark|light`, `ui` being Orca's look). The cover's title uses the Pixelify Sans font from Google Fonts, so it needs the network.
- `shoot.mjs` drives Chrome over the DevTools protocol and writes each shot in a plan to its `out` path, relative to where you run it. Set `CHROME` to use a Chrome other than the macOS default.
- `plan.json` makes `01.png`–`06.png` (2560×1600); `01.png` lays `alpine-lake.png` (the showcase background, pixel art drawn in code for this project) behind two panels with an `eval` step, so copy it into `<site>` first. `plan-icon.json` makes the icon candidates from `icon.html`.
- The cover (`assets/cover.png`, 1600×1000) and the README showcase (`assets/showcase-background.png`) are not made here: they show a background drawn as pixel art in code for this project, laid through the panel's own file picker.

```sh
node tools/screenshots/build.mjs . /tmp/pixel-office-site
cp tools/screenshots/alpine-lake.png /tmp/pixel-office-site/   # the background 01.png lays
python3 -m http.server 8765 -d /tmp/pixel-office-site &   # any static server on port 8765
node tools/screenshots/shoot.mjs tools/screenshots/plan.json   # writes ./out/
```

Copy `out/01.png`–`06.png` to `assets/screenshots/`, look at each one, and run `orca plugin validate .`.
