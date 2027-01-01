# Pixel Office

English | [한국어](README.ko.md)

A pixel-art office for your [Orca](https://www.onorca.dev) sidebar. **Set your own background** behind it, in a **redesigned office** with four rooms, each in light and dark. Every bot gets a desk, and the room shows what each one is doing right now.

<!-- showcase -->
<p align="center"><img src="assets/showcase-background.png" width="360" alt="A Pixel Office panel in the Evening office theme over a pixel-art alpine lake at sunset: two bots at their desks, one needing you, with the work list below."></p>

![Pixel Office in action: bots typing at their desks, one starts needing you and its row blinks, another finishes with a check mark.](assets/demo.gif)

- **Your own background.** Lay any image from your computer behind the whole panel, set its blur and veil, and pick the screen mode, light or dark, to match. See [Background & screen mode](#background--screen-mode).
- **A redesigned office.** Four rooms drawn anew: Office, the default; Evening office, the same room at sunset; Night office, a night-duty room with a crescent moon; and Workshop, an indoor greenhouse. Every room comes in light and dark. Show pixel people or your bots' own profile images.
- **Status at a glance.** Typing means working, a red ❗ bubble means the bot needs you, ✓ means it just finished, Zzz means idle.
- **Workers on the floor.** Each worker a bot dispatched stands beside its desk in a hard hat. One stopped at a permission prompt or a question gets its own ❗.
- **The details on hover.** A tooltip shows the open items, their pull requests, and the question the bot is asking you.
- **A list under the room.** Every bot's open work, plus what it closed in the last seven days.
- **By item, too.** The switch under the summary line turns the room into cards, one per piece of work: which bot handed it to which, who has it now, what it waits on and what is left. The panel reopens in the view you left it in.
- **Your seating plan.** Reorder bots or hide the ones you do not want to see. Hiding is for the room and its list: a hidden bot's items still show in By item.

Demo videos and updates: Instagram [@pixeloffice.bots](https://www.instagram.com/pixeloffice.bots/)

The panel speaks Korean when Orca's interface is in Korean, and English otherwise. It reads the language when it opens, so after changing Orca's language, close and reopen the panel. The work shown in every picture here is made up. Every picture uses made-up bots, the demo GIF at the top included: made-up names and the made-up animal images in `tools/screenshots/avatars.js`.

## Background & screen mode

![Choose your background: the Evening office panel as drawn, next to the same panel over a pixel-art alpine lake at sunset.](assets/cover.png)

Open the gear, then **Background & screen mode**, and choose an image on this computer. It goes behind the whole panel, from the summary line to the list, in every theme.

- **Fill or fit**: fill the panel and crop the image, or fit all of it; keep its center, top left or bottom right in view.
- **Blur** from 0 to 12 px (2 by default) and a **veil** from 0 to 80% (18% by default) that lightens the image in the light screen mode and darkens it in the dark one.
- **Screen mode**: follow Orca's look (the default), light or dark. The image's brightness suggests a mode, applied only when you press it.
- Cards, list rows and name tags keep their own surface, so their text stays readable over the picture. The bubbles and Zzz take inks that read on each room.
- The image is kept as a shrunk copy in the plugin's own storage and never leaves this computer. **Remove** brings back the plain room.

The screen mode and how the image is laid are also in Orca's Settings → Plugins → Pixel Office. The lake above is pixel art drawn in code for this project, shown in Evening office, light, fill (center), blur 0 px, veil 8%.

## Install

**Requires Orca 1.4.248 or later.** Older Orca does not load the plugin. The repository is public, so no access rights or Git sign-in are needed.

### From the Orca plugin directory

Once Pixel Office is listed, install it from Orca's Settings → Plugins, or with its id:

```sh
orca plugin install hoon25.pixel-office
```

### Before it is listed: from the GitHub repository

```sh
orca plugin install hoon25/orca-pixel-office
# The first run lists the access the plugin asks for and a fingerprint, and installs nothing.
# Read it, then run the command it prints:
orca plugin install hoon25/orca-pixel-office --approve ap1-…
orca plugin open hoon25.pixel-office    # opens the panel in the right sidebar
```

- Either way the plugin id is `hoon25.pixel-office` (repository owner + the manifest's `id`).
- Without a version, Orca installs the newest version tag (`vX.Y.Z`), or the default branch when there is none. Pin one with `hoon25/orca-pixel-office@v1.5.0`.
- Update with `orca plugin update hoon25.pixel-office`, remove with `orca plugin uninstall hoon25.pixel-office`. What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## Access it asks for, and what it stores

- **Runs its own code (`trusted-worker`).** Orca has no plugin API for bots yet, so the plugin's worker reads them with `orca` CLI commands on this computer: `orca bot list`, `bot chats`, `bot item list`, `bot item show`, `agent list`, `terminal list`, and `orca orchestration worker-show`, `inbox`, `run-list`, `task-list`, `gate-list`. It never changes a bot, an item or an orchestration, and never sends mail. The Open Pixel Office command runs `orca plugin list` to find this plugin's key and `orca plugin open <key> --panel office` to show the panel. Only when you click does it open an Orca screen: `orca bot chats open --focus` for a chat tab, `orca terminal switch` for a stopped worker's terminal, and the OS's own link opener (`/usr/bin/open` on macOS, `%SystemRoot%\System32\rundll32.exe url.dll,FileProtocolHandler` on Windows, both by full path, and `xdg-open` from PATH on Linux, where it lives in different places) for an `orca://bot/<bot id>` or `orca://bot/<bot id>?botItem=<number>` link, which the plugin API cannot open. The worker builds that link itself from a bot id that must be a UUID and an item number that must be a positive whole number, and runs the opener without a shell, the link as one argument; it opens nothing else. It also reads each bot's `bot.json` and `avatar.png` under `~/.orca/bots/` for the profile pictures and to find the folder a click opens; it does not write or delete any file there.
- **`agent:read`**: to hear when an agent's status changes and read the bots again right away.
- **`workspace:read`**: to find a bot's folder workspace (`~/.orca/bots/<folder>`) in Orca's workspace list when what you clicked could not be opened. It reads the list only then, and keeps nothing from it.
- **`workspace:write`**: to open that workspace instead. Opening a workspace is the only thing it does with this access.
- **`settings:own`**: to read and save the plugin's settings: the theme, the character behind the desk, the screen mode, and how the background image is laid (fit, anchor, blur, veil).
- **`storage:own`**: the plugin keeps five things in its own storage:
  - `background`: the background image you chose, as a copy shrunk to at most 1440 px on its long side (WebP, under the 64 KiB Orca lets a panel send in one message), with its file name. The panel reads only the file you pick in the system's file dialog, once, and keeps neither the original nor its path. Remove deletes the copy.
  - `seats`: the bot order and the hidden bots you chose, by bot id.
  - `view`: the view you last picked, By bot or By item.
  - `avatar:<bot id>`: each bot's profile picture, shrunk to 128 px. A changed picture replaces it; a deleted bot's is removed. One too large for the 64 KiB message is shown but not saved.
  - `lastRead`: the last read of every bot, so the panel can show something at once when it opens. It is saved as plain JSON after every successful read, which is every 15 seconds and after agent status changes (at most once every 3 seconds) while the panel is open and visible, and it stays until the plugin is uninstalled. It holds what the panel shows, **hidden bots included**: bot names and ids, the titles of open items and of the workers on them, the number of the item each was made for or a mark that it names none, when each last changed, the questions items ask with their reply choices, what waiting items wait on, the names of bots that handed work over, pull request references, the title of each working chat with the first 120 characters of its last request and of its last answer, the start of each bot's last answer, the subjects of questions and handovers still out between bots, orchestration Run goals and pending gate questions, and the title and closing note of the item each bot closed last. A read too large for the 64 KiB message is saved with less: first without working chats, mail and Runs, then without the items' questions, then with only each bot's first items, then the bots alone; one that does not fit even then is not saved, and the read saved before it is removed.

### Nothing leaves this computer

- Neither the panel nor the worker makes any network request (no `fetch`, `XMLHttpRequest`, WebSocket or remote image). What they read is drawn in the panel and kept only in the plugin storage above.
- The one exception is a click: a pull request number in a card, a bot's recent history or the By item view opens that address in your default browser, and Orca asks first the first time you open a given host. The `orca://` links a click opens stay on this computer: the OS hands them to Orca.
- When the `orca` CLI itself talks to an Orca server (for example a paired computer), that is Orca's own behaviour; the plugin sends nothing of its own.
- The screenshot kit in `tools/screenshots/` is for development only and the plugin never loads it; it fetches the cover title's font from Google Fonts.

## Features

- **A key to open the panel**: ⌥O on macOS, Alt+O on Linux and Windows, runs the Open Pixel Office command, which shows the panel in the right sidebar (it opens it, it does not close it: Orca's plugin API cannot close a panel or tell whether it is open). Bind another key in Orca's Settings → Keyboard shortcuts → Plugins, which saves it in `~/.orca/keybindings.json`.
- **Four states per bot**: working, needs you, just finished (✓ stays for 10 minutes) and idle. When a bot starts needing you, its row blinks for 10 seconds. A summary line on top counts the states and says when the bots were last read.
- **A card beside each desk** shows, without hovering, the bot's current item, a chat it is working in, pull requests and work handed over by another bot. A worker awaiting approval also gets an approval chip. Approving or answering clears the red signs within 3 seconds.
- **Waiting time**: once an item has waited on you for 30 minutes, the name tag says for how long; from 2 hours it turns red.
- **Orca details**: the questions and reply choices an item asks, what a waiting item waits on, items you snoozed, questions and handovers between bots still unanswered, and the progress of orchestration Runs with their open decision gates.
- **Recent history**: a fold per bot under the room lists what it closed in the last 7 days, with worker reports and pull requests.
- **Click to open what you see.** A bot (character, desk, name tag, card) opens its first item: Orca shows the chat the item was made in, with the item in the right sidebar; a bot with no open item opens its home. In the card, the item's title opens that item, a PR number its page, "1 from Juno" the item it was handed over for, and the approval chip the stopped worker's terminal. In the list under the room each line opens its own: a bot's name its home, an item (and its box, what it waits on, its working workers) the item, a chat with no item its tab, mail the home of the bot it went to, a Run its bot's home, a closed item in the last 7 days that item. An item and what belongs to it sit in one box; a 💬 after its title means the chat it was made in is working. When the item's chat is closed, Orca opens the item alone, and the note under the room says so. When something will not open, the note says why and the bot's folder workspace (`~/.orca/bots/<folder>`) opens instead.
- **Themes** keep every chip and card at a contrast of at least 4.5:1. The "character behind the desk" setting swaps the pixel person for each bot's profile picture.
- **A gear menu in the panel** changes the theme, the background and screen mode, and the character, and reorders or hides bots. The theme, the character, the screen mode and how the background image is laid are also in Orca's Settings → Plugins → Pixel Office.
- **Background & screen mode** (under the gear; see [above](#background--screen-mode)): one image from this computer behind the whole panel in any theme, and the panel light, dark or following Orca. Cards, list rows and name tags keep their own surface, so their text stays at 4.5:1 or more with Orca's default theme colors (custom Orca themes were not measured). With no image the room is the pixel office as before.

![Two panels over the same pixel-art alpine lake at sunset: Evening office in light mode, and Office in dark mode with the bots' profile images.](assets/screenshots/01.png)
*Your own image behind the room, light or dark, pixel people or profile images.*

![A tooltip over a bot that needs its owner, with the question it asks and the quick replies, next to a panel in the Workshop theme.](assets/screenshots/02.png)
*Hover a bot to read what it is asking.*

![The gear menu with the four themes, Background & screen mode and the character choice, next to the Background & screen mode window.](assets/screenshots/03.png)
*Pick a theme, a background and the screen mode.*

![The work list under the room in the Night office and Evening office themes, with each bot's recently closed items opened.](assets/screenshots/04.png)
*Open work and the last seven days, per bot.*

![Four panels in the light screen mode, one per theme: Office, Evening office, Night office and Workshop.](assets/screenshots/05.png)
*Four rooms, redesigned: Office, Evening office, Night office, Workshop.*

![The same four themes in the dark screen mode.](assets/screenshots/06.png)
*Every theme in light and dark.*

How each state, chip and line is worked out, with more pictures, is in [docs/how-it-works.md](docs/how-it-works.md). What changed in 1.1.0, when clicks moved from bots to items, is in [docs/item-centric.md](docs/item-centric.md).

## Limitations

- Item numbers belong to each computer, so the item links work for the bots on this one only. Mail carries no item, so a mail line opens the receiving bot's home. A worker that runs in a chat, not a terminal, has no terminal to show: clicking it opens its item. Only macOS was tried; Linux and Windows use their own link openers untested.
- Work handed over only by mail shows on the sender's row until the other bot picks it up; after that, only handovers made as items (`orca bot item add --for bot:<name>`) show.
- Scheduled and watching automations (`orca automations`) are not shown.
- Profile pictures come from Orca's bot folders (`~/.orca/bots/*/avatar.png`), which is not an official API, so a change in Orca may hide them. A bot without a readable picture shows its name only.
- With Orca in Korean, the panel and its gear menu are in Korean, but Orca's Settings → Plugins → Pixel Office still shows the setting names in English (Theme, Behind the desk): the manifest cannot hold strings per language.
- The worker runs the `orca` CLI that ships with the running Orca, or the one on `PATH`.

## Development

```sh
orca plugin dev load .                 # asks for approval the first time; run the --approve command it prints
orca plugin open local.pixel-office    # a folder loads as local.pixel-office
orca plugin test .                     # tests with a fake DOM and a fake orca CLI
orca plugin types . && npx -p typescript tsc -p .   # type check
orca plugin dev unload .
```

There is no build step: Orca transpiles `src/*.ts` when the panel opens and reloads on save. With an installed copy enabled as well you get two panels, so disable one. To add a theme, add an entry to `src/themes.ts`, its names to `src/strings.ts`, and its key and label to the `theme` setting in `orca-plugin.json`. Every theme draws its room in `src/surface.ts` on the grid in `src/scene.ts`, with its CSS in `panel.html` under `data-look='surface'` (and `data-room` for one theme's own rules).

The store pictures in `assets/` are taken with made-up bots by `tools/screenshots/` (Node 22.13+ and Google Chrome): `node tools/screenshots/build.mjs . <site>`, serve `<site>` on port 8765, then `node tools/screenshots/shoot.mjs tools/screenshots/plan.json`. Details are in [tools/screenshots/README.md](tools/screenshots/README.md).

## License

MIT. See [LICENSE](LICENSE). Every sprite is drawn in code in `src/sprites.ts` and `src/surface.ts`; no outside art is used. The alpine lake in `assets/showcase-background.png`, `assets/cover.png` and the demo GIF (`assets/demo.gif`, `assets/demo-ko.gif`) is pixel art drawn in code for this project, with no outside photo or art; the demo GIF's bot images are the made-up animals in `tools/screenshots/avatars.js`. The panel uses the IBM Plex Sans and Lilex fonts in `assets/fonts/`, under the SIL Open Font License 1.1 (`assets/fonts/LICENSE-*.txt`).
