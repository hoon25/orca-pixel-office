// The room's looks, one entry per theme: wall, floor, what hangs on the wall, the sprite colors a
// theme repaints, and the colors of the panel's cards and status chips. Every theme is Office's room
// (src/surface.ts) in its own colors and props, and comes in a pair of colors, for the screen's
// light and dark modes: Office, the evening office, the night office and the workshop.
// To add a theme: add an entry here and its key and label to `contributes.settings` in orca-plugin.json.
//
// Every theme follows the same rules:
// - The floor stays quiet: its two colors are within 1.08:1 relative luminance of each other, and
//   any pattern on it is 1-pixel dots.
// - What hangs on the wall belongs to that place: the evening and night offices are the office at
//   another hour, so they keep its window, shelf and board; the workshop grows plants over them.
// - Cards and chips come from the theme, and every text in them is 4.5:1 or more against its background.
import type { Palette } from './sprites'
import type { SurfaceTheme } from './surface'

/** A status chip: its background and its text. */
export type Chip = { bg: string; fg: string }

/** Every theme draws its room in src/surface.ts. */
export type Theme = SurfaceTheme

/**
 * Office (New): the same daytime office in Orca's light and dark looks, on low-saturation grey-blue
 * steps. Hair and skin by seat are the same in both.
 */
const PEOPLE: readonly Palette[] = [
  { H: '#2b2330', h: '#4a3d52', S: '#f0c8a0', s: '#d9a77f' },
  { H: '#8a5530', h: '#a97047', S: '#f6d9be', s: '#e0b896' },
  { H: '#1f2230', h: '#3d4358', S: '#d9a37a', s: '#bf8760' },
  { H: '#c9a25a', h: '#e0c080', S: '#f0c8a0', s: '#d9a77f' },
  { H: '#9aa0ad', h: '#bcc1cc', S: '#c58c62', s: '#a87048' }
]

const OFFICE_LIGHT: SurfaceTheme = {
  scene: 'surface',
  room: 'office',
  wall: '#f3f4f6',
  wallLine: '#d3d7de',
  base: '#c6cad3',
  skirting: '#c6cad3',
  floor: ['#e6e8ec', '#dee1e7'],
  flashRow: '#f8cfd066',
  seat: '#eeeff3',
  seatLine: '#cdd1d9',
  seatLineOff: '#d9dce2',
  needsSeat: '#fbe4e4',
  needsLine: '#e3a0a4',
  needsSeatHot: '#f8c9cb',
  needsLineHot: '#c4352f',
  frame: '#b9bfca',
  sill: '#a8aebb',
  sky: ['#b9d7f5', '#d8eafb'],
  cloud: '#ffffff',
  id: ['#5b8fd9', '#8f72cf', '#cf9440', '#3fa596', '#cf7397'],
  idDeep: ['#4474bd', '#7458b3', '#b07a2b', '#2c877a', '#b0587c'],
  people: PEOPLE,
  ink: {
    E: '#20222b',
    M: '#a8563f',
    C: '#ffffff',
    c: '#d5d9e0',
    D: '#d9c4a8',
    d: '#b89f80',
    f: '#8d93a1',
    P: '#596076',
    p: '#2a2e3a',
    L: '#6b7183',
    l: '#bcd6ff',
    m: '#4d5463',
    W: '#ffffff',
    w: '#c2c7d1',
    G: '#4f9a72',
    g: '#3a7a58',
    T: '#a8aebb',
    n: '#8d93a1',
    Y: '#f2b84b',
    a: '#5b8fd9',
    b: '#cf9440',
    R: '#d1434a',
    X: '#ffffff',
    V: '#2e9455',
    U: '#ffffff',
    B: '#a8aebb',
    Z: '#7d8492',
    spark: '#2a2e3a88'
  },
  lightOff: '#8d93a1',
  board: '#ffffff',
  note: '#d3d7de',
  glove: '#ffffff',
  card: { bg: '#ffffff', border: '#d0d4dc', fg: '#1f2330', muted: '#5a6172' },
  chips: {
    needs: { bg: '#c4352f', fg: '#ffffff' },
    working: { bg: '#e3f2e6', fg: '#1f6b3a' },
    done: { bg: '#eef0f3', fg: '#4d5463' }
  },
  vars: {
    'tag-fg': '#1f2330',
    'tag-muted': '#5a6172',
    'needs-ink': '#b3261e',
    'needs-line': '#e3a0a4',
    'working-ink': '#2e9455',
    'working-line': '#b9dcc2',
    'done-line': '#d0d4dc',
    accent: '#2f5fd0',
    'room-line': '#d3d7de',
    'list-surface': '#f7f8fa',
    'list-line': '#e1e4ea',
    'list-guide': '#b9bfca',
    'shade-1': '#00000008',
    'shade-2': '#0000001a',
    'id-0': '#5b8fd9',
    'id-1': '#8f72cf',
    'id-2': '#cf9440',
    'id-3': '#3fa596',
    'id-4': '#cf7397'
  },
  photo: {
    ink: { R: '#a52d41', X: '#ffffff', V: '#226d3d', Z: '#465064' },
    zzz: '#f7f8fa'
  }
}

