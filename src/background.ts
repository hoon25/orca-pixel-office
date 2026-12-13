// The background photo and the screen mode, set in the gear's '배경과 화면 모드'. The photo is one
// picked from this computer; a copy shrunk to at most 1440px on its long side is kept in the
// plugin's storage under its own key (never in the repository, never with the bots' images), and
// the small choices (mode, fit, position, blur, shade) are settings. With no photo the room is the
// pixel office as before. Every theme shows the photo and takes the screen mode.

/** The storage key of the shrunk photo; the bots' images are under `avatar:`, apart from it. */
export const BACKGROUND_KEY = 'background'
const VERSION = 1

/**
 * The most one stored value may take. A panel's `orca.storage.set` reaches Orca as one message, and
 * Orca's panel bridge refuses a message over 65,536 by its own count (`bridgeBytes`), long before
 * the store's own 256 KiB for one value: Orca 1.4.308, app.asar
 * `out/renderer/assets/use-plugin-frame-entry-*.js`, `Re=65536`, refused with "Message exceeds the
 * size limit." (The guest preload before it, `out/main/plugin-frame-guest-preload.js`, has its own
 * check at 66,560, worded "message too large"; either refuses the same messages.) The photo's
 * record is held to this in bytes of its JSON, and the last read's whole message (`setBytes`) to
 * it as well: 1 KiB under the bridge's line, for the message around a record and a later Orca
 * counting a little differently.
 */
export const STORED_LIMIT = 65_536 - 1_024

/**
 * The size Orca's panel bridge gives a message before it lets it through: Orca 1.4.308, the
 * function `Hn` in the file named at `STORED_LIMIT`. Strings count their UTF-8 bytes, numbers 8,
 * booleans, null and undefined 1, an array 8 and 4 more for each element, each object key 4 plus
 * its bytes.
 */
export function bridgeBytes(value: unknown): number {
  if (value === null || value === undefined || typeof value === 'boolean') {
    return 1
  }
  if (typeof value === 'number') {
    return 8
  }
  if (typeof value === 'string') {
    return new TextEncoder().encode(value).length
  }
  if (Array.isArray(value)) {
    return value.reduce((sum: number, one) => sum + 4 + bridgeBytes(one), 8)
  }
  return Object.entries(value as object).reduce((sum, [key, one]) => sum + 4 + bridgeBytes(key) + bridgeBytes(one), 0)
}

/** The size, by `bridgeBytes`, of the message a panel's `orca.storage.set(key, value)` sends to Orca. */
export function setBytes(key: string, value: unknown): number {
  return bridgeBytes({ orca: 1, kind: 'req', id: 0, method: 'storage.set', params: { key, value } })
}

/** The longest side the copy is shrunk to; smaller photos keep their size. */
export const LONG_SIDE = 1440
/** The copy is shrunk at quality 0.7 down to this side; a photo that still does not fit goes coarser. */
const SMALLEST_SIDE = 480
/** The qualities tried at the smallest side, then the side halved at the last one down to this. */
const LAST_QUALITIES = [0.5, 0.3, 0.1, 0]
const TINIEST_SIDE = 16

export const SCREEN_MODES = ['orca', 'light', 'dark'] as const
export const FITS = ['cover', 'contain'] as const
export const POSITIONS = ['center', 'top-left', 'bottom-right'] as const
export type ScreenMode = (typeof SCREEN_MODES)[number]
export type Fit = (typeof FITS)[number]
export type Position = (typeof POSITIONS)[number]

/** The settings, by the keys orca-plugin.json declares, with their defaults. */
export type Look = { screen: ScreenMode; fit: Fit; position: Position; blur: number; shade: number }
export const LOOK_KEYS = {
  screen: 'screen',
  fit: 'backgroundFit',
  position: 'backgroundPosition',
  blur: 'backgroundBlur',
  shade: 'backgroundShade'
} as const
export const DEFAULT_LOOK: Look = { screen: 'orca', fit: 'cover', position: 'center', blur: 2, shade: 18 }
export const BLUR_MAX = 12
export const SHADE_MAX = 80

function oneOf<T extends string>(choices: readonly T[], value: unknown, fallback: T): T {
  return choices.includes(value as T) ? (value as T) : fallback
}

function whole(value: unknown, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.round(value))) : fallback
}

/** The settings as read (any of them unset, or set to something we do not know), made whole. */
export function readLook(values: Record<string, unknown>): Look {
  return {
    screen: oneOf(SCREEN_MODES, values[LOOK_KEYS.screen], DEFAULT_LOOK.screen),
    fit: oneOf(FITS, values[LOOK_KEYS.fit], DEFAULT_LOOK.fit),
    position: oneOf(POSITIONS, values[LOOK_KEYS.position], DEFAULT_LOOK.position),
    blur: whole(values[LOOK_KEYS.blur], BLUR_MAX, DEFAULT_LOOK.blur),
    shade: whole(values[LOOK_KEYS.shade], SHADE_MAX, DEFAULT_LOOK.shade)
  }
}

/** Whether the panel is dark: Orca's look while the mode follows Orca, otherwise the mode. */
export function screenDark(mode: ScreenMode, orcaDark: boolean): boolean {
  return mode === 'orca' ? orcaDark : mode === 'dark'
}

/** The CSS `background-position` of a position setting. */
export function cssPosition(position: Position): string {
  return position.replace('-', ' ')
}

