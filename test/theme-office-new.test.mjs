// Office (New) is the default and takes the `office` key, so the old office's pickers and any value
// the panel does not know open it too; the old office stays as `classic`. It follows Orca from
// light to dark and back; the other themes keep one look.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

/** The color the room's wall was last painted (the room is painted again only when it changes). */
async function wall(panel) {
  await panel.advance(160)
  return panel.room.calls.findLast(([, x, y, , height]) => x === 0 && y === 0 && height === 24)?.[0]
}

const NEW_LIGHT = '#f3f4f6'
const NEW_DARK = '#1e2026'
const CLASSIC = '#ece5d8'

test('Office (New) opens by default and for the old office key, follows Orca light and dark, and the old office is classic', async () => {
  const panel = await openPanel(office())
  const root = globalThis.document.documentElement

  // Nothing set: Office (New), in Orca's light look, with its own CSS.
  assert.equal(await wall(panel), NEW_LIGHT)
  assert.equal(root.dataset.look, 'surface')

  // Orca turns dark and back: the room follows.
  await panel.setOrcaLook('dark')
  assert.equal(await wall(panel), NEW_DARK)
  await panel.setOrcaLook('light')
  assert.equal(await wall(panel), NEW_LIGHT)

  // The old office keeps its picture under `classic`, and its own look in either Orca look.
  await panel.setInSettings('theme', 'classic')
  assert.equal(await wall(panel), CLASSIC)
  assert.equal(root.dataset.look, '')
  await panel.setOrcaLook('dark')
  assert.equal(await wall(panel), CLASSIC)

  // `office`, saved when it was the old office, and a value the panel does not know both open Office (New).
  await panel.setInSettings('theme', 'office')
  assert.equal(await wall(panel), NEW_DARK)
  await panel.setInSettings('theme', 'classic')
  await panel.setInSettings('theme', 'no-such-theme')
  assert.equal(await wall(panel), NEW_DARK)
  assert.equal(root.dataset.look, 'surface')
})
