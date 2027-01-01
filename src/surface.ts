// The room of every theme (Office, the evening office, the night office and the workshop).
// The room is one surface with one-pixel lines: a plain floor, and under every desk a seat plate a
// step lighter that tells the bot's state (red when it needs its owner, only an outline while it
// idles). A person sits facing you in front of a chair back in the bot's own color; the same color
// marks its name tag, its workers' hats and its group in the list. A profile image sits with nothing
// behind it, so no seat color frames it and the image shows as clearly asleep as awake. The rows,
// the name tag and the workers stand where scene.ts puts them.
// The colors come in a pair, for the screen's light and dark modes (see themes.ts).
import type { Bot } from './protocol'
import { blinkOn, cellOrigin, roomHeight, ROW, shownWorkers, WALL, WORK_X, WORKER_ALERT_RISE, WORKER_STEP, WORKER_Y, workerList } from './scene'
import { drawSprite, rect, type Palette, type Sprite } from './sprites'
import type { Chip } from './themes'

export type SurfaceTheme = {
  /** The panel's CSS for this room, under `data-look` on `<html>` (panel.html). */
  scene: 'surface'
  /** Which room: the window's view (clouds, a low sun, a crescent moon), the workshop's plants, and the panel's CSS under `data-room`. */
  room: 'office' | 'dusk' | 'night' | 'workshop'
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
  /** The window's frame, the sill under it and the shelf, the sky's two bands, a cloud (or the sun, or the moon). */
  frame: string
  sill: string
  sky: readonly [string, string]
  cloud: string
  /** The buildings low in the window, in the evening and night offices. */
  city?: string
  /** The workshop's plants: the ferns' light tips, the planters, the pressed plants' paper. */
  garden?: { tip: string; pot: string; paper: string }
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
  /** The hands in front of a profile image. */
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

/** How far into its row a profile image's top sits: where a pixel person's chair back starts, one pixel in. */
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

/** The stars by the moon, and the lit windows in the buildings. */
const STAR = '#cbdcec'
const LIT = '#ffe2a2'
/** The buildings' heights, left to right; the second window starts three buildings on. */
const SKYLINE = [2, 4, 3, 5, 2, 4, 3]

/**
 * A window, 26 by 13: a one-pixel frame and two bands of sky. Office's has clouds (in the dark mode
 * it is still day, the sky a tone lower); the evening office's a low sun and the night office's a
 * crescent moon and stars, each over a row of buildings with lit windows.
 */
function windowAt(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number): void {
  rect(ctx, t.frame, x, 4, 26, 13)
  if (t.city === undefined) {
    rect(ctx, t.sky[0], x + 1, 5, 24, 6)
    rect(ctx, t.sky[1], x + 1, 11, 24, 5)
    rect(ctx, t.cloud, x + 4, 8, 7, 2)
    rect(ctx, t.cloud, x + 6, 7, 3, 1)
    rect(ctx, t.cloud, x + 16, 12, 6, 1)
  } else {
    rect(ctx, t.sky[0], x + 1, 5, 24, 11)
    rect(ctx, t.sky[1], x + 1, 11, 24, 5)
    if (t.room === 'night') {
      // A crescent: a disc with the sky cut out of its upper right.
      rect(ctx, t.cloud, x + 5, 6, 3, 3)
      rect(ctx, t.sky[0], x + 6, 6, 2, 2)
      for (const [dx, y] of [
        [9, 9],
        [16, 7],
        [22, 8]
      ]) {
        rect(ctx, STAR, x + dx, y, 1, 1)
      }
    } else {
      // The sun low over the buildings, its lower edge in the lower band's color.
      rect(ctx, t.cloud, x + 16, 8, 4, 4)
      rect(ctx, t.cloud, x + 15, 9, 6, 2)
      rect(ctx, t.sky[1], x + 15, 11, 6, 1)
    }
    for (let i = 0; i < SKYLINE.length; i++) {
      const h = SKYLINE[(i + (x === 6 ? 0 : 3)) % SKYLINE.length]
      rect(ctx, t.city, x + 1 + i * 3, 16 - h, 3, h)
      if (i % 2 === 1) {
        rect(ctx, LIT, x + 2 + i * 3, 17 - h, 1, 1)
      }
    }
  }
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

/** A fern, 13 by 10: stems (s), leaves (l) and their light tips (h). */
const FERN: Sprite = ['.....h.......', '....hh..l....', '..ll.h.ll....', '...ls.s...ll.', 'll..ss..lll..', '.ll..s.ss....', '...l.ss..hh..', '....ls.hhh...', '...lls.......', '.....s.......']
/** Three pressed plants, 7 by 8 each, in their own greens. */
const PRESSED: readonly Sprite[] = [
  ['.....ll', '....lg.', '..l.s..', '..lgs..', '...s...', 'lls....', '.gs....', '..s....'],
  ['...s...', '.llsll.', '..gsg..', '...s...', '.llsll.', '..gs...', '...s...', '...s...'],
  ['...gg..', '..gglg.', '.lglgg.', '..ggsg.', '...gs..', '....s..', '....s..', '....s..']
]
const PRESSED_INK: Palette = { s: '#647250', g: '#607e4d', l: '#879451' }
/** The lines between the pressed plants. */
const PRESSED_LINE = '#b7a780'

function fern(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number, y: number): void {
  drawSprite(ctx, FERN, x, y, { s: t.ink.g, l: t.ink.G, h: t.garden?.tip ?? '' })
}

/** A vine hanging `length` pixels down from (x, y), stepping a pixel sideways (`lean`) every five, a leaf every three. */
function tendril(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number, y: number, length: number, lean: number): void {
  let dx = 0
  for (let j = 0; j < length; j++) {
    if (j % 5 === 3) {
      dx += lean
    }
    rect(ctx, t.ink.g, x + dx, y + j, 1, 1)
    if (j % 3 === 1) {
      const left = j % 2 !== 0
      rect(ctx, t.ink.G, x + dx + (left ? -2 : 1), y + j, 2, 2)
      rect(ctx, t.ink.G, x + dx + (left ? -3 : 2), y + j + 1, 2, 1)
    }
  }
}

/** Where the work board was, 30 by 12: three pressed plants on paper. */
function pressedAt(ctx: CanvasRenderingContext2D, t: SurfaceTheme, x: number, paper: string): void {
  rect(ctx, t.frame, x, 5, 30, 12)
  rect(ctx, paper, x + 1, 6, 28, 10)
  rect(ctx, PRESSED_LINE, x + 10, 6, 1, 10)
  rect(ctx, PRESSED_LINE, x + 20, 6, 1, 10)
  PRESSED.forEach((plant, i) => drawSprite(ctx, plant, x + 2 + i * 10, 7, PRESSED_INK))
}

/**
 * The workshop's plants over the wall: two ferns in a terracotta planter on the shelf, vines from
 * it, a hanging planter between the windows and the board when the room is 141 wide or more and
 * the planter ends at least two pixels left of the board (`board`, its left edge), and a vine along
 * the top of the windows.
 */
function greenery(ctx: CanvasRenderingContext2D, t: SurfaceTheme, width: number, pot: string, board: number): void {
  const shelf = width - 30
  fern(ctx, t, shelf + 3, 1)
  fern(ctx, t, shelf + 14, 2)
  rect(ctx, pot, shelf + 3, 10, 17, 4)
  rect(ctx, t.ink.T, shelf + 2, 10, 19, 1)
  tendril(ctx, t, shelf + 21, 8, 11, -1)
  tendril(ctx, t, shelf + 2, 11, 8, -1)
  const x = width >= 150 ? 72 : 42
  // The fern over the planter reaches 12 pixels right of `x`.
  if (width >= 141 && x + 12 + 2 <= board) {
    rect(ctx, t.frame, x + 4, 0, 1, 5)
    fern(ctx, t, x - 1, 1)
    rect(ctx, pot, x + 1, 8, 8, 3)
    rect(ctx, pot, x + 3, 11, 4, 1)
    tendril(ctx, t, x + 1, 9, 8, -1)
  }
  const end = width >= 150 ? 66 : 34
  for (let i = 3; i < end; i++) {
    const y = 2 + Math.floor(1.7 * Math.sin((i - 2) / 7))
    rect(ctx, t.ink.g, i, y, 1, 1)
    if (i % 6 === 2) {
      rect(ctx, t.ink.G, i, y + 1, 3, 2)
      rect(ctx, t.ink.G, i + 1, y + 3, 1, 1)
    }
  }
  tendril(ctx, t, 3, 3, 10, 1)
  tendril(ctx, t, end - 2, 3, 7, -1)
}

/** Paints the back layer of the room: the wall and what hangs on it, the floor, the blinking rows and the chair backs. */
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
  const board = width >= 116 ? Math.round(((width >= 150 ? 66 : 34) + width - 30) / 2) - 15 : width
  if (width >= 116) {
    if (t.garden) {
      pressedAt(back, t, board, t.garden.paper)
    } else {
      boardAt(back, t, board)
    }
  }
  if (t.garden) {
    greenery(back, t, width, t.garden.pot, board)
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
  // Behind an image there is no chair: the image lies on the floor (or the photo), so it keeps its
  // own colors and no seat color frames it; the seat color stays in the name tag's dot. For a pixel
  // person the chair is in the seat's color, and the front layer paints it again.
  for (let i = 0; i < botCount; i++) {
    if (!portraits[i]) {
      round(back, t.id[i % t.id.length], 15, cellOrigin(i).y + 5, 18, 21, 3)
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

/** A face on the 'By item' view's strip, and the owner's turn there: this many pixels square. */
export const TILE = 18
/** The owner's red, the same in every theme: the plate on the strip and the mark's hole. */
export const TURN = '#b3261e'

/**
 * A bot's face for the strip, on its seat's color: at its laptop while it `works`, smiling when its
 * part is `over`. With `seat` -1 (a hidden or deleted bot) only an empty plate.
 */
export function drawFace(ctx: CanvasRenderingContext2D, t: SurfaceTheme, seat: number, state: 'needs' | 'works' | 'over' | 'next' | 'waits', tick: number): void {
  ctx.clearRect(0, 0, TILE, TILE)
  if (seat === -1) {
    round(ctx, t.seatLine, 0, 0, TILE, TILE, 3)
    return
  }
  const k = seat % t.id.length
  const p: Palette = { ...t.ink, ...t.people[k] }
  round(ctx, t.id[k], 0, 0, TILE, TILE, 3)
  rect(ctx, t.idDeep[k], 1, TILE - 1, TILE - 2, 1)
  drawSprite(ctx, BODY.slice(0, 5), 1, 13, p)
  drawSprite(ctx, HEADS[k], 3, 3, p)
  if (k === 2) {
    drawSprite(ctx, BUN, 6, 1, p)
  }
  face(ctx, p, 3, 3, state === 'over' ? 'done' : state === 'needs' ? 'needs' : 'working', state === 'works' ? tick : 0)
  if (state === 'works') {
    drawSprite(ctx, LAPTOP.slice(0, 5), 4, 13, { ...p, l: tick % 4 >= 2 ? t.lightOff : p.l })
    rect(ctx, p.S, 1, 15 - (tick % 2), 2, 2)
    rect(ctx, p.S, 15, 14 + (tick % 2), 2, 2)
  }
}

/** The mark of the owner's turn, white on `TURN` (the plate under it is CSS). */
export function drawTurn(ctx: CanvasRenderingContext2D): void {
  drawSprite(ctx, BUBBLE_ALERT, 4, 4, { R: '#ffffff', X: TURN })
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
  // The panel puts a profile image between the back layer and this one, and its CSS cuts the
  // corners round; this layer paints nothing over it, so an idle bot's image shows as clearly as an
  // awake one's.
  if (!portrait) {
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

/** Paints the front layer of the room: every bot at its desk, with its bubble and its workers. */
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
