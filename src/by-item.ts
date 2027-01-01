// The 'By item' view: one card per group of items made for the same one, with the way its work went
// from bot to bot, who has it now and what is left; then the items in no group. What is grouped
// with what is src/group.ts's, what is read src/item-reads.ts's. The panel hands in its own list
// lines and openers, since it runs as soon as it is imported.
import { type Group, groupWorks, isStuck, legSizes, legsOf, placeLegs, rankOf, sortWorks, type Spot, type Work } from './group'
import type { Item } from './protocol'
import { T } from './strings'
import { drawFace, drawTurn, TILE } from './surface'
import type { Theme } from './themes'

/** With more groups than this, only those that need their owner start open. */
const OPEN_ALL_UP_TO = 4
/** With more items over than this, a group folds them into one line. */
const OVER_SHOWN = 2
/** A row of the strip, a face on it, and where the first one stands (screen pixels). */
const LEG_ROW = 56
const FACE = TILE * 2
const LEFT = 10
const TOP = 8

/** What the panel lends: its elements, its list's lines, and what a click opens. */
export type Tools = {
  element(tag: string, className: string, text?: string): HTMLElement
  clickable(node: HTMLElement, open: () => void): HTMLElement
  taskLine(className: string, state: string, text: string, full: string, tail?: string): HTMLElement
  noteLine(text: string): HTMLElement
  prLine(className: string, prs: Item['prs']): HTMLElement
  keepView(box: HTMLElement, render: () => void): void
  /** Opens an item, open or closed. */
  open(work: Work): void
  /** Opens the terminal of an item's first stopped worker. */
  openStuck(work: Work): void
}

export type Shown = {
  works: Work[]
  /** The names of the bots with something not read. */
  unread: string[]
  why(lost: number): 'old' | 'unread' | null
  /** Nothing was read yet, or there are no bots: with no item to show, nothing is said either. */
  quiet: boolean
  theme: Theme
  /** The shown bots' ids in their seats. */
  seats: string[]
  two: boolean
}

/** A status chip by rank: its class and its words. */
const CHIPS = [
  ['st-needs', T.needsYou],
  ['st-working', T.working],
  ['st-done', T.waiting],
  ['st-planned', T.status.planned],
  ['st-over', T.done]
] as const

/** An item's own chip. */
function chipOf(work: Work): readonly [string, string] {
  if (work.status === 'needs_you' && !work.snoozed) {
    return ['st-needs', T.question]
  }
  if (isStuck(work)) {
    return ['st-approval', T.approval]
  }
  if (work.status === 'needs_you') {
    return ['st-done snoozed', T.snoozed]
  }
  return work.status === 'canceled' ? ['st-over', T.canceled] : CHIPS[rankOf(work)]
}

/** The strip's floor, lines and names in a theme: the lines lighter on a dark floor. */
export function stripColors({ floor, vars }: Theme): Record<string, string> {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(floor[0].slice(at, at + 2), 16))
  const dark = r * 0.3 + g * 0.6 + b * 0.1 < 110
  return {
    '--strip-floor': floor[0],
    '--strip-dot': floor[1],
    '--strip-line': dark ? '#9aa5b8' : '#687083',
    '--strip-works': dark ? '#5fc082' : '#1f7a43',
    '--strip-needs': dark ? '#f08a90' : '#b3261e',
    '--strip-fg': vars['tag-fg']
  }
}

/** What a group is remembered by: its top item's number, or the bot and title of one without. */
function groupId({ top }: Group): string {
  return top.number === null ? `${top.botId}|${top.title}` : `#${top.number}`
}

/**
 * The view in `box`; `foldAll` is the button on the switch's line. `draw` shows what was read, and
 * `step` moves the faces that work, every animation step.
 */
