// The panel: asks the worker for the bots, animates the room, and shows a tooltip per bot.
// No build step: Orca strips the types and resolves `./scene` when the panel loads.
import type { Activity, Bot } from './protocol'
import { botAt, CELL, cellOrigin, drawOffice, roomHeight, WIDTH } from './scene'

const ACTIVITY_LABEL: Record<Activity, string> = { working: '작업 중', done: '완료', idle: '대기 중' }
/** Items and the ✓ timeout change without an agent event, so the panel also asks on a timer. */
const REFRESH_MS = 15_000
const TICK_MS = 160

const office = document.getElementById('office') as HTMLElement
const canvas = document.querySelector('canvas') as HTMLCanvasElement
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
const names = document.getElementById('names') as HTMLElement
const tip = document.getElementById('tip') as HTMLElement
const note = document.getElementById('note') as HTMLElement

let bots: Bot[] = []
/** Screen pixels per sprite pixel: a whole number, so sprite pixels stay square. */
let scale = 1
let tick = 0

function layout(): void {
  const height = roomHeight(bots.length)
  scale = Math.min(5, Math.max(1, Math.floor(document.body.clientWidth / WIDTH)))
  canvas.width = WIDTH
  canvas.height = height
  office.style.width = `${WIDTH * scale}px`
  names.replaceChildren(
    ...bots.map((bot, index) => {
      const { x, y } = cellOrigin(index)
      const label = document.createElement('div')
      label.className = 'name'
      label.textContent = bot.name
      label.style.left = `${(x + CELL / 2) * scale}px`
      label.style.top = `${(y + 40) * scale}px`
      return label
    })
  )
  drawOffice(ctx, bots, tick)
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
    note.textContent = `봇 상태를 읽지 못했습니다: ${error instanceof Error ? error.message : String(error)}`
  }
  loading = false
  layout()
  if (stale) {
    stale = false
    void refresh()
  }
}

/** Hovering or clicking a bot shows its name, status and purpose under its desk. */
function showTip(event: MouseEvent): void {
  const index = botAt(bots.length, event.offsetX / scale, event.offsetY / scale)
  const bot = bots[index]
  tip.hidden = !bot
  if (!bot) {
    return
  }
  const title = document.createElement('b')
  title.textContent = `${bot.name} · ${statusText(bot)}`
  tip.replaceChildren(title, bot.purpose)
  if (bot.needs) {
    const needs = document.createElement('div')
    needs.textContent = `❗ ${bot.needs}`
    tip.append(needs)
  }
  tip.style.top = `${(cellOrigin(index).y + CELL) * scale}px`
}
canvas.addEventListener('pointermove', showTip)
// The plugin API cannot open a bot's chat yet, so a click shows the same tooltip.
canvas.addEventListener('click', showTip)
canvas.addEventListener('pointerleave', () => {
  tip.hidden = true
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
