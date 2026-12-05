# Changelog

Only changes people can see are listed. Versions follow [Semantic Versioning](https://semver.org/), and each released version is tagged `v<version>`.

## 1.0.0 (first public version, not released yet)

The first public version, bringing together PRs #1 to #26.

### The office and bot states

- A 2D pixel-art office in the right sidebar, one desk and character per bot, one row each. Four states: working (typing), needs you (❗), done (✓ for 10 minutes) and idle (dozing). (#1, #3)
- A summary line above the room with how many bots are in each state and when they were last read. A failed read shows how old the state on screen is. (#3, #19)
- When a bot starts needing you, its row blinks for 10 seconds; after 30 minutes of waiting the name tag shows for how long, in red from 2 hours. (#3)
- Approving a worker or answering a question clears the red signs within 3 seconds. (#14)
- The room widens with the panel, and text stays 12 px at any scale. (#5, #6)

### What each bot is doing

- A card beside each desk shows the current item, a chat the bot is working in (💬), pull requests and work handed over by another bot; dispatched workers stand beside the desk in hard hats, and a worker stopped at a permission prompt or question is marked "awaiting approval". (#2, #9)
- A list of every bot's open work under the room, in place of `+N` counts in the picture. (#8)
- The questions and reply choices of needs-you items, wait reasons, snoozed items, questions and handovers still out between bots, and orchestration Run progress with open gates. (#10)
- A "last 7 days" fold per bot with the items it closed, worker report subjects and pull requests. (#11)
- Tooltips that put first what matters for the bot's state. (#4)
- Clicking a bot's character or name tag opens the workspace of its Home chat. (#2, #23)

### Themes and settings

- Four themes: office, night office, cafe and workshop (a forest campsite). Status chips and card text keep a contrast of at least 4.5:1 in every theme. (#6, #9, #13)
- A "character behind the desk" setting to seat each bot's profile picture instead of the pixel person. (#15)
- A gear (⚙) menu in the panel to change the theme and the character, sharing its values with Orca's Settings → Plugins. (#17)
- Reordering and hiding bots from the gear menu. (#18, #20)
- The panel speaks English and Korean, following Orca's interface language. (#25)

### Speed and polish

- Opening the panel shows the stored last read first, then each bot's status, then the rest; profile pictures are stored shrunk to 128 px. (#19, #21)
- Rows and columns line up, and a narrow name tag keeps three characters of the name where it can. (#22)
- An `orca` command that does not answer is stopped after 10 seconds, and every read has a time limit, so one stuck command no longer freezes the panel. (#26)
- Agent status events trigger at most one read every 3 seconds. (#26)
- The panel stops drawing and reading while it is not visible. (#26)
- When the `orca` CLI cannot be found, the panel says what is missing and what to do. (#26)
- The stored last read carries a version and is checked before use; an older or broken one is dropped instead of drawn. (#26)

### Other

- MIT license. (#7)
