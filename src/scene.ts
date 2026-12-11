// Draws the office one pixel at a time on a small grid; the panel scales it up nearest-neighbor.
// Two layers: the room and its blinking floors at the back, the bots and their desks in front.
// The panel puts the bots' profile images between them, at screen resolution.
import type { Bot, Item } from './protocol'
import {
  BUBBLE_ALERT,
  BUBBLE_DONE,
  DESK,
  drawSprite,
  HAND,
  HEAD,
  HEAD_ASLEEP,
  HEAD_HAPPY,
  LAPTOP,
  MUG,
  OUTFITS,
  rect,
  ROOM,
  TORSO,
  WORKER,
  WORKER_ALERT,
  Z_BIG,
  Z_SMALL,
  type Palette
} from './sprites'
import type { PixelTheme } from './themes'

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
const TILE = 16
/** The floor of a row that just started needing its owner, every other blink. */
const FLASH = '#f4a3a6'

/**
 * A bot's profile image sits behind its desk in place of the pixel person: a square this wide,
 * its top-left corner this far into the bot's row (sprite pixels).
 */
export const PORTRAIT = 16
export const PORTRAIT_X = 16
export const PORTRAIT_Y = 9

/** Screen pixels per sprite pixel for a panel this wide (screen pixels). */
export function scaleFor(panelWidth: number): number {
  return panelWidth < 288 ? 2 : panelWidth < 960 ? 3 : 4
}

/** How tall the summary line over the room is (screen pixels): always one line. */
export const HEADER = 28
/** What the work list under the room keeps of the height under the summary line, at least and at most. */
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

function drawRoom(ctx: CanvasRenderingContext2D, width: number, height: number, theme: PixelTheme, colors: Palette): void {
  rect(ctx, theme.wall, 0, 0, width, WALL)
  rect(ctx, theme.trim, 0, WALL - 5, width, 2)
  rect(ctx, theme.skirting, 0, WALL - 3, width, 3)
  for (let y = WALL; y < height; y += TILE) {
    for (let x = 0; x < width; x += TILE) {
      rect(ctx, theme.floor[((x + y - WALL) / TILE) % 2], x, y, TILE, TILE)
    }
  }
  theme.paintFloor(ctx, width, WALL, height)
  theme.decorate(ctx, width, colors)
}

