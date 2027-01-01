// While the closed items are first read, the open ones show at once and no word about an item above
// that is not there yet; once all are in, the view is grouped once.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ATLAS, byItem, days, NOW, relayOffice, row, titles, watch } from './relay.mjs'

test('no word about an item above while it may still come', async () => {
  const panel = await openPanel(
    relayOffice(
      { Atlas: [row(1, 'done', { title: 'Top' })], Juno: [row(2, 'planned', { above: 1, by: ATLAS }), row(3, 'planned', { above: 9, by: ATLAS })] },
      { shown: [{ ...row(9, 'done', { ago: days(9), title: 'Older' }), assignee: { kind: 'bot', botId: ATLAS.id, name: 'Atlas' } }] }
    ),
    NOW
  )
  const shown = watch(panel)
  await panel.click(byItem(panel))
  assert.ok(shown[0].includes('Item 2'))
  assert.ok(shown.every((text) => !text.includes('위 할 일')))
  assert.deepEqual(titles(panel).sort(), ['Older', 'Top'])
  // Open items, all closed ones at once, then the one asked for.
  const steps = shown.map((text) => [text.includes('Top'), text.includes('Older')].join()).filter((step, i, all) => step !== all[i - 1])
  assert.deepEqual(steps, ['false,false', 'true,false', 'true,true'])
})