const OFFICE_DARK: SurfaceTheme = {
  scene: 'surface',
  room: 'office',
  wall: '#1e2026',
  wallLine: '#343741',
  base: '#17181c',
  skirting: '#343741',
  floor: ['#262930', '#2b2e36'],
  flashRow: '#3a2a3166',
  seat: '#2b2e36',
  seatLine: '#3d414c',
  seatLineOff: '#30333c',
  needsSeat: '#3d2a31',
  needsLine: '#8a4650',
  needsSeatHot: '#5a2f38',
  needsLineHot: '#e5606a',
  frame: '#3d414c',
  sill: '#4a4f5c',
  sky: ['#3b5a86', '#5273a3'],
  cloud: '#a9bcd6',
  id: ['#7aa8e6', '#a98fe0', '#d9a55f', '#5cbcae', '#de8fae'],
  idDeep: ['#5a86c2', '#8870bf', '#b78641', '#3f9b8e', '#bd6f8d'],
  people: PEOPLE,
  ink: {
    E: '#20222b',
    M: '#a8563f',
    C: '#e9ecf1',
    c: '#c3c8d2',
    D: '#9b8670',
    d: '#6e5e4f',
    f: '#4a4f5c',
    P: '#596076',
    p: '#c9ced9',
    L: '#454a59',
    l: '#7fb0ff',
    m: '#30333d',
    W: '#f0f2f5',
    w: '#b8bdc9',
    G: '#4f9a72',
    g: '#3a7a58',
    T: '#8f95a3',
    n: '#8f95a3',
    Y: '#ffd98a',
    a: '#7aa8e6',
    b: '#d9a55f',
    R: '#e5606a',
    X: '#ffffff',
    V: '#5fc082',
    U: '#2f323b',
    B: '#596076',
    Z: '#8a90a3',
    spark: '#ffffffaa'
  },
  lightOff: '#5c6274',
  board: '#252830',
  note: '#454a57',
  glove: '#f0f2f5',
  card: { bg: '#2f323b', border: '#454a57', fg: '#e6e9f0', muted: '#a3a9b8' },
  chips: {
    needs: { bg: '#e87f87', fg: '#1b0c0f' },
    working: { bg: '#1f3329', fg: '#8fd4a4' },
    done: { bg: '#2e313a', fg: '#b4bac8' }
  },
  vars: {
    'tag-fg': '#e6e9f0',
    'tag-muted': '#a3a9b8',
    'needs-ink': '#f08a90',
    'needs-line': '#8a4650',
    'working-ink': '#5fc082',
    'working-line': '#2f5540',
    'done-line': '#454a57',
    accent: '#7fb0ff',
    'room-line': '#343741',
    'list-surface': '#212329',
    'list-line': '#30333b',
    'list-guide': '#4a4f5c',
    'shade-1': '#0000000f',
    'shade-2': '#0000001f',
    'id-0': '#7aa8e6',
    'id-1': '#a98fe0',
    'id-2': '#d9a55f',
    'id-3': '#5cbcae',
    'id-4': '#de8fae'
  },
  photo: {
    ink: { R: '#a52d41', X: '#ffffff', V: '#86d19a', Z: '#c8ced8' },
    zzz: '#212329'
  }
}

