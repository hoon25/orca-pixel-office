// A last read cut down to the bots alone still draws when the panel opens: 200 bots, stored
// without their items, chats, last words or last closed item (test/last-read.test.mjs).
import { assert, test } from 'orca/testing'
import { botsOf } from './big-office.mjs'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

const { lastReadToStore } = await import('../src/last-read.ts')
const now = Date.parse('2026-12-04T10:00:00Z')

test('a stored read of the bots alone is shown until the first read lands', async () => {
  const lastRead = lastReadToStore(botsOf(200, 0), now - 5 * 60_000)
  assert.equal(lastRead.bots[0].lastSaid, '')
  const panel = await openPanel(oneBot(), now, { lastRead }, { settled: false })
  for (let i = 0; i < 200 && panel.byId.counts.textContent === ''; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.equal(panel.byId.counts.textContent, '작업 중 200')
  assert.equal(panel.byId.updated.textContent, '마지막 갱신 5분 전')
  assert.match(panel.byId.labels.textContent, /봇199/)
  await panel.settle()
  assert.equal(panel.byId.updated.textContent, '방금')
})
