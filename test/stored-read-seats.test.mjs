// The stored read an opening panel shows first sits in the saved seat order, hidden bots left out,
// as the first read then does.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ALPHA, BETA, GAMMA, office, room } from './seats.mjs'

const now = Date.parse('2026-12-04T10:00:00Z')
/** A bot as a read saw it, idle; only the name and id matter here. */
const read = (bot) => ({
  ...bot,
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
})

test('the stored read shows in the saved seats, hidden bots left out', async () => {
  const panel = await openPanel(
    office([ALPHA, BETA, GAMMA]),
    now,
    {
      lastRead: { version: 1, bots: [ALPHA, BETA, GAMMA].map(read), readAt: now - 2 * 60_000 },
      seats: { order: [GAMMA.id, ALPHA.id, BETA.id], hidden: [BETA.id] }
    },
    { settled: false }
  )
  for (let i = 0; i < 20 && panel.byId.labels.children.length === 0; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.equal(panel.byId.updated.textContent, '마지막 갱신 2분 전')
  assert.deepEqual(room(panel), ['감마', '알파'])

  await panel.settle()
  assert.equal(panel.byId.updated.textContent, '방금')
  assert.deepEqual(room(panel), ['감마', '알파'])
})
