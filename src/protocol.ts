// The panel ↔ worker contract, declared once: src/panel.ts and worker/main.mjs both follow it.

/** What the bot's own chats are doing; `done` lasts a while after it finishes, then it is `idle`. */
export type Activity = 'working' | 'done' | 'idle'

/** One decision a `needs_you` item asks: its question line and the quick replies offered. */
export type Decision = {
  /** The question's first line, cut short. */
  question: string
  /** Each quick reply's label, cut short; `recommended` marks the one the bot suggests. */
  replies: { label: string; recommended: boolean }[]
}

/** What a `needs_you` item asks its owner. */
export type Ask = {
  /** The question's gist, or the first line of its text, cut short. */
  text: string
  /** The separate decisions it asks for; empty when it asks none. */
  decisions: Decision[]
}

/** The item a bot closed last, done or canceled. */
export type Closed = {
  title: string
  /** When it was closed (ms). */
  closedAt: number
  /** The first line of the note it was closed with, cut short; empty when it has none. */
  note: string
}

/** Something a bot tracks for its owner and has not closed yet. */
export type Item = {
  /** Its number on this computer, as `orca://bot/<bot id>?botItem=<number>` takes it; null when Orca gives none. */
  number: number | null
  title: string
  status: 'needs_you' | 'in_progress' | 'waiting' | 'planned'
  /** What it asks its owner; null unless it is `needs_you` with a question. */
  ask: Ask | null
  /** What a `waiting` item waits on and what wakes it, cut short; null otherwise. */
  wait: string | null
  /** Until when the owner put it off (ms); null unless that time is still to come. */
  snoozedUntil: number | null
  /** The name of the bot that handed the item over, when another bot made it. */
  from: string | null
  /** That bot's id; null unless another bot made it. */
  fromId: string | null
  /** The number of that bot's item this one was made for, from the first line of its description (`상위 항목: item:<number>`); null when it has none. */
  parent: number | null
  /**
   * The number of the item this one was made for, whoever made it, from the same line read less
   * strictly: anything but a digit may follow the number. Null when the line names none.
   */
  above: number | null
  /** That line says whom the result goes back to, but that it was made for no item (`상위 항목: 없음 — 결과는 …`). */
  traced: boolean
  /** When it last changed (ms): `updatedAt`, or `lastActivityAt` without one; null when Orca gives neither. */
  movedAt: number | null
  /** The chat the item was made in is working now: the item shows a 💬 mark, and that chat no line of its own. */
  chatWorking: boolean
  /** The chat the item was made in is closed (`orca bot chats` no longer lists it): opening the item opens it alone. */
  chatClosed: boolean
  /**
   * The workers still working on it; `waiting` when one is stopped at a permission prompt or
   * question. `session` is its agent's Orca session id and `since` when that agent last changed
   * (ms), each null when Orca does not say.
   */
  workers: { title: string; waiting: boolean; session: string | null; since: number | null }[]
  /** Its pull requests; `ref` is `owner/repo#number`, `state` is null until Orca has looked, `url` null when Orca gives none. */
  prs: { ref: string; state: string | null; url: string | null }[]
}

/** One of the bot's own chats whose agent is working now that no open item was made in. */
export type Chat = {
  /** The chat's id, as `orca bot chats open` takes it. */
  id: string
  /** The chat's title; null when it has none. */
  title: string | null
  /** The first meaningful line of the last request, without agent-mail headers, cut short. */
  asked: string
  /** The start of the last answer, cut short. */
  said: string
}

/** A question or handover one bot sent another that is still out: unanswered, or not picked up. */
export type Mail = {
  /** The receiving bot's id and name. */
  toId: string
  to: string
  /** `question` waits for an answer; `handoff` waits for the other bot to pick it up. */
  kind: 'question' | 'handoff'
  subject: string
}

/** An orchestration Run the bot coordinates: one its working workers belong to. */
export type Run = {
  /** The Run's objective, cut short; its id when Orca gives none. */
  objective: string
  /** Its tasks that are completed, and all of them. */
  done: number
  total: number
  /** The questions of its decision gates still pending, cut short. */
  gates: string[]
}

/** An item a bot closed in the last seven days, done or canceled, for its '지난 일' list. */
export type HistoryItem = {
  /** Its number on this computer; null when Orca gives none. */
  number: number | null
  title: string
  status: 'done' | 'canceled'
  /** The number of the item it was made for, as `Item.above`. */
  above: number | null
  /** When it was closed (ms). */
  closedAt: number
  /** The first line of the note it was closed with, cut short; empty when it has none. */
  note: string
  /** The subject of the report its worker settled last with; null when no worker reported. */
  report: string | null
  /** Its pull requests; `state` is null until Orca has looked, `url` null when Orca gives none. */
  prs: { ref: string; number: number | null; state: string | null; url: string | null }[]
}

