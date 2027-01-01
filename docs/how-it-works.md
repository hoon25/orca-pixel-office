# How Pixel Office works

The details behind what the panel shows: how each state is decided, what every line and chip means, and how often the plugin reads. For installing and the access it asks for, see the [README](../README.md).

The pictures were taken with made-up bots and work. Three older ones below still show the Korean interface.

## States

| State | Drawing | Rule |
| --- | --- | --- |
| Working | typing | one of the bot's chats is `working` |
| Needs you | ❗ bubble | the bot has a `needs_you` item that its owner has not snoozed, a chat that is `blocked` or `waiting`, or a worker stopped at a permission prompt or question |
| Done | ✓ bubble | a chat finished in the last 10 minutes |
| Idle | dozing, Zzz | anything else |

A bot that needs you while it works shows the ❗ bubble and types at the same time, and counts as "needs you".

## Summary line

Above the room, one line counts the bots per state (zero states are left out; when every bot is idle it says so). It never wraps: when it is too long for the panel, the read's age shortens first ("Update failed"), then the counts ("Needs 1"), then the idle count goes; hovering the age shows it in full. Needs you, working and done are chips in the theme's colours. Hidden bots are not counted; a dimmed "Hidden N" follows instead, with an outlined needs-you count when a hidden bot needs you.

On the right is when the bots were last read ("just now", "5m ago"). When the last read failed it turns grey and says how old the shown state is; the reason is shown under the room.

When the panel opens it first shows the stored last read (see `lastRead` in the README), in the current order, and replaces it as soon as a new read lands.

![The summary line after a failed read, in Korean: the state shown is three minutes old](failed.png)

## Blinking

When a read finds a bot needing you that did not before, its row blinks for 10 seconds, its ❗ bubble shakes harder and the summary's needs-you count blinks. Opening the panel blinks nothing, and the stored read shown first is not compared with. The blink stops at the first read in which the bot no longer needs you.

## Approving or answering

After you approve a worker's permission prompt or answer a needs-you item, every red sign of that bot (❗, blinking, the summary count, the waiting time, the approval chip) goes within 3 seconds. While any bot needs you, the panel checks just those reasons every 3 seconds: the needs-you items of those bots and the stopped agents. As soon as one has moved on, it reads everything again.

## Waiting time

Once a bot's oldest needs-you item has waited 30 minutes (counted from its `updatedAt`, or `lastActivityAt` when it has none), the name tag shows "30m", "2h", "1d"; from 2 hours it is red. The tooltip line of that item says the same. A chat waiting without an item shows no time, and snoozed items are not counted.

## Name tags and cards

- **Name tag**: the bot's profile picture, small, then its name. If the tag is wider than the desk, the waiting time shortens first, then the name is cut with an ellipsis while keeping three characters where it can, and if it still does not fit the waiting time moves to the tooltip only. The cursor and click on the tag are the same as on the desk.
- **Card** beside the desk, top to bottom: mail between bots, then the current item in a box with ⏳ what it waits on and its own pull requests, then 💬 a chat the bot works in that no open item belongs to, the other open items' pull requests, and the chips for work handed over and for workers awaiting approval. No text, no card.
- **Current item**: one of the bot's open items, picked needs you → in progress → waiting → planned; the dot before it is its status colour. Two lines at most, with a small 💬 after it while the chat the item was made in (`chat.id` of its `orca bot item list` row) is working. When the card would reach the workers below it, the title drops to one line, then the other items' pull requests, the item's own, ⏳, 💬 and mail lines go in that order. The item's box with its title, and the chips, always stay.
- **💬 chat**: when one of the bot's chats is working and no open item was made in it, its last request's first line (agent-mail headers removed, up to 120 characters). The chat's title is in the tooltip. Other such chats are in the list. A chat an open item was made in shows as the 💬 after that item's title instead.
- **Pull requests**: number and state (`PR #41 open`); the tooltip has the repository too.
- **Handed over**: "1 from Alpha": open items another bot made (`madeBy`), counted even when not shown.
- **Workers**: a working dispatch on an open item draws a small worker in a hard hat to the right, up to 10; more shows `+N`. A worker stopped at a permission prompt or question stands still with a ❗, is drawn first so `+N` never hides it, and adds an approval chip. If the worker belongs to an orchestration Run, `3/5 · 1 gate` (tasks done/total and open gates) follows.
- **Unreadable bot**: when one bot's chats or items cannot be read (deleted, on another computer), it shows an empty desk and a grey tag marked "No data"; the others are unaffected. The summary counts these apart. The "Update failed" state is only for when `orca bot list` or `orca agent list` itself fails.

