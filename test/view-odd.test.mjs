// With a view it does not know stored, the panel opens on the room, without an error.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { asked, NOW, relayOffice, row } from './relay.mjs'

test('a view it does not know opens the room', async () => {
  const panel = await openPanel(relayOffice({ Atlas: [row(1, 'in_progress')] }), NOW, { view: 'grid' }, {})
  assert.equal(document.documentElement.dataset.view, 'bot')
  assert.match(panel.text().tasks, /Item 1/)
  assert.equal(panel.byId.note.textContent, '')
  assert.equal(asked(panel, 'office.history'), 0)
})
