// A last read stored by another version of the panel is dropped: the panel waits for its own
// first read instead of drawing bots in a shape it may not know.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { oneBot, storedBot } from './one-bot.mjs'

const now = Date.parse('2026-12-04T10:00:00Z')

test('a stored read without the current version is not shown', async () => {
  // As 0.1.0 stored it: no version.
  const stored = { lastRead: { bots: [storedBot('Old desk')], readAt: now - 60_000 } }
  const panel = await openPanel(oneBot(), now, stored, { settled: false })
  for (let i = 0; i < 200 && panel.byId.labels.textContent === ''; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.doesNotMatch(panel.byId.labels.textContent, /Old desk/)
  await panel.settle()
  assert.match(panel.byId.labels.textContent, /Desk A/)
  assert.equal(panel.storage.values.lastRead.version, 1)
})