![A tooltip in Korean with a snoozed item and when it comes back](tooltip-snoozed.png)

## Orca details

- **Questions and replies**: a needs-you item's tooltip lists each decision (`question.decisions[].question`) with its reply labels, marking the recommended one. Read only; you answer in Orca.
- **Wait reason**: a `waiting` item shows what it waits on and what wakes it (`wait.text`) with ⏳.
- **Snoozed**: items whose `snoozedUntil` is still to come do not count as needs you, do not blink and get no waiting time. The tooltip says when they come back; the list shows a snoozed chip.
- **Mail between bots**: a question another bot has not answered, or a handover it has not picked up, shows on the sender's row as `✉️ ↓ Waiting for Gamma` or `✉️ ↑ Handed to Alpha · not picked up`; the arrow points to the receiver's row (none when that bot is hidden). Handovers made as items are left out, since the receiver already shows them.
- **Run progress**: the Run a working worker belongs to shows tasks completed/total and pending gates; the tooltip has the Run's goal and gate questions, the list a Run line and a line per pending gate.

## Tooltip

Hovering a character opens a tooltip: name, state and last activity (the latest `lastActivityAt` of the bot's chats). Then what to see first:

| State | First |
| --- | --- |
| Needs you | the question's gist and how many it asks, each decision with its replies, or the worker awaiting approval |
| Working | the working chat's title, last request and last answer |
| Done or idle | the item closed last with when it closed and its note; without one, the last answer of the latest chat |

Then mail still out, every open item (full title, snooze, wait reason, handed over by, working workers, pull requests) and Runs. Long questions, answers and notes are cut at two lines.

![A tooltip over a bot that needs its owner, with the question it asks and the quick replies, next to a panel in the workshop theme.](../assets/screenshots/02.png)

## The list under the room

Each bot's open work, one line each, with a status chip and the title (cut to one line; hover for all of it). Each item sits in a box with what belongs to it: ⏳ what it waits on, and its workers indented with ↳, marked working or awaiting approval; a 💬 after its title while the chat it was made in works. Then mail still out, working chats no open item belongs to, waiting, planned and snoozed items in their boxes, and Runs with their pending gates. A bot with nothing open says so. In the last 7 days, each closed item and its detail line sit in a box too.

The panel itself never scrolls. The room stays in view under the summary and the switch and only the list scrolls; its scrollbar's place is kept free whether or not it shows. When a read redraws the list, the line you were reading stays where it was. Lines that come and go (a chat starting to work, a fold opening) change only the list, never the room.

## By item

The line under the summary switches between By bot, the room and its list as described above, and By item, which groups the open items of all bots by the work they belong to. The choice is kept under the `view` key; no value, another value or a failed read opens By bot. Hidden bots' items are in it too: hiding is for the room.

**What is grouped** (`src/group.ts`):

- An item names the one it was made for on the first line of its description, `상위 항목: item:<number>`, whatever follows the number and whoever made the item. Items that lead to the same top item make one group, headed by the top item's title, closed ones included. When items name each other in a circle, the lowest number is the top.
- A group shows while anything in it is open. An item with none above and none below is not a group: under "Not linked" when another bot made it, or when its first line says `상위 항목: 없음 — 결과는 …` (it was handed over, but not for which item), under "On their own" otherwise. One of those that needs you is lifted to "Needs you" at the top.
- Groups, and the items in them, go by urgency, then the latest change first: needs you (a question not snoozed, or a worker stopped at a prompt), in progress, waiting (snoozed questions too), planned, over.

**What a card shows:**

- The strip of faces: who had the work, left to right, and where it forked, top to bottom. Items of the same bot in a row are one face; a bot it comes back to is a new one. A green ring and a moving face mean working, a red ring means it needs you, and the row then goes on to "You". A bot with all its items there over smiles with a ✓. A dashed line leads to work not started. A hidden bot is a grey tile with its name.
- Under it, who has it now: the question or the worker waiting for approval, "Now <bot>" with its workers, what it waits on, or who starts next.
- The items left, each with its status, bot, wait and pull requests, then those over (folded when more than two).
- With four groups or fewer all start open; with more, only those that need you. What you fold or open stays while the panel is open.

**What it reads besides the 15-second read** (`src/item-reads.ts`), only while it shows and the panel is visible:

- Every bot's items closed in the last seven days, with the same command as the 7-day fold: when the view opens and every two minutes, and one bot's again when one of its open items is gone. They are not put in the 7-day folds.
- An item above that is in neither is asked for by number (`orca bot item show item:<number>`), and the one above that in turn. A closed one is remembered while the panel is open; an open or failed one is asked for again after the next two-minute read. When there is no such item, or no bot has it, the card says "The item above closed long ago"; when asking failed for another reason (no answer in time, an error), "Couldn't read the item above", with no line on top.
- Asking has limits: 4 at once, 40 each time the view opens (a hidden panel shown again too) and every two minutes, and 20 steps up from what was read. A card they leave out keeps its top item's title and says nothing; the next such read goes on from there, first with the numbers never asked for, then with the open and failed ones asked longest ago. Until one is asked for again, its last answer shows.
- While a bot's items cannot be read, a line on top names it, its items are left out, nothing is asked for by number, and a card whose top is missing says the item above could not be read.
- Nothing of this is stored, except each open item's number above, whether it says it has none, and when it last changed, which are part of `lastRead`.

## Recent history (7 days)

At the end of each bot's group in the list is a fold for the last 7 days. Opened, it lists the items the bot closed (done or canceled), newest first, with the time (today) or date, the worker's report subject, pull requests (a click opens them in the browser) and the note a canceled item was closed with.

- It is read only when opened, and kept for 2 minutes; an open fold is read again every 2 minutes. It is not part of the 15-second read and is never stored.
- The worker reads `orca bot item list --bot <name> --status done,canceled --limit 50`, newest change first, and stops at a page whose last item changed more than 7 days ago, or after 3 pages (150 items). Only items closed in the last 7 days stay.
- The report subject is the `report.subject` of the item's latest settled dispatch link; pull requests come from `pr` links and dispatch links.
- If it cannot be read, only that fold says so, and a click tries again.

![The work list under the room, with one bot's recently closed items opened.](../assets/screenshots/04.png)

## Clicks

What a click opens, by where you click. An *item* link is `orca://bot/<bot id>?botItem=<number>`: Orca shows the chat the item was made in, in the middle, and the item in the right sidebar. A bot's *home* is `orca://bot/<bot id>`.

| Where | Opens |
| --- | --- |
| Character, desk, floor workers, name tag, the card outside what follows | The bot's first item (the one its card shows); its home when it has none or could not be read |
| The item's title in the card | That item |
| A PR number in the card | The PR in the browser, when Orca gives its address; otherwise it is plain text and opens what the card does |
| "1 from Juno" | Juno's item the first handed-over item was made for: the first line of its description, exactly `상위 항목: item:<number>` then a space or the line's end. Juno's home when there is none |
| The approval chip | The terminal of the worker that has waited longest |
| A bot's name in the list | Its home |
| An item line, its box, its ⏳ line, a working worker's line | That item |
| A worker awaiting approval | Its terminal |
| A chat with no item | Its tab (`orca bot chats open <chat id> --bot <name> --focus`) |
| Mail | The receiving bot's home (agent mail carries no item) |
| A Run line or a pending gate | The bot's home |
| A closed item in the last 7 days, its report or cancel note, its box | That item; its PR link opens the PR |
| By item: a card's title, a face, an item's line or its ⏳ line, the line of who has it now | That item: the top one for the title, the most urgent one there for a face |
| By item: "You", an item or line with a worker awaiting approval | The question's item, or that worker's terminal |

- Under the pointer, a line or chip that opens something of its own is underlined. The tooltip ends with what a click on the bot opens.
- The panel cannot open an `orca://` link (`shell.openExternal` takes http, https and mailto only), so it asks the worker (`office.go`). The worker builds the link from the bot id, which must be a UUID, and the item number, which must be a positive whole number, refuses anything else before running anything, and hands it to the OS's opener without a shell: `/usr/bin/open` on macOS and `%SystemRoot%\System32\rundll32.exe url.dll,FileProtocolHandler` on Windows (`C:\Windows` without `SystemRoot`), by full path so a program of the same name earlier on PATH is not run, and `xdg-open` from PATH on Linux, whose place differs between distributions. `office.chat` checks the chat id the same way.
- A worker's terminal: `orca agent list` gives the agent's pane (`<tab id>:<leaf id>`), `orca terminal list` the terminal with that tab and leaf, and `orca terminal switch --terminal <handle>` shows it. A worker that runs in a chat has no terminal; the click then opens its item and says so.
- An open item whose chat no bot's `orca bot chats` lists (an earlier Home Chat) opens in the sidebar only, and Orca says nothing, so the note under the room says "This item's chat is closed, so only the item opens." Its chat is looked for in every bot's chats from the same read, since it may be another bot's. An item whose chat is not a bot chat's id (one handed over through a Run carries `run:<id>`) is not called closed: Orca opens it with its bot's Home Chat. Nor is any while a bot could not be read. Closed items in the last 7 days open without that note.
- When a link, a chat or a terminal will not open, the note says why and the clicked bot's folder workspace opens instead; when that fails too, the note says so. A PR that will not open only says so.

## Bot order and hiding

The gear menu's last line opens the bot list. Each bot has its seat number, name, a shown/hidden toggle and ▲ ▼ to move it one place. Changes save at once, with no save button.

- Bots start in `orca bot list` order (the order they were made); Orca's sidebar order does not reach plugins.
- A hidden bot leaves the room, the list (history included) and the summary counts, and never blinks. It stays dimmed in the bot list where it can still be moved. A hidden bot that needs you shows a needs-you chip there.
- "Back to creation order" clears the order and keeps the hidden bots; "Show all" clears the hidden bots and keeps the order.
- New bots are shown and sit at the end. Deleted bots are skipped and dropped from storage at the next save.
- With every bot hidden, the empty room stays with a note and a "Show all" button.
- If saving fails, the order and hiding go back and the reason is shown under the room.
- Order and hiding are stored by bot id under the `seats` key. Plugin settings only hold strings, numbers and booleans, so they are not in Orca's Settings screen; only the gear menu changes them.

![In Korean: every bot hidden, the empty room with a note and a Show all button](all-hidden.png)

## Themes

Themes change the walls, floor, props and desk colours, and the colours of name tags, cards, tooltips and chips. Characters, bubbles and blinking are the same in every theme; each theme has its own ink for the bubbles and the Zzz. The panel's own background and plain list text follow Orca's colours.

- Office, the default, draws its own room (`src/surface.ts`): a plain floor, under each desk a seat plate that is red while the bot needs you and only an outline while it idles, and a person facing you in front of a chair back in the bot's own colour, which also marks its name tag, its workers' hats and its group in the list. Its colours come in a pair and follow Orca's light or dark look (the `light`/`dark` class on `<html>` and the `theme` event). Its cards float, an item's lines are tied by a status bar, only the needs-you chip is filled, the emoji are drawn as line icons, and the text is IBM Plex Sans and Lilex (Latin; Korean uses the system font). With bot images, the image sits behind the desk with no chair behind it and is not dimmed while the bot idles (the Zzz says it sleeps), its corners cut round by CSS, with a low laptop and white-gloved hands in front, and the name tag drops its small copy.
- The evening office (`dusk`) and the night office (`night`) are Office's room in other colours (`recolor` in `src/themes.ts`), with their own window: a low sun, or a crescent moon and stars, over a row of buildings with lit windows. The evening office has a light and a dark pair like Office. The night office's room is at night in both screen modes; only its cards, chips and name tags follow the mode, and its name tags always have a plate. In both, the list's quieter text takes the card's quieter colour.
- The `theme` values are `office`, `dusk`, `night` and `workshop`. No value opens Office. A value the panel does not have (`classic` and `cafe`, removed, or anything else) also opens Office, and the panel saves `office` in its place, so the menu's check and Orca's Settings agree.

- Floors stay quiet: the two floor colours are within a luminance ratio of 1.08, with only 1 px seams or dots.
- Props belong to the place: windows, a work board and a book shelf in the offices (the evening and night offices are the same office at another hour); the workshop is the same room as an indoor greenhouse: a vine over the windows, ferns in a terracotta planter on the shelf, a hanging planter when the room is 141 wide or more and it clears the pressed plants by two pixels, and three pressed plants where the board was.
- Every chip and card text keeps at least 4.5:1 contrast with its background.
- The settings menu shows the current value with ✓ and a swatch of each theme. A pick applies at once and the menu stays open; Esc or a click outside closes it. It works from the keyboard (Tab, Enter, arrow keys). Orca's Settings → Plugins → Pixel Office holds the same values, and either place updates the other.
- "Behind the desk": the pixel person (default) or the bot's profile picture, cut to its centre square and drawn at screen resolution, behind the laptop and mug. Bots without a readable picture get the pixel person.

## Background and screen mode

- The gear's "Background & screen mode" row, between the theme and the character, opens a small window (`src/background.ts`, `#bgdialog` in `panel.html`).
- The image comes only from a file you pick on this computer (`<input type="file">`, PNG, JPEG or WebP); there is no web address and no built-in set. It is decoded upright by its orientation tag, its brightness read from a 32×24 copy, and shrunk to at most 1440 px on its long side as WebP (quality 0.82, then 0.7, then an eighth smaller each time down to 480 px; past that, lower qualities and then halves, so every image is kept) until the stored record fits in one stored value. The record is sent from the panel in one message, and Orca's panel bridge refuses a message over 64 KiB, so the record's JSON is kept to at most 63 KiB (the store itself takes up to 256 KiB for one value and 5 MiB in all). It is kept under the `background` key, apart from the `avatar:` keys; a failed save keeps the image on screen as it was and the window says why. Another panel saving or removing it shows at once (`storage.onDidChange`), and it shows again when the panel reopens.
- Every theme shows it: one image behind the whole panel, from the summary to the list, under a veil (`--photo-wash`) and a blur. The wall and floor are drawn see-through and the floor dots all but vanish; the summary, group names and the 7-day fold sit on 95% of Orca's background, cards and list rows on 96% of the card colour, name tags on the card colour. The bubbles take a stronger ink over the image (needs you 6.88:1, done 6.32 and 7.07); the Zzz has no plate, each letter has a one-pixel shadow right of and under it, where the letter has no pixel: dark letters with a light shadow in the light mode, light letters with a dark one in the dark mode (7.62 and 9.93 between letter and shadow). A profile image has no chair behind it and is cut round by CSS, and an idle one shows as clearly as an awake one, with no square veil: the Zzz says it sleeps. The blinking needs-you chip in the summary keeps its text and blinks its outline.
- The screen mode follows Orca (default), or is light or dark. Set against Orca's look, the panel lays Orca's other colours (`SCREEN` in `src/themes.ts`) on `<body>`; every theme takes its light or dark pair (the night office only for its cards, chips and name tags). The image's brightness (mean relative luminance by opacity over 0.28) only suggests a mode on a button; nothing changes until it is pressed.
- The small choices are settings, so Orca's Settings screen shows them too: `screen`, `backgroundFit` (`cover`, `contain`), `backgroundPosition` (`center`, `top-left`, `bottom-right`), `backgroundBlur` (0–12) and `backgroundShade` (0–80). A value out of range is kept in range. Removing the image leaves them and the character as they are.

## Reading

- Orca has no plugin API for bots, so the worker runs `orca bot list`, `orca bot chats`, `orca bot item list` and `orca agent list`, plus `orca orchestration worker-show --full` (once per dispatch, for its agent and Run), `inbox --limit 200` (mail between bots, once for all bots), `run-list`, and per Run `task-list` and `gate-list --status pending`. A failing call drops only its part; the bots still show.
- The panel asks the worker again every 15 seconds and after `agent.status.changed` events, one read at a time. The first event reads at once; events in the next 3 seconds are read together. While the panel is hidden it neither draws nor reads, and it reads once when shown again.
- An `orca` command that gives no answer in 10 seconds is stopped, and a read request gives up after 60 seconds. The stored last read is saved as `{ version: 1, bots, readAt }`; one of another version or shape is dropped, never drawn.
- The first read after opening comes in two parts: every bot's status first, then workers, mail, Runs and the last closed items. A second part no panel picks up within a minute is dropped.
- Working chats: a chat is working when the `orca agent list` row with its id as `orcaSessionId` is `working`. A stopped worker: `worker-show` gives the dispatch's agent (`structured:<orcaSessionId>`); if that agent is `blocked` or `waiting`, it awaits approval. When Orca does not name the agent, a worker is matched by title only if exactly one agent has it.
- Closed items for the tooltip are read only for done or idle bots, usually from the first page of 20.
- Profile pictures: the worker finds each bot's folder through its `bot.json`, cuts the picture to its centre square and shrinks it to 128 px with Node's zlib only (other PNG kinds are sent as they are). The panel stores each picture with the file's modification time and asks again only when it changes.
- The canvas scales by whole numbers, picked from the panel's width and height and the number of bots only (`roomLayout` in `src/scene.ts`); nothing drawn is measured back, so a scrollbar appearing cannot change the scale. The width allows 2 under 288 px, 3 under 960 px, 4 above. Of the height under the summary and the switch, the list keeps 20% (at least 120 px, at most 240 px), and the room takes the largest of those scales at which it fits whole in the rest, 2 at least. From 680 px wide the room stands on the left in 55% of the panel (288–560 px, so never 4) and the list on the right, both full height. When the room is taller than its box even at 2, the room moves inside its box with no scrollbar, and its edges show "▾ 2 below" (with how many of those need you); a click moves one row.
- The room is its width divided by the scale, never under 96 px; extra width goes to the card side. Text is 12 px (name tags 13 px) at any scale.

## Files

```
panel.html        the panel page: canvases, tooltip, styles
src/panel.ts      asks the worker for the bots; draws the summary, name tags, cards, list, history, tooltip and gear menu
src/by-item.ts    draws the By item view: cards, strips of faces, folds
src/group.ts      groups items by the one they were made for, and lays out the strip
src/item-reads.ts reads the closed items and the items above for that view
src/scene.ts      the room's grid: rows, desks, name tags, workers, scale
src/surface.ts    draws the room and the bots on that grid, in every theme
src/background.ts the background image and screen mode: reading the settings, shrinking and keeping the image
src/themes.ts     colours and props per theme
src/sprites.ts    the pixel drawings and their colours
src/protocol.ts   the types the panel and the worker exchange
worker/main.mjs   reads the bots with the orca CLI
worker/shrink.mjs reads, shrinks and writes PNG profile pictures
test/             tests with a fake DOM and a fake orca CLI (orca plugin test .)
```
