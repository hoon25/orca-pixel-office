// A click in the list under the room opens what the line is about: a bot's name its home, an item
// and the lines in its box the item (saying so when its chat is closed), a worker stopped at a
// prompt its terminal, a chat no item belongs to its tab, mail the home of the bot it went to, a
// Run its bot's home, and a closed item in '지난 일' the item, its PR link its page.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { A, B, clicksOffice, find, opened, SIDE_A } from './clicks.mjs'

test('each line of the list opens its own thing', async () => {
  const panel = await openPanel(clicksOffice())
  const { tasks, note } = panel.byId
  const [group] = find(tasks, 'group', 'Desk A')
  const last = () => opened(panel).at(-1)

  // The bot's name: its home.
  const [name] = find(group, 'group-name')
  await panel.click(name)
  assert.equal(last(), `open orca://bot/${A}`)

  // Item 7's box: its line marked 💬 (its Home chat works, so that chat has no line of its own),
  // the box, and a working worker open the item; the worker stopped at a prompt its terminal.
  const [seven, eight] = find(group, 'set')
  const [line] = find(seven, 'task', 'Fix the coupon total')
  assert.match(line.textContent, /💬/)
  assert.doesNotMatch(group.textContent, /💬 작업 중Fix the coupon total/)
  await panel.click(line)
  assert.equal(last(), `open orca://bot/${A}?botItem=7`)
  assert.equal(note.textContent, '')
  await panel.click(seven)
  assert.equal(last(), `open orca://bot/${A}?botItem=7`)
  const [worker] = find(seven, 'task', 'Checkout tests')
  await panel.click(worker)
  assert.ok(panel.calls().includes('terminal switch --terminal term_1'))

  // Item 8 was made in a Home Chat closed since: it opens alone, and the note says so. What it
  // waits on opens it too.
  const [waiting] = find(eight, 'task', 'Sort the order list')
  await panel.click(waiting)
  assert.equal(last(), `open orca://bot/${A}?botItem=8`)
  assert.equal(note.textContent, '이 아이템의 채팅은 닫혀 있어 아이템만 엽니다.')
  note.textContent = ''
  const [reason] = find(eight, 'note', 'design review')
  await panel.click(reason)
  assert.equal(last(), `open orca://bot/${A}?botItem=8`)
  assert.equal(note.textContent, '이 아이템의 채팅은 닫혀 있어 아이템만 엽니다.')

  // Item 9 was made in Desk B's Home chat, which Desk B lists open: not closed, so no note.
  note.textContent = ''
  const [nine] = find(group, 'task', 'Check the coupon copy')
  await panel.click(nine)
  assert.equal(last(), `open orca://bot/${A}?botItem=9`)
  assert.equal(note.textContent, '')
  // Item 10's chat is a Run's address, no bot chat: Orca opens it with Desk A's Home Chat, so no note either.
  await panel.click(find(group, 'task', 'Count the coupon uses')[0])
  assert.equal(last(), `open orca://bot/${A}?botItem=10`)
  assert.equal(note.textContent, '')

  // The side chat no item belongs to: its tab, by `orca bot chats open --focus`.
  const [chat] = find(group, 'task', 'Tidy the release notes')
  await panel.click(chat)
  assert.ok(panel.calls().includes(`bot chats open ${SIDE_A} --bot Desk A --focus`))

  // The question out to Desk B carries no item: Desk B's home.
  const [mail] = find(group, 'task', 'Which coupon API?')
  await panel.click(mail)
  assert.equal(last(), `open orca://bot/${B}`)

  // The Run its worker belongs to: the bot's home.
  const [run] = find(group, 'task', 'Better checkout')
  await panel.click(run)
  assert.equal(last(), `open orca://bot/${A}`)

  // '지난 일': the closed item, its report line and its box open it, without a note; its PR link its page.
  note.textContent = ''
  await panel.click(find(group, 'history-fold')[0])
  const [closed] = find(find(tasks, 'group', 'Desk A')[0], 'history')
  const [done] = find(closed, 'task', 'Gift card balance')
  await panel.click(done)
  assert.equal(last(), `open orca://bot/${A}?botItem=5`)
  const [detail] = find(closed, 'history-detail')
  assert.match(detail.textContent, /↳ 보고: Balance fixed/)
  await panel.click(detail)
  assert.equal(last(), `open orca://bot/${A}?botItem=5`)
  const count = opened(panel).length
  await panel.click(find(closed, 'pr-text', '#27')[0])
  assert.deepEqual(panel.browsed, ['https://github.com/acme/shop/pull/27'])
  assert.equal(opened(panel).length, count)
  assert.equal(note.textContent, '')
})
