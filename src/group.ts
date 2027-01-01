// The 'By item' view's rules, without a screen: which items make one group, which is most urgent,
// and the way a group's work went from bot to bot. src/by-item.ts draws what these give.
import type { HistoryItem, Item } from './protocol'

/** An item of either kind, open or closed, with the bot it belongs to, as the view groups and shows it. */
export type Work = {
  botId: string
  bot: string
  number: number | null
  title: string
  status: Item['status'] | HistoryItem['status']
  /** The number of the item it was made for. */
  above: number | null
  /** The bot that handed it over, when another bot made it. */
  from: string | null
  /** Its description says whom to answer, but not for which item it was made. */
  traced: boolean
  /** When it last moved (ms); 0 when Orca does not say. */
  movedAt: number
  snoozed: boolean
  ask: string
  wait: string | null
  workers: Item['workers']
  prs: Item['prs']
  /** The open item itself, which opening it takes; null once closed. */
  item: Item | null
}

/** A stored read of an older version has no `above`, `traced` or `movedAt`. */
export function openWork(bot: { id: string; name: string }, item: Item): Work {
  return {
    botId: bot.id,
    bot: bot.name,
    number: item.number ?? null,
    title: item.title,
    status: item.status,
    above: item.above ?? null,
    from: item.from,
    traced: item.traced === true,
    movedAt: item.movedAt ?? 0,
    snoozed: item.snoozedUntil !== null,
    ask: item.ask?.text ?? '',
    wait: item.wait,
    workers: item.workers,
    prs: item.prs,
    item
  }
}

export function closedWork(bot: { id: string; name: string }, item: HistoryItem): Work {
  return {
    botId: bot.id,
    bot: bot.name,
    number: item.number ?? null,
    title: item.title,
    status: item.status,
    above: item.above ?? null,
    from: null,
    traced: false,
    movedAt: item.closedAt ?? 0,
    snoozed: false,
    ask: '',
    wait: null,
    workers: [],
    prs: item.prs,
    item: null
  }
}

/** How urgent: 0 needs its owner, 1 in progress, 2 waiting, 3 planned, 4 over. */
export type Rank = 0 | 1 | 2 | 3 | 4

/** Whether one of its workers is stopped at a permission prompt or a question. */
export function isStuck(work: Work): boolean {
  return work.workers.some((worker) => worker.waiting)
}

/** An item its owner snoozed waits; with a stopped worker it needs them all the same. */
export function rankOf(work: Work): Rank {
  if (work.status === 'done' || work.status === 'canceled') {
    return 4
  }
  if ((work.status === 'needs_you' && !work.snoozed) || isStuck(work)) {
    return 0
  }
  return work.status === 'in_progress' ? 1 : work.status === 'planned' ? 3 : 2
}

/** The most urgent first, then what moved last. */
export function sortWorks(works: readonly Work[]): Work[] {
  return [...works].sort((a, b) => rankOf(a) - rankOf(b) || b.movedAt - a.movedAt)
}

export type Group = {
  top: Work
  /** The top one too, in the order they were read. */
  works: Work[]
  rank: Rank
  movedAt: number
  /** The number of the item above the top one, when it was not read; null when there is none. */
  lost: number | null
}

/**
 * Groups items by the one they were all made for, however many steps up. Groups with everything
 * over are left out; an item on its own goes to `unlinked` when another bot handed it over without
 * saying for which item, otherwise to `singles`.
 */
export function groupWorks(works: readonly Work[]): { groups: Group[]; unlinked: Work[]; singles: Work[] } {
  const byNumber = new Map(works.flatMap((work) => (work.number === null ? [] : [[work.number, work] as const])))
  const aboveOf = (work: Work): Work | undefined =>
    work.above === null || work.above === work.number ? undefined : byNumber.get(work.above)
  /** The top of the way up; where the way goes round, the lowest number on the round. */
  const topOf = (work: Work): { top: Work; round: boolean } => {
    const way: Work[] = []
    const passed = new Set<Work>()
    for (let at: Work | undefined = work; at; at = aboveOf(at)) {
      if (passed.has(at)) {
        return { top: way.slice(way.indexOf(at)).reduce((low, one) => ((one.number ?? 0) < (low.number ?? 0) ? one : low)), round: true }
      }
      way.push(at)
      passed.add(at)
    }
    return { top: way[way.length - 1], round: false }
  }
  const sets = new Map<Work, { works: Work[]; round: boolean }>()
  for (const work of works) {
    const { top, round } = topOf(work)
    const set = sets.get(top)
    if (set) {
      set.works.push(work)
    } else {
      sets.set(top, { works: [work], round })
    }
  }
  const groups: Group[] = []
  const unlinked: Work[] = []
  const singles: Work[] = []
  for (const [top, { works: all, round }] of sets) {
    const rank = Math.min(...all.map(rankOf)) as Rank
    const lost = round || top.above === top.number ? null : top.above
    if (rank === 4) {
      continue
    }
    if (all.length > 1 || lost !== null) {
      groups.push({ top, works: all, rank, movedAt: Math.max(...all.map((work) => work.movedAt)), lost })
    } else {
      ;(top.from !== null || top.traced ? unlinked : singles).push(top)
    }
  }
  groups.sort((a, b) => a.rank - b.rank || b.movedAt - a.movedAt)
  return { groups, unlinked: sortWorks(unlinked), singles: sortWorks(singles) }
}

