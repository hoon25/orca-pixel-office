// The 'By item' view's rules without a screen: grouping, urgency, rounds, and the way a group's
// work went from bot to bot.
import { assert, test } from 'orca/testing'
import { groupWorks, legSizes, legsOf, placeLegs, rankOf } from '../src/group.ts'

function work(number, above = null, more = {}) {
  return { botId: 'a', bot: 'Atlas', number, title: `Item ${number}`, status: 'planned', above, from: null, traced: false, movedAt: 0, snoozed: false, ask: '', wait: null, workers: [], prs: [], item: null, ...more }
}
const numbers = (works) => works.map((one) => one.number)
const shape = (works) => {
  const { groups, unlinked, singles } = groupWorks(works)
  return { groups: groups.map((group) => [group.top.number, numbers(group.works), group.lost]), unlinked: numbers(unlinked), singles: numbers(singles) }
}
const stuck = [{ title: 'w', waiting: true, session: null, since: null }]

test('how urgent an item is', () => {
  const ranks = [
    [{ status: 'done' }, 4],
    [{ status: 'canceled' }, 4],
    [{ status: 'needs_you' }, 0],
    [{ status: 'needs_you', snoozed: true }, 2],
    [{ status: 'needs_you', snoozed: true, workers: stuck }, 0],
    [{ status: 'in_progress' }, 1],
    [{ status: 'in_progress', workers: stuck }, 0],
    [{ status: 'waiting' }, 2],
    [{ status: 'planned' }, 3]
  ]
  for (const [more, rank] of ranks) {
    assert.equal(rankOf(work(1, null, more)), rank, JSON.stringify(more))
  }
})

test('items go under the top one however many steps up; each is in one place', () => {
  const works = [work(1), work(2, 1), work(3, 2), work(4, 3), work(5), work(6, null, { from: 'Juno' }), work(7, null, { traced: true }), work(8, 99), work(null, 4)]
  assert.deepEqual(shape(works), { groups: [[1, [1, 2, 3, 4, null], null], [8, [8], 99]], unlinked: [6, 7], singles: [5] })
  // A top one that was handed over untold is an ordinary group once something is under it.
  assert.deepEqual(shape([work(1, null, { traced: true }), work(2, 1)]), { groups: [[1, [1, 2], null]], unlinked: [], singles: [] })
})

test('a group with everything over is left out; one with anything left keeps what is over', () => {
  const works = [work(1, null, { status: 'done' }), work(2, 1, { status: 'canceled' }), work(3, null, { status: 'done' }), work(4, 3)]
  assert.deepEqual(shape(works).groups, [[3, [3, 4], null]])
})

test('a round ends at its lowest number, in one group with nothing missing above', () => {
  assert.deepEqual(shape([work(5, 2), work(2, 5)]).groups, [[2, [5, 2], null]])
  assert.deepEqual(shape([work(9, 5), work(5, 2), work(2, 5)]).groups, [[2, [9, 5, 2], null]])
  assert.deepEqual(shape([work(7, 7)]), { groups: [], unlinked: [], singles: [7] })
  assert.deepEqual(shape([work(7, 7, { from: 'Juno' })]), { groups: [], unlinked: [7], singles: [] })
  assert.deepEqual(shape([work(7, 7), work(8, 7)]).groups, [[7, [7, 8], null]])
  // The way through a round still holds every item once.
  const [group] = groupWorks([work(9, 5), work(5, 2), work(2, 5)]).groups
  assert.deepEqual(numbers(legsOf(group).works), [2, 5, 9])
})

test('groups and items: the most urgent first, then what moved last', () => {
  const works = [
    work(1, 90, { status: 'planned', movedAt: 9 }),
    work(2, 91, { status: 'waiting', movedAt: 1 }),
    work(3, 92, { status: 'waiting', movedAt: 2 }),
    work(4, 93, { status: 'in_progress' }),
    work(5, 94, { status: 'needs_you' }),
    // What is over counts for when its group moved.
    work(6, 2, { status: 'done', movedAt: 5 })
  ]
  assert.deepEqual(shape(works).groups.map(([top]) => top), [5, 4, 2, 3, 1])
  assert.deepEqual(shape([work(1, null, { movedAt: 1 }), work(2, null, { movedAt: 2 }), work(3, null, { status: 'in_progress' })]).singles, [3, 2, 1])
})

