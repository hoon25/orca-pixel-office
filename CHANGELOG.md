# Changelog

Only changes people can see are listed. Versions follow [Semantic Versioning](https://semver.org/), and each released version is tagged `v<version>`.

## Unreleased

- **A second view: By item (할 일별).** A switch under the summary line turns the room and the list into cards, one per piece of work across bots. Each card shows the bots it went through as a strip of faces, who has it now and what it waits on, and the items left, the most urgent first. What needs you comes first, and the strip then ends at "You". Cards fold one by one or all at once. Items another bot handed over without saying for which item, and items on their own, follow below, or on the right from 680 px wide. The panel reopens in the view you left it in; By bot (봇별) is the default and works as before, 28 px lower for the switch.
- While By item shows, the panel also reads every bot's items closed in the last seven days, every two minutes, and looks up older ones by number (`orca bot item show`), to name the work they belong to. No new permission is asked for.

## 1.5.0 (2026-12-14)

- **Your background in every room.** The background image from Background & screen mode (배경과 화면 모드) now shows in all four themes, not only Office, and every theme takes the screen mode (follow Orca, light or dark). In Evening office, Night office and Workshop the bubbles and Zzz take inks that read on their own floors.
- **Large images now save.** A background image whose shrunk copy came out over 64 KiB, as most photos did, was not saved in 1.4.0. The copy is now made smaller until it fits, so any image you choose is kept.
- **The latest room shows first.** With many bots and open items, the last read the panel keeps to show at once when it opens came out over 64 KiB and was refused without a word, so the panel opened on a room from days before. The read is now saved with less until it fits (working chats, mail and Runs go first, then the items' questions, then later items); one that still does not fit is not saved, and the older read is removed.
- **A redesigned office: four rooms, each in light and dark.** Office (기본 사무실) is the default, as before.
  - Evening office (퇴근시간 사무실, new): Office's room at the end of the day, an apricot wall and a low sun over the city in light mode, a purple wall and the afterglow in dark mode.
  - Night office (야간 사무실, drawn anew): a night-duty room with a navy floor and a blue window with a crescent moon, stars and lit buildings, in both screen modes. The screen mode changes its cards, chips and name tags, and its name tags always have their own plate.
  - Workshop (워크샵, drawn anew): Office's room as an indoor greenhouse, with a vine over the windows, ferns in a terracotta planter, a hanging planter in a wide enough room and three pressed plants where the work board was. A sunlit cream wall in light mode, deep green with light leaves in dark mode. The forest campsite is gone.
- Office is now called Office, without "(New)". Office (Classic) and Café are removed: a panel that had either one saved opens Office and saves Office in its place, so the gear menu and Orca's Settings show it checked.
- With bot images, nothing is drawn behind a profile image any more, with a background image or without: no outlined chair, and an idle bot's image is no longer dimmed (the Zzz says it sleeps). Its corners are cut round as before.
- New store pictures and README: a background showcase up front, the four rooms in light and dark, and the Background & screen mode window.

## 1.4.0 (2026-12-11)

- Background & screen mode (배경과 화면 모드), a new row under the gear between the theme and the character. Choose an image on this computer and Office (New) lays it behind the whole panel, from the summary to the list, with a blur (0–12 px, 2 by default), a veil that lightens or darkens it (0–80%, 18% by default), fill or fit, and an anchor (center, top left, bottom right). The wall and floor turn see-through over it; cards, list rows and name tags keep their own surface, and the bubbles (needs you, done) take a stronger ink, so text stays at 4.5:1 or more. A profile image lies straight on the image with no chair behind it, and the Zzz has no plate, only a one-pixel shadow right of and under its letters. The image is kept as a copy shrunk to at most 1440 px on its long side, in the plugin's storage; Remove brings back the pixel office, and the character behind the desk stays as chosen. Other themes keep the image but do not show it.
- The screen mode makes the panel light or dark, or follows Orca's look (the default). The image's brightness suggests a mode, applied only when you press it.
- Orca's Settings → Plugins → Pixel Office lists the new settings too: Screen mode, Background image fit, anchor, blur and veil.

## 1.3.0 (2026-12-11)

- A new default theme, Office (New) (기본 사무실(NEW)), at the top of the theme list. The room is drawn anew: a plain floor, a seat plate under each desk that turns red when the bot needs you, people with five hair styles in front of a chair in each bot's own colour, which also marks its name, its workers' hats and its group in the list. It follows Orca's light or dark look. Cards, chips, name tags and the list are restyled, the emoji become line icons, and the text uses IBM Plex Sans and Lilex. With bot images, each image sits in a plain outlined chair, not one in the bot's colour, which stays on its name tag; the image is dimmed while the bot idles.
- Those who picked Office, or never picked a theme, now see Office (New). The office as it was is still in the list as Office (Classic) (기본 사무실(클래식)). Night office, cafe and workshop are unchanged.

## 1.2.0 (2026-12-10)

- ⌥O (Alt+O on Linux and Windows) runs the new Open Pixel Office command, which shows the panel in the right sidebar; it does not close it. Bind another key in Orca's Settings → Keyboard shortcuts → Plugins.

## 1.1.0 (2026-12-09)

What a click opens is now an item, not a bot's workspace; [docs/item-centric.md](docs/item-centric.md) explains the change.

- A click opens what it points at instead of always the bot's workspace. The bot (character, desk, name tag, card) opens its first item, with the chat the item was made in, or its home when it has none. In the card, the item's title opens the item, a PR number its page, the handover chip the item it was handed over for, the approval chip the stopped worker's terminal. In the list, a bot's name opens its home, an item and the lines in its box the item, a chat with no item its tab, mail the receiving bot's home, a Run its bot's home, and a closed item in the last 7 days that item. When something will not open, the note says why and the bot's folder workspace opens instead. The `orca://` links are opened by the OS's link opener, from a bot id and item number the worker checks.
- An item and what belongs to it sit in one box: in the card, what it waits on and its PRs; in the list, what it waits on and its workers; a 💬 after the item's title means the chat it was made in is working, and that chat no longer gets a line of its own. A chat is matched to its item by id, not by title.
- Opening an item whose chat is closed says so under the room, since Orca opens the item alone. A chat counts as closed only when no bot lists it open, and one that is not a bot chat (an item handed over through a Run) never does, so items other bots made for this one are not wrongly called closed.
- The OS link opener runs by its full path on macOS (`/usr/bin/open`) and Windows (`%SystemRoot%\System32\rundll32.exe`); Linux keeps `xdg-open` from PATH.
- The plugin now asks for `workspace:read`, to find the bot's folder workspace (`~/.orca/bots/<folder>`) that opens when a click cannot open what it points at; when Orca lists none or cannot open it, the note under the room says why.
- The room no longer flickers between two sizes: its scale now comes only from the panel's width and height and the number of bots, picking the largest that fits the room whole above the list's share. The room stays in view and only the list under it scrolls (from 680 px wide, the list stands to the right); the summary stays one line, the tooltip floats over everything, and a redraw keeps the list where you were reading. A room still too tall at 2x moves inside its box, with "▾ N below" on its edge.

## 1.0.0

The first public version.

### The office and bot states

- A 2D pixel-art office in the right sidebar, one desk and character per bot, one row each. Four states: working (typing), needs you (❗), done (✓ for 10 minutes) and idle (dozing).
- A summary line above the room with how many bots are in each state and when they were last read. A failed read shows how old the state on screen is.
- When a bot starts needing you, its row blinks for 10 seconds; after 30 minutes of waiting the name tag shows for how long, in red from 2 hours.
- Approving a worker or answering a question clears the red signs within 3 seconds.
- The room widens with the panel, and text stays 12 px at any scale.

### What each bot is doing

- A card beside each desk shows the current item, a chat the bot is working in (💬), pull requests and work handed over by another bot; dispatched workers stand beside the desk in hard hats, and a worker stopped at a permission prompt or question is marked "awaiting approval".
- A list of every bot's open work under the room, in place of `+N` counts in the picture.
- The questions and reply choices of needs-you items, wait reasons, snoozed items, questions and handovers still out between bots, and orchestration Run progress with open gates.
- A "last 7 days" fold per bot with the items it closed, worker report subjects and pull requests.
- Tooltips that put first what matters for the bot's state.
- Clicking a bot's character or name tag opens the workspace of its Home chat.

### Themes and settings

- Four themes: office, night office, cafe and workshop (a forest campsite). Status chips and card text keep a contrast of at least 4.5:1 in every theme.
- A "character behind the desk" setting to seat each bot's profile picture instead of the pixel person.
- A gear (⚙) menu in the panel to change the theme and the character, sharing its values with Orca's Settings → Plugins.
- Reordering and hiding bots from the gear menu.
- The panel speaks English and Korean, following Orca's interface language.

### Speed and polish

- Opening the panel shows the stored last read first, then each bot's status, then the rest; profile pictures are stored shrunk to 128 px.
- Rows and columns line up, and a narrow name tag keeps three characters of the name where it can.
- An `orca` command that does not answer is stopped after 10 seconds, and every read has a time limit, so one stuck command no longer freezes the panel.
- Agent status events trigger at most one read every 3 seconds.
- The panel stops drawing and reading while it is not visible.
- When the `orca` CLI cannot be found, the panel says what is missing and what to do.
- The stored last read carries a version and is checked before use; an older or broken one is dropped instead of drawn.

### Other

- MIT license.
