// The switch under the summary line: the room shows unless 'By item' was picked before; only that
// view reads closed items on its own, when it starts to show and every two minutes, and nothing of
// it shows in the list's '지난 일'.
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { asked, ATLAS, byBot, byItem, cards, foldAll, NOW, relayOffice, row } from './relay.mjs'

test('the view is picked, kept, and reads only while it shows', async () => {
  const state = relayOffice({ Atlas: [row(1, 'in_progress'), row(9, 'done')], Juno: [row(2, 'planned', { above: 1, by: ATLAS })] })
  const panel = await openPanel(state, NOW, { seats: { order: null, hidden: [ATLAS.id] } })
  const view = () => document.documentElement.dataset.view
  assert.equal(view(), 'bot')
  assert.deepEqual([byBot(panel), byItem(panel)].map((tab) => [tab.textContent, tab.getAttribute('role'), tab.getAttribute('aria-selected')]), [['봇별', 'tab', 'true'], ['할 일별', 'tab', 'false']])
  assert.equal(panel.byId.tabs.children[0].getAttribute('role'), 'tablist')
  assert.equal(panel.byId.tabs.children[0].getAttribute('aria-label'), '보기')
  assert.equal(foldAll(panel).hidden, true)

  await panel.advance(5 * 60_000)
  assert.equal(asked(panel, 'office.history') + asked(panel, 'office.item'), 0)

  await panel.click(byItem(panel))
  assert.equal(view(), 'item')
  assert.equal(panel.storage.values.view, 'item')
  // The button pressed keeps the keyboard, both ways.
  assert.equal(document.activeElement, byItem(panel))
  assert.equal(byItem(panel).getAttribute('aria-selected'), 'true')
  assert.equal(foldAll(panel).textContent, '모두 접기')
  assert.equal(cards(panel).length, 1)
  // Every bot once, the hidden one too.
  assert.equal(asked(panel, 'office.history'), 3)
  await panel.advance(105_000)
  assert.equal(asked(panel, 'office.history'), 3)
  await panel.advance(30_000)
  assert.equal(asked(panel, 'office.history'), 6)

  // A hidden panel reads nothing; shown again, it reads at once.
  await panel.setHidden(true)
  await panel.advance(5 * 60_000)
  assert.equal(asked(panel, 'office.history'), 6)
  await panel.setHidden(false)
  assert.equal(asked(panel, 'office.history'), 9)

  // Back in the room: no count on the folds, which were never opened, and no more reads.
  await panel.click(byBot(panel))
  assert.equal(view(), 'bot')
  assert.equal(panel.storage.values.view, 'bot')
  assert.equal(document.activeElement, byBot(panel))
  assert.equal(foldAll(panel).hidden, true)
  assert.deepEqual(find(panel.byId.tasks, 'history-fold').map((fold) => fold.textContent), ['▸ 지난 일 7일', '▸ 지난 일 7일'])
  await panel.advance(5 * 60_000)
  assert.equal(asked(panel, 'office.history'), 9)

  // One that cannot be saved still shows, without a word.
  panel.storage.refuse = 'disk full'
  await panel.click(byItem(panel))
  assert.equal(view(), 'item')
  assert.equal(panel.byId.note.textContent, '')
  // The summary and its gear work the same in both views.
  assert.match(panel.byId.counts.textContent, /숨김 1/)
  await panel.click(panel.byId.gear)
  assert.equal(panel.byId.menu.hidden, false)
})
