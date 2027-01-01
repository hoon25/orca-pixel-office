// One bot cannot be read: a line says so, its open and closed items go, and nothing new is asked
// for by number, but an item found closed before stays. Read again, everything is back.
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { asked, ATLAS, days, lines, NOW, notice, relayOffice, row, titles } from './relay.mjs'

const lost = (panel) => find(panel.byId.byitem, 'lost').map((line) => line.textContent)
const of = (bot, item) => ({ ...item, assignee: { kind: 'bot', botId: bot.id, name: bot.name } })

test('a bot not read takes its items with it, and brings them back', async () => {
  const office = relayOffice(
    {
      Atlas: [row(1, 'done', { title: 'Top' }), row(5, 'planned', { title: 'Own' })],
      Juno: [row(2, 'in_progress', { above: 1, by: ATLAS }), row(3, 'planned', { above: 20, by: ATLAS }), row(4, 'planned', { above: 21, by: ATLAS })]
    },
    { shown: [of(ATLAS, row(20, 'done', { ago: days(9), title: 'Found closed' })), of(ATLAS, row(21, 'waiting', { ago: days(9), title: 'Found open' }))] }
  )
  const panel = await openPanel(office, NOW, { view: 'item' })
  const { byitem } = panel.byId
  const whole = ['Top', 'Found open', 'Found closed']
  assert.deepEqual(titles(panel), whole)
  assert.equal(notice(panel), '')
  const before = asked(panel, 'office.item')

  panel.update((state) => {
    state.unreadable = ['Atlas']
    state.items.Juno.push(row(6, 'planned', { above: 22, by: ATLAS }))
  })
  await panel.advance(15_000)
  assert.equal(notice(panel), 'Atlas의 할 일을 못 읽음 · 묶음에서 빠진 일이 있을 수 있음')
  assert.deepEqual(new Set(titles(panel)), new Set(['Item 2', 'Found closed', 'Item 4', 'Item 6']))
  assert.deepEqual(lost(panel), Array(3).fill('위 할 일을 못 읽음'))
  assert.ok(!byitem.textContent.includes('Own'))
  await panel.advance(3 * 60_000)
  assert.equal(asked(panel, 'office.item'), before)
  assert.ok(titles(panel).includes('Found closed'))

  panel.update((state) => {
    state.unreadable = []
    state.items.Juno.pop()
  })
  await panel.advance(15_000)
  assert.equal(notice(panel), '')
  assert.deepEqual(lost(panel), [])
  assert.deepEqual(titles(panel), whole)
  assert.ok(lines(byitem).includes('예정 | Own | Atlas'))

  // Only the closed items of one cannot be read: its open ones stay.
  panel.update(() => ({ closedUnreadable: ['Atlas', 'Pico'] }))
  await panel.advance(135_000)
  assert.equal(notice(panel), 'Atlas·Pico의 할 일을 못 읽음 · 묶음에서 빠진 일이 있을 수 있음')
  assert.ok(lines(byitem).includes('예정 | Own | Atlas'))
  assert.ok(titles(panel).includes('Item 2') && !titles(panel).includes('Top'))
  panel.update(() => ({ closedUnreadable: [] }))
  await panel.advance(135_000)
  assert.equal(notice(panel), '')
  assert.deepEqual(titles(panel), whole)
})
