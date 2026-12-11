// The room of the Office (New) theme, drawn by its own code: the other themes share scene.ts.
// The room is one surface with one-pixel lines: a plain floor, and under every desk a seat plate a
// step lighter that tells the bot's state (red when it needs its owner, only an outline while it
// idles). A person sits facing you in front of a chair back in the bot's own color; the same color
// marks its name tag, its workers' hats and its group in the list. A profile image sits in a
// neutral chair instead, so no seat color frames it. The rows, the name tag and the
// workers stand where scene.ts puts them, so the panel lays out the same in every theme.
// The colors come in a pair, for Orca's light and dark looks (see themes.ts).
import type { Bot } from './protocol'
import { blinkOn, cellOrigin, PORTRAIT, roomHeight, ROW, shownWorkers, WALL, WORK_X, WORKER_ALERT_RISE, WORKER_STEP, WORKER_Y, workerList } from './scene'
import { drawSprite, rect, type Palette, type Sprite } from './sprites'
import type { Chip } from './themes'

export type SurfaceTheme = {
  /** Marks a theme that draws its room here rather than in scene.ts. */
  scene: 'surface'
  /** The wall, the line over its base, the base, and the menu swatch's band (the base again). */
  wall: string
  wallLine: string
  base: string
  skirting: string
  /** The floor and the dot laid on it every 13 pixels. */
  floor: readonly [string, string]
  /** Laid over a row that just started needing its owner, every other blink. */
  flashRow: string
  /** The seat plate under a desk: working or done, idle (outline only), needing its owner, and that blinking. */
  seat: string
  seatLine: string
  seatLineOff: string
  needsSeat: string
  needsLine: string
  needsSeatHot: string
  needsLineHot: string
  /** The window's frame, the sill under it and the shelf, the sky's two bands, a cloud. */
  frame: string
  sill: string
  sky: readonly [string, string]
  cloud: string
  /** Each seat's own color (chair back, worker's hat, books and notes), and its shade, by seat. */
  id: readonly string[]
  idDeep: readonly string[]
  /** Hair (H, h) and skin (S, s) by seat. */
  people: readonly Palette[]
  /** The other sprite colors. */
  ink: Palette
  /** The laptop's light while it is off, the board's surface and its blank notes. */
  lightOff: string
  board: string
  note: string
  /** Laid over a profile image while its bot idles, and the hands in front of one. */
  veil: string
  glove: string
  card: { bg: string; border: string; fg: string; muted: string }
  chips: { needs: Chip; working: Chip; done: Chip }
  /** CSS variables for the panel's name tags, chips and list in this theme (panel.html). */
  vars: Readonly<Record<string, string>>
  /**
   * Over a background photo: the bubbles' ink (alert, check, Zzz), strong enough on any photo,
   * and the one-pixel shadow right of and under the Zzz's letters, which have no plate there.
   */
  photo: { ink: Palette; zzz: string }
}

/** The wall and floor over a background photo: see-through, the floor's dots all but gone. */
const SEE_THROUGH = '76'
const DOT_THROUGH = '06'

/** A profile image sits in the chair back, one pixel of the chair left around it: higher than in scene.ts. */
export const SURFACE_PORTRAIT_Y = 6

