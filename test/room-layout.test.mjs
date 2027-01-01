// The room's scale and box come from the panel's own size and the number of bots only, so a
// scrollbar coming or going cannot change them. At 300x760 with four bots the old panel went
// 3x, 2x, 3x on every read, and at 970x1000 4x, 3x, 4x.
import { assert, test } from 'orca/testing'
import { fitScale, roomLayout } from '../src/scene.ts'
import { openPanel } from './harness.mjs'
import { ALPHA, BETA, DELTA, GAMMA, office } from './seats.mjs'

test('the largest scale at which the whole room fits, 4 then 3 then 2', () => {
  // Four bots: a room 232 sprite pixels tall.
  assert.equal(fitScale(960, 928, 4), 4)
  assert.equal(fitScale(960, 927, 4), 3)
  assert.equal(fitScale(400, 696, 4), 3)
  assert.equal(fitScale(400, 695, 4), 2)
  // Never under 2, even when nothing fits; never over what the width allows.
  assert.equal(fitScale(400, 100, 4), 2)
  assert.equal(fitScale(280, 2000, 1), 2)
})

test('the sizes that flickered get one layout, with the list keeping its share', () => {
  // 760 - 56 for the summary and the view switch = 704; the list keeps 20% of it (141), the room 464 at 2x.
  assert.deepEqual(roomLayout(300, 760, 4), { two: false, panelWidth: 300, scale: 2, box: 464, floor: 232 })
  // From 680px wide the room stands left in 55% of the panel and takes the whole height.
  assert.deepEqual(roomLayout(970, 1000, 4), { two: true, panelWidth: 534, scale: 3, box: 944, floor: 314 })
  // Tall enough, a narrow panel keeps 3x; the list keeps 120px at least and 240px at most.
  assert.equal(roomLayout(400, 1000, 4).scale, 3)
  assert.equal(roomLayout(400, 600, 1).scale, 3)
  assert.equal(roomLayout(1200, 1000, 4).panelWidth, 560)
  // Too many bots even at 2x: the box stops at its share and the room moves inside it.
  assert.deepEqual(roomLayout(400, 760, 6), { two: false, panelWidth: 400, scale: 2, box: 563, floor: 336 })
})

test('the panel sizes the room from its frame, the same on every read', async () => {
  const panel = await openPanel(office([ALPHA, BETA, GAMMA, DELTA]))
  window.innerWidth = 300
  window.innerHeight = 760
  const { roomwrap, desks } = panel.byId
  const sizes = new Set()
  for (let i = 0; i < 4; i++) {
    await panel.dispatch('resize', {})
    await panel.advance(15_000)
    sizes.add(`${desks.style.width} ${desks.width} ${roomwrap.style.height}`)
  }
  assert.deepEqual([...sizes], ['300px 150 464px'])
})