function drawBot(
  ctx: CanvasRenderingContext2D,
  bot: Bot,
  index: number,
  width: number,
  tick: number,
  flashing: boolean,
  colors: Palette,
  portrait: boolean
): void {
  const { x, y } = cellOrigin(index)
  if (bot.error) {
    // Nothing about the bot could be read: an empty desk.
    drawSprite(ctx, DESK, x + 8, y + 25, colors)
    drawSprite(ctx, MUG, x + 10, y + 23, colors)
    drawSprite(ctx, LAPTOP, x + 20, y + 21, colors)
    return
  }
  const palette = { ...colors, ...OUTFITS[index % OUTFITS.length] }
  const asleep = bot.activity === 'idle' && !bot.needsYou
  // A dozing head hangs low and nods slowly.
  const headY = y + 10 + (asleep ? 1 + (Math.floor(tick / 6) % 2) : 0)

  const done = bot.activity === 'done' && !bot.needsYou
  // With a profile image, the panel shows it here, between the room and this layer.
  if (!portrait) {
    drawSprite(ctx, TORSO, x + 16, y + 19, palette)
    const head = asleep ? HEAD_ASLEEP : done ? HEAD_HAPPY : HEAD
    drawSprite(ctx, head, x + 18, headY, palette)
  }

  drawSprite(ctx, DESK, x + 8, y + 25, palette)
  drawSprite(ctx, MUG, x + 10, y + 23, palette)
  drawSprite(ctx, LAPTOP, x + 20, y + 21, palette)
  // Typing: the hands take turns lifting off the desk with a spark, and the lid's light blinks.
  const typing = bot.activity === 'working'
  const lifted = typing ? tick % 2 : -1
  if (!portrait) {
    drawSprite(ctx, HAND, x + 17, y + 23 - (lifted === 0 ? 1 : 0), palette)
    drawSprite(ctx, HAND, x + 29, y + 23 - (lifted === 1 ? 1 : 0), palette)
  }
  if (typing) {
    const sparkX = lifted === 0 ? x + 14 : x + 32
    rect(ctx, ROOM.W, sparkX, y + 19, 2, 1)
    rect(ctx, ROOM.W, sparkX + (lifted === 0 ? -1 : 1), y + 21, 2, 1)
  }
  if (asleep || (typing && tick % 4 >= 2)) {
    rect(ctx, ROOM.d, x + 23, y + 22, 2, 2)
  }

  if (bot.needsYou && flashing) {
    // Just started needing its owner: the bubble shakes side to side and hops every step.
    drawSprite(ctx, BUBBLE_ALERT, x + 30 + [0, 2, 0, -2][tick % 4], y + (tick % 2), palette)
  } else if (bot.needsYou) {
    drawSprite(ctx, BUBBLE_ALERT, x + 30, y + (Math.floor(tick / 3) % 2), palette)
  } else if (done) {
    drawSprite(ctx, BUBBLE_DONE, x + 30, y, palette)
  } else if (asleep) {
    // Zzz drifts up one letter at a time.
    const letters = Math.floor(tick / 4) % 4
    if (letters >= 1) {
      drawSprite(ctx, Z_SMALL, x + 31, y + 12, palette)
    }
    if (letters >= 2) {
      drawSprite(ctx, Z_SMALL, x + 36, y + 7, palette)
    }
    if (letters >= 3) {
      drawSprite(ctx, Z_BIG, x + 41, y + 1, palette)
    }
  }

  // Workers the bot handed work to stand in a line right of its desk for as long as they work.
  // When more work than fit, the last place goes to the panel's "+N". One stopped at a permission
  // prompt stands still under a ❗ and comes first, so it is never behind "+N".
  workerList(bot)
    .slice(0, shownWorkers(bot, width))
    .forEach((worker, i) => {
      const left = WORK_X + i * WORKER_STEP
      if (worker.waiting) {
        drawSprite(ctx, WORKER[0], left, y + WORKER_Y, palette)
        drawSprite(ctx, WORKER_ALERT, left, y + WORKER_Y - WORKER_ALERT_RISE + 1 - (Math.floor(tick / 3) % 2), palette)
      } else {
        drawSprite(ctx, WORKER[(Math.floor(tick / 2) + i) % 2], left, y + WORKER_Y, palette)
      }
    })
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

/**
 * Paints the back layer, `width` wide and `height` tall, for `botCount` rows in `theme`: the room,
 * and the floors of the rows in `lit` blinking.
 */
export function drawBack(
  back: CanvasRenderingContext2D,
  botCount: number,
  width: number,
  height: number,
  lit: readonly number[],
  theme: PixelTheme
): void {
  drawRoom(back, width, height, theme, { ...ROOM, ...theme.colors })
  for (const index of lit) {
    rect(back, FLASH, 0, cellOrigin(index).y, width, ROW)
  }
}

/**
 * Paints the front layer (transparent), `width` wide, in `theme` for animation step `tick`; a step
 * is about a sixth of a second. The bots go here, over the room `drawBack` paints, so a profile
 * image put between the two sits behind the desk. The bots in `flashing` shake their bubble. A
 * bot for which `portrait` is true has no pixel person: the panel shows its image there.
 */
export function drawFront(
  front: CanvasRenderingContext2D,
  bots: readonly Bot[],
  width: number,
  tick: number,
  flashing: ReadonlySet<string>,
  theme: PixelTheme,
  portrait: (bot: Bot) => boolean
): void {
  const colors = { ...ROOM, ...theme.colors }
  front.clearRect(0, 0, width, roomHeight(bots.length))
  bots.forEach((bot, index) => {
    drawBot(front, bot, index, width, tick, flashing.has(bot.id), colors, portrait(bot))
  })
}