/** The veil laid over the photo: the panel's paper, light or dark, at `shade` percent. */
export function wash(shade: number, dark: boolean): string {
  return `${dark ? 'rgba(20, 22, 30, ' : 'rgba(248, 246, 238, '}${shade / 100})`
}

/** The photo's kept copy, as stored. `light` is its overall brightness, null for a see-through one. */
export type Stored = { version: number; dataUrl: string; width: number; height: number; light: boolean | null; name: string }

/** A stored record we can show, or null (absent, from another version, or broken). */
export function readStored(value: unknown): Stored | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  const v = value as Record<string, unknown>
  if (
    v.version !== VERSION ||
    typeof v.dataUrl !== 'string' ||
    !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v.dataUrl) ||
    typeof v.width !== 'number' ||
    typeof v.height !== 'number'
  ) {
    return null
  }
  return {
    version: VERSION,
    dataUrl: v.dataUrl,
    width: v.width,
    height: v.height,
    light: typeof v.light === 'boolean' ? v.light : null,
    name: typeof v.name === 'string' ? v.name : ''
  }
}

/** The size a `width`×`height` photo is drawn at so its long side is at most `side`, never larger than it is. */
export function shrinkSize(width: number, height: number, side = LONG_SIDE): { width: number; height: number } {
  const ratio = Math.min(1, side / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) }
}

/**
 * The long sides and qualities tried in turn, until one copy fits in a stored value: 1440px first,
 * then a lower quality, then smaller by an eighth each time, down to 480px. A photo that still does
 * not fit (or one under 480px to begin with) goes down in quality at that side, and then halves at
 * the lowest quality, so every photo is kept, however coarse.
 */
export function encodeSteps(width: number, height: number): { side: number; quality: number }[] {
  const long = Math.max(width, height)
  const steps = [{ side: Math.min(long, LONG_SIDE), quality: 0.82 }]
  for (let side = Math.min(long, LONG_SIDE); side >= SMALLEST_SIDE; side = Math.floor(side * 0.875)) {
    steps.push({ side, quality: 0.7 })
  }
  const last = steps[steps.length - 1].side
  for (const quality of LAST_QUALITIES) {
    steps.push({ side: last, quality })
  }
  for (let side = Math.floor(last / 2); side >= TINIEST_SIDE; side = Math.floor(side / 2)) {
    steps.push({ side, quality: 0 })
  }
  return steps
}

/** Whether a record fits in one stored value: its JSON, in UTF-8 bytes, at most `STORED_LIMIT`. */
export function fits(stored: Stored): boolean {
  return new TextEncoder().encode(JSON.stringify(stored)).length <= STORED_LIMIT
}

/**
 * The first copy, in the order of `encodeSteps`, that fits in one stored value; null when none
 * does. `encode` draws the photo at a size and returns it as a data URL at a quality.
 */
export function firstFit(
  width: number,
  height: number,
  encode: (size: { width: number; height: number }, quality: number) => string,
  about: { light: boolean | null; name: string }
): Stored | null {
  for (const { side, quality } of encodeSteps(width, height)) {
    const size = shrinkSize(width, height, side)
    const stored: Stored = { version: VERSION, dataUrl: encode(size, quality), ...size, light: about.light, name: about.name.slice(0, 200) }
    if (fits(stored)) {
      return stored
    }
  }
  return null
}

/** The relative luminance (WCAG) of one sRGB channel value 0–255, made linear. */
function linear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/**
 * Whether a photo is light overall, from its pixels shrunk to 32×24 (RGBA bytes): the mean relative
 * luminance, each pixel by how opaque it is, above 0.28. Null when nothing in it is opaque.
 */
export function isLight(rgba: ArrayLike<number>): boolean | null {
  let sum = 0
  let weight = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const alpha = rgba[i + 3] / 255
    sum += alpha * (0.2126 * linear(rgba[i]) + 0.7152 * linear(rgba[i + 1]) + 0.0722 * linear(rgba[i + 2]))
    weight += alpha
  }
  return weight === 0 ? null : sum / weight > 0.28
}

/** The file types the picker offers and the panel reads. */
export const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'] as const

/** Why a picked file could not be kept. */
export type ShrinkError = 'type' | 'decode' | 'size'

/**
 * Reads a picked file, turned upright by its orientation tag, and shrinks it into a WebP copy that
 * fits in one stored value. Rejects with a `ShrinkError`. Runs in the panel's browser only.
 */
export async function shrinkFile(file: File): Promise<Stored> {
  if (!(ACCEPTED as readonly string[]).includes(file.type)) {
    throw 'type' satisfies ShrinkError
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw 'decode' satisfies ShrinkError
  }
  try {
    const sample = document.createElement('canvas')
    sample.width = 32
    sample.height = 24
    const sampleCtx = sample.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    sampleCtx.drawImage(bitmap, 0, 0, 32, 24)
    const light = isLight(sampleCtx.getImageData(0, 0, 32, 24).data)
    const canvas = document.createElement('canvas')
    const stored = firstFit(
      bitmap.width,
      bitmap.height,
      (size, quality) => {
        canvas.width = size.width
        canvas.height = size.height
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
        ctx.clearRect(0, 0, size.width, size.height)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bitmap, 0, 0, size.width, size.height)
        return canvas.toDataURL('image/webp', quality)
      },
      { light, name: file.name }
    )
    if (!stored) {
      throw 'size' satisfies ShrinkError
    }
    return stored
  } finally {
    bitmap.close()
  }
}
