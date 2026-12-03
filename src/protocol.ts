// The panel ↔ worker contract, declared once: src/panel.ts and worker/main.mjs both follow it.

/** What the bot's own chats are doing; `done` lasts a while after it finishes, then it is `idle`. */
export type Activity = 'working' | 'done' | 'idle'

/** What a `needs_you` item asks its owner. */
export type Ask = {
  /** The question's gist, or the first line of its text, cut short. */
  text: string
  /** How many separate decisions it asks for; 0 when it asks none. */
  decisions: number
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
  title: string
  status: 'needs_you' | 'in_progress' | 'waiting' | 'planned'
  /** What it asks its owner; null unless it is `needs_you` with a question. */
  ask: Ask | null
  /** The name of the bot that handed the item over, when another bot made it. */
  from: string | null
  /** The workers still working on it; `waiting` when one is stopped at a permission prompt or question. */
  workers: { title: string; waiting: boolean }[]
  /** Its pull requests; `ref` is `owner/repo#number`, `state` is null until Orca has looked. */
  prs: { ref: string; state: string | null }[]
}

/** One of the bot's own chats whose agent is working now, whether or not an item tracks it. */
export type Chat = {
  /** The chat's title; null when it has none. */
  title: string | null
  /** The first meaningful line of the last request, without agent-mail headers, cut short. */
  asked: string
  /** The start of the last answer, cut short. */
  said: string
}

export type Bot = {
  id: string
  name: string
  activity: Activity
  /** An item, a chat or a worker of the bot is waiting on its owner; a bot can be working meanwhile. */
  needsYou: boolean
  /** When the oldest `needs_you` item or waiting worker started waiting (ms); null when none does. */
  needsSince: number | null
  /** The latest `lastActivityAt` of its chats (ms); null when none has one. */
  lastActivityAt: number | null
  /** Read only when the bot is done or idle and does not need its owner; null otherwise or when it closed nothing. */
  lastClosed: Closed | null
  /** The start of its most recently active chat's last answer, cut short. */
  lastSaid: string
  /** Open items, the one to show first: needs you, then in progress, waiting, planned. */
  items: Item[]
  /** Its working chats, except ones an item already shows by the same title. */
  chats: Chat[]
  /** Changes when the bot's profile image does; null when it has none. */
  avatar: number | null
  /** The workspace the bot's Home chat is in, for `office.open`; null when Orca lists no agent for it. */
  workspaceId: string | null
  /** Why the bot's chats and items could not be read; null when they were. Then only the name is real. */
  error: string | null
}

declare module 'orca' {
  interface PluginRequests {
    /** Every bot `orca bot list` reaches, with its status worked out from its chats and items. */
    'office.bots': { output: { bots: Bot[] } }
    /** One bot's profile image as a `data:` URL. One per request: a worker answer holds 1 MiB. */
    'office.avatar': { input: { botId: string }; output: { dataUrl: string } }
    /** Shows a workspace in Orca, as clicking it in the sidebar does. */
    'office.open': { input: { workspaceId: string }; output: { opened: true } }
  }
}