/**
 * The evening office and the night office are Office (New)'s room in other colors, the same window,
 * shelf, board and desks. `colors` are the wall, the floor's two colors, the line over the base,
 * the base, the sky's two bands, the sun or the moon, the window's frame, the sill, the desk top
 * and its edge. The cards, chips and name tags are in the screen's mode; the night office's room
 * is at night in both, so only they change there.
 */
function recolor(dark: boolean, room: 'dusk' | 'night', colors: readonly string[], cardBg: string): SurfaceTheme {
  const ui = dark ? OFFICE_DARK : OFFICE_LIGHT
  const base = room === 'night' ? OFFICE_DARK : ui
  // A dark room: light ink on the bubbles and the Zzz, and dark buildings behind the window.
  const deep = room === 'night' || dark
  const [wall, floor, dot, wallLine, line, sky, skyLow, light, frame, sill, desk, deskEdge] = colors
  const check = deep ? '#93d7ac' : '#25663d'
  return {
    ...base,
    room,
    wall,
    wallLine,
    base: line,
    skirting: line,
    floor: [floor, dot],
    seat: deep ? dot : wall,
    seatLine: frame,
    seatLineOff: wallLine,
    frame,
    sill,
    sky: [sky, skyLow],
    cloud: light,
    city: deep ? '#223047' : '#ad7e78',
    ink: { ...base.ink, D: desk, d: deskEdge, R: '#ac3044', X: '#ffffff', V: check, U: deep ? '#28323a' : '#ffffff', Z: deep ? '#e4e9ef' : '#414958' },
    card: { ...ui.card, bg: cardBg, muted: dark ? '#c1c8d2' : '#47515d' },
    chips: ui.chips,
    vars: { ...ui.vars, 'tag-muted': dark ? '#d0d5de' : '#424954', 'needs-ink': dark ? '#ffa2aa' : '#92232d' },
    photo: { ink: { ...ui.photo.ink, V: check }, zzz: ui.photo.zzz }
  }
}

/** The evening office: an apricot wall and a low sun in the light mode, a purple wall and the afterglow in the dark. */
const DUSK_LIGHT = recolor(false, 'dusk', ['#f1d4bf', '#e8d9ce', '#e3d4c9', '#bf998b', '#977b83', '#ce8e8a', '#f6ba8e', '#fff3cd', '#b39283', '#bf8760', '#bb916d', '#987052'], '#fff8f3')
const DUSK_DARK = recolor(true, 'dusk', ['#352e43', '#322d39', '#36303d', '#605167', '#29253b', '#483552', '#995b56', '#ffce8a', '#735561', '#bb8862', '#bb967f', '#765d62'], '#342e39')
/** The night office: a navy floor, a blue window with a crescent moon and lit buildings, in both modes. */
const NIGHT_COLORS = ['#233653', '#192a41', '#1e2f46', '#465d78', '#192641', '#102343', '#425275', '#f6d38e', '#485d77', '#8e98a6', '#8999af', '#596b82']
const NIGHT_LIGHT = recolor(false, 'night', NIGHT_COLORS, '#f6f9ff')
const NIGHT_DARK = recolor(true, 'night', NIGHT_COLORS, '#283547')

/**
 * The workshop: Office's room as an indoor greenhouse. A vine over the windows, ferns in a
 * terracotta planter on the shelf, a hanging planter where the room is wide enough, and three
 * pressed plants where the work board was. A sunlit cream wall in the light mode, deep green with
 * light leaves in the dark. `colors` are the wall, the floor's two colors, the line over the base,
 * the base, the window frame (and sill), the sky's two bands, the cards, the desk top, the leaves,
 * the stems and the planters' rim.
 */
