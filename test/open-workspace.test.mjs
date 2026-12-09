// When Orca will not take a click's link, the bot's folder workspace (~/.orca/bots/<folder>) opens
// instead, as a click did before: found in `workspace.list` by the folder whose bot.json has the
// bot's id, also for a bot that has never chatted. The note under the room says what failed, and
// when the workspace is not listed or will not open either, that too.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, hostError, test } from 'orca/testing'

const DESK_A = '0b6c1f7e-2d4a-4c1b-9a51-3e8f4d2c7a10'

test('a link Orca will not take opens the bot’s folder workspace, and the note says what failed', async () => {
  // The worker finds the bots' folders in ~/.orca/bots, so HOME moves before it loads.
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'desk-a')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: DESK_A }))
  const { openPanel } = await import('./harness.mjs')

  // Desk A has never chatted: no chats, no agents, no items. The OS has no app for orca:// links.
  const panel = await openPanel({
    bots: [{ id: DESK_A, name: 'Desk A' }],
    agents: [],
    chats: {},
    items: {},
    dispatches: {},
    openFails: 'no application knows orca://'
  })
  const { note } = panel.byId
  panel.hover(0)
  assert.match(panel.text().tip, /누르면 이 봇의 홈을 엽니다/)
  const failed = '봇 홈을 열지 못해 워크스페이스를 엽니다: no application knows orca://'

  // Not listed: the bot's home was tried, nothing else opens, and the note says both.
  panel.host.respond('workspace.list', {
    workspaces: [{ id: 'wt-1', kind: 'worktree', name: 'repo', path: '/somewhere/repo', branch: 'main', hostId: 'local' }],
    truncated: false
  })
  await panel.clickBot(0)
  assert.ok(panel.calls().includes(`open orca://bot/${DESK_A}`))
  assert.equal(panel.host.callsOf('workspace.open').length, 0)
  assert.equal(note.textContent, `${failed} 이 봇의 워크스페이스를 찾지 못했습니다.`)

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
  assert.equal(note.textContent, failed)

  // Orca will not open the workspace either: the note says so.
  panel.host.respond('workspace.open', () => {
    throw hostError('unavailable', "Orca's window is not available")
  })
  await panel.clickBot(0)
  assert.equal(note.textContent, `${failed} 워크스페이스도 열지 못했습니다.`)
})
