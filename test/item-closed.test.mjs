// The items above the ones read: closed in the last seven days they come with each bot's closed
// items, older ones are asked for by number, all the way up, and remembered once closed.
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { asked, ATLAS, cards, days, foldAll, JUNO, lines, NOW, notice, nows, PICO, relayOffice, row, titles, watch } from './relay.mjs'

const of = (bot, item) => ({ ...item, assignee: { kind: 'bot', botId: bot.id, name: bot.name } })
const shows = (panel, number) => panel.calls().filter((call) => call === `bot item show item:${number}`).length
const lost = (root) => find(root, 'lost').map((line) => line.textContent)

test('the way up is found, asked for once, and never flickers', async () => {
  const office = relayOffice(
    {
      Atlas: [row(1, 'done', { title: 'Closed this week' }), row(40, 'in_progress', { title: 'Parent' })],
      Juno: [
        row(2, 'in_progress', { above: 1, by: ATLAS }),
        row(3, 'planned', { above: 20, by: ATLAS }),
        row(4, 'waiting', { above: 30, by: ATLAS }),
        row(5, 'planned', { above: 404, by: ATLAS }),
        row(6, 'planned', { above: 50, by: ATLAS }),
        row(8, 'planned', { above: 405, by: ATLAS }),
        row(9, 'planned', { above: 406, by: ATLAS }),
        // All over: not worth asking.
        row(7, 'done', { above: 60 })
      ],
      Pico: [row(41, 'planned', { above: 40, title: 'Child' })]
    },
    {
      // Orca does not say; no bot has it.
      broken: [405],
      shown: [
        { ...row(406, 'planned'), assignee: null },
        of(ATLAS, row(20, 'done', { above: 21, ago: days(9) })),
        of(JUNO, row(21, 'canceled', { ago: days(10), title: 'Long ago' })),
        // A round that only asking finds.
        of(PICO, row(30, 'done', { above: 31, ago: days(9), title: 'Round' })),
        of(PICO, row(31, 'done', { above: 30, ago: days(9) })),
        // Past its bot's first 50, still open.
        of(PICO, row(50, 'waiting', { ago: days(9), title: 'Still open', wait: { text: 'a reply' } }))
      ]
    }
  )
  const panel = await openPanel(office, NOW, { view: 'item' })
  const card = (title) => cards(panel).find((one) => one.textContent.includes(title))
  assert.deepEqual(new Set(titles(panel)), new Set(['Closed this week', 'Parent', 'Round', 'Still open', 'Long ago', 'Item 5', 'Item 8', 'Item 9']))
  const why = () => Object.fromEntries(['Item 5', 'Item 8', 'Item 9'].map((title) => [title, lost(card(title)).join()]))
  const words = { 'Item 5': '위 할 일은 오래전에 끝남', 'Item 8': '위 할 일을 못 읽음', 'Item 9': '위 할 일은 오래전에 끝남' }
  assert.deepEqual(why(), words)
  // Every bot was read: no line on top.
  assert.equal(notice(panel), '')
  assert.deepEqual([20, 21, 30, 31, 50, 404, 405, 406, 60].map((number) => shows(panel, number)), [1, 1, 1, 1, 1, 1, 1, 1, 0])
  // Eight groups start folded.
  await panel.click(foldAll(panel))
  assert.deepEqual(lines(card('Long ago')), ['예정 | Item 3 | Juno', '완료 | Item 20 | Atlas', '취소 | 제목의 할 일 | Juno'])
  assert.deepEqual(nows(card('Round')), ['기다리는 중 | 기다리는 이유가 적혀 있지 않음'])
  assert.deepEqual(lines(card('Still open')), ['대기 | 제목의 할 일 | Pico', '예정 | Item 6 | Juno'])

  // The next reads ask nothing; after two minutes the open one and the failed one are asked again,
  // the closed ones are not. What was known shows meanwhile.
  const shown = watch(panel)
  await panel.advance(60_000)
  assert.equal(asked(panel, 'office.item'), 8)
  await panel.advance(75_000)
  assert.deepEqual([20, 21, 30, 31, 50, 404, 405, 406].map((number) => shows(panel, number)), [1, 1, 1, 1, 2, 2, 2, 2])
  assert.ok(shown.length > 5)
  for (const text of shown) {
    assert.ok(text.includes('Still open') && text.includes('위 할 일은 오래전에 끝남') && text.includes('위 할 일을 못 읽음'), text)
  }
  // Asked again, it is known: the words go.
  panel.update(() => ({ broken: [] }))
  await panel.advance(120_000)
  assert.deepEqual(why(), { ...words, 'Item 8': '위 할 일은 오래전에 끝남' })

  // An open item closes: its bot's closed items alone are read again, and its group keeps its title.
  shown.length = 0
  const before = asked(panel, 'office.history')
  panel.update((state) => {
    state.items.Atlas = [state.items.Atlas[0], row(40, 'done', { title: 'Parent', ago: 0 })]
  })
  await panel.advance(15_000)
  assert.equal(asked(panel, 'office.history'), before + 1)
  assert.equal(panel.calls().filter((call) => call.includes('done,canceled --limit 50')).at(-1), 'bot item list --bot Atlas --status done,canceled --limit 50')
  assert.ok(shown.every((text) => text.includes('Parent')))
  assert.deepEqual(lines(card('Parent')), ['예정 | Child | Pico', '완료 | 제목의 할 일 | Atlas'])

  // One that moved to another bot is read where it went.
  panel.update((state) => {
    state.items.Atlas.push(state.items.Pico.pop())
  })
  await panel.advance(15_000)
  assert.equal(asked(panel, 'office.history'), before + 1)
  assert.deepEqual(lines(card('Parent')), ['예정 | Child | Atlas', '완료 | 제목의 할 일 | Atlas'])
})
