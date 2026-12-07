// Clicking a bot opens its folder workspace (~/.orca/bots/<folder>), found in `workspace.list` by
// the folder whose bot.json has the bot's id: also for a bot that has never chatted. When Orca
// lists no such workspace, or will not open it, the note under the room says why.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, hostError, test } from 'orca/testing'

test('a click opens the bot’s folder workspace, and says so when there is none or it will not open', async () => {
  // The worker finds the bots' folders in ~/.orca/bots, so HOME moves before it loads.
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'desk-a')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: 'bot-a' }))
  const { openPanel } = await import('./harness.mjs')

  // Desk A has never chatted: no chats, no agents.
  const panel = await openPanel({ bots: [{ id: 'bot-a', name: 'Desk A' }], agents: [], chats: {}, items: {}, dispatches: {} })
  const { note } = panel.byId
  panel.hover(0)
  assert.match(panel.text().tip, /클릭하면 이 봇의 워크스페이스를 엽니다/)

  // Not listed: nothing opens, and the note says the workspace was not found.
  panel.host.respond('workspace.list', {
    workspaces: [{ id: 'wt-1', kind: 'worktree', name: 'repo', path: '/somewhere/repo', branch: 'main', hostId: 'local' }],
    truncated: false
  })
  await panel.clickBot(0)
  assert.equal(panel.host.callsOf('workspace.open').length, 0)
  assert.equal(note.textContent, '이 봇의 워크스페이스를 찾지 못했습니다.')

  // Listed: the folder row's id goes to `workspace.open` as it is.
  panel.host.respond('workspace.list', {
    workspaces: [
      { id: 'wt-1', kind: 'worktree', name: 'repo', path: folder, branch: 'main', hostId: 'local' },
      { id: 'folder:desk-a', kind: 'folder', name: 'desk-a', path: `${folder}/`, branch: null, hostId: null }
    ],
    truncated: false
  })
  panel.host.respond('workspace.open', { opened: true })
  await panel.clickBot(0)
  assert.deepEqual(panel.host.callsOf('workspace.open'), [{ workspaceId: 'folder:desk-a' }])

  // Orca will not open it: the note says why.
  panel.host.respond('workspace.open', () => {
    throw hostError('unavailable', "Orca's window is not available")
  })
  await panel.clickBot(0)
  assert.equal(note.textContent, "워크스페이스를 열지 못했습니다: Orca's window is not available")
})
