// An opening panel shows the last read it stored, its age on the summary line, until its own
// first read lands; that stored read is not what the first read compares with, so nothing blinks.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { BOT, office } from './office.mjs'

const now = Date.parse('2026-12-04T10:00:00Z')
/** 오메가 as a read five minutes ago saw it: idle, needing nobody. */
const before = {
  ...BOT,
  activity: 'idle',
  needsYou: false,
  needsSince: null,
  snoozed: 0,
  lastActivityAt: null,
  lastClosed: null,
  lastSaid: '',
  items: [],
  chats: [],
  mail: [],
  runs: [],
  avatar: null,
  workspaceId: null,
  error: null
}

test('the stored read shows first, honestly dated, and the first read blinks nothing', async () => {
  // Since then 오메가 started asking its owner something.
  const panel = await openPanel(office({ itemStatus: 'needs_you' }), now, { lastRead: { version: 1, bots: [before], readAt: now - 5 * 60_000 } }, { settled: false })
  for (let i = 0; i < 20 && panel.byId.counts.textContent === ''; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.equal(panel.byId.counts.textContent, '모두 대기 중')
  assert.equal(panel.byId.updated.textContent, '마지막 갱신 5분 전')

  await panel.settle()
  assert.match(panel.text().counts, /확인 필요 1/)
  assert.equal(panel.byId.updated.textContent, '방금')
  assert.equal(await panel.flashing(), false)
  // Bots first, then the rest of the same read; the read is stored for the next opening.
  assert.deepEqual(panel.requests.slice(0, 2), ['office.bots', 'office.rest'])
  assert.equal(panel.storage.values.lastRead.bots[0].needsYou, true)
})
