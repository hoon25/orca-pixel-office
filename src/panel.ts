// The panel: asks the worker for the bots, animates the room, sums up their statuses on top,
// labels each row with the bot's name, profile image, workers and current work, lists every
// bot's open work under the room, and shows a tooltip per bot.
// No build step: Orca strips the types and resolves `./scene` when the panel loads.
import { type Activity, type Bot, type Decision, type HistoryItem, type Item, type Mail, type Run, BAD_TARGET, CLI_MISSING, NO_TERMINAL, NO_WORKSPACE, UNKNOWN_ERROR } from './protocol'
import {
  blinkOn,
  botAt,
  CELL,
  cellOrigin,
  HEADER,
  LABEL_Y,
  litRows,
  PORTRAIT,
  PORTRAIT_X,
  roomLayout,
  roomWidth,
  ROW,
  shownWorkers,
  TWO_COLUMNS,
  WORK_X,
  WORKER_ALERT_RISE,
  workerCount,
  workerList,
  WORKER_MIDDLE,
  WORKER_STEP,
  WORKER_Y
} from './scene'
import {
  ACCEPTED,
  BACKGROUND_KEY,
  BLUR_MAX,
  cssPosition,
  DEFAULT_LOOK,
  FITS,
  type Look,
  LOOK_KEYS,
  POSITIONS,
  readLook,
  readStored,
  SCREEN_MODES,
  screenDark,
  setBytes,
  SHADE_MAX,
  shrinkFile,
  STORED_LIMIT,
  type Stored,
  wash
} from './background'
import { itemView } from './by-item'
import type { Work } from './group'
import { itemReads } from './item-reads'
import { LAST_READ_KEY, LAST_READ_VERSION, lastReadToStore } from './last-read'
import { T } from './strings'
import { drawSurfaceBack, drawSurfaceFront, SURFACE_PORTRAIT_Y } from './surface'
import { SCREEN, themeFor, themeKey, type Theme } from './themes'

const ACTIVITY_LABEL: Record<Activity, string> = T.activity
const STATUS_LABEL: Record<Item['status'], string> = T.status
/** Items and the ✓ timeout change without an agent event, so the panel also asks on a timer. */
const REFRESH_MS = 15_000
/**
 * While a bot needs its owner, how often the panel asks whether that is still so: an answered
 * item sends no agent event, so without this its red would stay until the next 15-second read.
 */
const NEEDS_CHECK_MS = 3_000
/**
 * How long a read may take in the worker before the panel gives up on it and says the update
 * failed. One read runs a few `orca` commands one after another, each killed after 10 seconds in
 * the worker, so one stuck command marks its bot as not read well before this.
 */
const READ_TIMEOUT_MS = 60_000
/**
 * The least time between reads for agent events: the first event reads at once, those in the
 * next 3 seconds wait and are read together once they pass. The same as the quick check, so the
 * room is never slower to follow an event than an answered item.
 */
const EVENT_GAP_MS = 3_000
const TICK_MS = 160
/** How long a row blinks after its bot starts needing its owner. */
const FLASH_MS = 10_000
const MINUTE = 60_000
/** How long a bot's '지난 일' is kept before it is read again, and how often open ones are checked. */
const HISTORY_KEEP_MS = 2 * MINUTE
const HISTORY_CHECK_MS = 15_000
/**
 * Plugin storage keys: the last whole read (`LAST_READ_KEY`), so an opening panel shows it before
 * the first read lands; and each bot's shrunk profile image, by `AVATAR_KEY` and the bot's id.
 */
const AVATAR_KEY = 'avatar:'
/** The cards and the '+N' label end this far (screen pixels) from the panel's right edge at any scale, as the summary and the list do. */
const EDGE = 8

const office = document.getElementById('office') as HTMLElement
/** The room's box under the summary line: it scrolls, with no scrollbar, only when the room is taller; then the marks on its edges count the bots out of sight. */
const roomwrap = document.getElementById('roomwrap') as HTMLElement
const up = document.getElementById('up') as HTMLButtonElement
const down = document.getElementById('down') as HTMLButtonElement
/** The room at the back, the bots' profile images over it, the bots and their desks in front. */
const room = document.getElementById('room') as HTMLCanvasElement
const portraits = document.getElementById('portraits') as HTMLElement
const canvas = document.getElementById('desks') as HTMLCanvasElement
const roomCtx = room.getContext('2d') as CanvasRenderingContext2D
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
const labels = document.getElementById('labels') as HTMLElement
const tip = document.getElementById('tip') as HTMLElement
const note = document.getElementById('note') as HTMLElement
const counts = document.getElementById('counts') as HTMLElement
const tasks = document.getElementById('tasks') as HTMLElement
const updated = document.getElementById('updated') as HTMLElement
const gear = document.getElementById('gear') as HTMLButtonElement
const menu = document.getElementById('menu') as HTMLElement
gear.title = T.gear
gear.setAttribute('aria-label', T.settingsLabel)
menu.setAttribute('aria-label', T.settingsLabel)
const empty = document.getElementById('empty') as HTMLElement
/** The line that switches the view, and the 'By item' view's box. */
const tabs = document.getElementById('tabs') as HTMLElement
const byItem = document.getElementById('byitem') as HTMLElement

let bots: Bot[] = []
/** When the bots were last read, and whether the latest try failed. */
let readAt: number | null = null
let failed = false
/** Whether the bots shown are the stored ones from before the panel opened, not read yet. */
let stored = false
/** Which bots needed their owner at the last read; null until the first read. */
let neededBefore: Map<string, boolean> | null = null
/** Until when each bot that just started needing its owner blinks, by bot id. */
const flashUntil = new Map<string, number>()
/** Screen pixels per sprite pixel: a whole number, so sprite pixels stay square. */
let scale = 1
/** How wide the panel is, in screen pixels. */
let panelWidth = 288
/** How wide the room is, in sprite pixels: as wide as the panel, within limits. */
let width = 96
/** How tall the room is drawn, in sprite pixels: its rows, or down to the bottom of its column. */
let tall = 0
let tick = 0
/** The room's looks, from the `theme` setting. */
let theme = themeFor(null, orcaDark())
/** From the `character` setting: whether bots sit behind their desks as their profile images. */
let showImages = false
/**
 * Each bot's '지난 일', by bot id: what was read and when, or why it could not be. Read only when
 * it opens; kept while the panel is open, never stored.
 */
const histories = new Map<string, { items: HistoryItem[]; at: number } | { error: true }>()
/** The bots whose '지난 일' is open, and those being read now. */
const historyOpen = new Set<string>()
const historyLoading = new Set<string>()

/** Profile images by bot and image version, kept so each is asked for and decoded once. */
const avatars = new Map<string, HTMLImageElement>()
/** The same images as shown behind the desks, by the same key: an element shows in one place only. */
const deskImages = new Map<string, HTMLImageElement>()

function avatarKey(bot: Bot): string {
  return `${bot.id}:${bot.avatar}`
}

/** The color emoji that start some lines, by the line icon Office (New) draws in their place. */
const ICONS: Record<string, string> = { '✉️': 'mail', '💬': 'chat', '⏳': 'wait', '❗': 'alert', '💤': 'snooze' }
const LEADING_ICON = /^(✉️|💬|⏳|❗|💤) ?/u

/**
 * An element with its text. A text that starts with one of `ICONS` keeps that emoji in a span of
 * its own, which Office (New) draws as a line icon (panel.html) and the other themes leave as it is.
 */
function element(tag: string, className: string, text = ''): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  const icon = LEADING_ICON.exec(text)
  if (icon) {
    const mark = document.createElement('span')
    mark.className = `ic ic-${ICONS[icon[1]]}`
    mark.textContent = icon[0]
    const rest = text.slice(icon[0].length)
    node.append(mark, ...(rest ? [rest] : []))
  } else {
    node.textContent = text
  }
  return node
}

