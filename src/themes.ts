// The room's looks, one entry per theme: wall, floor, what hangs on the wall, and the sprite colors
// a theme repaints. The people, bubbles and labels look the same in every theme.
// To add a theme: add an entry here and its key and label to `contributes.settings` in orca-plugin.json.
import { drawSprite, PLANT, rect, type Palette } from './sprites'

export type Theme = {
  /** The wall, the trim line above the skirting, and the skirting. */
  wall: string
  trim: string
  skirting: string
  /** The floor's two tile colors, laid as a checkerboard. */
  floor: readonly [string, string]
  /** Sprite colors the theme repaints: the desk (T t F f), the plant (G g P p), and K, which must stand out on the floor. */
  colors: Palette
  /** Paints what hangs on the wall (the wall is 24 sprite pixels tall) over the plain wall, given the room's width. */
  decorate(ctx: CanvasRenderingContext2D, width: number, colors: Palette): void
}

/** The plant stands in the middle of the wall, on the skirting. */
function plant(ctx: CanvasRenderingContext2D, width: number, colors: Palette): void {
  drawSprite(ctx, PLANT, Math.floor((width - PLANT[0].length) / 2), 10, colors)
}

/** A board 34 wide at the right end: a frame, a surface, and three lines of notes. */
function board(ctx: CanvasRenderingContext2D, width: number, frame: string, surface: string, notes: readonly string[]): void {
  const x = width - 42
  rect(ctx, frame, x, 3, 34, 14)
  rect(ctx, surface, x + 1, 4, 32, 12)
  ;[12, 18, 9].forEach((length, i) => rect(ctx, notes[i], x + 4, 7 + i * 3, length, 1))
}

export const THEMES = {
  office: {
    wall: '#ece5d8',
    trim: '#ddd4c3',
    skirting: '#8b7b6b',
    floor: ['#9fb2c6', '#95a8bd'],
    colors: {},
    decorate(ctx, width, colors) {
      // A window: frame, sky, a cloud, the cross bars.
      rect(ctx, '#ffffff', 8, 3, 22, 14)
      rect(ctx, '#9fd3f5', 10, 5, 18, 10)
      rect(ctx, '#ffffff', 13, 8, 6, 2)
      rect(ctx, '#ffffff', 15, 7, 3, 1)
      rect(ctx, '#ffffff', 18, 5, 2, 10)
      rect(ctx, '#ffffff', 10, 9, 18, 1)
      board(ctx, width, '#6b7a8f', '#ffffff', ['#4f7cff', '#e5484d', '#2fa36b'])
      plant(ctx, width, colors)
    }
  },
  night: {
    wall: '#2e3550',
    trim: '#262c44',
    skirting: '#171b2c',
    floor: ['#3c4661', '#36405a'],
    colors: {
      T: '#7a5638',
      t: '#906848',
      F: '#5a3d27',
      f: '#432c1b',
      G: '#3a8f68',
      g: '#2a6b4d',
      P: '#9a5a3e',
      p: '#7a452f',
      K: '#dfe4f0'
    },
    decorate(ctx, width, colors) {
      // The window at night: a moon and a few stars.
      rect(ctx, '#6a7391', 8, 3, 22, 14)
      rect(ctx, '#121835', 10, 5, 18, 10)
      rect(ctx, '#f1e6b0', 12, 6, 3, 3)
      rect(ctx, '#121835', 13, 6, 2, 2)
      for (const [x, y] of [
        [16, 12],
        [22, 7],
        [25, 12],
        [11, 13]
      ]) {
        rect(ctx, '#ffffff', x, y, 1, 1)
      }
      rect(ctx, '#6a7391', 18, 5, 2, 10)
      rect(ctx, '#6a7391', 10, 9, 18, 1)
      // The whiteboard in the dark.
      board(ctx, width, '#4a5570', '#aab2c2', ['#4a6fd8', '#c2453f', '#2f8a5c'])
      plant(ctx, width, colors)
    }
  },
  cafe: {
    wall: '#b8664a',
    trim: '#5e3a28',
    skirting: '#4a2e20',
    floor: ['#c8ab80', '#b48a5e'],
    colors: {
      T: '#6b4a33',
      t: '#82603f',
      F: '#4f3524',
      f: '#3b271a',
      P: '#f0ece4',
      p: '#cfc8bb'
    },
    decorate(ctx, width, colors) {
      // Bricks, three pixels tall, every other row shifted half a brick.
      const mortar = '#d8b7a0'
      for (let y = 0; y < 19; y += 4) {
        rect(ctx, mortar, 0, y + 3, width, 1)
        for (let x = (y / 4) % 2 === 0 ? 0 : 4; x < width; x += 8) {
          rect(ctx, mortar, x, y, 1, 3)
        }
      }
      // A window under a striped awning.
      rect(ctx, '#5e3a28', 8, 5, 22, 13)
      rect(ctx, '#a8d8ea', 10, 7, 18, 9)
      rect(ctx, '#5e3a28', 18, 7, 2, 9)
      for (let x = 6; x < 32; x += 2) {
        const red = (x / 2) % 2 === 1
        rect(ctx, red ? '#d9534f' : '#f7efe2', x, 1, 2, 4)
        rect(ctx, red ? '#d9534f' : '#f7efe2', x, 5, 1, 1)
      }
      // The menu on a chalkboard, with a cup drawn in chalk.
      board(ctx, width, '#8b5a3c', '#2f3d35', ['#ece8dc', '#ece8dc', '#f2c94c'])
      const cup = width - 15
      rect(ctx, '#ece8dc', cup, 10, 5, 1)
      rect(ctx, '#ece8dc', cup, 11, 1, 3)
      rect(ctx, '#ece8dc', cup + 4, 11, 1, 3)
      rect(ctx, '#ece8dc', cup + 1, 14, 3, 1)
      rect(ctx, '#ece8dc', cup + 5, 11, 1, 2)
      rect(ctx, '#ece8dc', cup + 1, 8, 1, 1)
      rect(ctx, '#ece8dc', cup + 3, 7, 1, 1)
      plant(ctx, width, colors)
    }
  }
} satisfies Record<string, Theme>

type ThemeId = keyof typeof THEMES

/** The theme the `theme` setting names, or the office when it names none we know. */
export function themeFor(id: unknown): Theme {
  return typeof id === 'string' && Object.hasOwn(THEMES, id) ? THEMES[id as ThemeId] : THEMES.office
}
