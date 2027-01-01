// Picked before, 'By item' opens first: nothing until something is read, the stored read's items
// until the first read lands, and '열린 일 없음' only once a read says so.
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { ATLAS, cards, empty, foldAll, lines, NOW, notice, relayOffice, row } from './relay.mjs'

/** A bot as 1.5.0 stored it: no `above`, `traced` or `movedAt`. */
const before = {
  ...ATLAS, activity: 'idle', needsYou: false, needsSince: null, snoozed: 0, lastActivityAt: null, lastClosed: null, lastSaid: '', chats: [], mail: [], runs: [], avatar: null, error: null,
  items: [{ number: 1, title: 'Old words', status: 'planned', ask: null, wait: null, snoozedUntil: null, from: null, fromId: null, parent: null, chatWorking: false, chatClosed: false, workers: [], prs: [] }]
}

test('the view opens on the stored read, then on what is read', async () => {
  const office = relayOffice({ Atlas: [row(1, 'planned')] })
  const panel = await openPanel(office, NOW, { view: 'item', lastRead: { version: 1, bots: [before], readAt: NOW - 60_000 } }, { settled: false })
  const { byitem } = panel.byId
  const seen = new Set()
  for (let i = 0; i < 5000 && !byitem.textContent.includes('Item 1'); i++) {
    seen.add(`${empty(panel) ? 'empty ' : ''}${lines(byitem).join()}`)
    await new Promise((resolve) => setImmediate(resolve))
  }
  seen.delete('')
  assert.deepEqual([...seen], ['예정 | Old words | Atlas'])
  await panel.settle()
  assert.equal(document.documentElement.dataset.view, 'item')
  assert.deepEqual(lines(byitem), ['예정 | Item 1 | Atlas'])
  assert.equal(panel.byId.labels.children.length, 0)

  // All done: it says so, with nothing to fold.
  panel.update(() => ({ items: {} }))
  await panel.advance(15_000)
  assert.ok(empty(panel))
  assert.equal(find(byitem, 'none')[0].textContent, '열린 일 없음끝난 일은 봇별 보기의 "지난 일 7일"에 있습니다.')
  assert.equal(foldAll(panel).hidden, true)
  // And with a bot not read, both.
  panel.update(() => ({ unreadable: ['Atlas'] }))
  await panel.advance(15_000)
  assert.ok(empty(panel))
  assert.equal(notice(panel), 'Atlas의 할 일을 못 읽음 · 묶음에서 빠진 일이 있을 수 있음')

  // No bots at all: only the note under the switch.
  panel.update(() => ({ bots: [], unreadable: [] }))
  await panel.advance(15_000)
  assert.match(panel.byId.note.textContent, /봇이 없습니다/)
  assert.ok(!empty(panel) && cards(panel).length === 0 && notice(panel) === '')

  // A read that fails leaves what was drawn, and says why.
  panel.update(() => ({ bots: [ATLAS], items: { Atlas: [row(1, 'planned')] } }))
  await panel.advance(15_000)
  panel.update(() => ({ bots: undefined }))
  await panel.advance(15_000)
  assert.match(panel.byId.updated.textContent, /^갱신 실패/)
  assert.match(panel.byId.note.textContent, /봇 상태를 읽지 못했습니다/)
  assert.deepEqual(lines(byitem), ['예정 | Item 1 | Atlas'])
})
