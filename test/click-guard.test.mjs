// The worker opens a link only from a bot id that is a UUID and an item number that is a positive
// whole number, and runs the OS opener with the link as one argument, no shell; anything else
// fails before anything runs. When a link, a chat or a terminal will not open, the note under the
// room says what failed and the bot's folder workspace is tried instead.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { orcaLink, opener } from '../worker/main.mjs'
import { A, clicksOffice, find, opened } from './clicks.mjs'

test('links are built from a UUID and a positive number only, for each OS’s opener', () => {
  assert.equal(orcaLink(A, undefined), `orca://bot/${A}`)
  assert.equal(orcaLink(A, null), `orca://bot/${A}`)
  assert.equal(orcaLink(A, 7), `orca://bot/${A}?botItem=7`)
  for (const item of [0, -1, 1.5, '7', '7&x=1', NaN, Infinity, 2 ** 60, [7], { valueOf: () => 7 }]) {
    assert.equal(orcaLink(A, item), null, `item ${String(item)}`)
  }
  for (const botId of ['bot-a', '', `${A}?botItem=1`, `${A}/../x`, `${A} `, `-${A}`, 'x; rm -rf ~', null, 42, { toString: () => A }]) {
    assert.equal(orcaLink(botId, 1), null, `bot ${String(botId)}`)
  }
  const url = `orca://bot/${A}?botItem=7`
  // By full path on macOS and Windows; Linux keeps xdg-open in different places, so PATH finds it.
  assert.deepEqual(opener(url, 'darwin'), ['/usr/bin/open', [url]])
  assert.deepEqual(opener(url, 'linux'), ['xdg-open', [url]])
  assert.deepEqual(opener(url, 'win32', { SystemRoot: 'D:\\WIN' }), ['D:\\WIN\\System32\\rundll32.exe', ['url.dll,FileProtocolHandler', url]])
  assert.deepEqual(opener(url, 'win32', {}), ['C:\\Windows\\System32\\rundll32.exe', ['url.dll,FileProtocolHandler', url]])
})

test('a request with a bad id or number runs nothing; what will not open falls back to the workspace', async () => {
  const state = clicksOffice()
  // A third bot whose id is not a UUID.
  state.bots.push({ id: 'not-a-uuid', name: 'Desk C' })
  const panel = await openPanel(state)
  const { labels, tasks, note } = panel.byId
  const ask = (name, input) => orca.plugin.request(name, input)
  const workspaces = () => panel.requests.filter((name) => name === 'office.open').length

  // Straight to the worker, as a panel could ask: refused before any command runs.
  const ran = panel.calls().length
  for (const input of [{ botId: 'not-a-uuid' }, { botId: A, item: 0 }, { botId: A, item: '7' }, { botId: `${A}&x`, item: 1 }, undefined]) {
    await assert.rejects(ask('office.go', input), /bad-target/)
  }
  for (const input of [{ botId: A, chatId: '--all' }, { botId: A, chatId: 'chat:x' }, { botId: 'x', chatId: A }]) {
    await assert.rejects(ask('office.chat', input), /bad-target/)
  }
  assert.equal(panel.calls().length, ran)

  // A click on the bot whose id is not a UUID: nothing opens, the note says why, the workspace is tried.
  await panel.clickBot(2)
  assert.equal(opened(panel).length, 0)
  assert.match(note.textContent, /^봇 홈을 열지 못해 워크스페이스를 엽니다: 봇 id나 아이템 번호가 올바르지 않습니다 /)
  assert.equal(workspaces(), 1)

  // The OS opener fails: the item's note, then the workspace.
  panel.update(() => ({ openFails: 'no application knows orca://' }))
  await panel.clickBot(0)
  assert.match(note.textContent, /^아이템을 열지 못해 워크스페이스를 엽니다: no application knows orca:\/\/ /)
  assert.equal(workspaces(), 2)

  // `orca bot chats open` fails (the chat closed meanwhile).
  panel.update(() => ({ chatOpenFails: true }))
  await panel.click(find(tasks, 'task', 'Tidy the release notes')[0])
  assert.match(note.textContent, /^채팅을 열지 못해 워크스페이스를 엽니다\. 채팅이 닫혔을 수 있습니다\. /)

  // `orca terminal switch` fails.
  panel.update(() => ({ terminalFails: true }))
  await panel.click(find(labels, 'st-approval', '승인 대기')[0])
  assert.match(note.textContent, /^워커 터미널을 열지 못해 워크스페이스를 엽니다: /)
  assert.equal(workspaces(), 4)
})
