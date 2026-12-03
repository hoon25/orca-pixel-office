// Draws the office one pixel at a time on a small grid; the panel scales it up nearest-neighbor.
import type { Bot } from './protocol'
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
  PLANT,
  ROOM,
  TORSO,
  WORKER,
  Z_BIG,
  Z_SMALL
} from './sprites'

/** The room is two desks wide, so it fits a narrow side panel. */
const COLUMNS = 2
/** How wide one desk's patch of floor is. */
export const CELL = 48
/** How tall it is: the desk, then floor for the panel's name tag and work line. */
export const ROW = 64
/** Where the name tag starts in a patch, just under the desk. */
export const LABEL_Y = 40
export const WIDTH = COLUMNS * CELL
const WALL = 24
const TILE = 16

export function roomHeight(botCount: number): number {
  return WALL + Math.max(1, Math.ceil(botCount / COLUMNS)) * ROW
}

/** The top-left corner of the patch of floor bot number `index` sits in. */
export function cellOrigin(index: number): { x: number; y: number } {
  return { x: (index % COLUMNS) * CELL, y: WALL + Math.floor(index / COLUMNS) * ROW }
}

/** Which bot's patch holds the pixel (x, y), or -1. */
export function botAt(botCount: number, x: number, y: number): number {
  if (x < 0 || x >= WIDTH || y < WALL) {
    return -1
  }
  const index = Math.floor((y - WALL) / ROW) * COLUMNS + Math.floor(x / CELL)
  return index < botCount ? index : -1
}

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function drawRoom(ctx: CanvasRenderingContext2D, height: number): void {
  rect(ctx, '#ece5d8', 0, 0, WIDTH, WALL)
  rect(ctx, '#ddd4c3', 0, WALL - 5, WIDTH, 2)
  rect(ctx, '#8b7b6b', 0, WALL - 3, WIDTH, 3)
  for (let y = WALL; y < height; y += TILE) {
    for (let x = 0; x < WIDTH; x += TILE) {
      rect(ctx, ((x + y - WALL) / TILE) % 2 === 0 ? '#9fb2c6' : '#95a8bd', x, y, TILE, TILE)
    }
  }
  // A window: frame, sky, a cloud, the cross bars.
  rect(ctx, '#ffffff', 8, 3, 22, 14)
  rect(ctx, '#9fd3f5', 10, 5, 18, 10)
  rect(ctx, '#ffffff', 13, 8, 6, 2)
  rect(ctx, '#ffffff', 15, 7, 3, 1)
  rect(ctx, '#ffffff', 18, 5, 2, 10)
  rect(ctx, '#ffffff', 10, 9, 18, 1)
  // A whiteboard with a few notes on it.
  rect(ctx, '#6b7a8f', 54, 3, 34, 14)
  rect(ctx, '#ffffff', 55, 4, 32, 12)
  rect(ctx, '#4f7cff', 58, 7, 12, 1)
  rect(ctx, '#e5484d', 58, 10, 18, 1)
  rect(ctx, '#2fa36b', 58, 13, 9, 1)
}

function drawBot(ctx: CanvasRenderingContext2D, bot: Bot, index: number, tick: number): void {
  const { x, y } = cellOrigin(index)
  const palette = { ...ROOM, ...OUTFITS[index % OUTFITS.length] }
  const asleep = bot.activity === 'idle' && !bot.needsYou
  // A dozing head hangs low and nods slowly.
  const headY = y + 10 + (asleep ? 1 + (Math.floor(tick / 6) % 2) : 0)

  drawSprite(ctx, TORSO, x + 16, y + 19, palette)
  const done = bot.activity === 'done' && !bot.needsYou
  const head = asleep ? HEAD_ASLEEP : done ? HEAD_HAPPY : HEAD
  drawSprite(ctx, head, x + 18, headY, palette)

  drawSprite(ctx, DESK, x + 8, y + 25, palette)
  drawSprite(ctx, MUG, x + 10, y + 23, palette)
  drawSprite(ctx, LAPTOP, x + 20, y + 21, palette)
  // Typing: the hands take turns lifting off the desk with a spark, and the lid's light blinks.
  const typing = bot.activity === 'working'
  const lifted = typing ? tick % 2 : -1
  drawSprite(ctx, HAND, x + 17, y + 23 - (lifted === 0 ? 1 : 0), palette)
  drawSprite(ctx, HAND, x + 29, y + 23 - (lifted === 1 ? 1 : 0), palette)
  if (typing) {
    const sparkX = lifted === 0 ? x + 14 : x + 32
    rect(ctx, ROOM.W, sparkX, y + 19, 2, 1)
    rect(ctx, ROOM.W, sparkX + (lifted === 0 ? -1 : 1), y + 21, 2, 1)
  }
  if (asleep || (typing && tick % 4 >= 2)) {
    rect(ctx, ROOM.d, x + 23, y + 22, 2, 2)
  }

  if (bot.needsYou) {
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

  // Workers the bot handed work to stand right of its desk for as long as they work. There is
  // room for two; the tooltip names every one.
  const workers = bot.items.reduce((count, item) => count + item.workers.length, 0)
  for (let i = 0; i < Math.min(workers, 2); i++) {
    drawSprite(ctx, WORKER[(Math.floor(tick / 2) + i) % 2], x + 41, y + 29 - i * 12, palette)
  }
}

/** Paints the whole room for animation step `tick`; a step is about a sixth of a second. */
export function drawOffice(ctx: CanvasRenderingContext2D, bots: readonly Bot[], tick: number): void {
  drawRoom(ctx, roomHeight(bots.length))
  bots.forEach((bot, index) => drawBot(ctx, bot, index, tick))
  // An empty patch beside the last desk gets a plant.
  if (bots.length % COLUMNS === 1) {
    const { x, y } = cellOrigin(bots.length)
    drawSprite(ctx, PLANT, x + 19, y + 22, ROOM)
  }
}
