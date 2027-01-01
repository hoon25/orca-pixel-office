// What a group's card says and opens, and the items in no group: the 'now' lines, the chips, the
// strip of faces, and each place a click opens something.
import { assert, test } from 'orca/testing'
import { find, opened } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { ATLAS, cards, JUNO, lines, NOW, nows, PICO, relayOffice, row } from './relay.mjs'

const pr = (number, url) => ({ kind: 'pr', ref: `acme/shop#${number}`, pr: { ref: `acme/shop#${number}`, state: 'OPEN', url } })
const question = { gist: 'Ship it?' }
const later = NOW + 60 * 60_000

test('cards, lines and clicks', async () => {
  const url = 'https://github.com/acme/shop/pull/31'
  const office = relayOffice(
    {
      Atlas: [
        row(1, 'waiting', { title: 'Asked', wait: { text: 'Juno' }, ago: 1 }),
        row(10, 'done', { title: 'Stopped', ago: 2, links: [pr(31, url), pr(32, null)] }),
        row(20, 'planned', { title: 'Going', ago: 3 }),
        row(30, 'waiting', { title: 'Waits', ago: 4 }),
        row(40, 'waiting', { title: 'Untold', ago: 5 }),
        row(50, 'planned', { title: 'Asleep', ago: 60 }),
        row(60, 'canceled', { title: 'Later', ago: 7 }),
        row(70, 'needs_you', { title: 'Alone', question, by: JUNO, chat: { id: '11111111-2222-4333-8444-000000000000' } }),
        row(71, 'waiting', { title: 'Loose', by: PICO, wait: { text: 'a date' } }),
        row(72, 'planned', { title: 'Traced', text: '상위 항목: 없음 — 결과는 Juno에게' }),
        row(73, 'planned', { title: 'Single' }),
        row(null, 'planned', { title: 'Unnumbered', ago: 99 })
      ],
      Juno: [
        row(2, 'needs_you', { above: 1, question, by: ATLAS }),
        row(3, 'needs_you', { above: 1, ago: 20 }),
        row(4, 'in_progress', { above: 1, workers: ['w1', 'w2'] }),
        row(11, 'needs_you', { above: 10, question, workers: ['w3', 'stuck1'] }),
        row(12, 'in_progress', { above: 10, ago: 20, workers: ['stuck2'] }),
        row(21, 'in_progress', { above: 20 }),
        row(31, 'waiting', { above: 30, wait: { text: 'new reason' }, ago: 5 }),
        row(32, 'waiting', { above: 30, wait: { text: 'old reason' }, ago: 6 }),
        row(51, 'needs_you', { above: 50, question, snoozedUntil: later, ago: 50 }),
        row(61, 'planned', { above: 60, ago: 8 }),
        row(62, 'planned', { above: 60, ago: 9 })
      ],
      Pico: [row(63, 'planned', { above: 60, ago: 10 })]
    }
  )
  const panel = await openPanel(office, NOW, { view: 'item', seats: { order: null, hidden: [PICO.id] } })
  const { byitem, note } = panel.byId
  const last = () => opened(panel).at(-1)
  const link = (bot, number) => `open orca://bot/${bot.id}?botItem=${number}`
  const card = (title) => cards(panel).find((one) => one.querySelector('.rq-head').textContent.includes(title))

  // Most urgent first, then latest; five groups and more, so only those that need their owner are open.
  assert.deepEqual(cards(panel).map((one) => one.querySelector('.rq-head').textContent), [
    '확인 필요Asked남은 일 4 ▾', '확인 필요Stopped남은 일 2 ▾', '작업 중Going남은 일 2 ▸', '대기Waits남은 일 3 ▸', '대기Asleep남은 일 2 ▸', '예정Later남은 일 3 ▸'
  ])
  assert.deepEqual(cards(panel).map((one) => one.className.replace(/.*rank-/, '')), ['0', '0', '1', '2', '2', '3'])

  assert.deepEqual(nows(card('Asked')), ['Juno의 질문 | Ship it?', 'Juno의 질문', '지금 Juno | 워커 2명 · w1'])
  assert.deepEqual(nows(card('Stopped')), ['Juno의 워커가 승인을 기다림 | stuck1', 'Juno의 워커가 승인을 기다림 | stuck2'])
  assert.deepEqual(nows(card('Going')), ['지금 Juno'])
  assert.deepEqual(nows(card('Waits')), ['⏳ | new reason'])
  assert.deepEqual(nows(card('Asleep')), ['💤 미룸'])
  // A name cut short is whole in the title.
  assert.deepEqual(['Asked', 'Stopped', 'Going', 'Later'].map((title) => find(card(title), 'now')[0].children[0].title), ['Juno의 질문', 'Juno의 워커가 승인을 기다림', '지금 Juno', '아직 시작 전 · Juno·Pico 차례'])
  assert.deepEqual(nows(card('Later')), ['아직 시작 전 · Juno·Pico 차례'])

  assert.deepEqual(lines(card('Asked')), ['질문 대기 | Item 2 | Juno', '질문 대기 | Item 3 | Juno', '작업 중 | Item 4 | Juno', '대기 | 제목의 할 일 | Atlas'])
  // In a group the question is on the 'now' line only; the wait it does not say stays on its item.
  assert.deepEqual(find(card('Asked'), 'note').map((line) => line.textContent), ['⏳ Juno'])
  assert.deepEqual(lines(card('Stopped')), ['질문 대기 | Item 11 | Juno', '승인 대기 | Item 12 | Juno', '완료 | 제목의 할 일 | Atlas'])
  assert.deepEqual(find(card('Stopped'), 'note').map((line) => line.textContent), ['PR #31 open · #32 open'])

  // In no group: the urgent one over the groups, the rest after them.
  const sections = find(byitem, 'loose')
  assert.deepEqual(sections.map((one) => one.querySelector('.loose-name').textContent), ['확인 필요1', '연결 안 됨2', '한 건짜리3'])
  assert.deepEqual(byitem.children[2].children.map((column) => column.children.length), [7, 2])
  assert.equal(byitem.children[2].children[0].children[0], sections[0])
  assert.deepEqual(lines(sections[0]), ['질문 대기 | Alone | Juno → Atlas'])
  assert.deepEqual(find(sections[0], 'note').map((line) => line.textContent), ['Ship it?'])
  assert.deepEqual(lines(sections[1]), ['대기 | Loose | Pico → Atlas', '예정 | Traced | Atlas'])
  assert.deepEqual(find(sections[1], 'note').map((line) => line.textContent), ['⏳ a date'])
  assert.deepEqual(lines(sections[2]), ['대기 | Untold | Atlas', '예정 | Single | Atlas', '예정 | Unnumbered | Atlas'])

  // The strip: faces by state, the owner's turn, each with its name.
  const legs = (one) => find(one, 'leg').map((leg) => `${leg.className} ${leg.title}`)
  assert.deepEqual(legs(card('Asked')), ['leg waits Atlas · 대기 · Asked', 'leg needs Juno · 확인 필요 · Item 2', 'leg me 확인 필요'])
  assert.deepEqual(legs(card('Later')), ['leg over Atlas · 취소 · Later', 'leg next Juno · 예정 · Item 61', 'leg next Pico · 예정 · Item 63'])
  assert.equal(find(card('Later'), 'tick').length, 1)
  assert.equal(find(card('Asked'), 'me')[0].textContent, '나')
  assert.equal(find(card('Later'), 'leg')[1].getAttribute('aria-label'), 'Juno · 예정 · Item 61')
  const arrows = (one) => [...one.descendants()].filter((node) => node.tagName === 'PATH').map((path) => path.getAttribute('class'))
  const links = (one) => arrows(one).filter((name) => !name.endsWith(' head'))
  assert.deepEqual([card('Asked'), card('Going'), card('Later')].map(links), [['link needs', 'link me'], ['link works'], ['link next', 'link next']])
  // Each line's head is a path of its own, which is never dashed.
  assert.deepEqual(arrows(card('Later')), ['link next', 'link next head', 'link next', 'link next head'])
  assert.equal([...card('Asked').descendants()].find((node) => node.tagName === 'SVG').getAttribute('aria-hidden'), 'true')
  // A hidden bot is an empty plate with its name: one color and nothing on it.
  const paints = (leg) => new Set(find(leg, 'tile')[0].children[0].calls.map(([color]) => color)).size
  assert.equal(paints(find(card('Later'), 'leg')[2]), 1)
  assert.ok(paints(find(card('Later'), 'leg')[1]) > 3)
  // Only the faces that work move.
  const canvases = (one) => find(one, 'leg').map((leg) => find(leg, 'tile')[0].children[0])
  const going = canvases(card('Going'))
  ;[...going, ...canvases(card('Later'))].forEach((canvas) => (canvas.calls = []))
  await panel.advance(160)
  assert.deepEqual([...going, ...canvases(card('Later'))].map((canvas) => canvas.calls.length > 0), [false, true, false, false, false])

  // Clicks.
  const click = async (node, expected) => {
    await panel.click(node)
    assert.equal(last(), expected)
  }
  const terminal = async (node, name) => {
    const count = opened(panel).length
    await panel.click(node)
    assert.equal(panel.calls().at(-1), `terminal switch --terminal term_${name}`)
    assert.equal(opened(panel).length, count)
  }
  await click(card('Asked').querySelector('.rq-head').querySelector('.title'), link(ATLAS, 1))
  await click(find(card('Asked'), 'leg')[0], link(ATLAS, 1))
  await click(find(card('Asked'), 'leg')[1], link(JUNO, 2))
  await click(find(card('Asked'), 'leg')[2], link(JUNO, 2))
  await click(find(card('Asked'), 'now')[1], link(JUNO, 3))
  await click(find(card('Asked'), 'now')[2], link(JUNO, 4))
  await click(find(card('Asked'), 'note')[0], link(ATLAS, 1))
  await click(find(card('Waits'), 'now')[0], link(JUNO, 31))
  await click(find(card('Asleep'), 'now')[0], link(JUNO, 51))
  await click(find(card('Later'), 'now')[0], link(JUNO, 61))
  // Stopped at a prompt: the face opens the item, the rest the first stopped worker's terminal.
  await click(find(card('Stopped'), 'leg')[1], link(JUNO, 11))
  await terminal(find(card('Stopped'), 'leg')[2], 'stuck1')
  await terminal(find(card('Stopped'), 'now')[0], 'stuck1')
  await terminal(find(card('Stopped'), 'task', 'Item 11')[0], 'stuck1')
  await terminal(find(card('Stopped'), 'task', 'Item 12')[0], 'stuck2')
  // A closed item opens without a word; so does no PR's item.
  note.textContent = ''
  await click(find(card('Stopped'), 'task', '제목의 할 일')[0], link(ATLAS, 10))
  const count = opened(panel).length
  await panel.click(find(card('Stopped'), 'pr-number', '#31')[0])
  assert.deepEqual(panel.browsed, [url])
  assert.equal(opened(panel).length, count)
  const [prs] = find(card('Stopped'), 'note')
  assert.equal(find(prs, 'pr-number').length, 1)
  assert.ok([prs, card('Stopped'), find(card('Stopped'), 'strip')[0]].every((node) => !node.listeners.click))
  assert.equal(note.textContent, '')
  // In no group: the line and its question open it, and a closed chat is said as in the list.
  await click(find(sections[0], 'note')[0], link(ATLAS, 70))
  assert.equal(note.textContent, '이 아이템의 채팅은 닫혀 있어 아이템만 엽니다.')
  await click(find(sections[2], 'task', 'Unnumbered')[0], `open orca://bot/${ATLAS.id}`)
})
