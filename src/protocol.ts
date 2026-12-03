// The panel ↔ worker contract, declared once: src/panel.ts and worker/main.mjs both follow it.

/** What the bot's own chats are doing; `done` lasts a while after it finishes, then it is `idle`. */
export type Activity = 'working' | 'done' | 'idle'

export type Bot = {
  name: string
  /** What the bot is for: the first paragraph of its SOUL.md. */
  purpose: string
  activity: Activity
  /** An item or a chat of the bot is waiting on its owner; a bot can be working meanwhile. */
  needsYou: boolean
  /** The title of the newest item waiting on the owner, when there is one. */
  needs: string | null
}

declare module 'orca' {
  interface PluginRequests {
    /** Every bot `orca bot list` reaches, with its status worked out from its chats and items. */
    'office.bots': { output: { bots: Bot[] } }
  }
}
