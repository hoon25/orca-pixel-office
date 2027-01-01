// Asking by number has limits: how many at once, how many until the closed items are read again,
// and how far up. What a limit left out says nothing, and the next rounds get to it, first what
// was never asked.
import { assert, test } from 'orca/testing'
import { groupWorks } from '../src/group.ts'
import { itemReads } from '../src/item-reads.ts'

const item = (number, above, more = {}) => ({ number, title: `Item ${number}`, status: 'planned', ask: null, wait: null, snoozedUntil: null, from: null, fromId: null, parent: null, above, traced: false, movedAt: 0, chatWorking: false, chatClosed: false, workers: [], prs: [], ...more })
const closed = (number, above) => ({ number, title: `Item ${number}`, status: 'done', above, closedAt: 1, note: '', report: null, prs: [] })
const wait = () => new Promise((resolve) => setImmediate(resolve))

/** The reads of one bot with `items`, whose items above `answer` gives; `round` reads the closed items again. */
function open(items, answer) {
  const asked = []
  let out = 0
  let most = 0
  const reads = itemReads({
    history: async () => [],
    async item(number) {
      asked.push(number)
      most = Math.max(most, ++out)
      await wait()
      out--
      return { botId: 'a', bot: 'Atlas', item: answer(number) }
    },
    showing: () => true,
    changed() {}
  })
  reads.landed([{ id: 'a', name: 'Atlas', error: null, items }])
  return {
    reads,
    most: () => most,
    async settled() {
      for (let quiet = 0; quiet < 5; quiet = out ? 0 : quiet + 1) {
        await wait()
      }
      return asked.splice(0)
    },
    round() {
      reads.start()
      return this.settled()
    },
    why: () => groupWorks(reads.works()).groups.map(({ lost }) => lost && reads.why(lost)),
    tops: () => groupWorks(reads.works()).groups.map(({ top }) => top.number)
  }
}
const range = (from, count) => Array.from({ length: count }, (_, i) => from + i)
const fail = (message) => () => {
  throw new Error(message)
}

test('four at once, forty a round, those never asked first', async () => {
  const office = open(range(1, 100).map((n) => item(n, n + 1000)), fail('not_found'))
  assert.deepEqual(await office.settled(), range(1001, 40))
  assert.equal(office.most(), 4)
  assert.equal(office.why().filter((why) => why === 'old').length, 40)
  assert.equal(office.why().filter((why) => why === null).length, 60)
  // Another read asks no more until the next round.
  office.reads.landed([{ id: 'a', name: 'Atlas', error: null, items: range(1, 100).map((n) => item(n, n + 1000)) }])
  assert.deepEqual(await office.settled(), [])
  assert.deepEqual(await office.round(), range(1041, 40))
  // The last twenty, then those asked longest ago; what was said of the rest stays.
  assert.deepEqual(await office.round(), [...range(1081, 20), ...range(1001, 20)])
  assert.deepEqual(new Set(office.why()), new Set(['old']))
  assert.deepEqual(await office.round(), range(1021, 40))
})

test('twenty up a round, from where it was, closed or open', async () => {
  const last = 1055
  for (const make of [closed, item]) {
    const office = open([item(1, 1001)], (n) => make(n, n < last ? n + 1 : null))
    assert.deepEqual(await office.settled(), range(1001, 20))
    assert.deepEqual([office.tops(), office.why()], [[1020], [null]])
    assert.deepEqual((await office.round()).slice(0, 20), range(1021, 20))
    assert.deepEqual((await office.round()).slice(0, 15), range(1041, 15))
    assert.deepEqual([office.tops(), office.why()], [[last], [null]])
  }
})

test('only an item that is not there closed long ago', async () => {
  const office = open([item(1, 1001)], fail('timed out'))
  await office.settled()
  assert.deepEqual(office.why(), ['unread'])
  assert.deepEqual(office.reads.unread(), [])
  assert.deepEqual(await office.round(), [1001])
})
