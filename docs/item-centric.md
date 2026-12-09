# From bots to items (1.1.0)

English | [한국어](item-centric.ko.md)

What changed in Pixel Office 1.1.0, and why. In short: the panel used to show and open work **per bot**; it now groups and opens it **per Orca item** (a bot's to-do, called `item` in the Orca CLI and in `orca://` links).

- **What you see:** an item and what belongs to it sit together in one box.
- **What a click opens:** the item. Orca shows the chat the item was made in, in the middle, and the item in the right sidebar.
- **Where you click matters:** an item's title opens the item, a PR number its page in the browser, a worker stopped at a prompt its terminal.

How each state, chip and line is worked out is in [how-it-works.md](how-it-works.md). The full list of changes is in the [CHANGELOG](../CHANGELOG.md).

## 1. What changed

| | 1.0.0: the bot is the unit | 1.1.0: the item is the unit |
| --- | --- | --- |
| Clicking the room | Anywhere on a bot's row (character, desk, name tag, card) opens the workspace of its Home chat. | The bot opens its **first item**; a bot with no open item, or one that could not be read, opens its **home**. |
| Clicking the list under the room | Nothing happens, except the "Last 7 days" fold and the PR links in it. | **Each line opens its own target.** |
| Lines that belong together | Chats, waits, PRs and workers are spread out by kind; you match them to their item by eye. | An item's lines sit in **one box**. The chat it was made in no longer gets its own line: a 💬 after the item's title shows that it is working. |
| Matching a chat to its item | By title | By id |

### One link opens two places

An item opens with `orca://bot/<bot id>?botItem=<number>`, and Orca shows two things at once:

```
+-----------+------------------------------+----------------+
| bot list  | middle: the chat the item    | right sidebar: |
|           | was made in                  | the item       |
+-----------+------------------------------+----------------+
```

When that chat is closed, Orca opens the item alone in the right sidebar and the middle stays on the chat you were in; Orca itself says nothing. The panel then says, under the room: "This item's chat is closed, so only the item opens." A chat counts as closed only when no bot lists it as open, and a chat that is not a bot chat (an item handed over through a Run) never does. Closed items in "Last 7 days" open without this note, since their chats are usually closed too.

The plugin API cannot open `orca://` links, so the plugin's worker hands them to the OS's own link opener. It builds each link itself, from a bot id that must be a UUID and an item number that must be a positive whole number, and opens nothing else. The [README](../README.md#access-it-asks-for-and-what-it-stores) has the details.

## 2. One box per item

An example of the list under the room (made-up bot and work):

```
Atlas                                     <- bot name: the bot's home
+--------------------------------------------------+
| [Question] Fix the coupon total   💬            |  <- the item's title (head)
|   ⏳ Waiting for the design review               |
|   ↳ [Approval] Checkout tests                    |  <- worker stopped at a prompt
|   ↳ [Working] Reproduce with two coupons         |
+--------------------------------------------------+
[✉️ Asked] Payment module question   → Juno        (outside the box)
[💬 Working] Tidy the release notes                (a chat with no item, outside the box)
▸ Last 7 days · 3
```

What goes in a box:

| | In the card beside the desk | In the list under the room |
| --- | --- | --- |
| Head | The first item's title, with 💬 while its chat works | Each open item's line, with 💬 while its chat works |
| Inside | ⏳ what it waits on, its PRs | ⏳ what it waits on, ↳ its workers |
| Last 7 days | - | Each closed item, with its report, PRs, or why it was canceled |

What stays outside a box: chats with no item, ✉️ mail, the "1 from Juno" handover and approval chips in the card (they count across items), Runs and their gates, and the bot's name. The card also shows the PRs of the bot's other open items outside its box. Workers stand on the floor beside the desk, as before; the card has no worker lines.

The boxes use the border colors the card and the list already had, so every theme keeps working unchanged.

## 3. What a click opens

| Where you click | 1.1.0 | 1.0.0 |
| --- | --- | --- |
| Room: character, desk, workers on the floor, name tag, the card's empty space and its ✉️, ⏳ and 💬 lines | The bot's first item (its home when it has none) | The Home chat's workspace |
| Card: the item's title | That item | The Home chat's workspace |
| Card: a PR number (when Orca gives its address) | Its pull request in the browser | The Home chat's workspace |
| Card: the "1 from Juno" chip | The item, on the handing bot, that the work was handed over for (that bot's home when the handover names none) | The Home chat's workspace |
| Card: the approval chip | The terminal of the worker that has waited longest | The Home chat's workspace |
| List: a bot's name | The bot's home | Nothing |
| List: an item, its ⏳ line, a working worker, the box's empty space | That item | Nothing |
| List: a worker stopped at a prompt | Its terminal | Nothing |
| List: a chat with no item | That chat's tab (`orca bot chats open … --focus`) | Nothing |
| List: mail | The home of the bot it went to | Nothing |
| List: a Run or a gate line | The bot's home | Nothing |
| Last 7 days: a closed item and its lines | That item (a PR link still opens in the browser) | Only the PR links |

- **Under the pointer:** what opens something gets a hand cursor. In the card only the item's title, PR numbers and chips are underlined, since the rest of the card opens what the bot does; in the list every line and the bot's name are.
- **The tooltip's last line** now reads "Click to open this bot's top item." ("…this bot's home." when it has no open item).
- **When something will not open,** the note under the room says why, and the bot's folder workspace (`~/.orca/bots/<folder>`) opens instead.
- **A stopped worker with no terminal** (one that runs in a chat) opens its item instead, and the note says "Couldn't find the worker's terminal, opening its item."

## 4. Access

1.1.0 asks for one more permission than 1.0.0: `workspace:read`, to find a bot's folder workspace in Orca's workspace list when what you clicked could not be opened. Nothing leaves your computer: the `orca://` links stay with Orca, and only a PR number opens an address in the browser.

## Limitations

- Item numbers belong to each computer, so the links work for the bots on this computer only.
- Mail carries no item, so a mail line opens the receiving bot's home.
- Only macOS was tried; Linux and Windows use their own link openers, untested.