// Sprites: one character per pixel, '.' empty.
// A head, 12 by 11, one hair style per seat; scene's `face` draws the eyes and mouth by state.
// H hair, h its lighter streak, S skin, s the chin's shade.
const HEADS: readonly Sprite[] = [
  // Short.
  ['..HHHHHHHH..', '.HHhhhHHHHH.', 'HHHHHHHHHHHH', 'HHHSSSSSSHHH', 'HHSSSSSSSSHH', 'HSSSSSSSSSSH', 'HSSSSSSSSSSH', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '..SSSSSSSS..', '....ssss....'],
  // A bob.
  ['..HHHHHHHH..', '.HHhhhHHHHH.', 'HHHHHHHHHHHH', 'HHHHHHHHHHHH', 'HHSSSSSSSSHH', 'HHSSSSSSSSHH', 'HHSSSSSSSSHH', 'HHSSSSSSSSHH', 'HHSSSSSSSSHH', 'HH.SSSSSS.HH', '.H..ssss..H.'],
  // Parted, with a bun on top (BUN).
  ['..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHHhHHhHHHH', 'HHHSSHHSSHHH', 'HHSSSSSSSSHH', 'HSSSSSSSSSSH', 'HSSSSSSSSSSH', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '..SSSSSSSS..', '....ssss....'],
  // Swept to one side.
  ['...HHHHHHH..', '.HHHHHHhhHH.', 'HHHHHHHHHHHH', 'HHHHHHHSSSHH', 'HHHHHSSSSSSH', 'HHHSSSSSSSSH', 'HSSSSSSSSSSH', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '..SSSSSSSS..', '....ssss....'],
  // Curly.
  ['.HH.HHHH.HH.', 'HHHHHhHHHHHH', 'HHHHHHHHHHHH', 'HHHSSSSSSHHH', 'HHSSSSSSSSHH', 'HHSSSSSSSSHH', 'HSSSSSSSSSSH', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '..SSSSSSSS..', '....ssss....']
]
const BUN: Sprite = ['.HHHH.', 'HHhHHH', 'HHHHHH']

/** Shoulders and arms, 16 by 8. C the shirt, c its shade. */
const BODY: Sprite = [
  '....CCCCCCCC....',
  '..CCCCCCCCCCCC..',
  '.CCCCCCCCCCCCCC.',
  'CCCCCCCCCCCCCCCC',
  'CCcCCCCCCCCCCcCC',
  'CCcCCCCCCCCCCcCC',
  'CCcCCCCCCCCCCcCC',
  'CCcCCCCCCCCCCcCC'
]

/** A laptop from behind its lid, 10 by 7. L the lid, l its light, m the base. */
const LAPTOP: Sprite = ['.LLLLLLLL.', 'LLLLLLLLLL', 'LLLLLLLLLL', 'LLLLllLLLL', 'LLLLLLLLLL', 'LLLLLLLLLL', 'mmmmmmmmmm']
/** The low laptop in front of a profile image, 10 by 3: two rows of lid, so it hides little of it. */
const LAPTOP_LOW: Sprite = ['.LLLLLLLL.', 'LLLLllLLLL', 'mmmmmmmmmm']
const MUG: Sprite = ['WW.', 'WWw', 'WW.']

/** What stands left on the desk, one per seat in turn: a plant, books, a lamp (Y its light, off while the bot idles). */
const ITEMS: readonly { at: readonly [number, number]; rows: Sprite }[] = [
  { at: [8, 18], rows: ['.G.G.', 'GGgGG', '.GGG.', '..g..', 'TTTTT', '.TTT.', '.TTT.'] },
  { at: [7, 19], rows: ['aa....', 'aa....', 'aabb..', 'aabbcc', 'aabbcc', 'aabbcc'] },
  { at: [7, 17], rows: ['.nnnn.', 'nnnnnn', '.YYYY.', '...n..', '...n..', '...n..', '...n..', '..nnn.'] }
]

/** A worker, 7 by 10: a small person in a hat of the bot's color (I); only the legs move. */
const WORKER_TOP: Sprite = ['..III..', '.IIIII.', 'IIIIIII', '.SESES.', '.SSSSS.', '.CCCCC.', 'SCCCCCS', '.CCCCC.']
const WORKER: readonly Sprite[] = [
  [...WORKER_TOP, '.P...P.', '.P...P.'],
  [...WORKER_TOP, '..P.P..', '..P.P..']
]
/** Over a worker stopped at a permission prompt or a question, 5 by 7. */
const WORKER_ALERT: Sprite = ['.RRR.', 'RRXRR', 'RRXRR', 'RRRRR', 'RRXRR', '.RRR.', '..R..']

