// A bot shown as its profile image has no chair behind the image and, asleep, no square veil over
// it (the image shows as clearly as an awake one's), with a background photo or without. A sleeping
// bot's Zzz has no plate: over a photo each letter has a one-pixel shadow right of and under it
// instead, never a filled square round it; without one, neither plate nor shadow.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, test } from 'orca/testing'

const PHOTO = { version: 1, dataUrl: 'data:image/webp;base64,UklGRg==', width: 1440, height: 960, light: false, name: '테스트 사진.png' }

/** Office (New) in Orca's light look: the chair's line and fill, the Zzz's letters and their shadow over a photo. */
const CHAIR = ['#cdd1d9', '#e6e8ec']
const LETTER = '#465064'
const LETTER_LINE = '#f7f8fa'

/** Whether a call filled the profile image's square (16 by 16) over it: a veil. */
function veiled(calls) {
  return calls.some(([, , , width, height]) => width === 16 && height === 16)
}

/** Whether a call drew a chair color inside the first bot's chair back (x 15–32, rows 29–49 of the room). */
function chair(calls) {
  return calls.some(([color, x, y]) => CHAIR.includes(color) && x >= 15 && x <= 32 && y >= 29 && y <= 49)
}

/** The calls of a frame painted from scratch: both layers, the room's back forced by switching Orca's look. */
async function frame(panel) {
  await panel.setOrcaLook('dark')
  panel.room.calls = []
  panel.byId.desks.calls = []
  await panel.setOrcaLook('light')
  await panel.advance(160)
  return panel.room.calls
}

/**
 * Whether a letter with its shadow fills a whole square: the box from a letter's top left to one
 * pixel past its bottom right (3×3 letters 4×4, 4×4 letters 5×5) painted in full.
 */
function boxed(calls) {
  const key = (x, y) => `${x},${y}`
  const letter = new Set(calls.filter(([color]) => color === LETTER).map(([, x, y]) => key(x, y)))
  const painted = new Set(
    calls
      .filter(([color]) => color === LETTER || color === LETTER_LINE)
      .flatMap(([, x, y, w, h]) => Array.from({ length: w * h }, (_, i) => key(x + (i % w), y + Math.floor(i / w))))
  )
  return [...letter].some((at) => {
    const [x, y] = at.split(',').map(Number)
    return [4, 5].some((size) => {
      for (let dx = 0; dx < size; dx++) for (let dy = 0; dy < size; dy++) if (!painted.has(key(x + dx, y + dy))) return false
      return true
    })
  })
}

/** The bots' layer over one whole Zzz cycle: no letter, then one, two and three. */
async function zzzCycle(panel) {
  panel.byId.desks.calls = []
  await panel.advance(160 * 16)
  return panel.byId.desks.calls
}

test('the profile image has no chair or veil square with a photo or without, and over a photo the Zzz has only a shadow under its letters', async () => {
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'omega')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: 'bot-1' }))
  writeFileSync(join(folder, 'avatar.png'), 'a made-up image')
  const { openPanel } = await import('./harness.mjs')
  const { office } = await import('./office.mjs')
  const sleeping = { ...office(), agents: [], items: {} }
  const panel = await openPanel(sleeping, undefined, { background: PHOTO })
  await panel.setInSettings('character', 'image')
  assert.equal(panel.byId.portraits.children.length, 1)
  assert.equal(globalThis.document.documentElement.dataset.photo, 'on')

  // Over the photo: no chair behind the image, no Zzz plate, and the letters with a one-pixel shadow, no square round them.
  assert.equal(chair(await frame(panel)), false)
  const over = await zzzCycle(panel)
  assert.equal(over.some(([, , , width, height]) => width === 14 && height === 16), false)
  assert.ok(over.some(([color]) => color === LETTER_LINE))
  assert.ok(over.some(([color]) => color === LETTER))
  assert.ok(over.filter(([color]) => color === LETTER_LINE).every(([, , , width, height]) => width === 1 && height === 1))
  assert.equal(boxed(over), false)
  assert.equal(veiled(over), false)

  // The photo removed: still no chair and no veil, and the Zzz has neither plate nor shadow.
  await panel.setInStorage('background', null)
  assert.equal(globalThis.document.documentElement.dataset.photo, '')
  assert.equal(chair(await frame(panel)), false)
  const plain = await zzzCycle(panel)
  assert.equal(plain.some(([color]) => color === LETTER_LINE || color === LETTER), false)
  assert.equal(veiled(plain), false)
  assert.equal(plain.some(([, , , width, height]) => width === 14 && height === 16), false)
})
