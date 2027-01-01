// What the worker reads from an item's first line, and one item asked for by its number.
import { assert, test } from 'orca/testing'
import { aboveOf, tracedOf } from '../worker/main.mjs'
import { openPanel } from './harness.mjs'
import { days, JUNO, relayOffice, row } from './relay.mjs'

const ABOVE = [
  ['상위 항목: item:123', 123, 123],
  ['  상위 항목: item:123  \n\nitem:9', 123, 123],
  ['상위 항목: item:123 1라운드', 123, 123],
  ['상위 항목: item:123. 출처: PR #7 판정', 123, null],
  ['상위 항목: item:123(Atlas) — 결과는 Atlas msg_1에 reply', 123, null],
  ['상위 항목: Atlas item:123', null, null],
  ['상위 항목: 없음 — 결과는 Atlas msg_1에 reply (Atlas item:123)', null, null],
  ['상위 항목: item:0', null, null],
  ['상위 항목: item:99999999999999999999', null, null],
  ['첫 줄\n상위 항목: item:123', null, null],
  ['', null, null]
]

const TRACED = [
  ['상위 항목: 없음 — 결과는 Atlas msg_1에 reply', true],
  ['상위 항목: 없음 — 결과는 Atlas msg_1에 reply. 최대 2라운드(이번 1라운드째). 머지: Atlas.', true],
  ['상위 항목: 없음 — 결과는 Atlas msg_1에 reply (Atlas item:123). 읽기만', true],
  ['상위 항목: 없음 — 결과는 Atlas 넘김 메시지에 reply', true],
  ['상위 항목: 없음 — 결과는 Atlas의 이 넘김 메시지에 reply', true],
  ['상위 항목: 없음 — 결과는 Atlas msg(핸드오프)에 reply. 대상은 둘', true],
  ['상위 항목: 없음 - 결과는 Atlas에게', true],
  ['상위 항목: 없음. 매일 09:00 점검에서 나옴', false],
  ['상위 항목: 없음 (직접 요청, 홈 채팅). 둘', false],
  ['상위 항목: 없음 — 홈 채팅에서 직접 요청. 하나', false],
  ['상위 항목: 없음 — 주간 정기 점검에서 발견. 하나', false],
  ['상위 항목: item:123', false],
  [undefined, false]
]

test('the first line names the item above, or says there is none', async () => {
  for (const [text, above] of ABOVE) {
    assert.equal(aboveOf(text), above, text)
  }
  for (const [text, traced] of TRACED) {
    assert.equal(tracedOf(text), traced, text)
  }
})

test('every item carries it, and one is found by its number', async () => {
  const old = { ...row(77, 'done', { above: 70, ago: days(20) }), assignee: { kind: 'bot', botId: JUNO.id, name: JUNO.name } }
  const nobody = { ...row(78, 'planned'), assignee: null }
  const panel = await openPanel(
    relayOffice(
      {
        // Handed over, every form of the line: the chip's own reading stays as strict as it was.
        Atlas: ABOVE.map(([text], i) => row(i + 1, 'planned', { text, by: JUNO })),
        Juno: [row(30, 'planned', { above: 5 }), row(31, 'done', { above: 6 }), { ...row(32, 'needs_you', { workers: ['w'], question: { gist: 'Ship it?' }, chat: { id: 'gone' } }), updatedAt: null, lastActivityAt: 7 }]
      },
      { shown: [old, nobody] }
    )
  )
  const { bots } = await panel.request('office.bots')
  assert.deepEqual(bots[0].items.map((item) => [item.above, item.parent]), ABOVE.map(([, above, parent]) => [above, parent]))
  // A bot's own items too, open and closed.
  const own = bots[1].items.find((item) => item.number === 30)
  assert.deepEqual([own.above, own.parent, own.traced], [5, null, false])
  assert.equal(own.movedAt, Date.parse('2026-12-04T09:50:00Z'))
  assert.equal(bots[1].items.find((item) => item.number === 32).movedAt, 7)
  assert.equal((await panel.request('office.history', { bot: 'Juno' })).items[0].above, 6)

  const closed = await panel.request('office.item', { number: 77 })
  assert.deepEqual([closed.botId, closed.bot, closed.item.title, closed.item.status, closed.item.above], [JUNO.id, 'Juno', 'Item 77', 'done', 70])
  const open = await panel.request('office.item', { number: 32 })
  assert.deepEqual([open.bot, open.item.status, open.item.ask.text, open.item.workers, open.item.chatWorking, open.item.chatClosed], ['Juno', 'needs_you', 'Ship it?', [], false, false])

  await assert.rejects(panel.request('office.item', { number: 404 }), /not_found/)
  await assert.rejects(panel.request('office.item', { number: 78 }), /not_found/)
  const before = panel.calls().length
  for (const number of [0, -1, 1.5, '77', '77 --all', null, 2 ** 60]) {
    await assert.rejects(panel.request('office.item', { number }), /bad-target/)
  }
  assert.equal(panel.calls().length, before)
  assert.ok(panel.calls().includes('bot item show item:77'))
})
