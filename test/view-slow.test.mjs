// The stored view is read before anything is drawn: until then neither view shows, and the room is
// never drawn first when 'By item' was picked.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ATLAS, byItem, lines, NOW, relayOffice, row } from './relay.mjs'

test('nothing is drawn before the stored view is read', async () => {
  const office = relayOffice({ Atlas: [row(1, 'planned')] })
  const lastRead = {
    version: 1,
    readAt: NOW - 60_000,
    bots: [{ ...ATLAS, activity: 'idle', needsYou: false, needsSince: null, snoozed: 0, lastActivityAt: null, lastClosed: null, lastSaid: '', items: [], chats: [], mail: [], runs: [], avatar: null, error: null }]
  }
  const panel = await openPanel(office, NOW, { view: 'item', lastRead }, { slow: ['view'] })
  const { tabs, tasks, labels, counts, byitem } = panel.byId
  const drawn = () => [tabs, tasks, labels, counts].map((box) => box.children.length)
  assert.ok(panel.requests.includes('office.bots'))
  assert.equal(document.documentElement.dataset.view, undefined)
  assert.deepEqual(drawn(), [0, 0, 0, 0])
  assert.deepEqual(lines(byitem), [])

  panel.storage.release()
  await panel.settle()
  assert.equal(document.documentElement.dataset.view, 'item')
  assert.equal(byItem(panel).getAttribute('aria-selected'), 'true')
  assert.deepEqual(lines(byitem), ['예정 | Item 1 | Atlas'])
  assert.deepEqual([tasks, labels].map((box) => box.children.length), [0, 0])
})
