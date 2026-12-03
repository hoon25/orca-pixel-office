// Every sprite is drawn here by hand: rows of palette keys, one character per pixel, '.' empty.

export type Sprite = readonly string[]
export type Palette = Readonly<Record<string, string>>

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  palette: Palette
): void {
  sprite.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = palette[row[dx]]
      if (color) {
        ctx.fillStyle = color
        ctx.fillRect(x + dx, y + dy, 1, 1)
      }
    }
  })
}

export function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

/** Colors shared by the room and everyone in it. */
export const ROOM: Palette = {
  S: '#f2c9a0', // skin
  E: '#2b2b3a', // eyes, outlines
  K: '#2b2b3a', // drawn straight on the floor: Zzz, a worker's legs; a dark floor lightens it
  M: '#b5654a', // mouth
  T: '#b9814f', // desk top
  t: '#d19a66', // desk top edge
  F: '#8b5a3c', // desk front
  f: '#6e4428', // desk shade
  L: '#d7dde5', // laptop
  l: '#7fd4ff', // laptop light
  d: '#9aa5b1', // laptop base
  W: '#ffffff', // bubble, mug
  w: '#c9ced6', // mug handle
  R: '#e5484d', // !
  G: '#2fa36b', // ✓, leaves
  g: '#22805a', // leaf shade
  P: '#c96f4a', // pot
  p: '#a65637', // pot shade
  Y: '#f5c542' // a worker's hard hat
}

/** Hair and shirt per bot, in bot order, repeating. */
export const OUTFITS: readonly Palette[] = [
  { H: '#3b2f2f', C: '#4f7cff', c: '#3a5fd0' },
  { H: '#c0683a', C: '#f2a93b', c: '#cf8a26' },
  { H: '#22223b', C: '#3fb68b', c: '#2f936f' },
  { H: '#7a4b2a', C: '#d05a8a', c: '#ad436f' },
  { H: '#8a8f98', C: '#8e6fd8', c: '#7257b8' }
]

const HEAD_TOP: Sprite = [
  '...HHHHHH...',
  '..HHHHHHHH..',
  '.HHHHHHHHHH.',
  '.HHSSSSSSHH.',
  '.HSSSSSSSSH.'
]
export const HEAD: Sprite = [
  ...HEAD_TOP,
  '.SSESSSSESS.',
  '.SSSSSSSSSS.',
  '..SSSMMSSS..',
  '...SSSSSS...'
]
export const HEAD_HAPPY: Sprite = [
  ...HEAD_TOP,
  '.SSESSSSESS.',
  '.SSMSSSSMSS.',
  '..SSSMMSSS..',
  '...SSSSSS...'
]
export const HEAD_ASLEEP: Sprite = [
  ...HEAD_TOP,
  '.SSSSSSSSSS.',
  '.SEESSSSEES.',
  '..SSSSSSSS..',
  '...SSSSSS...'
]

/** Shoulders and both arms reaching down to the desk; the hands are drawn apart so they can type. */
export const TORSO: Sprite = [
  '.....CCCCCC.....',
  '...CCCCCCCCCC...',
  '..CCCCCCCCCCCC..',
  '.CCcCCCCCCCCcCC.',
  '.CC.CCCCCCCC.CC.',
  '.CC.CCCCCCCC.CC.'
]
export const HAND: Sprite = ['SS', 'SS']

/** A laptop seen from behind its lid. */
export const LAPTOP: Sprite = ['LLLLLLLL', 'LLLllLLL', 'LLLllLLL', 'LLLLLLLL', 'dddddddd']

export const DESK: Sprite = [
  'tttttttttttttttttttttttttttttttt',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF',
  'FFffffffffffFFFFFFFFffffffffffFF',
  'FFfFFFFFFFFfFFFFFFFFfFFFFFFFFFfF',
  'FFfFFFFttFFfFFFFFFFFfFFFFttFFFfF',
  'FFfFFFFFFFFfFFFFFFFFfFFFFFFFFFfF',
  'FFffffffffffFFFFFFFFffffffffffFF',
  'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF',
  'ff............................ff',
  'ff............................ff',
  'ff............................ff'
]

const WORKER_HEAD: Sprite = ['..YYY..', '.YYYYY.', 'YYYYYYY', '.SESES.', '.SSSSS.']
const WORKER_LEGS: Sprite = ['.CCCCC.', '.K...K.', '.K...K.']
/** A worker the bot handed work to, in the bot's shirt color; its hands take turns going up. */
export const WORKER: readonly Sprite[] = [
  [...WORKER_HEAD, 'SCCCCC.', '.CCCCCS', ...WORKER_LEGS],
  [...WORKER_HEAD, '.CCCCCS', 'SCCCCC.', ...WORKER_LEGS]
]

/** ❗ over a worker stopped at a permission prompt or a question. */
export const WORKER_ALERT: Sprite = [
  '.EEEEE.',
  'EWWRWWE',
  'EWWRWWE',
  'EWWRWWE',
  'EWWWWWE',
  'EWWRWWE',
  '.EEEEE.',
  '...E...'
]

export const MUG: Sprite = ['WW.', 'WWw', 'WW.']

const BUBBLE_TOP: Sprite = ['.EEEEEEEEE.']
const BUBBLE_TAIL: Sprite = ['.EWWEEEEEE.', '.EWE.......', '.EE........']
/** ❗: the bot is waiting on its owner. */
export const BUBBLE_ALERT: Sprite = [
  ...BUBBLE_TOP,
  'EWWWRRRWWWE',
  'EWWWRRRWWWE',
  'EWWWRRRWWWE',
  'EWWWWRWWWWE',
  'EWWWWWWWWWE',
  'EWWWWRWWWWE',
  'EWWWWWWWWWE',
  ...BUBBLE_TAIL
]
/** ✓: the bot just finished. */
export const BUBBLE_DONE: Sprite = [
  ...BUBBLE_TOP,
  'EWWWWWWWWWE',
  'EWWWWWWWGWE',
  'EWWWWWWGGWE',
  'EWGWWWGGWWE',
  'EWGGWGGWWWE',
  'EWWGGGWWWWE',
  'EWWWGWWWWWE',
  ...BUBBLE_TAIL
]

export const Z_SMALL: Sprite = ['KKKK', '..K.', '.K..', 'KKKK']
export const Z_BIG: Sprite = ['KKKKK', '...K.', '..K..', '.K...', 'KKKKK']

export const PLANT: Sprite = [
  '....GG....',
  '..G.GG.G..',
  '.GG.GG.GG.',
  '.GGgGGgGG.',
  '..GGGGGG..',
  'G..GGGG..G',
  'GG.gGGg.GG',
  '.GGGGGGGG.',
  '..GgGGgG..',
  '...GGGG...',
  '..PPPPPP..',
  '..PPPPPP..',
  '...pppp...',
  '...pppp...'
]
