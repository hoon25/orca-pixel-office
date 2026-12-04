// An `orca` command that never answers is killed after a while: the read it held up ends, the
// panel says what failed, and the next 15-second read runs as usual.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

/** Whether every command that hung has been killed. */
function allKilled(pids) {
  return pids.every((pid) => {
    try {
      process.kill(pid, 0)
      return false
    } catch {
      return true
    }
  })
}

test('a CLI that hangs is killed, the read fails or marks the bot, and reads go on', { timeout: 60_000 }, async () => {
  // `orca bot list` hangs: the whole read fails.
  const panel = await openPanel({ ...oneBot(), hang: ['bot list'] })
  assert.equal(panel.byId.updated.textContent, '갱신 실패')
  assert.match(panel.byId.note.textContent, /^봇 상태를 읽지 못했습니다: .*bot list/)
  assert.equal(panel.hung().length, 1)
  assert.ok(allKilled(panel.hung()), 'the hung command was killed')

  // One bot's chats hang: that bot shows as not read, the rest of the read lands.
  panel.update(() => ({ hang: ['bot chats'] }))
  await panel.advance(15_000)
  assert.equal(panel.text().counts, '못 읽음 1')
  assert.equal(panel.byId.updated.textContent, '방금')
  assert.equal(panel.hung().length, 2)
  assert.ok(allKilled(panel.hung()), 'the hung command was killed')

  // Once the CLI answers again, the next read shows the bot.
  panel.update(() => ({ hang: [] }))
  await panel.advance(15_000)
  assert.equal(panel.text().counts, '모두 대기 중')
})
