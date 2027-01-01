// What the 'By item' view reads besides the 15-second read: every bot's items closed in the last
// seven days, and by number the items above those. Only while the view shows; kept while the panel
// is open, never stored, and apart from the list's '지난 일', which these must not fill in.
import { closedWork, groupWorks, openWork, type Work } from './group'
import type { Bot, HistoryItem, Item } from './protocol'

/** How long the closed items are kept before they are read again. */
const KEEP_MS = 2 * 60_000

export type ItemReads = {
  /** Takes the bots of a stored read, to draw until the first one lands. */
  preview(stored: Bot[]): void
  /** Takes the bots of a read that landed. */
  landed(read: Bot[]): void
  /** The view starts to show: reads every bot's closed items. */
  start(): void
  /** Reads them again once they are two minutes old. */
  check(): void
  /** Every item to group, each once. */
  works(): Work[]
  /** The bots with something not read, as they were made. */
  unread(): Bot[]
  /** Why the item above a group is not in it: closed long ago, or not read; null while that is not known yet. */
  why(lost: number): 'old' | 'unread' | null
}

export function itemReads(host: {
  history(bot: Bot): Promise<HistoryItem[]>
  item(number: number): Promise<{ botId: string; bot: string; item: Item | HistoryItem }>
  /** Whether the view is on screen. */
  showing(): boolean
  /** Something other than `landed` changed what the view shows. */
  changed(): void
}): ItemReads {
  let bots: Bot[] = []
  /** Whether `bots` come from a read, not from storage. */
  let known = false
  /** Each bot's closed items, by bot id; null when they could not be read. */
  const closed = new Map<string, HistoryItem[] | null>()
  const loading = new Map<string, Promise<void>>()
  /** Bots to read once more when the read that is out lands: it may have started too early. */
  const again = new Set<string>()
  /** Open items gone from the last read: shown as they were until their bot's closed items land. */
  const leaving = new Map<number, Work>()
  /** When every bot's closed items were last read, and whether they all landed once. */
  let roundAt: number | null = null
  let whole = false
  /** Items asked for by number: the closed ones stay, the open ones and the failures until the next round. */
  const over = new Map<number, Work>()
  let open = new Map<number, Work>()
  let failed = new Set<number>()
  let fresh = false

  function unread(): Bot[] {
    return bots.filter((bot) => bot.error !== null || closed.get(bot.id) === null)
  }

  function worksWith(asked: Map<number, Work>): Work[] {
    const byNumber = new Set<number>()
    const works: Work[] = []
    const add = (work: Work): void => {
      if (work.number === null || !byNumber.has(work.number)) {
        works.push(work)
        if (work.number !== null) {
          byNumber.add(work.number)
        }
      }
    }
    const read = bots.filter((bot) => bot.error === null)
    read.forEach((bot) => bot.items.forEach((item) => add(openWork(bot, item))))
    // All at once: some bots' alone would regroup the view again and again.
    if (whole) {
      read.forEach((bot) => closed.get(bot.id)?.forEach((item) => add(closedWork(bot, item))))
    }
    leaving.forEach(add)
    for (const work of [...works]) {
      for (let above = work.above; above !== null && !byNumber.has(above); ) {
        const found = over.get(above) ?? asked.get(above)
        if (!found) {
          break
        }
        add(found)
        above = found.above
      }
    }
    return works
  }

  /** What was asked and is still open is dropped once a bot is not read: it cannot be checked again. */
  function dropOpen(): void {
    if (unread().length > 0) {
      open = new Map()
    }
  }

  function read(bot: Bot, more = false): Promise<void> {
    const out = loading.get(bot.id)
    if (out) {
      if (more) {
        again.add(bot.id)
      }
      return out
    }
    const done = (async () => {
      let items: HistoryItem[] | null
      do {
        again.delete(bot.id)
        items = await host.history(bot).catch(() => null)
      } while (again.has(bot.id))
      closed.set(bot.id, items)
      loading.delete(bot.id)
      for (const [number, work] of leaving) {
        if (work.botId === bot.id) {
          leaving.delete(number)
        }
      }
      dropOpen()
    })()
    loading.set(bot.id, done)
    return done
  }

  async function round(): Promise<void> {
    roundAt = Date.now()
    await Promise.all(bots.map((bot) => read(bot)))
    whole = true
    fresh = true
    host.changed()
    void settle()
  }

  async function readSome(some: Bot[], more: boolean): Promise<void> {
    await Promise.all(some.map((bot) => read(bot, more)))
    host.changed()
    void settle()
  }

  let settling = false
  let due = false
  /** Asks for the items above those read, one run at a time. */
  async function settle(): Promise<void> {
    due = true
    if (settling) {
      return
    }
    settling = true
    while (due) {
      due = false
      if (await ask()) {
        host.changed()
      }
    }
    settling = false
  }

  /**
   * Asks by number for the top of each unfinished group that is made for an item not read, then for
   * the one above that, until none is missing. After a round it asks again for what was still open
   * or failed; what it knew shows until the new answers are all in. Whether anything changed.
   */
  async function ask(): Promise<boolean> {
    const may = () => host.showing() && unread().length === 0
    if (!whole || loading.size > 0 || !may()) {
      return false
    }
    const anew = fresh
    fresh = false
    const nextOpen = new Map(anew ? [] : open)
    const nextFailed = new Set(anew ? [] : failed)
    let changed = anew && open.size + failed.size > 0
    for (;;) {
      const lost = groupWorks(worksWith(nextOpen)).groups.flatMap(({ lost }) => (lost !== null && !nextFailed.has(lost) ? [lost] : []))
      if (lost.length === 0) {
        break
      }
      changed = true
      await Promise.all(
        [...new Set(lost)].map(async (number) => {
          try {
            const { botId, bot, item } = await host.item(number)
            const from = { id: botId, name: bot }
            if ('closedAt' in item) {
              over.set(number, { ...closedWork(from, item), number })
            } else {
              nextOpen.set(number, { ...openWork(from, item), number })
            }
          } catch {
            nextFailed.add(number)
          }
        })
      )
      if (!may()) {
        fresh ||= anew
        return true
      }
    }
    open = nextOpen
    failed = nextFailed
    return changed
  }

  return {
    preview(stored) {
      bots = stored
    },
    landed(next) {
      const before = known ? bots : []
      bots = next
      known = true
      const now = new Set(next.flatMap((bot) => bot.items.map((item) => item.number)))
      for (const [number, work] of leaving) {
        if (now.has(number) || next.find((bot) => bot.id === work.botId)?.error !== null) {
          leaving.delete(number)
        }
      }
      dropOpen()
      if (!host.showing()) {
        return
      }
      if (roundAt === null) {
        void round()
        return
      }
      const gone: Bot[] = []
      const back: Bot[] = []
      for (const bot of next) {
        const last = before.find((one) => one.id === bot.id)
        if (bot.error !== null) {
          continue
        }
        // A new bot, or one read again whose closed items could not be read either.
        if (!closed.has(bot.id) || (last?.error && closed.get(bot.id) === null)) {
          back.push(bot)
        }
        const left = last?.error === null ? last.items.filter((item) => typeof item.number === 'number' && !now.has(item.number)) : []
        if (left.length > 0) {
          left.forEach((item) => leaving.set(item.number as number, openWork(bot, item)))
          gone.push(bot)
        }
      }
      if (gone.length > 0) {
        void readSome(gone, true)
      }
      if (back.length > 0) {
        void readSome(back, false)
      }
      void settle()
    },
    start() {
      if (known) {
        void round()
      }
    },
    check() {
      if (host.showing() && roundAt !== null && Date.now() - roundAt >= KEEP_MS) {
        void round()
      }
    },
    works: () => worksWith(open),
    unread,
    why: (lost) => (!whole ? null : unread().length > 0 ? 'unread' : failed.has(lost) ? 'old' : null)
  }
}