export type Bot = {
  id: string
  name: string
  activity: Activity
  /** An item, a chat or a worker of the bot is waiting on its owner; a bot can be working meanwhile. Snoozed items do not count. */
  needsYou: boolean
  /** When the oldest `needs_you` item or waiting worker started waiting (ms); null when none does. Snoozed items do not count. */
  needsSince: number | null
  /** How many of its `needs_you` items the owner snoozed. */
  snoozed: number
  /** The latest `lastActivityAt` of its chats (ms); null when none has one. */
  lastActivityAt: number | null
  /** Read only when the bot is done or idle and does not need its owner; null otherwise or when it closed nothing. */
  lastClosed: Closed | null
  /** The start of its most recently active chat's last answer, cut short. */
  lastSaid: string
  /** Open items, the one to show first: needs you, then in progress, waiting, planned. */
  items: Item[]
  /** Its working chats that no open item was made in; those show as a mark on their item. */
  chats: Chat[]
  /** Questions and handovers it sent other bots that are still out. */
  mail: Mail[]
  /** The Runs its working workers belong to, with their progress. */
  runs: Run[]
  /** Changes when the bot's profile image does; null when it has none. */
  avatar: number | null
  /** Why the bot's chats and items could not be read; null when they were. Then only the name is real. */
  error: string | null
}

/** `Bot.error` when the failure gave no reason; the panel names it in its own language. */
export const UNKNOWN_ERROR = 'unknown'

/** The error a read fails with when the worker finds no `orca` CLI to run. */
export const CLI_MISSING = 'cli-missing'

/** The error `office.open` fails with when Orca lists no folder workspace for the bot's folder. */
export const NO_WORKSPACE = 'no-workspace'

/** The error `office.go` and `office.chat` fail with, before running anything, when a bot id, chat id or item number is not one. */
export const BAD_TARGET = 'bad-target'

/** The error `office.terminal` fails with when no Orca terminal runs the worker's agent (one that runs in a chat has none). */
export const NO_TERMINAL = 'no-terminal'

/** The error `office.item` fails with when Orca knows no such item, or no bot has it. */
export const NOT_FOUND = 'not_found'

declare module 'orca' {
  interface PluginRequests {
    /**
     * Every bot `orca bot list` reaches, with its status worked out from its chats and items. With
     * `first`, it answers as soon as every bot's chats and items are read: without its mail, Runs
     * and last closed item, and with a worker whose dispatch was never asked about found by title only.
     * `office.rest` then answers with the whole read.
     */
    'office.bots': { input: { first?: boolean } | undefined; output: { bots: Bot[] } }
    /** The whole read the panel's last `office.bots` with `first` started; a new read when there is none. */
    'office.rest': { output: { bots: Bot[] } }
    /**
     * Whether what made a bot need its owner at the last `office.bots` has stopped: a stopped
     * worker or chat moved on, a `needs_you` item answered. Reads only that, so it is cheap.
     */
    'office.needs': { output: { changed: boolean } }
    /**
     * One bot's profile image as a `data:` URL, cut to its middle square and shrunk to 128 pixels
     * when larger. One per request: a worker answer holds 1 MiB.
     */
    'office.avatar': { input: { botId: string }; output: { dataUrl: string } }
    /**
     * Shows a bot's folder workspace (~/.orca/bots/<folder>) in Orca, as clicking it in the
     * sidebar does; fails with `NO_WORKSPACE` when Orca lists none for the bot.
     */
    'office.open': { input: { botId: string }; output: { opened: true } }
    /**
     * Opens `orca://bot/<botId>` (the bot's home) or, with `item`, `orca://bot/<botId>?botItem=<item>`:
     * the item in Orca's right sidebar and the chat it was made in, when that is still open. The
     * worker builds the link from a UUID and a positive whole number only, and hands it to the OS
     * (`open`, `xdg-open`) without a shell; anything else fails with `BAD_TARGET`.
     */
    'office.go': { input: { botId: string; item?: number }; output: { opened: true } }
    /** Gives one of the bot's chats its tab and makes it the active one (`orca bot chats open --focus`). */
    'office.chat': { input: { botId: string; chatId: string }; output: { opened: true } }
    /** Shows the terminal a worker's agent runs in, by its Orca session id; `NO_TERMINAL` when there is none. */
    'office.terminal': { input: { session: string }; output: { opened: true } }
    /** What one bot, by name, closed in the last seven days, closed last first. Read only when its '지난 일' opens, and while the 'By item' view shows. */
    'office.history': { input: { bot: string }; output: { items: HistoryItem[] } }
    /**
     * One item by its number, open or closed, with the bot that has it (`orca bot item show`): the
     * 'By item' view asks for an item above the ones it read. An open one comes without its workers,
     * which are not looked up. Anything but a positive whole number fails with `BAD_TARGET` before
     * running anything; `NOT_FOUND` when there is no such item or no bot has it.
     */
    'office.item': { input: { number: number }; output: { botId: string; bot: string; item: Item | HistoryItem } }
  }
}