const A = { botId: 'a', bot: 'Atlas' }
const B = { botId: 'b', bot: 'Juno' }
const C = { botId: 'c', bot: 'Pico' }
/** `bot[items]` by place, `column,row`. */
function places(works) {
  const [group] = groupWorks(works).groups
  const { spots, columns, rows } = placeLegs(legsOf(group))
  return { spots: spots.map((spot) => `${spot.column},${spot.row} ${spot.me ? `me[${spot.me.number}]` : `${spot.leg.bot}[${numbers(spot.leg.works)}]`} ${spot.state}`), columns, rows }
}

test('the same bot in a row is one stop, a bot the work comes back to a new one, two bots a fork', () => {
  const works = [work(1, null, A), work(6, 3, B), work(5, 3, C), work(4, 3, A), work(3, 2, A), work(2, 1, B)]
  assert.deepEqual(places(works), {
    spots: ['0,0 Atlas[1] next', '1,0 Juno[2] next', '2,0 Atlas[3,4] next', '3,0 Pico[5] next', '3,1 Juno[6] next'],
    columns: 4,
    rows: 2
  })
  // Two bots with one name are two bots.
  assert.equal(places([work(1, null, A), work(2, 1, { ...B, bot: 'Atlas' })]).columns, 2)
  // What one stop handed the same bot twice is one stop.
  assert.deepEqual(places([work(1, null, A), work(2, 1, B), work(3, 1, B)]).spots, ['0,0 Atlas[1] next', '1,0 Juno[2,3] next'])
})

test('a way thousands of steps long is grouped and placed', () => {
  const long = Array.from({ length: 5000 }, (_, i) => work(i + 1, i || null, i % 2 ? B : A))
  const [group] = groupWorks(long).groups
  assert.equal(group.works.length, 5000)
  assert.equal(placeLegs(legsOf(group)).columns, 5000)
  const [same] = groupWorks(long.map((one) => ({ ...one, ...A }))).groups
  assert.deepEqual(numbers(legsOf(same).works), numbers(long))
})

test("the owner's turn comes right after its stop, on its row; what that stop handed on goes below", () => {
  const works = [work(1, null, { ...A, status: 'done' }), work(2, 1, { ...B, status: 'needs_you' }), work(3, 2, { ...C, status: 'in_progress' }), work(4, 2, { ...A, status: 'waiting' }), work(5, 1, { ...C, status: 'done' })]
  assert.deepEqual(places(works), {
    spots: ['0,0 Atlas[1] over', '1,0 Juno[2] needs', '2,0 me[2] needs', '2,1 Pico[3] works', '2,2 Atlas[4] waits', '1,3 Pico[5] over'],
    columns: 3,
    rows: 4
  })
  // The first of its items that needs the owner, as they were gathered.
  assert.ok(places([work(1, null, { ...A, status: 'needs_you', movedAt: 1 }), work(2, 1, { ...A, status: 'needs_you', movedAt: 9 })]).spots.includes('1,0 me[1] needs'))
})

test('the last face ends inside the strip, with or without a scrollbar taking width', () => {
  assert.deepEqual(legSizes(328, 4), { pitch: 78, button: 48 })
  for (const width of [328, 313, 300]) {
    for (let columns = 1; columns <= 6; columns++) {
      const { pitch, button } = legSizes(width, columns)
      assert.ok(10 + (columns - 1) * pitch + (button + 36) / 2 + 4 <= width, `${columns} on ${width}`)
    }
  }
  assert.deepEqual(legSizes(313, 7), { pitch: 41, button: 39 })
})
