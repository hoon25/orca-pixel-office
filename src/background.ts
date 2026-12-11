// The background photo and the screen mode, set in the gear's '배경과 화면 모드'. The photo is one
// picked from this computer; a copy shrunk to at most 1440px on its long side is kept in the
// plugin's storage under its own key (never in the repository, never with the bots' images), and
// the small choices (mode, fit, position, blur, shade) are settings. With no photo the room is the
// pixel office as before. Only Office (New) shows the photo; the screen mode applies to every theme.

/** The storage key of the shrunk photo; the bots' images are under `avatar:`, apart from it. */
export const BACKGROUND_KEY = 'background'
const VERSION = 1

/** Orca caps one stored value at 256 KiB of JSON; the photo's record stays under it with room to spare. */
export const STORED_LIMIT = 262_144 - 1_024
/** The longest side the copy is shrunk to; smaller photos keep their size. */
export const LONG_SIDE = 1440
/** Below this the copy is too coarse to be worth keeping: the save fails instead. */
const SMALLEST_SIDE = 480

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
 * then a lower quality, then smaller by an eighth each time, down to 480px.
 */
export function encodeSteps(width: number, height: number): { side: number; quality: number }[] {
  const long = Math.max(width, height)
  const steps = [{ side: Math.min(long, LONG_SIDE), quality: 0.82 }]
  for (let side = Math.min(long, LONG_SIDE); side >= SMALLEST_SIDE; side = Math.floor(side * 0.875)) {
    steps.push({ side, quality: 0.7 })
  }
  return steps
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
    for (const { side, quality } of encodeSteps(bitmap.width, bitmap.height)) {
      const size = shrinkSize(bitmap.width, bitmap.height, side)
      canvas.width = size.width
      canvas.height = size.height
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
      ctx.clearRect(0, 0, size.width, size.height)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bitmap, 0, 0, size.width, size.height)
      const dataUrl = canvas.toDataURL('image/webp', quality)
      const stored: Stored = { version: VERSION, dataUrl, ...size, light, name: file.name.slice(0, 200) }
      if (new TextEncoder().encode(JSON.stringify(stored)).length <= STORED_LIMIT) {
        return stored
      }
    }
    throw 'size' satisfies ShrinkError
  } finally {
    bitmap.close()
  }
}
