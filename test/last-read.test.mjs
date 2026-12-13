// The last read the panel stores is cut down until Orca's panel bridge takes its message: working
// chats, mail and Runs go first, then the items' questions, then all but each bot's first items,
// then the bots' last words. Each bot keeps every field, so it reads back as a bot.
import { assert, test } from 'orca/testing'
import { botsOf } from './big-office.mjs'

const { STORED_LIMIT, setBytes } = await import('../src/background.ts')
const { LAST_READ_KEY, lastReadToStore } = await import('../src/last-read.ts')

const readAt = Date.parse('2026-12-04T10:00:00Z')
const size = (record) => setBytes(LAST_READ_KEY, record)

/** Every field a stored bot is drawn from is still there, of the right kind. */
function assertBots(record, count) {
  assert.equal(record.version, 1)
  assert.equal(record.readAt, readAt)
  assert.equal(record.bots.length, count)
  for (const bot of record.bots) {
    assert.ok([bot.items, bot.chats, bot.mail, bot.runs].every(Array.isArray))
    assert.equal(typeof bot.lastSaid, 'string')
    for (const item of bot.items) {
      assert.ok(Array.isArray(item.workers) && Array.isArray(item.prs))
      assert.equal(typeof item.title, 'string')
    }
  }
}

test('a read that fits is stored whole', () => {
  const bots = botsOf(3, 5)
  const record = lastReadToStore(bots, readAt)
  assert.deepEqual(record, { version: 1, bots, readAt })
  assert.ok(size(record) <= STORED_LIMIT)
})

test('10 bots with 100 open items each: the first items of each bot are kept', () => {
  const bots = botsOf(10, 100)
  assert.ok(size({ version: 1, bots, readAt }) > 65_536)
  const record = lastReadToStore(bots, readAt)
  assert.ok(size(record) <= STORED_LIMIT)
  assertBots(record, 10)
  const kept = record.bots[0].items.length
  assert.ok(kept > 0 && kept < 100)
  assert.ok(record.bots.every((bot) => bot.items.length === kept && bot.chats.length === 0 && bot.mail.length === 0 && bot.runs.length === 0))
  assert.deepEqual(record.bots[3].items.map((item) => item.number), bots[3].items.slice(0, kept).map((item) => item.number))
  // The read itself is left as it was.
  assert.equal(bots[0].items.length, 100)
  assert.equal(bots[0].chats.length, 2)
})

test('50 items asking full questions: the questions go, the items stay', () => {
  const bots = botsOf(1, 50, 'needs_you')
  assert.ok(size({ version: 1, bots, readAt }) > 65_536)
  const record = lastReadToStore(bots, readAt)
  assert.ok(size(record) <= STORED_LIMIT)
  assertBots(record, 1)
  assert.equal(record.bots[0].items.length, 50)
  assert.ok(record.bots[0].items.every((item) => item.ask === null && item.status === 'needs_you'))
  assert.equal(record.bots[0].needsYou, true)
})

test('200 bots with no items: only the bots and their status are kept', () => {
  const bots = botsOf(200, 0)
  assert.ok(size({ version: 1, bots, readAt }) > 65_536)
  const record = lastReadToStore(bots, readAt)
  assert.ok(size(record) <= STORED_LIMIT)
  assertBots(record, 200)
  assert.ok(record.bots.every((bot) => bot.lastSaid === '' && bot.lastClosed === null && bot.activity === 'working'))
})

test('a read that does not fit even cut down is not stored', () => {
  const bots = botsOf(3, 0).map((bot) => ({ ...bot, name: '이'.repeat(10_000) }))
  assert.equal(lastReadToStore(bots, readAt), null)
})
