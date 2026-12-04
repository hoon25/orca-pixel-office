// One made-up bot, Desk A, with only its Home chat: for the tests that look at how the panel reads,
// not at what a bot shows.
import { agent } from './office.mjs'

export const BOT = { id: 'bot-a', name: 'Desk A' }
export const HOME = 'chat-a'

/** Desk A with its Home chat in `state`. */
export function oneBot(state = 'done') {
  return {
    bots: [BOT],
    agents: [agent(HOME, state, 'Home')],
    chats: { [BOT.name]: [{ id: HOME, title: 'Home', home: true, lastActivityAt: Date.parse('2026-12-04T09:00:00Z'), lastSaid: '', lastAsked: '' }] },
    items: {},
    dispatches: {}
  }
}

/** Desk A as a read saw it, idle, as the panel stores it. */
export function storedBot(name = BOT.name) {
  return {
    ...BOT,
    name,
    activity: 'idle',
    needsYou: false,
    needsSince: null,
    snoozed: 0,
    lastActivityAt: null,
    lastClosed: null,
    lastSaid: '',
    items: [],
    chats: [],
    mail: [],
    runs: [],
    avatar: null,
    workspaceId: null,
    error: null
  }
}
