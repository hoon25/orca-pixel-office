// The panel stores each whole read for the next opening in one message to Orca, which refuses one
// over 64 KiB. A read too large is stored cut down to fit (test/last-read.test.mjs); one that
// does not fit even then removes the read stored before, so an opening panel shows no old room.
import { assert, test } from 'orca/testing'
import { cliOffice } from './big-office.mjs'
import { openPanel } from './harness.mjs'
import { statusEvent } from './office.mjs'
import { storedBot } from './one-bot.mjs'

const { STORED_LIMIT, setBytes } = await import('../src/background.ts')
const now = Date.parse('2026-12-04T10:00:00Z')

test('a large read is stored cut down to fit; one that cannot fit removes the old one', async () => {
  const old = { version: 1, bots: [storedBot('Old desk')], readAt: now - 3 * 24 * 60 * 60_000 }
  const panel = await openPanel(cliOffice(10, 100), now, { lastRead: old })
  const lastWrites = () => panel.storage.writes.filter(([, key]) => key === 'lastRead')
  assert.ok(lastWrites().length > 0)
  assert.ok(lastWrites().every(([kind, key, value]) => kind === 'set' && setBytes(key, value) <= STORED_LIMIT))
  const stored = panel.storage.values.lastRead
  assert.equal(stored.bots.length, 10)
  assert.ok(stored.bots.every((bot) => bot.items.length > 0 && bot.items.length < 100))

  // Three bots whose names alone are past the limit.
  panel.update(() => cliOffice(3, 0, (b) => '이'.repeat(10_000) + b))
  await panel.emit('agent.status.changed', statusEvent)
  await panel.settle()
  assert.deepEqual(lastWrites().at(-1), ['delete', 'lastRead'])
  assert.equal('lastRead' in panel.storage.values, false)
})
