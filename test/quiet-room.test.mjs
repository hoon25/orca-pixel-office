// The room at the back is painted again only when it changes: its size, its theme, a row's floor
// blinking. The bots in front move every step.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

test('calm steps paint the bots but not the room', async () => {
  const panel = await openPanel(office())
  panel.room.calls = []
  panel.byId.desks.calls = []
  await panel.advance(160 * 6)
  assert.equal(panel.room.calls.length, 0)
  assert.ok(panel.byId.desks.calls.length > 0)

  // A resize clears the canvas, so the room is painted again.
  document.body.clientWidth = 1000
  await panel.dispatch('resize', {})
  assert.ok(panel.room.calls.length > 0)
})