/** A stop on the way: one bot, the items it holds there, and the bots it handed on to. */
export type Leg = { botId: string; bot: string; works: Work[]; next: Leg[] }

/**
 * The way a group's work went from bot to bot. What a bot handed itself stays at one stop, and so
 * does everything one stop handed the same other bot; a bot the work comes back to is a new stop.
 */
export function legsOf(group: Group): Leg {
  const under = new Map<number, Work[]>()
  for (const work of group.works) {
    if (work !== group.top && work.above !== null) {
      under.set(work.above, [...(under.get(work.above) ?? []), work])
    }
  }
  for (const works of under.values()) {
    works.sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity))
  }
  const legOf = (work: Work): Leg => ({ botId: work.botId, bot: work.bot, works: [], next: [] })
  const first = legOf(group.top)
  // Down each way before the next one. A list, not a call for each step: a way can be thousands long.
  const left = [{ work: group.top, from: first }]
  for (let at = left.pop(); at; at = left.pop()) {
    const { work, from } = at
    let leg = work.botId === from.botId ? from : from.next.find((one) => one.botId === work.botId)
    if (!leg) {
      leg = legOf(work)
      from.next.push(leg)
    }
    leg.works.push(work)
    const next = (work.number !== null && under.get(work.number)) || []
    left.push(...next.map((child) => ({ work: child, from: leg })).reverse())
  }
  return first
}

/** What a stop shows: needs its owner, works now, all over, only planned, or waits. */
export type LegState = 'needs' | 'works' | 'over' | 'next' | 'waits'

export function legState(leg: Leg): LegState {
  const ranks = leg.works.map(rankOf)
  const least = Math.min(...ranks)
  return least === 0 ? 'needs' : least === 1 ? 'works' : least === 4 ? 'over' : least === 3 ? 'next' : 'waits'
}

/** A stop's place on the strip, by column and row; with `me`, the owner's turn after that stop, for that item. */
export type Spot = { leg: Leg; state: LegState; column: number; row: number; me: Work | null; from: Spot | null; path: string }

/**
 * Places the stops: the first one handed to on the same row, each next one under the rows the one
 * before took. The owner's turn comes right after its stop, on that stop's row.
 */
export function placeLegs(first: Leg): { spots: Spot[]; columns: number; rows: number } {
  // Every stop before those it handed on to, so from the end each one's rows are known in time.
  const legs = [first]
  for (const leg of legs) {
    legs.push(...leg.next)
  }
  const mine = (leg: Leg): Work | undefined => leg.works.find((work) => rankOf(work) === 0)
  const rows = new Map<Leg, number>()
  for (const leg of legs.reverse()) {
    rows.set(leg, Math.max(1, leg.next.reduce((sum, next) => sum + (rows.get(next) ?? 1), mine(leg) ? 1 : 0)))
  }
  const spots: Spot[] = []
  const left: { leg: Leg; column: number; row: number; from: Spot | null }[] = [{ leg: first, column: 0, row: 0, from: null }]
  for (let at = left.pop(); at; at = left.pop()) {
    const { leg, column, row, from } = at
    const path = `${from ? `${from.path}/` : ''}${leg.botId}`
    const spot: Spot = { leg, state: legState(leg), column, row, me: null, from, path }
    spots.push(spot)
    const me = mine(leg)
    if (me) {
      spots.push({ leg, state: 'needs', column: column + 1, row, me, from: spot, path: `${path}/me` })
    }
    let under = row + (me ? 1 : 0)
    const next = leg.next.map((one) => {
      const place = { leg: one, column: column + 1, row: under, from: spot }
      under += rows.get(one) ?? 1
      return place
    })
    left.push(...next.reverse())
  }
  return { spots, columns: Math.max(...spots.map((spot) => spot.column)) + 1, rows: rows.get(first) ?? 1 }
}

/** How far apart the stops stand on a strip `width` wide inside (screen pixels), and how wide each one's button is. */
export function legSizes(width: number, columns: number): { pitch: number; button: number } {
  const pitch = Math.min(78, Math.floor((width - 62) / Math.max(1, columns - 1)))
  return { pitch, button: pitch < 50 ? pitch - 2 : 48 }
}