function explain(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** A number of minutes in the largest whole unit: `30분`, `2시간`, `1일`; `short`, `30m`, `2h`, `1d`. */
function span(minutes: number, short = false): string {
  const [m, h, d] = short ? ['m', 'h', 'd'] : T.units
  return minutes < 60 ? `${minutes}${m}` : minutes < 24 * 60 ? `${Math.floor(minutes / 60)}${h}` : `${Math.floor(minutes / (24 * 60))}${d}`
}

/** How long until a time (ms): `곧` under a minute, then `N분 뒤` and up. */
function until(time: number): string {
  const minutes = Math.floor((time - Date.now()) / MINUTE)
  return minutes < 1 ? T.soon : T.later(span(minutes))
}

/** How long ago a time (ms) was: `방금` under a minute, then `N분 전` and up. */
function ago(time: number): string {
  const minutes = Math.floor((Date.now() - time) / MINUTE)
  return minutes < 1 ? T.justNow : T.ago(span(minutes))
}

/** How long a bot has waited on its owner, once it is half an hour; two hours or more is `long`. */
function waited(bot: Bot): { text: string; short: string; long: boolean } | null {
  if (bot.needsSince === null) {
    return null
  }
  const minutes = Math.floor((Date.now() - bot.needsSince) / MINUTE)
  if (minutes < 30) {
    return null
  }
  return { text: span(minutes), short: span(minutes, true), long: minutes >= 120 }
}

/** A box of lines placed over the room: where in sprite pixels, how wide in screen pixels. */
function box(className: string, x: number, y: number, width: number): HTMLElement {
  const node = element('div', `label ${className}`)
  node.style.left = `${x * scale}px`
  node.style.top = `${y * scale}px`
  node.style.width = `${width}px`
  return node
}

/** How wide a box starting `x` sprite pixels in must be to end `EDGE` short of the panel's right edge (screen pixels). */
function toEdge(x: number): number {
  return panelWidth - EDGE - x * scale
}

/** A line of the card: an icon in its column, then the text. */
function cardLine(className: string, icon: string, text: string): HTMLElement {
  const line = element('div', className)
  line.append(element('span', 'icon', icon))
  if (text) {
    line.append(element('span', 'title', text))
  }
  return line
}

/**
 * A bot's row: under the desk its image, name and how long it has waited on its owner; on the
 * right a chat it is working in, the one item it shows, its pull requests, which bots handed it
 * items, and "+N" past the workers drawn there. The list under the room has the rest of its work.
 */
function rowLabels(bot: Bot, index: number): HTMLElement[] {
  const { y } = cellOrigin(index)
  const tag = box('tag', 0, y + LABEL_Y, CELL * scale)
  // Office (New) marks the name with the seat's color (panel.html).
  tag.dataset.seat = String(index % 5)
  const name = element('div', 'name')
  name.title = bot.name
  name.append(element('span', 'who', bot.name))
  const avatar = avatars.get(avatarKey(bot))
  if (avatar?.src) {
    name.prepend(avatar)
  }
  const wait = waited(bot)
  if (wait) {
    const since = element('span', wait.long ? 'since long' : 'since', wait.text)
    since.dataset.short = wait.short
    name.append(since)
  }
  tag.append(name)
  const labels = [tag]
  if (bot.error) {
    tag.classList.add('unreadable')
    name.append(element('span', 'unread', T.unreadTag))
    return labels
  }

  // Beside the workers: how many not drawn, and how far the Runs they belong to have got.
  const workers = workerCount(bot)
  const drawn = shownWorkers(bot, width)
  const progress = runProgress(bot.runs)
  if (workers > drawn || progress) {
    const left = WORK_X + drawn * WORKER_STEP
    const more = box('tag', left, y + WORKER_MIDDLE, toEdge(left))
    const line = element('div', 'more')
    line.textContent = [...(workers > drawn ? [`+${workers - drawn}`] : []), ...(progress ? [progress] : [])].join(' ')
    more.append(line)
    labels.push(more)
  }

  const [item] = bot.items
  const [chat] = bot.chats
  const [mail] = bot.mail
  const stuck = workerList(bot).filter((worker) => worker.waiting).length
  if (!item && !chat && !mail && stuck === 0) {
    return labels
  }
  // Everything on the right in one card, the workers standing on the floor under it. A click on
  // the card opens what a click on the bot does, except on the item's title, a PR number and the
  // chips, which open their own; the list below opens every other line on its own.
  const card = box('card', WORK_X, y + 2, toEdge(WORK_X))
  card.dataset.row = String(index)
  labels.push(card)
  // Toward the bot it waits on: ↑ above, ↓ below, none when it is hidden. The list below and the tooltip have every one.
  if (mail) {
    const to = bots.findIndex((other) => other.id === mail.toId)
    const arrow = to === -1 ? '' : to < index ? '↑ ' : '↓ '
    const more = bot.mail.length > 1 ? T.moreMail(bot.mail.length - 1) : ''
    card.append(cardLine('mail', '✉️', `${arrow}${mailText(mail)}${more}`))
  }
  // Each line is cut to fit (the item's title at two lines); the list below and the tooltip have all of it.
  // The item shown and what belongs to it, in one box: its title (💬 while the chat it was made in
  // works), what it waits on, its PRs.
  if (item) {
    const group = element('div', 'set')
    const title = element('div', `work ${item.status}`)
    title.append(element('span', 'title two-lines', item.title))
    if (item.chatWorking) {
      title.append(element('span', 'mark', '💬'))
    }
    clickable(title, () => openItem(bot, itemTarget(bot, item)))
    group.append(title)
    if (item.wait) {
      group.append(cardLine('wait', '⏳', item.wait))
    }
    if (item.prs.length > 0) {
      group.append(prLine('pr pr-own', item.prs))
    }
    card.append(group)
  }
  if (chat) {
    // The title can be vague or stale, so the line shows the request; the tooltip has the title.
    // A chat without a request yet shows its title instead.
    card.append(cardLine('chat', '💬', chat.asked || chat.title || ''))
  }
  // The other open items' PRs, outside the box.
  const own = new Set(item?.prs.map((pr) => pr.ref))
  const others = [...new Map(bot.items.slice(1).flatMap((open) => open.prs).map((pr) => [pr.ref, pr])).values()].filter(
    (pr) => !own.has(pr.ref)
  )
  if (others.length > 0) {
    card.append(prLine('pr pr-other', others))
  }
  // Counts the items the row does not show too, so a handover shows without hovering; and a
  // worker stopped at a prompt shows without hovering.
  const givers = bot.items.flatMap((open) => open.from ?? [])
  const chips = element('div', 'chips')
  if (givers.length > 0) {
    const from = element('span', 'chip from', T.handedFrom([...new Set(givers)].join('·'), givers.length))
    clickable(from, () => openItem(bot, parentTarget(bot)))
    chips.append(from)
  }
  if (stuck > 0) {
    const approval = element('span', 'chip st-approval', `${T.approval}${stuck > 1 ? ` ${stuck}` : ''}`)
    clickable(approval, () => {
      const [first] = stuckWorkers(bot)
      void openWorker(bot, first.worker, first.item)
    })
    chips.append(approval)
  }
  if (chips.childElementCount > 0) {
    card.append(chips)
  }
  return labels
}

/** `PR #41 open · #42 draft`: each number opens its PR in the browser where Orca gives its address. */
function prLine(className: string, prs: Item['prs']): HTMLElement {
  const line = element('div', className)
  const title = element('span', 'title', 'PR ')
  prs.forEach((pr, i) => {
    if (i > 0) {
      title.append(' · ')
    }
    const text = `#${pr.ref.split('#').pop()}${pr.state ? ` ${pr.state.toLowerCase()}` : ''}`
    const url = pr.url
    if (url && orca.shell) {
      const number = element('span', 'pr-number', text)
      number.title = url
      clickable(number, () => openPr(url))
      title.append(number)
    } else {
      title.append(text)
    }
  })
  line.append(title)
  return line
}

/** What a bot's question or handover still waits on, by the bot it went to. */
function mailText(mail: Mail): string {
  return mail.kind === 'question' ? T.waitingAnswer(mail.to) : T.handedTo(mail.to)
}

/** Tasks completed out of all across the Runs, and the decision gates still pending: `12/15 · 게이트 1`. */
function runProgress(runs: Run[]): string {
  if (runs.length === 0) {
    return ''
  }
  const done = runs.reduce((sum, run) => sum + run.done, 0)
  const total = runs.reduce((sum, run) => sum + run.total, 0)
  const gates = runs.reduce((sum, run) => sum + run.gates.length, 0)
  return `${done}/${total}${gates > 0 ? ` · ${T.gates(gates)}` : ''}`
}

/** A decision's quick replies on one line, the recommended one marked; read only. */
function repliesText(decision: Decision): string {
  return decision.replies.map((reply) => `${reply.label}${reply.recommended ? T.recommended : ''}`).join(' · ')
}

/** One line of the list: a status chip, then the title, cut to one line, whole on hover, and a `mark` after it. */
function taskLine(className: string, state: string, text: string, full: string, tail = '', mark = ''): HTMLElement {
  const [indent, chip] = className.startsWith('handed ') ? ['handed', className.slice(7)] : ['', className]
  const line = element('li', `task ${indent}`)
  const title = element('span', 'title', text)
  title.title = full
  line.append(element('span', `chip state ${chip}`, state), title)
  if (mark) {
    line.append(element('span', 'mark', mark))
  }
  if (tail) {
    line.append(element('span', 'tail', tail))
  }
  return line
}

/**
 * An item in its box, with what belongs to it: its line (💬 while the chat it was made in works),
 * what it waits on, then the workers it was handed to, waiting at a prompt or working. The box
 * and its lines open the item; a worker waiting at a prompt opens its terminal.
 */
function itemSet(bot: Bot, item: Item): HTMLElement {
  const target = itemTarget(bot, item)
  const open = () => openItem(bot, target)
  const lines = itemLines(item)
  lines.forEach((line, i) => {
    const worker = i - (lines.length - item.workers.length)
    clickable(line, worker >= 0 && item.workers[worker].waiting ? () => openWorker(bot, item.workers[worker], item) : open)
  })
  return itemBox(lines, open)
}

/** A box of lines that belong to one item; a click on the box outside its lines opens `open`. */
function itemBox(lines: HTMLElement[], open: () => void): HTMLElement {
  const box = element('li', 'set')
  const list = element('ul', '')
  list.append(...lines)
  box.append(list)
  clickable(box, open)
  return box
}

/** An item, what it waits on, then the workers it was handed to: waiting at a prompt, or working. */
function itemLines(item: Item): HTMLElement[] {
  const [state, label] =
    item.snoozedUntil !== null && item.status === 'needs_you'
      ? ['st-done', T.snoozed]
      : item.status === 'needs_you'
        ? ['st-needs', T.question]
        : item.status === 'in_progress'
          ? ['st-working', T.working]
          : ['st-done', T.waiting]
  return [
    taskLine(state, label, item.title, item.title, item.from ? T.from(item.from) : '', item.chatWorking ? '💬' : ''),
    ...(item.wait ? [noteLine(`⏳ ${item.wait}`)] : []),
    ...item.workers.map((worker) =>
      taskLine(worker.waiting ? 'handed st-approval' : 'handed st-working', worker.waiting ? T.workerApproval : T.working, worker.title, T.worker(worker.title))
    )
  ]
}

/** A muted line under the one before it, cut to one line, whole on hover. */
function noteLine(text: string): HTMLElement {
  const line = element('li', 'task note')
  const title = element('span', 'title', text)
  title.title = text
  line.append(title)
  return line
}

/** A Run the bot coordinates: its progress, then each decision gate still pending. */
function runLines(run: Run): HTMLElement[] {
  return [
    taskLine('st-done', 'Run', run.objective, run.objective, T.runDone(run.done, run.total)),
    ...run.gates.map((gate) => noteLine(T.gatePending(gate)))
  ]
}

/**
 * Under the room, every bot's open work, one line each: items needing the owner and in
 * progress, questions and handovers it sent other bots that are still out, the chats it works
 * in without an item, the items waiting or planned, then the Runs its workers belong to. Each
 * bot ends with its '지난 일', folded.
 */
function drawTasks(): void {
  tasks.replaceChildren(
    ...bots.map((bot, index) => {
      const group = element('div', 'group')
      group.dataset.seat = String(index % 5)
      const name = element('div', 'group-name', bot.name)
      clickable(name, () => openItem(bot, { botId: bot.id, item: null }))
      group.append(name)
      if (bot.error) {
        name.append(element('span', 'empty', T.unread))
        return group
      }
      const now = bot.items.filter(
        (item) => (item.status === 'needs_you' && item.snoozedUntil === null) || item.status === 'in_progress'
      )
      const later = bot.items.filter((item) => !now.includes(item))
      const home = () => openItem(bot, { botId: bot.id, item: null })
      const lines = [
        ...now.map((item) => itemSet(bot, item)),
        // Mail carries no item: it opens the home of the bot it went to.
        ...bot.mail.map((mail) =>
          clickable(
            taskLine('st-mail', mail.kind === 'question' ? T.mailAnswer : T.mailHanded, mail.subject, `${mailText(mail)} · ${mail.subject}`, `→ ${mail.to}`),
            () => openItem(bot, { botId: mail.toId, item: null })
          )
        ),
        ...bot.chats.map((chat) => {
          const text = chat.asked || chat.title || T.untitled
          return clickable(
            taskLine('st-working', T.chatWorking, text, [chat.title, chat.asked].filter(Boolean).join(' · ') || text),
            () => openChat(bot, chat.id)
          )
        }),
        ...later.map((item) => itemSet(bot, item)),
        // A Run and its gates have no item; the bot coordinates them.
        ...bot.runs.flatMap(runLines).map((line) => clickable(line, home))
      ]
      if (lines.length === 0) {
        name.append(element('span', 'empty', T.nothingOpen))
      } else {
        const list = element('ul', '')
        list.append(...lines)
        group.append(list)
      }
      group.append(...historyLines(bot))
      return group
    })
  )
}

/** Draws the list again without moving what is being read: see `keepView`. */
function renderTasks(): void {
  keepView(tasks, () => {
    drawTasks()
    for (const [index, group] of [...tasks.children].entries()) {
      keyLines(group as HTMLElement, bots[index].id)
    }
  })
}

/**
 * Gives the bot's name and each line of its group a key that the same line has at the next read:
 * the bot's id and the line's words, counted when two lines say the same.
 */
function keyLines(group: HTMLElement, botId: string): void {
  const name = group.querySelector<HTMLElement>('.group-name')
  if (name) {
    name.dataset.key = botId
  }
  const seen = new Map<string, number>()
  for (const line of group.querySelectorAll<HTMLElement>('.task')) {
    const text = line.textContent ?? ''
    const count = seen.get(text) ?? 0
    seen.set(text, count + 1)
    line.dataset.key = `${botId}|${text}|${count}`
  }
}

/**
 * Redraws what is in a box that scrolls (the list, a column of the 'By item' view) without moving
 * what the person reads: the first line in view keeps its distance from the box's top. The
 * browser's own scroll anchoring cannot do this, since every line is replaced. Only the box
 * scrolls, so this changes nothing outside it.
 */
function keepView(box: HTMLElement, render: () => void): void {
  let anchor: { key: string; offset: number } | null = null
  if (box.scrollTop > 0) {
    const top = box.getBoundingClientRect().top
    for (const line of box.querySelectorAll<HTMLElement>('[data-key]')) {
      const at = line.getBoundingClientRect()
      if (at.bottom > top) {
        anchor = { key: line.dataset.key ?? '', offset: at.top - top }
        break
      }
    }
  }
  render()
  const key = anchor?.key
  const line = anchor && [...box.querySelectorAll<HTMLElement>('[data-key]')].find((one) => one.dataset.key === key)
  if (anchor && line) {
    box.scrollTop += line.getBoundingClientRect().top - box.getBoundingClientRect().top - anchor.offset
  }
}

/**
 * A bot's '지난 일': a fold line with how many items it closed in the last seven days once that
 * is known, and when open, one line per item, closed last first.
 */
function historyLines(bot: Bot): HTMLElement[] {
  const read = histories.get(bot.id)
  const open = historyOpen.has(bot.id)
  // Pressing it tries again.
  if (read && 'error' in read) {
    const failed = element('button', 'history-fold failed', historyLoading.has(bot.id) ? T.historyLoading : T.historyFailed)
    failed.addEventListener('click', () => void readHistory(bot))
    return [failed]
  }
  if (read?.items.length === 0) {
    return [element('div', 'history-fold', T.historyNone)]
  }
  const count = historyLoading.has(bot.id) && open && !read ? T.loading : read ? T.historyCount(read.items.length) : ''
  const fold = element('button', 'history-fold', `${open ? '▾' : '▸'} ${T.historyFold}${count}`)
  fold.setAttribute('aria-expanded', String(open))
  fold.addEventListener('click', () => toggleHistory(bot))
  if (!open || !read) {
    return [fold]
  }
  const list = element('ul', 'history')
  list.append(
    ...read.items.map((item) => {
      // A closed item's chat is likely closed too: it opens without saying so.
      const open = () => openItem(bot, { botId: bot.id, item: item.number })
      return itemBox(
        historyItemLines(item).map((line) => clickable(line, open)),
        open
      )
    })
  )
  return [fold, list]
}

/** A closed item: its chip, title and when it closed, then a smaller line with its report, PRs, or why it was canceled. */
function historyItemLines(item: HistoryItem): HTMLElement[] {
  const done = item.status === 'done'
  const line = taskLine(done ? 'st-done' : 'st-canceled', done ? T.done : T.canceled, item.title, item.title, closedWhen(item.closedAt))
  const parts: HTMLElement[] = []
  if (item.report) {
    const report = element('span', 'title', T.report(item.report))
    report.title = item.report
    parts.push(report)
  }
  for (const pr of item.prs) {
    parts.push(prLink(pr))
  }
  if (!done && item.note) {
    const note = element('span', 'title', T.cancelNote(item.note))
    note.title = item.note
    parts.push(note)
  }
  if (parts.length === 0) {
    return [line]
  }
  const detail = element('li', 'task note history-detail')
  detail.append(...parts)
  return [line, detail]
}

/** `PR #41 merged`; a link where Orca can open it in the browser, text otherwise. */
function prLink(pr: HistoryItem['prs'][number]): HTMLElement {
  const text = `PR #${pr.number ?? pr.ref.split('#').pop()}${pr.state ? ` ${pr.state.toLowerCase()}` : ''}`
  const url = pr.url
  if (!url || !orca.shell) {
    const span = element('span', 'pr-text', text)
    span.title = pr.ref
    return span
  }
  const link = element('a', 'pr-text', text) as HTMLAnchorElement
  link.href = url
  link.title = url
  link.addEventListener('click', (event) => {
    event.preventDefault()
    // Only the PR opens, not the item around it.
    event.stopPropagation()
    openPr(url)
  })
  return link
}

/** Opens a PR in the browser; one that will not open says so under the room, and nothing else opens. */
function openPr(url: string): void {
  orca.shell?.openExternal(url).catch((error) => {
    note.textContent = T.linkFailed(explain(error))
  })
}

/** When a closed item closed: the time today, the date before that. */
function closedWhen(time: number): string {
  const date = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return date.toDateString() === new Date().toDateString()
    ? `${pad(date.getHours())}:${pad(date.getMinutes())}`
    : `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

/** Opens or folds a bot's '지난 일'; opening reads it unless it was read in the last two minutes. */
function toggleHistory(bot: Bot): void {
  if (historyOpen.delete(bot.id)) {
    renderTasks()
    return
  }
  historyOpen.add(bot.id)
  renderTasks()
  const read = histories.get(bot.id)
  if (!read || 'error' in read || Date.now() - read.at >= HISTORY_KEEP_MS) {
    void readHistory(bot)
  }
}

/** Reads one bot's '지난 일'; a failure shows on its fold line only. */
async function readHistory(bot: Bot): Promise<void> {
  if (historyLoading.has(bot.id)) {
    return
  }
  historyLoading.add(bot.id)
  renderTasks()
  try {
    const { items } = await orca.plugin.request('office.history', { bot: bot.name })
    histories.set(bot.id, { items, at: Date.now() })
  } catch {
    histories.set(bot.id, { error: true })
  }
  historyLoading.delete(bot.id)
  renderTasks()
}

/** An open '지난 일' is read again once what it shows is two minutes old. */
function rereadHistories(): void {
  for (const bot of bots) {
    const read = histories.get(bot.id)
    if (historyOpen.has(bot.id) && read && 'at' in read && Date.now() - read.at >= HISTORY_KEEP_MS) {
      void readHistory(bot)
    }
  }
}

/**
 * How far the summary line is shortened to stay one line: 0 not at all, 1 the read's age, 2 the
 * counts too (`확인 필요 1` → `확인 1`), 3 without the idle count.
 */
let tight = 0
/** The read's age the summary line was last fitted with; it is fitted again when that changes. */
let fittedAge = ''

/** The summary line, shortened step by step until it fits on one line. */
function renderSummary(): void {
  fittedAge = readAge().full
  for (tight = 0; ; tight++) {
    renderCounts()
    renderClock()
    if (tight === 3 || !(counts.scrollWidth > counts.clientWidth)) {
      return
    }
  }
}

/** The line on top: how many bots are in each status, as the tooltips name them. */
function renderCounts(): void {
  const tally = { needs: 0, working: 0, done: 0, idle: 0, unread: 0 }
  for (const bot of bots) {
    tally[bot.error ? 'unread' : bot.needsYou ? 'needs' : bot.activity === 'working' ? 'working' : bot.activity]++
  }
  const parts: HTMLElement[] = []
  const short = tight >= 2
  if (tally.needs > 0) {
    parts.push(element('span', 'chip needs st-needs', (short ? T.needsShort : T.needsCount)(tally.needs)))
  }
  for (const [count, text, chip] of [
    [tally.working, short ? T.workingShort : T.activity.working, 'st-working'],
    [tally.done, T.activity.done, 'st-done']
  ] as const) {
    if (count > 0) {
      parts.push(element('span', `chip ${chip}`, `${text} ${count}`))
    }
  }
  if (tally.idle > 0 && tight < 3) {
    parts.push(element('span', '', T.idleCount(tally.idle)))
  }
  const hidden = hiddenBots().length
  if (tally.needs + tally.working + tally.done + tally.unread === 0 && (bots.length > 0 || hidden === 0)) {
    parts.splice(0, parts.length, element('span', '', T.allIdle))
  }
  // A bot that could not be read is not counted as idle.
  if (tally.unread > 0) {
    parts.push(element('span', 'unread', T.unreadCount(tally.unread)))
  }
  // Hidden bots are counted apart, quietly; one needing its owner adds an outlined chip that does not blink.
  if (hidden > 0) {
    const shown = element('button', 'hidden-count', T.hiddenCount(hidden))
    shown.title = T.showHidden
    const needs = hiddenNeeds().length
    if (needs > 0) {
      shown.append(element('span', 'chip st-approval', (short ? T.needsShort : T.needsCount)(needs)))
    }
    shown.addEventListener('click', () => {
      openMenu(true)
      showView('seats', 'back')
    })
    parts.push(shown)
  }
  counts.replaceChildren(...parts)
}

/** How old the shown state is, in full and shortened: a failed or stored read then says only that. */
function readAge(): { full: string; short: string } {
  const age = readAt === null ? null : Math.floor((Date.now() - readAt) / MINUTE)
  const ago = age === null ? '' : age < 1 ? T.justNow : T.minutesAgo(age)
  const full = failed ? (age === null ? T.readFailed : T.readFailedAgo(ago)) : stored ? T.storedAgo(ago) : ago
  return { full, short: failed ? T.readFailed : ago }
}

/** Runs every animation step: the age of the last read, and the needs-you count's blink. */
function renderClock(): void {
  const now = Date.now()
  for (const [id, until] of flashUntil) {
    if (until <= now) {
      flashUntil.delete(id)
    }
  }
  const age = readAge()
  if (age.full !== fittedAge) {
    renderSummary()
    return
  }
  updated.textContent = tight >= 1 ? age.short : age.full
  updated.title = age.full
  updated.classList.toggle('failed', failed)
  counts.querySelector('.needs')?.classList.toggle('dim', flashUntil.size > 0 && !blinkOn(tick))
}

/**
 * Sizes the room from the panel's own size and the number of bots only. Nothing drawn is measured
 * back: a scrollbar coming or going in the list, or a longer list, cannot change the room's scale.
 */
function layout(): void {
  // The room and the list are hidden then, so nothing there can be measured; switching back comes here again.
  if (view === 'item') {
    renderSummary()
    drawItems()
    return
  }
  const placed = roomLayout(window.innerWidth, window.innerHeight, bots.length)
  panelWidth = placed.panelWidth
  scale = placed.scale
  width = roomWidth(panelWidth, scale)
  tall = placed.floor
  for (const layer of [room, canvas]) {
    layer.width = width
    layer.height = tall
    layer.style.width = `${width * scale}px`
  }
  // From TWO_COLUMNS wide, panel.html puts the room in a column this wide, left of the list.
  document.documentElement.style.setProperty('--room-col', `${panelWidth}px`)
  roomwrap.style.height = `${placed.box}px`
  // Sizing a canvas clears it.
  roomDrawn = null
  // The room fills the panel; the 1-3px it is drawn past the right edge are cut off, its corners kept round.
  office.style.width = `${panelWidth}px`
  room.style.clipPath = `inset(0 ${width * scale - panelWidth}px 0 0 round 4px)`
  placePortraits()
  // With every bot hidden the room stays, empty, and the line under it says how to bring them back.
  empty.hidden = created.length === 0 || bots.length > 0
  labels.replaceChildren(...bots.flatMap(rowLabels))
  fitNames()
  fitTitles()
  renderSummary()
  renderTasks()
  draw()
  updateEdges()
}

/**
 * A name tag wider than its desk keeps the name readable: the wait shortens first (`2시간` →
 * `2h`), then the name is cut short, to three characters at least; only then does the wait go,
 * left to the tooltip. The whole name shows on hover.
 */
function fitNames(): void {
  for (const name of labels.querySelectorAll<HTMLElement>('.name')) {
    const who = name.querySelector<HTMLElement>('.who')
    const since = name.querySelector<HTMLElement>('.since')
    if (!who || !since || who.scrollWidth <= who.clientWidth) {
      continue
    }
    since.textContent = since.dataset.short ?? ''
    if (who.scrollWidth <= who.clientWidth) {
      continue
    }
    // How wide the name is cut to three characters, with the same mark the cut uses.
    const full = who.textContent ?? ''
    who.textContent = full.length > 3 ? `${full.slice(0, 3)}…` : full
    const least = who.scrollWidth
    who.textContent = full
    if (who.clientWidth < least) {
      since.remove()
    }
  }
}

/**
 * A card ends at least 2px above the workers standing below it. Where it would reach them, the
 * item's title loses its second line, then lines go: the other items' PRs, the item's own, what
 * the item waits on, the chat, the mail. The item's title in its box and the chips always stay.
 */
function fitTitles(): void {
  bots.forEach((bot, index) => {
    const card = labels.querySelector<HTMLElement>(`.card[data-row="${index}"]`)
    if (!card || workerCount(bot) === 0) {
      return
    }
    // A stopped worker's ❗ stands above its head.
    const rise = workerList(bot).some((worker) => worker.waiting) ? WORKER_ALERT_RISE : 0
    const top = (cellOrigin(index).y + WORKER_Y - rise) * scale - 2
    const cuts = [
      () => card.querySelector('.two-lines')?.classList.remove('two-lines'),
      ...['.pr-other', '.pr-own', '.wait', '.chat', '.mail'].map((line) => () => card.querySelector(line)?.remove())
    ]
    for (const cut of cuts) {
      if (card.offsetTop + card.offsetHeight <= top) {
        break
      }
      cut()
    }
  })
}

/** What the room at the back shows now; null once it must be painted again. */
let roomDrawn: { theme: Theme; rows: number; width: number; lit: string; seated: string; photo: boolean } | null = null

/** Paints the bots every step; the room behind them only when its size, theme or blinking floors change. */
function draw(): void {
  renderClock()
  const flashing = new Set(flashUntil.keys())
  const lit = litRows(bots, tick, flashing)
  // The back layer paints a pixel person's chair and none behind a profile image, so it changes with them.
  const seatedRows = bots.map((bot) => portrait(bot) !== null)
  const onPhoto = photoShown()
  const shown = { theme, rows: bots.length, width, lit: lit.join(' '), seated: seatedRows.map(Number).join(''), photo: onPhoto }
  if (!roomDrawn || (Object.keys(shown) as (keyof typeof shown)[]).some((key) => shown[key] !== roomDrawn?.[key])) {
    drawSurfaceBack(roomCtx, bots.length, width, tall, lit, theme, seatedRows, onPhoto)
    roomDrawn = shown
  }
  drawSurfaceFront(ctx, bots, width, tick, flashing, theme, (bot: Bot) => portrait(bot) !== null, onPhoto)
}

/** A bot's profile image once it has loaded, when bots show as images; otherwise the pixel person. */
function portrait(bot: Bot): HTMLImageElement | null {
  const image = showImages && !bot.error ? avatars.get(avatarKey(bot)) : undefined
  return image?.complete && image.naturalWidth > 0 ? image : null
}

/**
 * Puts each bot's profile image behind its desk, at screen resolution, between the room and the
 * bots' layer; bots without one keep the pixel person that layer draws. Runs whenever what
 * `portrait` says or the rows' places can change: a layout, an image loading, the setting.
 */
function placePortraits(): void {
  portraits.replaceChildren(
    ...bots.flatMap((bot, index) => {
      const image = portrait(bot)
      if (!image) {
        return []
      }
      const key = avatarKey(bot)
      let shown = deskImages.get(key)
      if (!shown) {
        shown = new Image()
        shown.className = 'portrait'
        shown.src = image.src
        deskImages.set(key, shown)
      }
      const { x, y } = cellOrigin(index)
      shown.style.left = `${(x + PORTRAIT_X) * scale}px`
      shown.style.top = `${(y + SURFACE_PORTRAIT_Y) * scale}px`
      shown.style.width = shown.style.height = `${PORTRAIT * scale}px`
      return [shown]
    })
  )
}

/**
 * Rows whose bot started needing its owner since the last read blink; the first read blinks none.
 * A row stops blinking as soon as its bot no longer needs its owner.
 */
function noteNewNeeds(): void {
  const now = Date.now()
  for (const bot of bots) {
    if (!bot.needsYou) {
      flashUntil.delete(bot.id)
    } else if (neededBefore?.get(bot.id) === false) {
      flashUntil.set(bot.id, now + FLASH_MS)
    }
  }
  neededBefore = new Map(bots.map((bot) => [bot.id, bot.needsYou]))
}

/**
 * Gets each profile image the panel does not have yet: from storage when the stored one is of the
 * same version, otherwise from the worker, one request per bot, then stores it.
 */
function loadAvatars(): void {
  for (const bot of bots) {
    const key = avatarKey(bot)
    if (bot.avatar === null || avatars.has(key)) {
      continue
    }
    const image = new Image()
    image.className = 'avatar'
    // Decoding ends after `src` is set: only then can the image go behind the desk.
    image.addEventListener('load', placePortraits)
    avatars.set(key, image)
    void loadAvatar(bot, image)
  }
}

async function loadAvatar(bot: Bot, image: HTMLImageElement): Promise<void> {
  const storageKey = AVATAR_KEY + bot.id
  const saved = (await orca.storage.get(storageKey).catch(() => null)) as { avatar: number; dataUrl: string } | null
  if (saved?.avatar === bot.avatar) {
    image.src = saved.dataUrl
  } else {
    try {
      image.src = (await orca.plugin.request('office.avatar', { botId: bot.id })).dataUrl
    } catch {
      // A bot whose image cannot be read keeps its name tag without one.
      return
    }
    // Replaces the bot's older image; a panel without storage asks again next time, and so does
    // one whose image is too large for Orca to store.
    const value = { avatar: bot.avatar, dataUrl: image.src }
    if (setBytes(storageKey, value) <= STORED_LIMIT) {
      orca.storage.set(storageKey, value).catch(() => {})
    }
  }
  layout()
}

/** Drops the stored images of bots that are gone or have none any more; hidden bots keep theirs. */
async function forgetAvatars(): Promise<void> {
  const kept = new Set(created.filter((bot) => bot.avatar !== null).map((bot) => AVATAR_KEY + bot.id))
  for (const key of await orca.storage.keys()) {
    if (key.startsWith(AVATAR_KEY) && !kept.has(key)) {
      await orca.storage.delete(key)
    }
  }
}

/** The chip the tooltip shows a bot's status in; none for idle or unreadable. */
function statusChip(bot: Bot): string {
  return bot.error ? '' : bot.needsYou ? 'st-needs' : bot.activity === 'working' ? 'st-working' : bot.activity === 'done' ? 'st-done' : ''
}

/** A bot waiting on its owner can be working meanwhile; the tooltip then says both. */
function statusText(bot: Bot): string {
  if (bot.error) {
    return T.unread
  }
  if (!bot.needsYou) {
    return ACTIVITY_LABEL[bot.activity]
  }
  return bot.activity === 'working' ? T.needsWhileWorking : T.needsYou
}

let loading = false
let stale = false
/** Whether a whole read has landed since the panel opened. */
let readWhole = false
const readOptions = { timeoutMs: READ_TIMEOUT_MS }
async function refresh(): Promise<void> {
  // One request at a time: anything else that asks meanwhile asks once more when the answer lands.
  if (loading) {
    stale = true
    return
  }
  loading = true
  // This read starts after every event so far, so it covers them.
  eventWaiting = false
  try {
    if (!readWhole) {
      // Until the first whole read lands, every bot's status shows first and its workers, Runs and
      // mail follow; a bot that started needing its owner meanwhile blinks only from the next read.
      const first = (await orca.plugin.request('office.bots', { first: true }, readOptions)).bots
      await placesRead
      showRead(first)
      created = (await orca.plugin.request('office.rest', undefined, readOptions)).bots
    } else {
      created = (await orca.plugin.request('office.bots', undefined, readOptions)).bots
    }
    await placesRead
    placeBots()
    readAt = Date.now()
    failed = false
    stored = false
    noteNewNeeds()
    note.textContent = created.length === 0 ? T.noBots : saveError
    // Cut down to fit; when even that does not, the read stored before goes, so an opening panel
    // does not show a room days old.
    const last = lastReadToStore(created, readAt)
    if (last) {
      orca.storage.set(LAST_READ_KEY, last).catch(() => {})
    } else {
      orca.storage.delete(LAST_READ_KEY).catch(() => {})
    }
    if (!readWhole) {
      readWhole = true
      forgetAvatars().catch(() => {})
    }
  } catch (error) {
    failed = true
    note.textContent = explain(error).includes(CLI_MISSING) ? T.cliMissing : T.readError(explain(error))
  }
  loading = false
  showRead()
  // A panel hidden meanwhile reads once it is shown again.
  if (stale) {
    stale = false
    if (!document.hidden) {
      void refresh()
    }
  }
}

/**
 * Puts the bots on screen: the rows, the summary, the list, an open tooltip and bot list, and the
 * images. With `read`, those are the bots of a new read, put in their seats first.
 */
function showRead(read?: Bot[]): void {
  if (read) {
    created = read
    placeBots()
    readAt = Date.now()
    failed = false
    stored = false
  }
  if (readAt !== null && !stored) {
    reads.landed(created)
  }
  layout()
  // An open tooltip shows what was just read, not what was there when the pointer last moved.
  if (pointer) {
    showTip(pointer)
  }
  loadAvatars()
  // An open bot list follows bots made, deleted or needing their owner since.
  if (menuOpen && menuView === 'seats') {
    renderMenu()
  }
}

/** Agent events not read yet: the next read for events, or any read that starts, covers them. */
let eventWaiting = false
/** When the last read for agent events started. */
let eventReadAt = -Infinity
/** Reads for the agent events not read yet, unless one did less than `EVENT_GAP_MS` ago; each frame asks again. */
function readEvents(): void {
  if (!eventWaiting || loading || document.hidden || Date.now() - eventReadAt < EVENT_GAP_MS) {
    return
  }
  eventReadAt = Date.now()
  void refresh()
}

/**
 * Whether a stored bot has every field drawing and the tooltip read, of the right kind; a stored
 * read is drawn only when all its bots do.
 */
function isBot(bot: any): bot is Bot {
  return (
    typeof bot === 'object' &&
    bot !== null &&
    typeof bot.id === 'string' &&
    typeof bot.name === 'string' &&
    bot.activity in ACTIVITY_LABEL &&
    typeof bot.needsYou === 'boolean' &&
    typeof bot.snoozed === 'number' &&
    typeof bot.lastSaid === 'string' &&
    [bot.items, bot.chats, bot.mail, bot.runs].every(Array.isArray) &&
    bot.items.every(
      (item: any) =>
        typeof item?.title === 'string' && item.status in STATUS_LABEL && Array.isArray(item.workers) && Array.isArray(item.prs)
    ) &&
    bot.runs.every((run: any) => Array.isArray(run?.gates))
  )
}

/**
 * Shows the last whole read from storage, in the bots' seats, while the first read is out, its
 * age on the summary line. It is not what the first read compares with: opening the panel blinks
 * no row. One stored by another version of the panel, or in a shape it does not know, is left
 * out: the first read then shows the bots.
 */
async function showStored(): Promise<void> {
  const last = (await orca.storage.get(LAST_READ_KEY).catch(() => null)) as { version: number; bots: Bot[]; readAt: number } | null
  await placesRead
  if (
    last?.version !== LAST_READ_VERSION ||
    !Array.isArray(last.bots) ||
    !last.bots.every(isBot) ||
    typeof last.readAt !== 'number' ||
    readAt !== null
  ) {
    return
  }
  created = last.bots
  placeBots()
  readAt = last.readAt
  stored = true
  reads.preview(created)
  showRead()
}

let checking = false
/** While a bot needs its owner, reads everything again once what made it red has stopped. */
async function checkNeeds(): Promise<void> {
  if (loading || checking || !bots.some((bot) => bot.needsYou)) {
    return
  }
  checking = true
  try {
    if ((await orca.plugin.request('office.needs', undefined, readOptions)).changed) {
      void refresh()
    }
  } catch {
    // The 15-second read still comes.
  }
  checking = false
}

/** A tooltip line whose text stops at two lines; `tail` (a count, a time) stays whole after it. */
function lead(className: string, text: string, tail = ''): HTMLElement {
  const line = element('div', `lead ${className}`)
  line.append(element('span', 'clamp', text))
  if (tail) {
    line.append(element('span', 'tail', tail))
  }
  return line
}

/**
 * The tooltip's first lines after the name, by status: what a bot needing its owner asks (or
 * that a worker is stopped at a prompt), and what a done or idle bot closed last or last said.
 * A working bot needs none: its chats come first anyway.
 */
function leadLines(bot: Bot): HTMLElement[] {
  if (bot.error) {
    return []
  }
  if (bot.needsYou) {
    return [
      ...bot.items.flatMap((item) => (item.ask && item.snoozedUntil === null ? askLines(item.ask) : [])),
      ...workerList(bot)
        .filter((worker) => worker.waiting)
        .map((worker) => lead('needs', T.workerNeedsApproval(worker.title)))
    ]
  }
  if (bot.activity === 'working') {
    return []
  }
  if (bot.lastClosed) {
    const { title, closedAt, note } = bot.lastClosed
    return [
      lead('', T.lastClosed(title), `(${ago(closedAt)})`),
      ...(note ? [element('div', 'detail', T.closeNote(note))] : [])
    ]
  }
  return bot.lastSaid ? [lead('', T.lastSaid(bot.lastSaid))] : []
}

/**
 * What an item asks: its gist and how many decisions, then each decision's question and its quick
 * replies, the recommended one marked. Read only: the owner answers in Orca.
 */
function askLines(ask: NonNullable<Item['ask']>): HTMLElement[] {
  const many = ask.decisions.length > 1
  return [
    lead('needs', `❗ ${ask.text}`, ask.decisions.length > 0 ? T.questions(ask.decisions.length) : ''),
    ...ask.decisions.flatMap((decision, i) => [
      element('div', 'decision', `${many ? `${i + 1}. ` : ''}${decision.question}`),
      ...(decision.replies.length > 0 ? [element('div', 'detail', T.replies(repliesText(decision)))] : [])
    ])
  ]
}

/** Where the pointer last was over the room; null once it left. */
let pointer: MouseEvent | null = null

function botUnder(event: MouseEvent): number {
  return botAt(bots.length, width, event.offsetX / scale, event.offsetY / scale)
}

/**
 * Hovering a bot shows its name, status and last activity, what matters most for that status,
 * then every open item in full under its desk.
 */
function showTip(event: MouseEvent): void {
  pointer = event
  const index = botUnder(event)
  const bot = bots[index]
  tip.hidden = !bot
  // The same cursor over its name tag, which takes the pointer from the room.
  canvas.style.cursor = labels.style.cursor = bot ? 'pointer' : ''
  if (!bot) {
    return
  }
  const head = element('div', 'head')
  head.append(element('b', '', bot.name), element('span', `chip ${statusChip(bot)}`, statusText(bot)))
  if (bot.lastActivityAt !== null) {
    head.append(element('span', 'active', T.lastActive(ago(bot.lastActivityAt))))
  }
  tip.replaceChildren(head, ...leadLines(bot))
  if (bot.error) {
    tip.append(element('div', 'detail', T.why(bot.error === UNKNOWN_ERROR ? T.unknownError : bot.error)))
  }
  for (const chat of bot.chats) {
    tip.append(
      element('div', 'item', T.chatTitle(chat.title ?? T.untitled)),
      ...[
        [T.asked, chat.asked],
        [T.said, chat.said]
      ]
        .filter(([, text]) => text)
        .map(([what, text]) => element('div', 'detail', `${what}: ${text}`))
    )
  }
  for (const mail of bot.mail) {
    tip.append(
      element('div', 'item', mail.kind === 'question' ? T.mailQuestion(mail.to) : T.mailHandoff(mail.to)),
      element('div', 'detail', mail.subject)
    )
  }
  // Items come newest change first, so the last one needing the owner is the one waiting longest.
  // A snoozed one is not waiting on the owner yet.
  const oldest = bot.items.map((item) => (item.snoozedUntil === null ? item.status : null)).lastIndexOf('needs_you')
  const wait = waited(bot)
  bot.items.forEach((item, i) => {
    const details = [
      ...(item.snoozedUntil !== null ? [T.snoozedUntil(until(item.snoozedUntil))] : []),
      ...(item.wait ? [`⏳ ${item.wait}`] : []),
      ...(item.from ? [T.receivedFrom(item.from)] : []),
      ...item.workers.map((worker) => (worker.waiting ? T.workerWaiting : T.workerWorking)(worker.title)),
      ...item.prs.map((pr) => `PR ${pr.ref}${pr.state ? ` (${pr.state})` : ''}`)
    ]
    const since = i === oldest && wait ? T.waitedFor(wait.text) : ''
    tip.append(
      element('div', 'item', `${STATUS_LABEL[item.status]} · ${item.title}${since}`),
      ...details.map((detail) => element('div', 'detail', detail))
    )
  })
  for (const run of bot.runs) {
    tip.append(
      element('div', 'item', `Run · ${run.objective}`),
      element('div', 'detail', T.runTasks(run.done, run.total)),
      ...run.gates.map((gate) => element('div', 'detail', T.decisionGate(gate)))
    )
  }
  tip.append(element('div', 'hint', bot.items.length > 0 && !bot.error ? T.clickItem : T.clickHome))
  // Over everything, outside the boxes that scroll: under the bot's row, or over it where the
  // panel ends first. The room's box starts right under the summary line, at the panel's left.
  const rowTop = HEADER + cellOrigin(index).y * scale - roomwrap.scrollTop
  const below = rowTop + ROW * scale
  tip.style.left = '4px'
  tip.style.width = `${panelWidth - 8}px`
  const high = tip.offsetHeight
  const end = window.innerHeight - 4
  tip.style.top = `${below + high <= end ? below : rowTop - high >= HEADER ? rowTop - high : Math.max(HEADER, end - high)}px`
}
function hideTip(): void {
  pointer = null
  tip.hidden = true
}
/**
 * What a click opens in Orca: a bot's home (`item` null), or one of its items, which brings the
 * chat it was made in to the middle as well. `closedChat` when that chat is closed: Orca then
 * opens the item alone and says nothing, so the note under the room does.
 */
type Target = { botId: string; item: number | null; closedChat?: boolean }
/** Whose item opens, and whose folder workspace when it will not: a bot, by id. */
type Owner = Pick<Bot, 'id'>

/** An open item of `bot`; its bot's home when Orca gave it no number. */
function itemTarget(bot: Owner, item: Item): Target {
  return typeof item.number === 'number' ? { botId: bot.id, item: item.number, closedChat: item.chatClosed === true } : { botId: bot.id, item: null }
}

/** What a click on a bot's row opens: the item it shows first, or its home when it has none or could not be read. */
function rowTarget(bot: Bot): Target {
  const [item] = bot.items
  return item && !bot.error ? itemTarget(bot, item) : { botId: bot.id, item: null }
}

/**
 * What the '○○에게서 N건' chip opens: the item of the bot that handed the first of them over that
 * it was made for, or that bot's home when its description names none.
 */
function parentTarget(bot: Bot): Target {
  const handed = bot.items.find((item) => item.fromId)
  if (!handed?.fromId) {
    return rowTarget(bot)
  }
  if (handed.parent === null) {
    return { botId: handed.fromId, item: null }
  }
  const parent = created.find((other) => other.id === handed.fromId)?.items.find((item) => item.number === handed.parent)
  return { botId: handed.fromId, item: handed.parent, closedChat: parent?.chatClosed === true }
}

/** The bot's workers stopped at a prompt with their items, the one waiting longest first. */
function stuckWorkers(bot: Bot): { worker: Item['workers'][number]; item: Item }[] {
  return bot.items
    .flatMap((item) => item.workers.filter((worker) => worker.waiting).map((worker) => ({ worker, item })))
    .sort((a, b) => (a.worker.since ?? Infinity) - (b.worker.since ?? Infinity))
}

/** Why opening failed, in the panel's words where the worker gives a code. */
function reason(error: unknown): string {
  return explain(error).includes(BAD_TARGET) ? T.badTarget : explain(error)
}

/** Makes an element open something on click, alone: a click on it does not reach the box around it. */
function clickable(node: HTMLElement, open: () => void): HTMLElement {
  node.classList.add('go')
  node.addEventListener('click', (event) => {
    event.stopPropagation()
    open()
  })
  return node
}

/** Opens a bot's home or one of its items; when that fails, says why and opens `bot`'s folder workspace instead. */
async function openItem(bot: Owner, target: Target, said = ''): Promise<void> {
  try {
    await orca.plugin.request('office.go', target.item === null ? { botId: target.botId } : { botId: target.botId, item: target.item })
  } catch (error) {
    await openWorkspace(bot, (target.item === null ? T.homeFailed : T.itemFailed)(reason(error)))
    return
  }
  if (said || target.closedChat) {
    note.textContent = said || T.chatClosed
  }
}

/** Gives one of the bot's chats its tab; when that fails, says so and opens the bot's folder workspace instead. */
async function openChat(bot: Bot, chatId: string): Promise<void> {
  try {
    await orca.plugin.request('office.chat', { botId: bot.id, chatId })
  } catch {
    await openWorkspace(bot, T.chatFailed)
  }
}

/**
 * Shows the terminal a stopped worker runs in. With none to show (a worker that runs in a chat
 * has none), it opens the worker's item and says so; when the terminal will not show, the bot's
 * folder workspace.
 */
async function openWorker(bot: Owner, worker: Item['workers'][number], item: Item): Promise<void> {
  try {
    if (!worker.session) {
      throw new Error(NO_TERMINAL)
    }
    await orca.plugin.request('office.terminal', { session: worker.session })
  } catch (error) {
    if (explain(error).includes(NO_TERMINAL)) {
      await openItem(bot, itemTarget(bot, item), T.noTerminal)
    } else {
      await openWorkspace(bot, T.terminalFailed(explain(error)))
    }
  }
}

/** Opens a bot's folder workspace (~/.orca/bots/<folder>) after `said`; says so when that fails too. */
async function openWorkspace(bot: Owner, said: string): Promise<void> {
  note.textContent = said
  try {
    await orca.plugin.request('office.open', { botId: bot.id })
  } catch (error) {
    note.textContent = `${said} ${explain(error).includes(NO_WORKSPACE) ? T.noWorkspace : T.workspaceToo}`
  }
}

/** A click on a bot's character, desk, floor, name tag or card. */
function openRow(event: MouseEvent): void {
  const bot = bots[botUnder(event)]
  if (bot) {
    void openItem(bot, rowTarget(bot))
  }
}
canvas.addEventListener('pointermove', showTip)
canvas.addEventListener('pointerleave', hideTip)
canvas.addEventListener('click', openRow)
// A name tag and a card take the pointer, the tag to show the whole name on hover; over them
// the room still shows that bot's tooltip, and a click on them opens what the bot does.
function overRoom(event: MouseEvent): MouseEvent {
  const room = canvas.getBoundingClientRect()
  return { offsetX: event.clientX - room.left, offsetY: event.clientY - room.top } as MouseEvent
}
labels.addEventListener('pointermove', (event) => showTip(overRoom(event as MouseEvent)))
labels.addEventListener('pointerleave', hideTip)
labels.addEventListener('click', (event) => openRow(overRoom(event as MouseEvent)))

/**
 * When the room is taller than its box, the box's edges count the bots whose row is cut off there,
 * with those that need their owner; a click moves one row that way. A bot counts once its bubble
 * (the row's top quarter) or its name tag (the bottom fifth) is out of sight.
 */
function updateEdges(): void {
  const top = roomwrap.scrollTop
  const view = roomwrap.clientHeight
  const row = ROW * scale
  const rowTop = (index: number) => cellOrigin(index).y * scale
  const mark = (button: HTMLElement, words: (count: number) => string, out: Bot[]) => {
    const calls = out.filter((bot) => bot.needsYou).length
    button.hidden = out.length === 0
    button.textContent = `${words(out.length)}${calls > 0 ? ` · ${T.needsCount(calls)}` : ''}`
    button.classList.toggle('needs', calls > 0)
  }
  mark(up, T.above, bots.filter((_, index) => top - rowTop(index) > row * 0.25))
  mark(down, T.below, bots.filter((_, index) => rowTop(index) + row - top - view > row * 0.2))
}
roomwrap.addEventListener('scroll', () => {
  updateEdges()
  hideTip()
})
up.addEventListener('click', () => roomwrap.scrollBy({ top: -ROW * scale, behavior: 'smooth' }))
down.addEventListener('click', () => roomwrap.scrollBy({ top: ROW * scale, behavior: 'smooth' }))

/** Which view shows: the room and the list, or the items in groups. */
let view: 'bot' | 'item' = 'bot'
/** The plugin storage key of the view last picked. */
const VIEW = 'view'
const views = element('div', 'views')
views.setAttribute('role', 'tablist')
views.setAttribute('aria-label', T.views)
const viewButtons = ([['bot', T.byBot], ['item', T.byItem]] as const).map(([value, label]) => {
  const tab = element('button', 'view', label) as HTMLButtonElement
  tab.type = 'button'
  tab.setAttribute('role', 'tab')
  tab.addEventListener('click', () => pickView(value))
  views.append(tab)
  return { value, tab }
})
const foldAll = element('button', 'fold-all') as HTMLButtonElement
foldAll.type = 'button'
foldAll.hidden = true

const reads = itemReads({
  history: async (bot) => (await orca.plugin.request('office.history', { bot: bot.name })).items,
  item: (number) => orca.plugin.request('office.item', { number }),
  showing: () => view === 'item' && !document.hidden,
  changed: () => {
    if (view === 'item') {
      drawItems()
    }
  }
})
const items = itemView(byItem, foldAll, {
  element,
  clickable,
  taskLine,
  noteLine,
  prLine,
  keepView,
  // A closed item's chat is likely closed too: it opens without saying so, as in '지난 일'.
  open: (work) => void openItem({ id: work.botId }, work.item ? itemTarget({ id: work.botId }, work.item) : { botId: work.botId, item: work.number }),
  openStuck: (work) => {
    const worker = work.workers.find((one) => one.waiting)
    if (worker && work.item) {
      void openWorker({ id: work.botId }, worker, work.item)
    }
  }
})

function drawItems(): void {
  items.draw({
    works: reads.works(),
    unread: reads.unread().map((bot) => bot.name),
    why: reads.why,
    quiet: stored || readAt === null || created.length === 0,
    theme,
    seats: bots.map((bot) => bot.id),
    two: window.innerWidth >= TWO_COLUMNS
  })
}

/** Shows which view is on, on the switch and, for panel.html's CSS, on `<html>`. */
function showPicked(): void {
  document.documentElement.dataset.view = view
  for (const { value, tab } of viewButtons) {
    tab.setAttribute('aria-selected', String(value === view))
  }
  // Put in once: a button taken out and put back loses the keyboard.
  if (tabs.childElementCount === 0) {
    tabs.append(views, foldAll)
  }
  if (view === 'bot') {
    foldAll.hidden = true
  }
}

/** The view last picked; the room when there is none, or it cannot be read. */
async function loadView(): Promise<void> {
  if ((await orca.storage.get(VIEW).catch(() => null)) === 'item') {
    view = 'item'
  }
  showPicked()
}

/** Shows the other view and remembers it; one that could not be saved still shows. */
function pickView(next: typeof view): void {
  if (next === view) {
    return
  }
  view = next
  orca.storage.set(VIEW, view).catch(() => {})
  hideTip()
  showPicked()
  layout()
  if (view === 'item') {
    reads.start()
  }
}

/** The panel's timers while it is shown; none while it is hidden. */
let timers: ReturnType<typeof setInterval>[] = []
/** Whether the first read has landed: the quick check and the '지난 일' check wait for it. */
let opened = false
function startTimers(): void {
  // A timer, not requestAnimationFrame: the room keeps moving while Orca's window is in the background.
  timers.push(
    setInterval(() => {
      tick++
      if (view === 'item') {
        renderClock()
        items.step(tick)
      } else {
        draw()
      }
      readEvents()
    }, TICK_MS),
    setInterval(() => void refresh(), REFRESH_MS)
  )
  if (opened) {
    startChecks()
  }
}
function startChecks(): void {
  timers.push(setInterval(() => void checkNeeds(), NEEDS_CHECK_MS), setInterval(rereadHistories, HISTORY_CHECK_MS), setInterval(reads.check, HISTORY_CHECK_MS))
}
// A hidden panel draws nothing and reads nothing; shown again, it reads at once and goes on.
document.addEventListener('visibilitychange', () => {
  timers.forEach(clearInterval)
  timers = []
  if (!document.hidden) {
    startTimers()
    void refresh()
    if (view === 'item') {
      reads.start()
    }
  }
})
if (!document.hidden) {
  startTimers()
}
window.addEventListener('resize', layout)
orca.on('agent.status.changed', () => {
  eventWaiting = true
  readEvents()
})
void showStored()
// The quick check and the '지난 일' check start once the first read has landed, so they do not
// add to what runs while the panel opens.
void refresh().then(() => {
  opened = true
  if (!document.hidden) {
    startChecks()
  }
})

/**
 * The gear's menu: the same settings, titles and choices as Orca's Settings → Plugins → Pixel
 * Office (`contributes.settings` in orca-plugin.json). A pick is saved at once and the menu stays
 * open; both places read the one stored value, so `onDidChange` below moves the check either way.
 */
const SETTINGS = [
  {
    key: 'theme',
    title: T.theme,
    choices: [
      ['office', T.themes.office],
      ['dusk', T.themes.dusk],
      ['night', T.themes.night],
      ['workshop', T.themes.workshop]
    ]
  },
  {
    key: 'character',
    title: T.character,
    choices: [
      ['pixel', T.characters.pixel],
      ['image', T.characters.image]
    ]
  }
] as const
/** The value each setting has now, as the menu checks it. */
const chosen: Record<string, string> = { theme: 'office', character: 'pixel' }

/** Whether Orca's look is dark now: Orca keeps a `light` or `dark` class on `<html>`. */
function orcaDark(): boolean {
  return document.documentElement.classList.contains('dark')
}

/**
 * Picking another theme in Settings repaints the room right away. A saved theme the panel no longer
 * has (`classic`, `cafe`) opens Office, and Office is saved in its place, so the gear's check and
 * Orca's Settings show the theme on screen.
 */
async function loadTheme(): Promise<void> {
  const value = await orca.settings.get('theme')
  chosen.theme = themeKey(value)
  applyTheme()
  if (typeof value === 'string' && value !== chosen.theme) {
    // Not saved, the panel still shows Office and tries again the next time it opens.
    await orca.settings.set('theme', chosen.theme).catch(() => {})
  }
}

/**
 * Paints the theme chosen, light or dark as the screen mode says: the room, the chrome, the
 * background photo, the profile images' places, the menu's swatches and the background window.
 */
function applyTheme(): void {
  theme = themeFor(chosen.theme, panelDark())
  renderMenu()
  paintChrome(theme)
  paintBackground()
  placePortraits()
  draw()
  if (view === 'item') {
    drawItems()
  }
  renderBackground()
}
// The room follows Orca from light to dark and back, unless the screen mode is set.
orca.on('theme', applyTheme)

/**
 * The cards, chips and tooltip take the theme's colors; the panel's own background stays Orca's.
 * A theme with its own room also gets its own CSS in panel.html, under `data-look` on `<html>`.
 */
function paintChrome(shown: Theme): void {
  const { card, chips } = shown
  const root = document.documentElement
  root.dataset.look = shown.scene
  root.dataset.room = shown.room
  const style = root.style
  for (const [name, value] of [
    ...Object.entries(shown.vars),
    ['card-bg', card.bg],
    ['card-border', card.border],
    ['card-fg', card.fg],
    ['card-muted', card.muted],
    ...Object.entries(chips).flatMap(([status, chip]) => [
      [`${status}-bg`, chip.bg],
      [`${status}-fg`, chip.fg]
    ])
  ]) {
    style.setProperty(`--${name}`, value)
  }
}
paintChrome(theme)
/** Picking pixel people or bot images in Settings repaints the room right away. */
async function loadCharacter(): Promise<void> {
  const value = await orca.settings.get('character')
  showImages = value === 'image'
  chosen.character = typeof value === 'string' ? value : 'pixel'
  document.documentElement.dataset.character = showImages ? 'image' : 'pixel'
  renderMenu()
  placePortraits()
  draw()
}
orca.settings.onDidChange(({ key }) => {
  if (key === 'theme') {
    void loadTheme()
  } else if (key === 'character') {
    void loadCharacter()
  } else if ((Object.values(LOOK_KEYS) as string[]).includes(key)) {
    void loadLook()
  }
})
void loadTheme()
void loadCharacter()

/**
 * '배경과 화면 모드' (src/background.ts): the screen mode and how the photo is laid, from the
 * settings; the photo itself, from the plugin's storage. Another panel saving or removing the
 * photo, or Settings changing a choice, shows here too.
 */
let look: Look = DEFAULT_LOOK
let photo: Stored | null = null
/** What the background window says under its title instead of the photo's name: progress, or why it failed. */
let photoStatus = ''

/** Whether the panel is dark now: Orca's look, unless the screen mode says light or dark. */
function panelDark(): boolean {
  return screenDark(look.screen, orcaDark())
}

/** Whether the photo is behind the panel now: there is one (every theme shows it). */
function photoShown(): boolean {
  return photo !== null
}

async function loadLook(): Promise<void> {
  const values: Record<string, unknown> = {}
  for (const key of Object.values(LOOK_KEYS)) {
    values[key] = await orca.settings.get(key).catch(() => undefined)
  }
  look = readLook(values)
  applyTheme()
}

async function loadPhoto(): Promise<void> {
  try {
    photo = readStored(await orca.storage.get(BACKGROUND_KEY))
  } catch {
    // Unread, the room shows without one; the next change reads it again.
    photo = null
  }
  applyTheme()
}
// An Orca without storage events shows another panel's change the next time this one opens.
orca.storage.onDidChange?.(({ key }) => {
  if (key === BACKGROUND_KEY) {
    void loadPhoto()
  }
})
void loadLook()
void loadPhoto()

/** The photo's URL last given to the page, so the same photo is not handed over again on every change. */
let photoUrl = ''

/**
 * Lays Orca's other look over its colors while the screen mode is set against it, and the photo
 * behind the whole panel, under a veil and a blur, while it is shown (CSS under `data-photo` in panel.html).
 */
function paintBackground(): void {
  const dark = panelDark()
  const forced = dark !== orcaDark()
  for (const [name, value] of Object.entries(SCREEN[dark ? 'dark' : 'light'])) {
    if (forced) {
      document.body.style.setProperty(`--orca-${name}`, value)
    } else {
      document.body.style.removeProperty(`--orca-${name}`)
    }
  }
  const root = document.documentElement
  const shown = photoShown() && photo ? photo : null
  root.dataset.photo = shown ? 'on' : ''
  const url = shown?.dataUrl ?? ''
  if (url !== photoUrl) {
    photoUrl = url
    root.style.setProperty('--photo', url ? `url("${url}")` : 'none')
  }
  root.style.setProperty('--photo-fit', look.fit)
  root.style.setProperty('--photo-position', cssPosition(look.position))
  root.style.setProperty('--photo-blur', `${look.blur}px`)
  root.style.setProperty('--photo-wash', wash(look.shade, dark))
}

/** Saves one choice; if Orca refuses it, it goes back and the window says why. */
async function chooseLook<K extends keyof Look>(field: K, value: Look[K]): Promise<void> {
  const before = look[field]
  if (before === value) {
    return
  }
  look = { ...look, [field]: value }
  applyTheme()
  try {
    await orca.settings.set(LOOK_KEYS[field], value)
    photoStatus = ''
    saved()
  } catch (error) {
    if (look[field] === value) {
      look = { ...look, [field]: before }
    }
    photoStatus = T.saveFailed(explain(error))
    saved(true, error)
    applyTheme()
  }
}

const backgroundWindow = document.getElementById('bgdialog') as HTMLDialogElement
const fileInput = document.getElementById('bgfile') as HTMLInputElement
fileInput.accept = ACCEPTED.join(',')
// Closed (×, Esc), the keyboard goes back to the gear it was opened from.
backgroundWindow.addEventListener('close', () => gear.focus())

function showBackground(): void {
  photoStatus = ''
  fillBackground()
  if (!backgroundWindow.open) {
    backgroundWindow.showModal()
  }
}

/** A labelled choice in the background window, as a drop-down. */
function pickLine<V extends string>(label: string, focus: string, value: V, choices: readonly V[], names: Record<V, string>, pick: (value: V) => void): HTMLElement {
  const line = element('label', 'bg-line')
  const select = element('select', '') as HTMLSelectElement
  select.dataset.focus = focus
  for (const choice of choices) {
    const option = element('option', '', names[choice]) as HTMLOptionElement
    option.value = choice
    select.append(option)
  }
  select.value = value
  select.addEventListener('change', () => pick(select.value as V))
  line.append(label, select)
  return line
}

/** A labelled slider in the background window: it moves the photo as it slides, and saves where it stops. */
function slideLine(label: string, focus: string, value: number, max: number, unit: string, field: 'blur' | 'shade'): HTMLElement {
  const line = element('label', 'bg-line')
  const slider = element('input', '') as HTMLInputElement
  slider.type = 'range'
  slider.min = '0'
  slider.max = String(max)
  slider.value = String(value)
  slider.dataset.focus = focus
  const shown = element('output', '', `${value}${unit}`)
  slider.addEventListener('input', () => {
    shown.textContent = `${slider.value}${unit}`
    look = { ...look, [field]: Number(slider.value) }
    paintBackground()
  })
  slider.addEventListener('change', () => {
    // The look already moved while sliding: save from the value the setting had.
    const next = Number(slider.value)
    look = { ...look, [field]: savedLook[field] }
    void chooseLook(field, next)
  })
  line.append(label, slider, shown)
  return line
}

/** The choices as last saved, so a slider's save starts from them. */
let savedLook: Look = DEFAULT_LOOK

/**
 * The background window: the photo's name, 'choose' and 'remove', the screen mode, and with a photo
 * the mode its brightness suggests (applied only when pressed), its fit, anchor, blur and veil.
 * Redrawn on every change, keeping the keyboard where it was.
 */
function renderBackground(): void {
  savedLook = look
  if (backgroundWindow.open) {
    fillBackground()
  }
}

function fillBackground(): void {
  const focus = backgroundWindow.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.focus : undefined
  const head = element('header', 'bg-head')
  const title = element('strong', '', T.background)
  title.id = 'bgtitle'
  head.append(title)
  const close = menuButton('bg-close', '×', 'close', () => backgroundWindow.close())
  close.setAttribute('aria-label', T.close)
  head.append(close)
  const caption = element('p', photoStatus ? 'bg-caption bg-status' : 'bg-caption', photoStatus || photo?.name || (photo ? '' : T.noPhoto))
  caption.setAttribute('role', 'status')
  const pick = menuButton('', T.pickPhoto, 'pick', () => fileInput.click())
  const clear = menuButton('', T.clearPhoto, 'clear', () => void clearPhoto())
  clear.dataset.fallback = 'pick'
  clear.disabled = photo === null
  const buttons = element('div', 'bg-buttons')
  buttons.append(pick, clear)
  const lines: HTMLElement[] = [head, caption, buttons]
  lines.push(pickLine(T.screenMode, 'screen', look.screen, SCREEN_MODES, T.screenModes, (value) => void chooseLook('screen', value)))
  if (photo) {
    const suggested = photo.light === null ? null : photo.light ? 'light' : 'dark'
    if (suggested) {
      const suggest = menuButton('bg-suggest', T.recommend(T.screenModes[suggested]), 'suggest', () => void chooseLook('screen', suggested))
      suggest.dataset.fallback = 'screen'
      suggest.disabled = look.screen === suggested
      lines.push(suggest)
    }
    lines.push(
      pickLine(T.fit, 'fit', look.fit, FITS, T.fits, (value) => void chooseLook('fit', value)),
      pickLine(T.position, 'position', look.position, POSITIONS, T.positions, (value) => void chooseLook('position', value)),
      slideLine(T.blur, 'blur', look.blur, BLUR_MAX, 'px', 'blur'),
      slideLine(panelDark() ? T.darken : T.lighten, 'shade', look.shade, SHADE_MAX, '%', 'shade')
    )
  }
  backgroundWindow.replaceChildren(...lines)
  if (focus) {
    const all = [...backgroundWindow.querySelectorAll('[data-focus]')] as HTMLElement[]
    const target = all.find((one) => one.dataset.focus === focus && !(one as HTMLButtonElement).disabled) ?? all.find((one) => one.dataset.focus === all.find((other) => other.dataset.focus === focus)?.dataset.fallback)
    target?.focus()
  }
}

/** Keeps a shrunk copy of the picked file; the photo on screen stays until the copy is saved. */
fileInput.addEventListener('change', () => void pickPhoto())
async function pickPhoto(): Promise<void> {
  const file = fileInput.files?.[0]
  // The same file can be picked again.
  fileInput.value = ''
  if (!file) {
    return
  }
  photoStatus = T.shrinking
  renderBackground()
  let next: Stored
  try {
    next = await shrinkFile(file)
  } catch (error) {
    photoStatus = error === 'size' ? T.bigPhoto : T.badPhoto
    renderBackground()
    return
  }
  try {
    await orca.storage.set(BACKGROUND_KEY, next)
  } catch (error) {
    photoStatus = T.photoSaveFailed(explain(error))
    renderBackground()
    return
  }
  photo = next
  photoStatus = ''
  applyTheme()
}

/** Removes the photo; the room is the pixel office again. The character behind the desk stays as chosen. */
async function clearPhoto(): Promise<void> {
  try {
    await orca.storage.delete(BACKGROUND_KEY)
  } catch (error) {
    photoStatus = T.photoClearFailed(explain(error))
    renderBackground()
    return
  }
  photo = null
  photoStatus = ''
  applyTheme()
}


/** Which screen the menu shows: the settings, or the bot list its '봇 순서와 숨김' row opens. */
let menuView: 'settings' | 'seats' = 'settings'

/** Draws the menu's rows, keeping the keyboard on the button it was on, or the one beside it. */
function renderMenu(): void {
  const { focus, fallback } = menu.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : {}
  menu.classList.toggle('seats', menuView === 'seats')
  menu.replaceChildren(...(menuView === 'seats' ? seatRows() : settingRows()))
  if (focus) {
    focusMenu(focus, fallback, 'back')
  }
}

function settingRows(): HTMLElement[] {
  const sections = SETTINGS.map(({ key, title, choices }) => {
    const section = element('div', 'section')
    section.setAttribute('role', 'group')
    section.setAttribute('aria-label', title)
    section.append(element('p', 'section-title', title))
    for (const [value, label] of choices) {
      const option = element('button', 'option') as HTMLButtonElement
      option.type = 'button'
      option.dataset.focus = `${key}:${value}`
      option.setAttribute('role', 'menuitemradio')
      option.setAttribute('aria-checked', String(chosen[key] === value))
      if (key === 'theme') {
        const { wall, skirting, floor } = themeFor(value, panelDark())
        const swatch = element('span', 'swatch')
        swatch.style.background = `linear-gradient(${wall} 45%, ${skirting} 45% 60%, ${floor[0]} 60%)`
        option.append(swatch)
      }
      option.append(label)
      option.addEventListener('click', () => void choose(key, value))
      section.append(option)
    }
    return section
  })
  // '배경과 화면 모드' between the theme and the character: it opens its own window.
  const background = element('div', 'section')
  const openBackground = menuButton('option', T.background, 'background', () => {
    openMenu(false)
    showBackground()
  })
  openBackground.setAttribute('role', 'menuitem')
  openBackground.setAttribute('aria-haspopup', 'dialog')
  openBackground.append(element('span', 'go', '›'))
  background.append(openBackground)
  const seats = element('div', 'section')
  const open = menuButton('option', T.seats, 'seats', () => showView('seats', 'back'))
  open.setAttribute('role', 'menuitem')
  open.append(element('span', 'go', '›'))
  seats.append(open)
  return [sections[0], background, ...sections.slice(1), seats]
}

/**
 * The '봇 순서와 숨김' screen: every bot in its seat with 보임/숨김 and ▲ ▼ (off at the ends); a
 * hidden bot stays in its place, dimmed and unnumbered. Then '만든 순서로 되돌리기' (off while
 * no order is set) and '모두 보이기' (off while none is hidden).
 */
function seatRows(): HTMLElement[] {
  const back = menuButton('back', `‹ ${T.seats}`, 'back', () => showView('settings', 'seats'))
  back.setAttribute('aria-label', T.backToSettings)
  const all = allSeated()
  let seat = 0
  const list = element('ol', 'seat-list')
  list.setAttribute('aria-label', T.seats)
  list.append(
    ...all.map((bot, index) => {
      const hidden = seats.hidden.includes(bot.id)
      const name = element('span', 'seat-name', bot.name)
      name.title = bot.name
      const label = element('span', 'seat-label')
      label.append(name)
      if (hidden && !bot.error && bot.needsYou) {
        label.append(element('span', 'chip st-needs', T.needsYou))
      }
      const toggle = menuButton('toggle', hidden ? T.hidden : T.shown, `toggle:${bot.id}`, () => toggleHidden(bot.id))
      toggle.setAttribute('aria-pressed', String(hidden))
      toggle.setAttribute('aria-label', (hidden ? T.showBot : T.hideBot)(bot.name))
      const up = menuButton('move', '▲', `up:${bot.id}`, () => moveSeat(bot.id, -1))
      up.dataset.fallback = `down:${bot.id}`
      up.setAttribute('aria-label', T.moveUp(bot.name))
      up.disabled = index === 0
      const down = menuButton('move', '▼', `down:${bot.id}`, () => moveSeat(bot.id, 1))
      down.dataset.fallback = `up:${bot.id}`
      down.setAttribute('aria-label', T.moveDown(bot.name))
      down.disabled = index === all.length - 1
      const moves = element('span', 'moves')
      moves.append(up, down)
      const row = element('li', hidden ? 'seat off' : 'seat')
      row.append(element('span', 'seat-number', hidden ? '–' : String(++seat)), label, toggle, moves)
      return row
    })
  )
  const buttons = element('div', 'seat-buttons')
  const reset = menuButton('reset', T.resetOrder, 'reset', () => void saveSeats({ ...seats, order: null }))
  reset.dataset.fallback = 'show-all'
  reset.disabled = seats.order === null
  const showAll = menuButton('reset', T.showAll, 'show-all', () => void saveSeats({ ...seats, hidden: [] }))
  showAll.dataset.fallback = 'reset'
  showAll.disabled = hiddenBots().length === 0
  buttons.append(reset, showAll)
  return [back, list, buttons, element('p', 'foot', T.newBots)]
}

/** A menu button; `focus` names it so a redraw can give the keyboard back to it. */
function menuButton(className: string, text: string, focus: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', className, text) as HTMLButtonElement
  button.type = 'button'
  button.dataset.focus = focus
  button.addEventListener('click', onClick)
  return button
}

function showView(view: typeof menuView, focus: string): void {
  menuView = view
  renderMenu()
  focusMenu(focus)
}

/** Saves a pick; if Orca refuses it, the check goes back and the note under the room says why. */
async function choose(key: string, value: string): Promise<void> {
  const before = chosen[key]
  if (before === value) {
    return
  }
  chosen[key] = value
  renderMenu()
  try {
    await orca.settings.set(key, value)
    saved()
  } catch (error) {
    if (chosen[key] === value) {
      chosen[key] = before
      renderMenu()
    }
    saved(true, error)
  }
}

/**
 * Why the last save from the menu failed, kept under the room until a later save goes through: the
 * reads every 15 seconds put it back instead of clearing it.
 */
let saveError = ''
/** Notes how a save from the menu went: `failed` with why, or not. */
function saved(failed = false, error: unknown = null): void {
  const shown = saveError
  saveError = failed ? T.saveFailed(explain(error)) : ''
  if (saveError) {
    note.textContent = saveError
  } else if (shown && note.textContent === shown) {
    note.textContent = ''
  }
}

/** The menu's buttons that can be pressed now. */
function menuButtons(): HTMLButtonElement[] {
  return ([...menu.querySelectorAll('button')] as HTMLButtonElement[]).filter((button) => !button.disabled)
}

/** Puts the keyboard on the first of the named buttons the menu has and can press. */
function focusMenu(...names: (string | undefined)[]): void {
  if (!menuOpen) {
    return
  }
  const buttons = menuButtons()
  for (const name of names) {
    const button = buttons.find((one) => one.dataset.focus === name)
    if (button) {
      button.focus()
      return
    }
  }
}

let menuOpen = false
function openMenu(open: boolean): void {
  menuOpen = open
  menu.hidden = !open
  gear.setAttribute('aria-expanded', String(open))
  // It opens on the settings again.
  if (!open && menuView !== 'settings') {
    menuView = 'settings'
    renderMenu()
  }
}

gear.addEventListener('click', () => {
  openMenu(!menuOpen)
  focusMenu(`theme:${chosen.theme}`)
})
// A press anywhere but the menu and the gear closes it; Esc too, giving the keyboard back to the gear.
window.addEventListener('pointerdown', (event) => {
  const target = event.target as Node
  if (menuOpen && !menu.contains(target) && !gear.contains(target)) {
    openMenu(false)
  }
})
window.addEventListener('keydown', (event) => {
  if (!menuOpen) {
    return
  }
  if (event.key === 'Escape') {
    openMenu(false)
    gear.focus()
    return
  }
  const rows = menuButtons()
  const at = rows.indexOf(document.activeElement as HTMLButtonElement)
  const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[event.key]
  if (next !== undefined) {
    event.preventDefault()
    rows[(next + rows.length) % rows.length].focus()
  }
})

/**
 * The order and hiding set in the menu's '봇 순서와 숨김', by bot id, in the plugin's storage (a
 * manifest setting cannot hold a list). `order` is the seats top first, null while none is set:
 * the bots then sit as `orca bot list` gives them, in the order they were made.
 */
type Seats = { order: string[] | null; hidden: string[] }
const SEATS = 'seats'
let seats: Seats = { order: null, hidden: [] }
/** The bots as last read, in the order they were made; `bots` is the shown ones in their seats. */
let created: Bot[] = []

/** The bots the order names, in its order (deleted ones skipped), then the rest (new bots) as made. */
function seated(list: Bot[], order: string[] | null): Bot[] {
  if (!order) {
    return list
  }
  const byId = new Map(list.map((bot) => [bot.id, bot]))
  const placed = order.flatMap((id) => byId.get(id) ?? [])
  return [...placed, ...list.filter((bot) => !placed.includes(bot))]
}

/** Every bot in its seat, hidden ones too, as the menu lists them. */
function allSeated(): Bot[] {
  return seated(created, seats.order)
}

function hiddenBots(): Bot[] {
  return allSeated().filter((bot) => seats.hidden.includes(bot.id))
}

/** Hidden bots needing their owner, by the same rule as the summary's '확인 필요'. */
function hiddenNeeds(): Bot[] {
  return hiddenBots().filter((bot) => !bot.error && bot.needsYou)
}

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []

async function loadSeats(): Promise<void> {
  try {
    const value = await orca.storage.get(SEATS)
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      seats = { order: Array.isArray(value.order) ? ids(value.order) : null, hidden: ids(value.hidden) }
    }
  } catch {
    // Unread, every bot shows, in the order they were made.
  }
}
/** The first read of the bots waits for this, so the room is never drawn in the wrong order, nor the other view first. */
const placesRead = Promise.all([loadSeats(), loadView()])

/** Moves a bot one seat up (-1) or down (1) among all the bots, hidden ones too. */
function moveSeat(id: string, step: -1 | 1): void {
  const order = allSeated().map((bot) => bot.id)
  const from = order.indexOf(id)
  const to = from + step
  if (from === -1 || to < 0 || to >= order.length) {
    return
  }
  ;[order[from], order[to]] = [order[to], order[from]]
  void saveSeats({ ...seats, order })
}

function toggleHidden(id: string): void {
  const hidden = seats.hidden.includes(id) ? seats.hidden.filter((one) => one !== id) : [...seats.hidden, id]
  void saveSeats({ ...seats, hidden })
}

/**
 * Applies `next` and saves it, leaving out bots deleted since; if saving fails, the bots go back
 * and the note under the room says why.
 */
async function saveSeats(next: Seats): Promise<void> {
  const known = new Set(created.map((bot) => bot.id))
  const kept = { order: next.order?.filter((id) => known.has(id)) ?? null, hidden: next.hidden.filter((id) => known.has(id)) }
  const before = seats
  seats = kept
  applySeats()
  try {
    await orca.storage.set(SEATS, kept)
    saved()
  } catch (error) {
    if (seats === kept) {
      seats = before
      applySeats()
    }
    saved(true, error)
  }
}

/** The shown bots in their seats; a hidden bot does not blink. */
function placeBots(): void {
  bots = allSeated().filter((bot) => !seats.hidden.includes(bot.id))
  for (const id of seats.hidden) {
    flashUntil.delete(id)
  }
}

function applySeats(): void {
  placeBots()
  layout()
  renderMenu()
}

const showAll = element('button', 'show-all', T.showAll) as HTMLButtonElement
showAll.type = 'button'
showAll.addEventListener('click', () => void saveSeats({ ...seats, hidden: [] }))
empty.append(element('span', '', T.allHidden), showAll)

renderMenu()
