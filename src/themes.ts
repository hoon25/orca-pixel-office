// The room's looks, one entry per theme: wall, floor, what hangs on the wall, the sprite colors a
// theme repaints, and the colors of the panel's cards and status chips. The people and bubbles look
// the same in every theme.
// To add a theme: add an entry here and its key and label to `contributes.settings` in orca-plugin.json.
//
// Every theme follows the same rules:
// - The floor stays quiet: its two colors are within 1.08:1 relative luminance of each other, and
//   any pattern on it is 1-pixel dots or seams.
// - What hangs on the wall belongs to that place; no office prop recolored.
// - Cards and chips come from the theme, and every text in them is 4.5:1 or more against its background.
import { drawSprite, PLANT, rect, type Palette } from './sprites'

/** A status chip: its background and its text. */
export type Chip = { bg: string; fg: string }

export type Theme = {
  /** The wall, the trim line above the skirting, and the skirting. */
  wall: string
  trim: string
  skirting: string
  /** The floor's two tile colors, laid as a 16-pixel checkerboard. */
  floor: readonly [string, string]
  /** Paints the floor's pattern over the tiles, from `top` to `bottom` (sprite pixels). */
  paintFloor(ctx: CanvasRenderingContext2D, width: number, top: number, bottom: number): void
  /** Sprite colors the theme repaints: the desk (T t F f), the plant (G g P p), and K, which must stand out on the floor. */
  colors: Palette
  /** Paints what hangs on the wall (the wall is 24 sprite pixels tall) over the plain wall, given the room's width. */
  decorate(ctx: CanvasRenderingContext2D, width: number, colors: Palette): void
  /** The boxes over the room (a bot's card, its name tag) and the tooltip: background, border, text, quieter text. */
  card: { bg: string; border: string; fg: string; muted: string }
  /**
   * Status chips, in the summary line, the list under the room and the tooltip. `approval` (a
   * worker stopped at a prompt) takes the `needs` colors with a dashed ring; `done` also marks
   * work that is waiting or planned.
   */
  chips: { needs: Chip; working: Chip; done: Chip }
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

/** A 1-pixel seam along the top and left edge of every 16-pixel floor tile. */
function seams(color: string): Theme['paintFloor'] {
  return (ctx, width, top, bottom) => {
    for (let y = top; y < bottom; y += 16) {
      rect(ctx, color, 0, y, width, 1)
    }
    for (let x = 0; x < width; x += 16) {
      rect(ctx, color, x, top, 1, bottom - top)
    }
  }
}

/** Where to hang two things 7 wide: midway between the window and the plant, and the plant and the right prop. */
function gaps(width: number): number[] {
  const mid = Math.floor(width / 2)
  return [Math.floor((34 + mid - 5) / 2) - 3, Math.floor((mid + 5 + width - 42) / 2) - 3]
}

export const THEMES = {
  office: {
    wall: '#ece5d8',
    trim: '#ddd4c3',
    skirting: '#8b7b6b',
    floor: ['#a3b5c8', '#9eb0c3'],
    paintFloor: seams('#93a6ba'),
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
    },
    card: { bg: '#ffffff', border: '#c9d3de', fg: '#2b2b3a', muted: '#4b5059' },
    chips: {
      needs: { bg: '#c62828', fg: '#ffffff' },
      working: { bg: '#2f7d5a', fg: '#ffffff' },
      done: { bg: '#4b5059', fg: '#ffffff' }
    }
  },
  night: {
    wall: '#2e3550',
    trim: '#262c44',
    skirting: '#171b2c',
    floor: ['#3a445e', '#37415b'],
    paintFloor: seams('#323b53'),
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
    },
    card: { bg: '#1f2538', border: '#46506b', fg: '#e6e9f2', muted: '#aab2c6' },
    chips: {
      needs: { bg: '#ff7b72', fg: '#1a1f2e' },
      working: { bg: '#5fd3a0', fg: '#102019' },
      done: { bg: '#aab2c6', fg: '#1a1f2e' }
    }
  },
  cafe: {
    wall: '#f5f2eb',
    trim: '#dcd5c6',
    skirting: '#6f8f7e',
    floor: ['#dcd3c3', '#dcd3c3'],
    paintFloor(ctx, width, top, bottom) {
      // Terrazzo: one-pixel chips on a pale floor, laid the same way every time.
      const chips = ['#b9ad97', '#e3a083', '#8fb0a0', '#c9bda8']
      for (let y = top; y < bottom; y += 4) {
        for (let x = (y / 4) % 2 === 0 ? 1 : 3; x < width; x += 7) {
          const n = (x * 31 + y * 17) % 11
          if (n < 3) {
            rect(ctx, chips[(x + y) % chips.length], x, y + (n % 2), 1, 1)
          }
        }
      }
    },
    colors: {
      T: '#dcbf93',
      t: '#ead4ae',
      F: '#c29f72',
      f: '#a8865a',
      P: '#f5f2eb',
      p: '#cfc6b3'
    },
    decorate(ctx, width, colors) {
      // White subway tile.
      for (let y = 0; y < 19; y += 4) {
        rect(ctx, '#e6e0d4', 0, y + 3, width, 1)
        for (let x = (y / 4) % 2 === 0 ? 0 : 5; x < width; x += 10) {
          rect(ctx, '#e6e0d4', x, y, 1, 3)
        }
      }
      // A tall steel window with a tree outside.
      rect(ctx, '#33403a', 6, 2, 26, 17)
      rect(ctx, '#d4ece6', 7, 3, 24, 15)
      rect(ctx, '#9ccbb5', 9, 9, 8, 7)
      rect(ctx, '#7fb69c', 11, 7, 5, 4)
      rect(ctx, '#7fb69c', 19, 11, 9, 7)
      rect(ctx, '#33403a', 18, 3, 1, 15)
      rect(ctx, '#33403a', 7, 10, 24, 1)
      // Two planters hanging from the ceiling, leaves trailing.
      for (const x of gaps(width)) {
        rect(ctx, '#c9bda8', x + 2, 0, 1, 5)
        rect(ctx, '#f5f2eb', x, 5, 5, 3)
        rect(ctx, '#33403a', x - 1, 5, 7, 1)
        rect(ctx, '#2fa36b', x - 1, 4, 2, 1)
        rect(ctx, '#2fa36b', x + 4, 4, 2, 1)
        rect(ctx, '#22805a', x - 1, 8, 1, 4)
        rect(ctx, '#2fa36b', x + 5, 8, 1, 3)
        rect(ctx, '#2fa36b', x + 1, 8, 1, 6)
        rect(ctx, '#22805a', x + 3, 8, 1, 2)
      }
      // A letter board menu: grooved felt, words of white letters, the price in yellow.
      const x = width - 40
      rect(ctx, '#33403a', x, 2, 32, 16)
      rect(ctx, '#2a302d', x + 1, 3, 30, 14)
      for (let y = 4; y < 17; y += 2) {
        rect(ctx, '#313834', x + 1, y, 30, 1)
      }
      for (const [row, words, color] of [
        [6, [4, 3], '#f5f2eb'],
        [9, [3, 4], '#f5f2eb'],
        [13, [2, 2], '#e8b04a']
      ] as const) {
        let left = x + 4
        for (const letters of words) {
          // A letter is 2 wide, a space between letters, two between words.
          for (let i = 0; i < letters; i++, left += 3) {
            rect(ctx, color, left, row, 2, 1)
          }
          left += 2
        }
      }
      plant(ctx, width, colors)
    },
    card: { bg: '#fffdf8', border: '#d9d0bf', fg: '#2f3a35', muted: '#55605a' },
    chips: {
      needs: { bg: '#c0492f', fg: '#ffffff' },
      working: { bg: '#4f7f66', fg: '#ffffff' },
      done: { bg: '#5f6a63', fg: '#ffffff' }
    }
  },
  workshop: {
    wall: '#bfe3f2',
    trim: '#a9d4e6',
    skirting: '#5f8a3e',
    floor: ['#94b46e', '#90b06a'],
    paintFloor(ctx, width, top, bottom) {
      // Grass: one-pixel blades, a row every 5 pixels, every other row shifted half a step.
      for (let y = top + 2, row = 0; y < bottom; y += 5, row++) {
        for (let x = row % 2 === 0 ? 2 : 5; x < width; x += 7) {
          rect(ctx, '#7c9d57', x, y, 1, 1)
        }
      }
    },
    colors: {
      T: '#d9b47c',
      t: '#e6c591',
      F: '#a87f4e',
      f: '#8a6640'
    },
    decorate(ctx, width) {
      // The woods behind: a pine every 9 pixels, all the way across.
      for (let x = 1; x < width; x += 9) {
        rect(ctx, '#3f6b45', x + 3, 8, 1, 1)
        rect(ctx, '#3f6b45', x + 2, 9, 3, 2)
        rect(ctx, '#3f6b45', x + 1, 11, 5, 2)
        rect(ctx, '#3f6b45', x + 2, 13, 3, 1)
        rect(ctx, '#3f6b45', x + 1, 14, 5, 1)
        rect(ctx, '#3f6b45', x, 15, 7, 2)
        rect(ctx, '#355c3b', x + 2, 17, 3, 4)
      }
      // A tent on the left, its door open.
      for (let y = 11; y <= 20; y++) {
        const half = y - 11
        rect(ctx, '#e2733a', 17 - half, y, half * 2 + 1, 1)
        if (y >= 13) {
          rect(ctx, '#f0a35e', 19 - half, y, (half - 2) * 2 + 1, 1)
        }
      }
      rect(ctx, '#3b2a20', 16, 15, 2, 6)
      // A lantern hanging on a wooden post at the right.
      const post = width - 14
      rect(ctx, '#6b4a33', post, 3, 2, 18)
      rect(ctx, '#3b2a20', post - 1, 7, 3, 1)
      rect(ctx, '#f2c94c', post - 2, 8, 5, 4)
      // Bunting from the tent to the lantern, rising and falling a pixel.
      for (let x = 29, i = 0; x + 3 <= post - 3; x += 6, i++) {
        const y = 3 + (i % 2)
        const color = i % 2 === 0 ? '#f2c94c' : '#d9534f'
        rect(ctx, color, x, y, 3, 1)
        rect(ctx, color, x + 1, y + 1, 1, 1)
      }
    },
    card: { bg: '#fbfaf3', border: '#c9d6b8', fg: '#26331f', muted: '#4f5b45' },
    chips: {
      needs: { bg: '#c0392b', fg: '#ffffff' },
      working: { bg: '#2e6b3a', fg: '#ffffff' },
      done: { bg: '#5b6152', fg: '#ffffff' }
    }
  }
} satisfies Record<string, Theme>

type ThemeId = keyof typeof THEMES

/** The theme the `theme` setting names, or the office when it names none we know. */
export function themeFor(id: unknown): Theme {
  return typeof id === 'string' && Object.hasOwn(THEMES, id) ? THEMES[id as ThemeId] : THEMES.office
}