/** Needs its owner: a round red badge with a white mark. Done: a bubble in the surface color with a green check. */
const BUBBLE_ALERT: Sprite = [
  '.RRRRRRRR.',
  'RRRRXXRRRR',
  'RRRRXXRRRR',
  'RRRRXXRRRR',
  'RRRRXXRRRR',
  'RRRRRRRRRR',
  'RRRRXXRRRR',
  'RRRRRRRRRR',
  '.RRRRRRRR.',
  '..RRR.....',
  '.RR.......'
]
const BUBBLE_DONE: Sprite = [
  '.BBBBBBBB.',
  'BUUUUUUUUB',
  'BUUUUUUVUB',
  'BUUUUUVVUB',
  'BUVUUVVUUB',
  'BUVVVVUUUB',
  'BUUVVUUUUB',
  'BUUUUUUUUB',
  '.BBBBBBBB.',
  '..BUB.....',
  '.BB.......'
]
const Z_SMALL: Sprite = ['ZZZ', '.Z.', 'ZZZ']
const Z_BIG: Sprite = ['ZZZZ', '..Z.', '.Z..', 'ZZZZ']

/** How many pixels each corner row is cut in, by corner size. */
const CUTS: Readonly<Record<number, readonly number[]>> = { 0: [], 1: [1], 2: [2, 1], 3: [3, 2, 1] }

/** A box with its corners cut `r` pixels round. */
function round(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, r: number): void {
  const cut = CUTS[r]
  for (let i = 0; i < h; i++) {
    const c = i < cut.length ? cut[i] : h - 1 - i < cut.length ? cut[h - 1 - i] : 0
    rect(ctx, color, x + c, y + i, w - 2 * c, 1)
  }
}

/** A round box with a one-pixel line around it. */
function plate(ctx: CanvasRenderingContext2D, line: string, fill: string, x: number, y: number, w: number, h: number, r: number): void {
  round(ctx, line, x, y, w, h, r)
  round(ctx, fill, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1))
}

/** A one-pixel shadow right of and under a sprite's pixels, only where the sprite has none. */
function shadow(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number, color: string): void {
  const filled = (sx: number, sy: number) => (sprite[sy]?.[sx] ?? '.') !== '.'
  sprite.forEach((row, sy) => {
    for (let sx = 0; sx < row.length; sx++) {
      if (!filled(sx, sy)) {
        continue
      }
      for (const [dx, dy] of [
        [1, 0],
        [0, 1]
      ]) {
        if (!filled(sx + dx, sy + dy)) {
          rect(ctx, color, x + sx + dx, y + sy + dy, 1, 1)
        }
      }
    }
  })
}

/** Only the line of a seat plate: an empty seat, its light off. */
function ring(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  rect(ctx, color, x + 3, y, w - 6, 1)
  rect(ctx, color, x + 3, y + h - 1, w - 6, 1)
  rect(ctx, color, x, y + 3, 1, h - 6)
  rect(ctx, color, x + w - 1, y + 3, 1, h - 6)
  for (const [dx, dy] of [
    [1, 2],
    [2, 1],
    [w - 2, 2],
    [w - 3, 1],
    [1, h - 3],
    [2, h - 2],
    [w - 2, h - 3],
    [w - 3, h - 2]
  ]) {
    rect(ctx, color, x + dx, y + dy, 1, 1)
  }
}

/** A window, 26 by 13: a one-pixel frame, two bands of sky and clouds. In Orca's dark look it is still day, the sky a tone lower. */
function windowAt(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number): void {
  rect(ctx, t.frame, x, 4, 26, 13)
  rect(ctx, t.sky[0], x + 1, 5, 24, 6)
  rect(ctx, t.sky[1], x + 1, 11, 24, 5)
  rect(ctx, t.cloud, x + 4, 8, 7, 2)
  rect(ctx, t.cloud, x + 6, 7, 3, 1)
  rect(ctx, t.cloud, x + 16, 12, 6, 1)
  rect(ctx, t.frame, x + 13, 5, 1, 11)
  rect(ctx, t.sill, x - 1, 17, 28, 1)
}

