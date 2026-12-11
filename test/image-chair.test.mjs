// In Office (New), a bot shown as its profile image sits in a neutral chair: no seat color fills
// the chair behind the image, so the image is not framed in it. A pixel person keeps its colored chair.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, test } from 'orca/testing'

/** Office (New)'s first seat color, in Orca's light look and its dark look. */
const SEAT = ['#5b8fd9', '#7aa8e6']

/** Whether a call drew in the seat color inside the first bot's chair back (x 15–32, rows 29–49 of the room). */
function seatColored(calls) {
  return calls.some(([color, x, y]) => SEAT.includes(color) && x >= 15 && x <= 32 && y >= 29 && y <= 49)
}

/** The calls of a frame painted from scratch: both layers, the room's back forced by switching Orca's look. */
async function frame(panel, look) {
  panel.room.calls = []
  panel.byId.desks.calls = []
  await panel.setOrcaLook(look)
  await panel.advance(160)
  return [...panel.room.calls, ...panel.byId.desks.calls]
}

test('in image mode the chair behind a profile image is not filled with the seat color; pixel people keep it', async () => {
  // The worker reads the bots' images from ~/.orca/bots, so HOME moves before it loads.
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'omega')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: 'bot-1' }))
  writeFileSync(join(folder, 'avatar.png'), 'a made-up image')
  const { openPanel } = await import('./harness.mjs')
  const { office } = await import('./office.mjs')
  const panel = await openPanel(office())

  // Pixel people (the default): the chair is in the seat color, light and dark.
  assert.equal(seatColored(await frame(panel, 'dark')), true)
  assert.equal(seatColored(await frame(panel, 'light')), true)

  // Bot images: the image sits behind the desk, and its chair has no seat color, light and dark.
  await panel.setInSettings('character', 'image')
  assert.equal(panel.byId.portraits.children.length, 1)
  assert.equal(seatColored(await frame(panel, 'dark')), false)
  assert.equal(seatColored(await frame(panel, 'light')), false)
})
