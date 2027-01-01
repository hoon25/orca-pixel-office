// Groups fold and open: up to four all start open, with more only those that need their owner; what
// is over folds past two. What the person picked stays through reads, with the keyboard where it was.
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { byBot, byItem, cards, foldAll, lines, NOW, relayOffice, row } from './relay.mjs'

const group = (top, status = 'planned') => [row(top, 'planned', { ago: top }), row(top + 1, status, { above: top, ago: top })]
const open = (panel) => cards(panel).map((card) => card.querySelector('.fold').getAttribute('aria-expanded') === 'true')
const fold = (panel, i) => cards(panel)[i].querySelector('.fold')

test('folds by rule, by hand, and all at once', async () => {
  const four = [10, 20, 30, 40].flatMap((top) => group(top))
  const panel = await openPanel(relayOffice({ Atlas: [...four, row(12, 'done', { above: 10 }), row(13, 'done', { above: 10 })] }), NOW, { view: 'item' })
  assert.deepEqual(open(panel), [true, true, true, true])
  // Two over show; a third folds them.
  assert.equal(lines(cards(panel)[0]).length, 4)
  assert.equal(find(panel.byId.byitem, 'over-fold').length, 0)
  panel.update((state) => {
    state.items.Atlas.push(row(14, 'canceled', { above: 10 }))
  })
  await panel.advance(135_000)
  const over = () => find(panel.byId.byitem, 'over-fold')[0]
  assert.equal(over().textContent, '▸ 끝난 일 3')
  assert.equal(lines(cards(panel)[0]).length, 2)
  await panel.click(over())
  assert.equal(over().textContent, '▾ 끝난 일 3')
  assert.equal(over().getAttribute('aria-expanded'), 'true')
  assert.equal(lines(cards(panel)[0]).length, 5)
  // The keyboard stays on the button, which the redraw made anew.
  assert.equal(document.activeElement, over())

  // By hand: the second stays folded, whatever the rule says later.
  await panel.click(fold(panel, 1))
  assert.deepEqual(open(panel), [true, false, true, true])
  assert.ok(find(cards(panel)[1], 'strip').length === 1 && find(cards(panel)[1], 'now').length === 1)
  assert.equal(lines(cards(panel)[1]).length, 0)
  const [leg] = find(cards(panel)[2], 'leg')
  leg.focus()
  await panel.advance(15_000)
  assert.deepEqual(open(panel), [true, false, true, true])
  assert.notEqual(document.activeElement, leg)
  assert.equal(document.activeElement, find(cards(panel)[2], 'leg')[0])

  // A fifth, needing its owner: only that one is open now, besides what was picked.
  panel.update((state) => {
    state.items.Atlas.push(...group(50, 'needs_you'))
  })
  await panel.advance(15_000)
  assert.deepEqual(open(panel), [true, false, false, false, false])
  await panel.click(fold(panel, 2))
  assert.deepEqual(open(panel), [true, false, true, false, false])

  assert.equal(foldAll(panel).textContent, '모두 접기')
  await panel.click(foldAll(panel))
  assert.deepEqual(open(panel), Array(5).fill(false))
  assert.equal(foldAll(panel).textContent, '모두 펼치기')
  await panel.click(foldAll(panel))
  assert.deepEqual(open(panel), Array(5).fill(true))

  // Every item shows once.
  const all = cards(panel).flatMap((card) => find(card, 'task').map((line) => line.querySelector('.title').title)).sort()
  assert.deepEqual(all, [10, 11, 12, 13, 14, 20, 21, 30, 31, 40, 41, 50, 51].map((number) => `Item ${number}`))

  // Away to the room and back: as it was.
  await panel.click(fold(panel, 0))
  await panel.click(byBot(panel))
  await panel.click(byItem(panel))
  assert.deepEqual(open(panel), [false, true, true, true, true])
})