/** A shelf, 24 wide: a book in each seat's color and a small plant. */
function shelfAt(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number): void {
  rect(ctx, t.sill, x, 14, 24, 1)
  rect(ctx, t.frame, x + 2, 15, 1, 2)
  rect(ctx, t.frame, x + 21, 15, 1, 2)
  t.id.forEach((color, i) => rect(ctx, color, x + 2 + i * 3, 8 + (i % 2), 2, 6 - (i % 2)))
  rect(ctx, t.ink.G, x + 18, 9, 3, 2)
  rect(ctx, t.ink.g, x + 19, 8, 1, 1)
  rect(ctx, t.ink.T, x + 18, 11, 3, 3)
}

/** A work board, 30 by 12: three columns of notes in the seats' colors. */
function boardAt(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number): void {
  rect(ctx, t.frame, x, 5, 30, 12)
  rect(ctx, t.board, x + 1, 6, 28, 10)
  rect(ctx, t.frame, x + 10, 6, 1, 10)
  rect(ctx, t.frame, x + 20, 6, 1, 10)
  for (const [dx, dy, seat] of [
    [2, 7, 0],
    [2, 10, -1],
    [2, 13, 3],
    [12, 7, 1],
    [12, 10, 2],
    [22, 7, -1],
    [22, 10, 4]
  ]) {
    rect(ctx, seat === -1 ? t.note : t.id[seat], x + dx, dy, 6, 2)
  }
}

/** Paints the back layer as scene.ts's `drawBack` does, in a surface theme. */
export function drawSurfaceBack(
  back: CanvasRenderingContext2D,
  botCount: number,
  width: number,
  height: number,
  lit: readonly number[],
  t: SurfaceTheme,
  portraits: readonly boolean[],
  photo = false
): void {
  // Over a photo the wall and floor are see-through, so the last paint is cleared first.
  back.clearRect(0, 0, width, height)
  rect(back, photo ? t.wall + SEE_THROUGH : t.wall, 0, 0, width, WALL)
  windowAt(back, t, 6)
  if (width >= 150) {
    windowAt(back, t, 38)
  }
  shelfAt(back, t, width - 30)
  if (width >= 116) {
    boardAt(back, t, Math.round(((width >= 150 ? 66 : 34) + width - 30) / 2) - 15)
  }
  rect(back, t.wallLine, 0, WALL - 3, width, 1)
  rect(back, t.base, 0, WALL - 2, width, 2)
  rect(back, photo ? t.floor[0] + SEE_THROUGH : t.floor[0], 0, WALL, width, height - WALL)
  for (let y = WALL + 6; y < height; y += 13) {
    for (let x = 6; x < width; x += 13) {
      rect(back, photo ? t.floor[1] + DOT_THROUGH : t.floor[1], x, y, 1, 1)
    }
  }
  for (const index of lit) {
    rect(back, t.flashRow, 0, cellOrigin(index).y, width, ROW)
  }
  // The chair backs are on this layer too: a profile image goes between this layer and the front.
  // Behind an image the chair is only a neutral line around the floor's color, so the image keeps
  // its own colors and no seat color frames it; the seat color stays in the name tag's dot. Over a
  // photo there is no chair behind an image: the image lies on the photo. For a pixel person the
  // chair is in the seat's color, and the front layer paints it again.
  for (let i = 0; i < botCount; i++) {
    const y = cellOrigin(i).y + 5
    if (portraits[i]) {
      if (!photo) {
        plate(back, t.seatLine, t.floor[0], 15, y, 18, 21, 3)
      }
    } else {
      round(back, t.id[i % t.id.length], 15, y, 18, 21, 3)
    }
  }
}

type State = 'error' | 'needs' | Bot['activity']

/** The bot's one state, by the panel's rules: unreadable, needs its owner, or its activity. */
function stateOf(bot: Bot): State {
  return bot.error ? 'error' : bot.needsYou ? 'needs' : bot.activity
}

