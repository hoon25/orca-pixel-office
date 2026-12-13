// The last whole read, as the panel stores it so an opening panel shows it before its first read
// lands. Many bots with many items make it larger than Orca lets one stored value be
// (`STORED_LIMIT`), so what is stored is cut down until it fits; it only has to draw the room
// for those few seconds.
import { setBytes, STORED_LIMIT } from './background'
import type { Bot } from './protocol'

/** The plugin storage key of the last read. */
export const LAST_READ_KEY = 'lastRead'
/** The shape of the stored last read: one stored under another number is dropped, not drawn. */
export const LAST_READ_VERSION = 1

export type LastRead = { version: number; bots: Bot[]; readAt: number }

/**
 * The record to store for a read: the whole read when it fits, otherwise the first of these that
 * does, each cutting more than the one before:
 * 1. no working chats, mail or Runs (the room and the list draw without them);
 * 2. also no item's question;
 * 3. also only each bot's first K items, the ones it shows first, K halved each time down to none;
 * 4. also no last answer or last closed item, so only the bots and their status are left.
 * Every bot keeps every field, with empty lists for what was cut, so it reads back as a bot.
 * Null when not even that fits: then nothing from this read can be stored.
 */
export function lastReadToStore(bots: Bot[], readAt: number): LastRead | null {
  const record = (cut: (bot: Bot) => Bot): LastRead => ({ version: LAST_READ_VERSION, bots: bots.map(cut), readAt })
  const fits = (read: LastRead): boolean => setBytes(LAST_READ_KEY, read) <= STORED_LIMIT

  const whole = record((bot) => bot)
  if (fits(whole)) {
    return whole
  }
  const quiet = (bot: Bot): Bot => ({ ...bot, chats: [], mail: [], runs: [] })
  const asking = (bot: Bot): Bot => ({ ...quiet(bot), items: bot.items.map((item) => ({ ...item, ask: null })) })
  const first = (k: number) => (bot: Bot): Bot => {
    const cut = asking(bot)
    return { ...cut, items: cut.items.slice(0, k) }
  }
  const cuts = [quiet, asking]
  for (let k = Math.floor(Math.max(0, ...bots.map((bot) => bot.items.length)) / 2); ; k = Math.floor(k / 2)) {
    cuts.push(first(k))
    if (k === 0) {
      break
    }
  }
  cuts.push((bot) => ({ ...first(0)(bot), lastSaid: '', lastClosed: null }))
  for (const cut of cuts) {
    const read = record(cut)
    if (fits(read)) {
      return read
    }
  }
  return null
}
