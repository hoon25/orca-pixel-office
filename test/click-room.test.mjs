// A click in the room opens what it points at: the bot (character, desk, floor, name tag, the
// card's empty space) its first item with that item's chat, the item's title in the card the
// same, a PR number its page, the handover chip the item it was handed over for, the approval chip
// the stopped worker's terminal, or its item when there is no terminal to show.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { A, B, clicksOffice, find, opened } from './clicks.mjs'

test('the room and its cards open items, PRs, the handing bot’s item and the stopped worker’s terminal', async () => {
  const panel = await openPanel(clicksOffice())
  const { labels, note } = panel.byId

  // The tooltip says what a click on the bot opens.
  panel.hover(0)
  assert.match(panel.text().tip, /누르면 이 봇의 대표 아이템을 엽니다\./)

  // The bot: its first item, whose chat is open, so the note says nothing.
  await panel.clickBot(0)
  assert.deepEqual(opened(panel), [`open orca://bot/${A}?botItem=7`])
  assert.equal(note.textContent, '')
  await panel.clickBot(1)
  assert.equal(opened(panel).at(-1), `open orca://bot/${B}?botItem=3`)

  // The card: the item in a box, its title marked 💬 while its chat works; a click on it opens the item.
  const [box] = find(labels, 'set')
  const [head] = find(box, 'work')
  assert.match(head.textContent, /Fix the coupon total💬/)
  await panel.click(head)
  assert.equal(opened(panel).at(-1), `open orca://bot/${A}?botItem=7`)

  // The item's own PR in the box opens its page; another item's PR without an address is words only.
  const [own] = find(box, 'pr-own')
  const [number] = find(own, 'pr-number', '#41')
  await panel.click(number)
  assert.deepEqual(panel.browsed, ['https://github.com/acme/shop/pull/41'])
  const [other] = find(labels, 'pr-other')
  assert.match(other.textContent, /#42 draft/)
  assert.equal(find(other, 'pr-number').length, 0)
  // The side chat no item belongs to has a line outside the box.
  assert.equal(find(labels, 'chat', 'Tidy the release notes').length, 1)

  // The handover chip: Desk B's item 3, the one Desk A's item 8 was handed over for.
  const [from] = find(labels, 'from', 'Desk B에게서 1건')
  await panel.click(from)
  assert.equal(opened(panel).at(-1), `open orca://bot/${B}?botItem=3`)

  // The approval chip: the terminal the stopped worker runs in.
  const [approval] = find(labels, 'st-approval', '승인 대기')
  await panel.click(approval)
  assert.ok(panel.calls().includes('terminal switch --terminal term_1'))

  // No terminal runs it (a worker in a chat has none): its item opens, and the note says why.
  panel.update(() => ({ terminals: [] }))
  const before = opened(panel).length
  await panel.click(approval)
  assert.equal(opened(panel).length, before + 1)
  assert.equal(opened(panel).at(-1), `open orca://bot/${A}?botItem=7`)
  assert.equal(note.textContent, '워커 터미널을 찾지 못해 아이템을 엽니다.')
})
