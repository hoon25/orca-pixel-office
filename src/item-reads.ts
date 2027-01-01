// What the 'By item' view reads besides the 15-second read: every bot's items closed in the last
// seven days, and by number the items above those. Only while the view shows; kept while the panel
// is open, never stored, and apart from the list's '지난 일', which these must not fill in.
import { closedWork, groupWorks, openWork, type Work } from './group'
import { type Bot, type HistoryItem, type Item, NOT_FOUND } from './protocol'

/** How long the closed items are kept before they are read again. */
const KEEP_MS = 2 * 60_000
/**
 * Asking by number: how many at once, how many until the closed items are read again, and how many
 * steps up from what was read. Far over what bots make; each is one `orca` command.
 */
const ASK_AT_ONCE = 4
const ASK_A_ROUND = 40
const ASK_UP = 20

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
  /** Why the item above a group is not in it: closed long ago, or not read; null while that is not known or asked yet. */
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
  /**
   * Items asked for by number. The closed ones stay; the open ones, and why the rest failed, until
   * they are asked for again in a later round.
   */
  const over = new Map<number, Work>()
  const open = new Map<number, Work>()
  const failed = new Map<number, 'old' | 'unread'>()
  /** The rounds so far, the one each number was last asked in, and how many this one may still ask. */
  let rounds = 0
  const askedIn = new Map<number, number>()
  let left = 0
  /** How many steps up this round came to a number; 1 when it was not through another asked now. */
  const steps = new Map<number, number>()

  function unread(): Bot[] {
    return bots.filter((bot) => bot.error !== null || closed.get(bot.id) === null)
  }

  function works(): Work[] {
    const byNumber = new Set<number>()
    const all: Work[] = []
    const add = (work: Work): void => {
      if (work.number === null || !byNumber.has(work.number)) {
        all.push(work)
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
    for (const work of [...all]) {
      for (let above = work.above; above !== null && !byNumber.has(above); ) {
        const found = over.get(above) ?? open.get(above)
        if (!found) {
          break
        }
        add(found)
        above = found.above
      }
    }
    return all
  }

  /** What was asked and is still open is dropped once a bot is not read: it cannot be checked again. */
  function dropOpen(): void {
    if (unread().length > 0) {
      open.clear()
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
    rounds++
    left = ASK_A_ROUND
    steps.clear()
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
   * Asks by number for the item above each unfinished group that was not read, then for the one
   * above that, as far as the limits allow; then again for those an earlier round found open or
   * failed on, the longest ago first. What was known shows until its new answer is in. Whether
   * anything was asked.
   */
  async function ask(): Promise<boolean> {
    const may = () => host.showing() && unread().length === 0
    let asked = false
    while (whole && loading.size === 0 && may() && left > 0) {
      const { groups } = groupWorks(works())
      const lost = groups.flatMap((group) => (group.lost === null ? [] : [group.lost]))
      const first = lost.filter((number) => !failed.has(number) && (steps.get(number) ?? 1) <= ASK_UP)
      const found = groups.flatMap((group) => group.works.flatMap(({ number }) => (number !== null && open.has(number) ? [number] : [])))
      const again = [...found, ...lost.filter((number) => failed.has(number))]
        .filter((number) => askedIn.get(number) !== rounds)
        .sort((a, b) => (askedIn.get(a) ?? 0) - (askedIn.get(b) ?? 0))
      const numbers = [...new Set(first.length > 0 ? first : again)].slice(0, left)
      if (numbers.length === 0) {
        break
      }
      asked = true
      await Promise.all(
        Array.from({ length: ASK_AT_ONCE }, async () => {
          for (let number = numbers.shift(); number !== undefined && may(); number = numbers.shift()) {
            left--
            askedIn.set(number, rounds)
            await askOne(number)
          }
        })
      )
    }
    return asked
  }

  async function askOne(number: number): Promise<void> {
    try {
      const { botId, bot, item } = await host.item(number)
      const from = { id: botId, name: bot }
      const work = { ...('closedAt' in item ? closedWork(from, item) : openWork(from, item)), number }
      failed.delete(number)
      open.delete(number)
      if ('closedAt' in item) {
        over.set(number, work)
      } else if (unread().length === 0) {
        open.set(number, work)
      }
      if (work.above !== null) {
        steps.set(work.above, (steps.get(number) ?? 1) + 1)
      }
    } catch (error) {
      open.delete(number)
      failed.set(number, String(error).includes(NOT_FOUND) ? 'old' : 'unread')
    }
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
    works,
    unread,
    why: (lost) => (!whole ? null : unread().length > 0 ? 'unread' : (failed.get(lost) ?? null))
  }
}
