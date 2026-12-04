// Without the `orca` CLI the panel says so in words a person can act on, not `spawn orca ENOENT`.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

test('no orca CLI: the note says what is missing and what to do', async () => {
  const panel = await openPanel(oneBot(), undefined, {}, { cli: false })
  const { wordsFor } = await import('../src/strings.ts')
  assert.equal(panel.byId.note.textContent, wordsFor('ko').cliMissing)
  assert.equal(panel.byId.updated.textContent, '갱신 실패')
  assert.doesNotMatch(panel.byId.note.textContent, /ENOENT/)
  assert.ok(wordsFor('en').cliMissing, 'English has it too')
})