export function itemView(box: HTMLElement, foldAll: HTMLButtonElement, tools: Tools): { draw(shown: Shown): void; step(tick: number): void } {
  const { element, clickable, taskLine, noteLine, prLine, keepView } = tools
  // These stay through every redraw, so the boxes that scroll keep their place.
  const notice = element('p', 'notice')
  const none = element('div', 'none')
  none.append(element('strong', '', T.nothingOpen), element('span', '', T.past))
  const cols = element('div', 'cols')
  const main = element('div', 'col main')
  const rest = element('div', 'col rest')
  cols.append(main, rest)
  notice.hidden = none.hidden = cols.hidden = true
  box.append(notice, none, cols)

  let shown: Shown | null = null
  let groups: Group[] = []
  /** What the person folded or opened, by group; the rest follow the rule in `isOpen`. */
  const folds = new Map<string, boolean>()
  const overOpen = new Set<string>()
  let tick = 0
  /** Paints each face that works, at every step. */
  let working: (() => void)[] = []

  const isOpen = (group: Group): boolean => folds.get(groupId(group)) ?? (groups.length <= OPEN_ALL_UP_TO || group.rank === 0)
  const open = (work: Work) => () => tools.open(work)
  /** What an item's line opens: with a worker stopped at a prompt, that worker's terminal. */
  const openLine = (work: Work) => (isStuck(work) ? () => tools.openStuck(work) : open(work))

  /** A button; `focus` names it so a redraw can give the keyboard back to it. */
  function button(className: string, text: string, focus: string, onClick: () => void): HTMLButtonElement {
    const node = element('button', className, text) as HTMLButtonElement
    node.type = 'button'
    node.dataset.focus = focus
    node.addEventListener('click', onClick)
    return node
  }

  /** The 'now' lines: who has the group's work, and what it waits on. */
  function nowLines(group: Group, said: Work | undefined): HTMLElement[] {
    const line = (className: string, lead: string, text: string, go: () => void): HTMLElement => {
      const node = element('div', `now ${className}`)
      const head = element('b', '', lead)
      if (lead !== '⏳') {
        head.title = lead
      }
      node.append(head)
      if (text) {
        const rest = element('span', 'title', text)
        rest.title = text
        node.append(rest)
      }
      return clickable(node, go)
    }
    const needs = (work: Work) =>
      isStuck(work)
        ? line('needs', T.stuck(work.bot), work.workers.find((worker) => worker.waiting)?.title ?? '', openLine(work))
        : line('needs', T.asks(work.bot), work.ask, open(work))
    const works = (work: Work) =>
      line('works', T.now(work.bot), work.workers.length > 0 ? `${T.workers(work.workers.length)} · ${work.workers[0].title}` : '', open(work))
    const at = sortWorks(group.works.filter((work) => rankOf(work) === group.rank))
    if (group.rank === 0) {
      return [...at.map(needs), ...group.works.filter((work) => rankOf(work) === 1).map(works)]
    }
    if (group.rank === 1) {
      return at.map(works)
    }
    if (group.rank === 3) {
      return [line('waits', T.notStarted([...new Map(at.map((work) => [work.botId, work.bot])).values()].join('·')), '', open(at[0]))]
    }
    if (said?.wait) {
      return [line('waits', '⏳', said.wait, open(said))]
    }
    return [at[0].status === 'needs_you' ? line('waits', T.snoozed, '', open(at[0])) : line('waits', T.waits, T.noReason, open(at[0]))]
  }

  /**
   * An item's lines: itself, what it waits on, what it asks, its PRs. In a group the question is on
   * the 'now' line already, and so is the wait of `said`; the top item's title heads the card.
   */
  function itemRows(work: Work, tail: string, group: Group | null, said?: Work): HTMLElement[] {
    const [chip, word] = chipOf(work)
    const top = group?.top === work
    const line = taskLine(chip, word, top ? T.titleItem : work.title, work.title, tail)
    line.classList.toggle('over', rankOf(work) === 4)
    line.classList.toggle('self', top)
    const rows = [clickable(line, openLine(work))]
    if (work.wait && work !== said) {
      rows.push(clickable(noteLine(`⏳ ${work.wait}`), open(work)))
    }
    if (!group && work.ask) {
      rows.push(clickable(noteLine(work.ask), open(work)))
    }
    if (work.prs.length > 0) {
      const prs = element('li', 'task note')
      prs.append(prLine('pr', work.prs))
      rows.push(prs)
    }
    rows.forEach((row, i) => (row.dataset.key = `${work.botId}|${work.number ?? work.title}|${i}`))
    return rows
  }

  /** A group's items: what is left, the most urgent first, then what is over. */
  function groupRows(group: Group, said: Work | undefined): HTMLElement {
    const id = groupId(group)
    const sorted = sortWorks(group.works)
    const over = sorted.filter((work) => rankOf(work) === 4)
    const rows = (works: Work[]) => works.flatMap((work) => itemRows(work, work.bot, group, said))
    const list = element('ul', 'rows')
    list.append(...rows(sorted.filter((work) => rankOf(work) < 4)))
    const folds = over.length > OVER_SHOWN
    const opened = !folds || overOpen.has(id)
    if (folds) {
      const fold = button('over-fold', `${opened ? '▾' : '▸'} ${T.over(over.length)}`, `over:${id}`, () => {
        if (!overOpen.delete(id)) {
          overOpen.add(id)
        }
        redraw()
      })
      fold.setAttribute('aria-expanded', String(opened))
      const row = element('li', '')
      row.dataset.key = `${id}|over`
      row.append(fold)
      list.append(row)
    }
    if (opened) {
      list.append(...rows(over))
    }
    return list
  }

  function card(group: Group, strips: (() => void)[]): HTMLElement {
    const id = groupId(group)
    const node = element('section', `rq rank-${group.rank}`)
    const [chip, word] = CHIPS[group.rank]
    const head = element('div', 'rq-head')
    const title = element('span', 'title two-lines', group.top.title)
    title.title = group.top.title
    const opened = isOpen(group)
    const fold = button('fold', `${T.left(group.works.filter((work) => rankOf(work) < 4).length)} ${opened ? '▾' : '▸'}`, `fold:${id}`, () => {
      folds.set(id, !opened)
      redraw()
    })
    fold.setAttribute('aria-expanded', String(opened))
    head.append(element('span', `chip state ${chip}`, word), clickable(title, open(group.top)), fold)
    node.append(head)
    const why = group.lost === null ? null : shown?.why(group.lost)
    if (why) {
      node.append(element('div', 'lost', why === 'old' ? T.aboveOld : T.aboveUnread))
    }
    // The wait the 'now' line tells is not told again in the rows.
    const said = group.rank === 2 ? sortWorks(group.works.filter((work) => rankOf(work) === 2)).find((work) => work.wait) : undefined
    node.append(strip(group, id, strips), ...nowLines(group, said))
    // Each line by itself, not the card: what is read must stay when lines over it in the card change.
    // So it goes by what it is or says, never by its place.
    const seen = new Map<string, number>()
    for (const line of [...node.children] as HTMLElement[]) {
      const name = line.classList.contains('now') ? `now|${line.textContent}` : line.className
      const count = seen.get(name) ?? 0
      seen.set(name, count + 1)
      line.dataset.key = `${id}|${name}|${count}`
    }
    if (opened) {
      node.append(groupRows(group, said))
    }
    return node
  }

  /**
   * The strip of faces: who had the work, and whose turn it is. Its height comes from its rows; the
   * faces go in once it is on the page (`strips`), as far apart as its own width allows.
   */
  function strip(group: Group, id: string, strips: (() => void)[]): HTMLElement {
    const { spots, columns, rows } = placeLegs(legsOf(group))
    const node = element('div', 'strip')
    node.style.height = `${rows * LEG_ROW + TOP}px`
    strips.push(() => {
      const sizes = legSizes(node.clientWidth, columns)
      const x = (spot: Spot) => LEFT + spot.column * sizes.pitch
      const y = (spot: Spot) => TOP + spot.row * LEG_ROW
      node.append(
        links(spots, (spot) => x(spot) + (sizes.button - FACE) / 2, (spot) => y(spot) + FACE / 2),
        ...spots.map((spot) => {
          const one = spot.me ? turn(spot.me, `leg:${id}:${spot.path}`) : leg(spot, `leg:${id}:${spot.path}`)
          one.style.left = `${x(spot)}px`
          one.style.top = `${y(spot)}px`
          one.style.width = `${sizes.button}px`
          return one
        })
      )
    })
    return node
  }

  /** The arrows between the faces, in the color of the one they reach. */
  function links(spots: Spot[], left: (spot: Spot) => number, middle: (spot: Spot) => number): Element {
    const svgNode = (tag: string) => document.createElementNS('http://www.w3.org/2000/svg', tag)
    const svg = svgNode('svg')
    svg.setAttribute('aria-hidden', 'true')
    for (const spot of spots) {
      if (!spot.from) {
        continue
      }
      const from = left(spot.from) + FACE + 3
      const to = left(spot) - 4
      const [y1, y2] = [middle(spot.from), middle(spot)]
      const path = svgNode('path')
      path.setAttribute('d', y1 === y2 ? `M${from} ${y1}H${to}` : `M${from + 5} ${y1}V${y2}H${to}`)
      path.setAttribute('class', `link ${spot.me ? 'me' : spot.state}`)
      // Apart from the line, so a dashed one still ends in a whole head.
      const head = svgNode('path')
      head.setAttribute('d', `M${to - 4} ${y2 - 4}L${to} ${y2}L${to - 4} ${y2 + 4}`)
      head.setAttribute('class', `${path.getAttribute('class')} head`)
      svg.append(path, head)
    }
    return svg
  }

  function tile(className: string): { node: HTMLElement; ctx: CanvasRenderingContext2D } {
    const node = element('span', className)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TILE
    node.append(canvas)
    return { node, ctx: canvas.getContext('2d') as CanvasRenderingContext2D }
  }

  /** A bot's face: opens the most urgent of the items it holds there. */
  function leg({ leg: { botId, bot, works }, state }: Spot, focus: string): HTMLElement {
    const [first] = sortWorks(works)
    const node = button(`leg ${state}`, '', focus, open(first))
    const { node: face, ctx } = tile('tile')
    const { theme, seats } = shown as Shown
    const paint = () => drawFace(ctx, theme, seats.indexOf(botId), state, tick)
    paint()
    if (state === 'works') {
      working.push(paint)
    }
    if (state === 'over') {
      face.append(element('span', 'tick', '✓'))
    }
    node.append(face, element('span', 'who', bot))
    node.title = `${bot} · ${first.status === 'canceled' ? T.canceled : CHIPS[rankOf(first)][1]} · ${first.title}`
    node.setAttribute('aria-label', node.title)
    return node
  }

  /** The owner's turn: opens what `work` needs them for. */
  function turn(work: Work, focus: string): HTMLElement {
    const node = button('leg me', '', focus, openLine(work))
    const { node: face, ctx } = tile('tile')
    drawTurn(ctx)
    node.append(face, element('span', 'who', T.me))
    node.title = T.needsYou
    return node
  }

  /** The items in no group, under a heading; none, no heading. With `from`, a line says who handed it over too. */
  function section(className: string, title: string, works: Work[], from: boolean, why = ''): HTMLElement[] {
    if (works.length === 0) {
      return []
    }
    const node = element('section', `loose ${className}`)
    const name = element('h3', 'loose-name', title)
    name.append(element('span', 'count', String(works.length)))
    node.append(name)
    if (why) {
      node.append(element('p', 'loose-why', why))
    }
    const list = element('ul', 'rows')
    list.append(...works.flatMap((work) => itemRows(work, from && work.from ? `${work.from} → ${work.bot}` : work.bot, null)))
    node.append(list)
    return [node]
  }

  /** Redraws the last read, where the person was reading and with the keyboard where it was. */
  function redraw(): void {
    if (!shown) {
      return
    }
    const { works, unread, quiet, theme, two } = shown
    for (const [name, value] of Object.entries(stripColors(theme))) {
      box.style.setProperty(name, value)
    }
    const all = groupWorks(works)
    groups = all.groups
    working = []
    notice.textContent = unread.length > 0 ? T.itemsUnread(unread.join('·')) : ''
    notice.hidden = unread.length === 0
    const urgent = sortWorks([...all.unlinked, ...all.singles].filter((work) => rankOf(work) === 0))
    const calm = (some: Work[]) => some.filter((work) => rankOf(work) > 0)
    const focused = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.focus : undefined
    const render = () => {
      const strips: (() => void)[] = []
      main.replaceChildren(...section('urgent', T.needsYou, urgent, true), ...groups.map((group) => card(group, strips)))
      rest.replaceChildren(
        ...section('unlinked', T.unlinked, calm(all.unlinked), true, T.unlinkedWhy),
        ...section('singles', T.singles, calm(all.singles), false)
      )
      main.hidden = main.childElementCount === 0
      rest.hidden = rest.childElementCount === 0
      cols.hidden = main.hidden && rest.hidden
      none.hidden = !cols.hidden || quiet
      strips.forEach((fill) => fill())
    }
    // Side by side each column scrolls; one above the other, both together.
    if (two) {
      keepView(main, () => keepView(rest, render))
    } else {
      keepView(cols, render)
    }
    if (focused) {
      const again = [...box.querySelectorAll('button')].find((one) => (one as HTMLElement).dataset.focus === focused)
      ;(again as HTMLElement | undefined)?.focus({ preventScroll: true })
    }
    foldAll.hidden = groups.length === 0
    foldAll.textContent = groups.some(isOpen) ? T.foldAll : T.openAll
  }

  foldAll.addEventListener('click', () => {
    const fold = groups.some(isOpen)
    groups.forEach((group) => folds.set(groupId(group), !fold))
    redraw()
  })

  return {
    draw(next) {
      shown = next
      redraw()
    },
    step(now) {
      tick = now
      working.forEach((paint) => paint())
    }
  }
}
