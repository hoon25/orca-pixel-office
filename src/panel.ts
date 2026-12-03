// The panel: asks the worker for the bots, animates the room, labels each desk with the bot's
// name, profile image and current work, and shows a tooltip per bot.
// No build step: Orca strips the types and resolves `./scene` when the panel loads.
import type { Activity, Bot, Item } from './protocol'
import { botAt, CELL, cellOrigin, drawOffice, LABEL_Y, roomHeight, ROW, WIDTH } from './scene'

const ACTIVITY_LABEL: Record<Activity, string> = { working: '작업 중', done: '완료', idle: '대기 중' }
const STATUS_LABEL: Record<Item['status'], string> = {
  needs_you: '확인 필요',
  in_progress: '진행 중',
  waiting: '대기',
  planned: '예정'
}
/** Items and the ✓ timeout change without an agent event, so the panel also asks on a timer. */
const REFRESH_MS = 15_000
const TICK_MS = 160

const office = document.getElementById('office') as HTMLElement
const canvas = document.querySelector('canvas') as HTMLCanvasElement
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
const labels = document.getElementById('labels') as HTMLElement
const tip = document.getElementById('tip') as HTMLElement
const note = document.getElementById('note') as HTMLElement

let bots: Bot[] = []
/** Screen pixels per sprite pixel: a whole number, so sprite pixels stay square. */
let scale = 1
let tick = 0
/** Profile images by bot and image version, kept so each is asked for and decoded once. */
const avatars = new Map<string, HTMLImageElement>()

function avatarKey(bot: Bot): string {
  return `${bot.id}:${bot.avatar}`
}

function element(tag: string, className: string, text = ''): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function explain(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Under a desk: the bot's image and name, the one item it shows, and which bots handed it items. */
function label(bot: Bot, index: number): HTMLElement {
  const { x, y } = cellOrigin(index)
  const box = element('div', 'label')
  box.style.left = `${x * scale}px`
  box.style.top = `${(y + LABEL_Y) * scale}px`
  box.style.width = `${CELL * scale}px`
  const name = element('div', 'name', bot.name)
  const avatar = avatars.get(avatarKey(bot))
  if (avatar?.src) {
    name.prepend(avatar)
  }
  box.append(name)
  const [item] = bot.items
  if (item) {
    // The room is narrow: the title is cut to fit, and the tooltip has all of it.
    const work = element('div', `work ${item.status}`)
    work.append(element('span', 'title', item.title))
    if (bot.items.length > 1) {
      work.append(`+${bot.items.length - 1}`)
    }
    box.append(work)
    // Counts the items behind "+N" too, so a handover shows without hovering.
    const givers = bot.items.flatMap((open) => open.from ?? [])
    if (givers.length > 0) {
      box.append(element('div', 'from', `${[...new Set(givers)].join('·')}에게서 ${givers.length}건`))
    }
  }
  return box
}

function layout(): void {
  const height = roomHeight(bots.length)
  scale = Math.min(5, Math.max(1, Math.floor(document.body.clientWidth / WIDTH)))
  canvas.width = WIDTH
  canvas.height = height
  office.style.width = `${WIDTH * scale}px`
  // The labels and the tooltip grow a little with a wide room, so they stay readable beside it.
  office.style.fontSize = `${Math.max(12, 6 + 2 * scale)}px`
  labels.replaceChildren(...bots.map(label))
  drawOffice(ctx, bots, tick)
}

/** Asks for each profile image the panel does not have yet, one request per bot. */
function loadAvatars(): void {
  for (const bot of bots) {
    const key = avatarKey(bot)
    if (bot.avatar === null || avatars.has(key)) {
      continue
    }
    const image = new Image()
    image.className = 'avatar'
    avatars.set(key, image)
    // A bot whose image cannot be read keeps its name tag without one.
    orca.plugin.request('office.avatar', { botId: bot.id }).then(
      ({ dataUrl }) => {
        image.src = dataUrl
        layout()
      },
      () => {}
    )
  }
}

/** A bot waiting on its owner can be working meanwhile; the tooltip then says both. */
function statusText(bot: Bot): string {
  if (!bot.needsYou) {
    return ACTIVITY_LABEL[bot.activity]
  }
  return bot.activity === 'working' ? '확인 필요 · 작업 중' : '확인 필요'
}

let loading = false
let stale = false
async function refresh(): Promise<void> {
  // One request at a time: a burst of agent events asks once more when the current answer lands.
  if (loading) {
    stale = true
    return
  }
  loading = true
  try {
    bots = (await orca.plugin.request('office.bots')).bots
    note.textContent = bots.length === 0 ? '봇이 없습니다. Orca에서 봇을 만들면 여기에 자리가 생깁니다.' : ''
  } catch (error) {
    note.textContent = `봇 상태를 읽지 못했습니다: ${explain(error)}`
  }
  loading = false
  layout()
  loadAvatars()
  if (stale) {
    stale = false
    void refresh()
  }
}

function botUnder(event: MouseEvent): number {
  return botAt(bots.length, event.offsetX / scale, event.offsetY / scale)
}

/** Hovering a bot shows its name, status, purpose and every open item in full under its desk. */
function showTip(event: MouseEvent): void {
  const index = botUnder(event)
  const bot = bots[index]
  tip.hidden = !bot
  canvas.style.cursor = bot?.workspaceId ? 'pointer' : ''
  if (!bot) {
    return
  }
  tip.replaceChildren(element('b', '', `${bot.name} · ${statusText(bot)}`), bot.purpose)
  for (const item of bot.items) {
    const details = [
      ...(item.from ? [`${item.from}에게서 받음`] : []),
      ...item.workers.map((title) => `워커 작업 중: ${title}`),
      ...item.prs.map((pr) => `PR ${pr.ref}${pr.state ? ` (${pr.state})` : ''}`)
    ]
    tip.append(
      element('div', 'item', `${STATUS_LABEL[item.status]} · ${item.title}`),
      ...details.map((detail) => element('div', 'detail', detail))
    )
  }
  if (bot.workspaceId) {
    tip.append(element('div', 'hint', '클릭하면 이 봇의 워크스페이스를 엽니다.'))
  }
  tip.style.top = `${(cellOrigin(index).y + ROW) * scale}px`
}
canvas.addEventListener('pointermove', showTip)
canvas.addEventListener('pointerleave', () => {
  tip.hidden = true
})
// The plugin API cannot pick a chat tab, so a click opens the workspace the bot's Home chat is in.
canvas.addEventListener('click', (event) => {
  const workspaceId = bots[botUnder(event)]?.workspaceId
  if (workspaceId) {
    orca.plugin.request('office.open', { workspaceId }).catch((error) => {
      note.textContent = `워크스페이스를 열지 못했습니다: ${explain(error)}`
    })
  }
})

// A timer, not requestAnimationFrame: the room keeps moving while Orca's window is in the background.
setInterval(() => {
  tick++
  drawOffice(ctx, bots, tick)
}, TICK_MS)
setInterval(() => void refresh(), REFRESH_MS)
window.addEventListener('resize', layout)
orca.on('agent.status.changed', () => void refresh())
void refresh()
