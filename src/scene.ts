// The room's grid: where each bot's row, desk, name tag and workers go, how wide and tall the room
// is and how far the panel scales it up (nearest-neighbor). src/surface.ts draws on this grid, in
// two layers: the room and its blinking rows at the back, the bots and their desks in front, the
// bots' profile images between them at screen resolution.
import type { Bot, Item } from './protocol'

/**
 * One bot per row, top to bottom: its desk on the left, its workers and work on the right.
 * The room is as wide as the panel, at least this; what it gains goes to the work.
 */
const MIN_WIDTH = 96
/** How wide the desk's part of a row is. */
export const CELL = 48
/** How tall a row is: the desk, then floor for the panel's name tag. */
export const ROW = 52
/** Where the name tag starts in a row, just under the desk. */
export const LABEL_Y = 41
/** Where the right part of a row starts: the panel's work lines on top, the workers standing below. */
export const WORK_X = CELL + 2
/** How far below a row's top the workers stand: at the bottom of the row, under the panel's card. */
export const WORKER_Y = 38
/** The workers' middle, below a row's top: they are 10 pixels tall. */
export const WORKER_MIDDLE = WORKER_Y + 5
/** How far above the workers the ❗ over a stopped one starts, at the top of its hop. */
export const WORKER_ALERT_RISE = 10
/** Workers stand this far apart; as many as fit beside a desk, up to ten. */
export const WORKER_STEP = 9
const MAX_WORKERS = 10
/** How tall the wall is, above the first row. */
export const WALL = 24

/**
 * A bot's profile image sits behind its desk in place of the pixel person: a square this wide,
 * its left edge this far into the bot's row (sprite pixels); src/surface.ts says how far down.
 */
export const PORTRAIT = 16
export const PORTRAIT_X = 16

/** Screen pixels per sprite pixel for a panel this wide (screen pixels). */
export function scaleFor(panelWidth: number): number {
  return panelWidth < 288 ? 2 : panelWidth < 960 ? 3 : 4
}

/** How tall what stands over the room is (screen pixels): the summary line, always one, and the line that switches the view, 28 each. */
export const HEADER = 56
/** What the work list under the room keeps of the height under those two lines, at least and at most. */
const LIST_SHARE = 0.2
const LIST_MIN = 120
const LIST_MAX = 240
/** From this panel width the room sits on the left and the work list on the right (panel.html has the same number). */
export const TWO_COLUMNS = 680

/**
 * The largest whole scale the room's width allows at which a room of `botCount` rows is no taller
 * than `most` screen pixels; 2 when none is.
 */
export function fitScale(roomWide: number, most: number, botCount: number): number {
  let scale = scaleFor(roomWide)
  while (scale > 2 && roomHeight(botCount) * scale > most) {
    scale--
  }
  return scale
}

/**
 * Where the room goes in a panel `frameWidth` by `frameHeight` (screen pixels) with `botCount`
 * bots. Nothing the panel draws goes in, so nothing it draws (a scrollbar, a longer list) can
 * change it: `panelWidth` is the room's width and `scale` its scale; `box` is how tall the room's
 * box is, which scrolls when the room is taller; `floor` is how far down the floor is drawn
 * (sprite pixels), to the bottom of the room's column when it stands beside the list.
 */
export function roomLayout(
  frameWidth: number,
  frameHeight: number,
  botCount: number
): { two: boolean; panelWidth: number; scale: number; box: number; floor: number } {
  const two = frameWidth >= TWO_COLUMNS
  const panelWidth = two ? Math.min(560, Math.max(288, Math.round(frameWidth * 0.55))) : frameWidth
  const under = Math.max(0, frameHeight - HEADER)
  const rest = two ? 0 : Math.min(LIST_MAX, Math.max(LIST_MIN, Math.round(under * LIST_SHARE)))
  // What the room may take: all but the list's share, and never less than the wall and one row at 2x.
  const most = Math.max(under - rest, Math.min(under, roomHeight(1) * 2))
  const scale = fitScale(panelWidth, most, botCount)
  return {
    two,
    panelWidth,
    scale,
    box: two ? under : Math.min(roomHeight(botCount) * scale, most),
    floor: Math.max(roomHeight(botCount), two ? Math.floor(under / scale) : 0)
  }
}

/**
 * How wide the room is (sprite pixels) for a panel this wide at `scale`: never narrower than the
 * panel, so up to `scale - 1` screen pixels past it, which the panel cuts off.
 */
export function roomWidth(panelWidth: number, scale: number): number {
  return Math.max(MIN_WIDTH, Math.ceil(panelWidth / scale))
}

function workerSlots(width: number): number {
  return Math.min(MAX_WORKERS, Math.floor((width - WORK_X - 2) / WORKER_STEP))
}

export function roomHeight(botCount: number): number {
  return WALL + Math.max(1, botCount) * ROW
}

/** The top-left corner of bot number `index`'s row. */
export function cellOrigin(index: number): { x: number; y: number } {
  return { x: 0, y: WALL + index * ROW }
}

/** Which bot's row holds the pixel (x, y), or -1. */
export function botAt(botCount: number, width: number, x: number, y: number): number {
  if (x < 0 || x >= width || y < WALL) {
    return -1
  }
  const index = Math.floor((y - WALL) / ROW)
  return index < botCount ? index : -1
}

/** Whether a blink is lit at animation step `tick`: about half a second on, half off. */
export function blinkOn(tick: number): boolean {
  return Math.floor(tick / 3) % 2 === 0
}

/** The bot's workers across its items, the ones waiting on a person first. */
export function workerList(bot: Bot): Item['workers'] {
  const workers = bot.items.flatMap((item) => item.workers)
  return [...workers.filter((worker) => worker.waiting), ...workers.filter((worker) => !worker.waiting)]
}

export function workerCount(bot: Bot): number {
  return bot.items.reduce((count, item) => count + item.workers.length, 0)
}

/** How many of the bot's workers are drawn in a room `width` wide; the rest are counted by the panel. */
export function shownWorkers(bot: Bot, width: number): number {
  const workers = workerCount(bot)
  const slots = workerSlots(width)
  return workers > slots ? slots - 1 : workers
}

/**
 * The rows whose floor is lit at animation step `tick`: those of the bots in `flashing`, every
 * other blink. With the room's size and theme it is all the back layer depends on.
 */
export function litRows(bots: readonly Bot[], tick: number, flashing: ReadonlySet<string>): number[] {
  return blinkOn(tick) ? bots.flatMap((bot, index) => (flashing.has(bot.id) ? [index] : [])) : []
}