/** Eyes and mouth on a head at (x, y): shut while idle, smiling when done, blinking now and then otherwise. */
function face(ctx: CanvasRenderingContext2D, p: Palette, x: number, y: number, state: State, tick: number): void {
  if (state === 'idle') {
    rect(ctx, p.E, x + 2, y + 6, 3, 1)
    rect(ctx, p.E, x + 7, y + 6, 3, 1)
    return
  }
  if (state === 'done') {
    for (const ex of [2, 7]) {
      rect(ctx, p.E, x + ex, y + 6, 1, 1)
      rect(ctx, p.E, x + ex + 1, y + 5, 1, 1)
      rect(ctx, p.E, x + ex + 2, y + 6, 1, 1)
    }
    rect(ctx, p.M, x + 4, y + 8, 4, 1)
    return
  }
  const blink = tick % 26 === 25
  rect(ctx, p.E, x + 3, y + (blink ? 6 : 5), 1, blink ? 1 : 2)
  rect(ctx, p.E, x + 8, y + (blink ? 6 : 5), 1, blink ? 1 : 2)
  rect(ctx, p.M, x + 5, y + 8, 2, state === 'needs' ? 2 : 1)
}

function drawBot(
  ctx: CanvasRenderingContext2D,
  bot: Bot,
  index: number,
  width: number,
  tick: number,
  flashing: boolean,
  t: SurfaceTheme,
  portrait: boolean,
  photo: boolean
): void {
  const { x, y } = cellOrigin(index)
  const state = stateOf(bot)
  const seat = index % t.id.length
  const p: Palette = { ...t.ink, ...t.people[seat], I: t.id[seat], i: t.idDeep[seat], ...(photo ? t.photo.ink : {}) }
  const hot = flashing && blinkOn(tick)

  // The seat plate: red while the bot needs its owner, only its line while it idles or cannot be read.
  if (state === 'needs') {
    plate(ctx, hot ? t.needsLineHot : t.needsLine, hot ? t.needsSeatHot : t.needsSeat, x + 1, y + 29, 46, 11, 3)
  } else if (state === 'idle' || state === 'error') {
    ring(ctx, t.seatLineOff, x + 1, y + 29, 46, 11)
  } else {
    plate(ctx, t.seatLine, t.seat, x + 1, y + 29, 46, 11, 3)
  }

  const asleep = state === 'idle'
  if (portrait) {
    // The panel puts the profile image in front of the chair back, between the back layer and
    // this one; this layer only paints over it: a veil of the floor while the bot idles, and the
    // corners cut round in the floor's color, as inside the chair. The image itself is never painted.
    // Over a photo the panel's CSS cuts the corners instead and an idle image is not veiled, so no
    // floor color shows round or over it.
    if (asleep && !photo) {
      rect(ctx, t.veil, x + 16, y + SURFACE_PORTRAIT_Y, PORTRAIT, PORTRAIT)
    }
    for (const [dx, dy] of photo ? [] : [
      [0, 0],
      [1, 0],
      [0, 1]
    ]) {
      for (const cx of [dx, PORTRAIT - 1 - dx]) {
        for (const cy of [dy, PORTRAIT - 1 - dy]) {
          rect(ctx, t.floor[0], x + 16 + cx, y + SURFACE_PORTRAIT_Y + cy, 1, 1)
        }
      }
    }
  } else {
    // The chair back in the seat's color; a bot that cannot be read has an empty chair.
    round(ctx, state === 'error' ? t.seatLine : p.I, x + 15, y + 5, 18, 21, 3)
    if (state !== 'error') {
      rect(ctx, p.i, x + 16, y + 6, 16, 1)
      drawSprite(ctx, BODY, x + 16, y + 18, p)
      // A dozing head hangs low and nods slowly.
      const headY = y + 8 + (asleep ? 4 + (Math.floor(tick / 6) % 2) : 0)
      drawSprite(ctx, HEADS[seat % HEADS.length], x + 18, headY, p)
      if (seat === 2) {
        drawSprite(ctx, BUN, x + 21, headY - 2, p)
      }
      face(ctx, p, x + 18, headY, state, tick)
    }
  }

  // A thin desk top on thin legs; the sitting person's legs show between them.
  rect(ctx, p.D, x + 5, y + 25, 38, 2)
  rect(ctx, p.d, x + 5, y + 27, 38, 1)
  rect(ctx, p.f, x + 7, y + 28, 2, 10)
  rect(ctx, p.f, x + 39, y + 28, 2, 10)
  if (!portrait && state !== 'error') {
    rect(ctx, p.P, x + 19, y + 28, 4, 7)
    rect(ctx, p.P, x + 25, y + 28, 4, 7)
    rect(ctx, p.p, x + 18, y + 35, 5, 2)
    rect(ctx, p.p, x + 25, y + 35, 5, 2)
  }

  // The lid's light: off while idle or unreadable, blinking while typing.
  const lightOn = state !== 'idle' && state !== 'error' && !(state === 'working' && tick % 4 >= 2)
  const lid = { ...p, l: lightOn ? p.l : t.lightOff }
  if (portrait) {
    drawSprite(ctx, LAPTOP_LOW, x + 19, y + 22, lid)
  } else {
    drawSprite(ctx, LAPTOP, x + 19, y + 18, lid)
  }
  const item = ITEMS[seat % ITEMS.length]
  drawSprite(ctx, item.rows, x + item.at[0], y + item.at[1], { ...p, Y: asleep || state === 'error' ? '' : p.Y })
  drawSprite(ctx, MUG, x + 35, y + 22, p)
  if (state !== 'error') {
    // Hands, skin for a pixel person and white gloves for a profile image; they take turns lifting while typing.
    const hand = portrait ? t.glove : p.S
    const lifted = state === 'working' ? tick % 2 : -1
    rect(ctx, hand, x + 16, y + 23 - (lifted === 0 ? 1 : 0), 2, 2)
    rect(ctx, hand, x + 30, y + 23 - (lifted === 1 ? 1 : 0), 2, 2)
    if (state === 'working') {
      rect(ctx, p.spark, lifted === 0 ? x + 14 : x + 33, y + 20, 1, 1)
    }
  }

  if (state === 'needs') {
    // Just started needing its owner: the badge shakes side to side and hops every step.
    const dx = flashing ? [0, 1, 0, -1][tick % 4] : 0
    drawSprite(ctx, BUBBLE_ALERT, x + 33 + dx, y + (flashing ? tick % 2 : Math.floor(tick / 3) % 2), p)
  } else if (state === 'done') {
    drawSprite(ctx, BUBBLE_DONE, x + 33, y, p)
  } else if (asleep) {
    // Zzz drifts up one letter at a time; over a photo, each letter with a one-pixel shadow.
    const letter = (sprite: Sprite, lx: number, ly: number) => {
      if (photo) {
        shadow(ctx, sprite, lx, ly, t.photo.zzz)
      }
      drawSprite(ctx, sprite, lx, ly, p)
    }
    const letters = Math.floor(tick / 4) % 4
    if (letters >= 1) {
      letter(Z_SMALL, x + 33, y + 14)
    }
    if (letters >= 2) {
      letter(Z_SMALL, x + 37, y + 9)
    }
    if (letters >= 3) {
      letter(Z_BIG, x + 41, y + 3)
    }
  }

  // Workers stand in a line on the floor right of the desk, as in scene.ts: one stopped at a
  // prompt first, under a red mark.
  workerList(bot)
    .slice(0, shownWorkers(bot, width))
    .forEach((worker, k) => {
      const left = WORK_X + k * WORKER_STEP
      if (worker.waiting) {
        drawSprite(ctx, WORKER[0], left, y + WORKER_Y, p)
        drawSprite(ctx, WORKER_ALERT, left + 1, y + WORKER_Y - WORKER_ALERT_RISE + 2 - (Math.floor(tick / 3) % 2), p)
      } else {
        drawSprite(ctx, WORKER[(Math.floor(tick / 2) + k) % 2], left, y + WORKER_Y, p)
      }
    })
}

/** Paints the front layer as scene.ts's `drawFront` does, in a surface theme. */
export function drawSurfaceFront(
  front: CanvasRenderingContext2D,
  bots: readonly Bot[],
  width: number,
  tick: number,
  flashing: ReadonlySet<string>,
  t: SurfaceTheme,
  portrait: (bot: Bot) => boolean,
  photo = false
): void {
  front.clearRect(0, 0, width, roomHeight(bots.length))
  bots.forEach((bot, index) => {
    drawBot(front, bot, index, width, tick, flashing.has(bot.id), t, portrait(bot), photo)
  })
}
