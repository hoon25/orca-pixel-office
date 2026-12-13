// A last read cut down to fit in one stored value (test/last-read.test.mjs) still draws when the
// panel opens: 10 bots with 100 open items each, stored with each bot's first items only.
import { assert, test } from 'orca/testing'
import { botsOf } from './big-office.mjs'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

const { lastReadToStore } = await import('../src/last-read.ts')
const now = Date.parse('2026-12-04T10:00:00Z')

test('a stored read with fewer items per bot is shown until the first read lands', async () => {
  const lastRead = lastReadToStore(botsOf(10, 100), now - 5 * 60_000)
  assert.ok(lastRead.bots[0].items.length < 100)
  const panel = await openPanel(oneBot(), now, { lastRead }, { settled: false })
  for (let i = 0; i < 200 && panel.byId.counts.textContent === ''; i++) {
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.equal(panel.byId.counts.textContent, '작업 중 10')
  assert.equal(panel.byId.updated.textContent, '마지막 갱신 5분 전')
  assert.match(panel.byId.labels.textContent, /봇9/)
  assert.match(panel.byId.tasks.textContent, /봇0작업 중가{40}/)
  await panel.settle()
  assert.equal(panel.byId.updated.textContent, '방금')
})
