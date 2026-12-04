// A stored last read in the wrong shape is dropped, and drawing never throws on it.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

const now = Date.parse('2026-12-04T10:00:00Z')

test('a stored read whose bots are broken is not shown, and nothing throws', async () => {
  const errors = []
  process.on('unhandledRejection', (error) => errors.push(error))
  const stored = { lastRead: { version: 1, bots: [{ id: 'bot-x', name: 'Broken desk' }], readAt: now - 60_000 } }
  const panel = await openPanel(oneBot(), now, stored, { settled: false })
  for (let i = 0; i < 200 && panel.byId.labels.textContent === ''; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.doesNotMatch(panel.byId.labels.textContent, /Broken desk/)
  await panel.settle()
  await panel.advance(160 * 3)
  assert.match(panel.byId.labels.textContent, /Desk A/)
  assert.deepEqual(errors, [])
})