function greenhouse(dark: boolean, colors: readonly string[]): SurfaceTheme {
  const ui = dark ? OFFICE_DARK : OFFICE_LIGHT
  const [wall, floor, dot, wallLine, line, frame, sky, skyLow, cardBg, desk, leaf, stem, rim] = colors
  const check = dark ? '#a1dca7' : '#2a6a47'
  return {
    ...ui,
    room: 'workshop',
    wall,
    wallLine,
    base: line,
    skirting: line,
    floor: [floor, dot],
    seat: dark ? dot : wall,
    seatLine: wallLine,
    seatLineOff: wallLine,
    frame,
    sill: frame,
    sky: [sky, skyLow],
    garden: dark ? { tip: '#b8c589', pot: '#b27856', paper: '#c6b795' } : { tip: '#719b50', pot: '#ba7150', paper: '#f4ebc9' },
    ink: { ...ui.ink, D: desk, d: line, f: frame, G: leaf, g: stem, T: rim, R: '#aa3142', X: '#ffffff', V: check, U: dark ? '#28342f' : '#ffffff', Z: dark ? '#dce5df' : '#414b48' },
    card: { ...ui.card, bg: cardBg, border: wallLine, muted: dark ? '#c0cac8' : '#47534f' },
    vars: {
      ...ui.vars,
      'tag-muted': dark ? '#d1dbd4' : '#414b47',
      'needs-ink': dark ? '#ffabb0' : '#94272e',
      'room-line': wallLine,
      'list-surface': cardBg
    },
    photo: { ink: { ...ui.photo.ink, V: check }, zzz: ui.photo.zzz }
  }
}
const WORKSHOP_LIGHT = greenhouse(false, ['#f4e6c9', '#dfe5cc', '#d9dfc6', '#b7c3a1', '#758369', '#805e47', '#a9ccad', '#e9e8b9', '#fbf7e8', '#c0a071', '#779a4c', '#33694f', '#d79665'])
const WORKSHOP_DARK = greenhouse(true, ['#283c32', '#29392f', '#2d3d33', '#445a46', '#54644c', '#886e50', '#31594c', '#588865', '#27352b', '#a08458', '#8cb870', '#508972', '#d79b6b'])

export const THEMES = {
  office: OFFICE_LIGHT,
  dusk: DUSK_LIGHT,
  night: NIGHT_LIGHT,
  workshop: WORKSHOP_LIGHT
} satisfies Record<string, Theme>

export type ThemeId = keyof typeof THEMES

/**
 * Orca's own colors, light and dark, for a panel whose screen mode is set against Orca's look now
 * (src/background.ts): the panel lays them over the ones Orca gives it.
 */
export const SCREEN: Record<'light' | 'dark', Readonly<Record<string, string>>> = {
  light: {
    background: '#ffffff',
    foreground: '#1f2328',
    'muted-foreground': '#616878',
    border: '#d5d8de',
    popover: '#ffffff',
    'popover-foreground': '#1f2328',
    accent: '#0000000f',
    ring: '#3b82f6'
  },
  dark: {
    background: '#1c1d21',
    foreground: '#e3e4e8',
    'muted-foreground': '#a4a8b2',
    border: '#3a3b42',
    popover: '#2a2b31',
    'popover-foreground': '#e3e4e8',
    accent: '#ffffff18',
    ring: '#7fb8ff'
  }
}

/** The colors a theme takes while Orca's look is dark, for the themes that follow it. */
const DARK: Record<ThemeId, Theme> = { office: OFFICE_DARK, dusk: DUSK_DARK, night: NIGHT_DARK, workshop: WORKSHOP_DARK }

/**
 * The theme key the `theme` setting opens: its own, or `office` for a value we do not know. The
 * office drawn before Office (New) (`classic`) and the cafe (`cafe`) were removed; those who picked
 * them open the office too.
 */
export function themeKey(id: unknown): ThemeId {
  return typeof id === 'string' && Object.hasOwn(THEMES, id) ? (id as ThemeId) : 'office'
}

/** The theme the `theme` setting names (see `themeKey`), in its dark colors when `dark` and it has them. */
export function themeFor(id: unknown, dark = false): Theme {
  const key = themeKey(id)
  return dark ? DARK[key] : THEMES[key]
}
