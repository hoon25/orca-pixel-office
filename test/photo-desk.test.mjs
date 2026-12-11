// Over a background photo, a bot shown as its profile image has no chair behind the image and,
// asleep, no square veil over it (panel.html fades the image itself), and a sleeping bot's Zzz has
// no plate: each letter has a one-pixel line of its own instead. Without a photo all is as before.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, test } from 'orca/testing'

const PHOTO = { version: 1, dataUrl: 'data:image/webp;base64,UklGRg==', width: 1440, height: 960, light: false, name: '테스트 사진.png' }

/** Office (New) in Orca's light look: the chair's line and fill, the Zzz's letters and their line over a photo. */
const CHAIR = ['#cdd1d9', '#e6e8ec']
const LETTER = '#f7f8fa'
const LETTER_LINE = '#465064'
const VEIL = '#e6e8eca6'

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

/** The bots' layer over one whole Zzz cycle: no letter, then one, two and three. */
async function zzzCycle(panel) {
  panel.byId.desks.calls = []
  await panel.advance(160 * 16)
  return panel.byId.desks.calls
}

test('over a photo the profile image has no chair or veil square and the Zzz no plate, only a line round its letters', async () => {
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

  // Over the photo: no chair behind the image, no Zzz plate, and the letters drawn in their line.
  assert.equal(chair(await frame(panel)), false)
  const over = await zzzCycle(panel)
  assert.equal(over.some(([, , , width, height]) => width === 14 && height === 16), false)
  assert.ok(over.some(([color]) => color === LETTER_LINE))
  assert.ok(over.some(([color]) => color === LETTER))
  assert.equal(over.some(([color]) => color === VEIL), false)
  assert.ok(panel.byId.portraits.children[0].classList.contains('asleep'))

  // The photo removed: the chair is back, and the Zzz has neither plate nor line.
  await panel.setInStorage('background', null)
  assert.equal(globalThis.document.documentElement.dataset.photo, '')
  assert.equal(chair(await frame(panel)), true)
  const plain = await zzzCycle(panel)
  assert.equal(plain.some(([color]) => color === LETTER_LINE || color === LETTER), false)
  assert.ok(plain.some(([color]) => color === VEIL))
})
