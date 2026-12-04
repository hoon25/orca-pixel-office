// Once the owner approves a stopped worker or answers a question, every red sign goes at once:
// the ❗, the blinking row, the summary's 확인 필요 count, the waited time, the 승인 대기 chip.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { assertCalm, BOT, office, setItem, setWorker, statusEvent, stoppedWorker } from './office.mjs'

test('while a bot waits on its owner, the quick check reads only what made it red', async () => {
  const panel = await openPanel(office({ itemStatus: 'needs_you' }))
  const before = panel.calls().length
  await panel.advance(9000)
  // Three checks of 오메가's open questions, and no full read in between.
  assert.deepEqual(panel.calls().slice(before), Array(3).fill(`bot item list --bot ${BOT.name} --status needs_you --limit 100`))
})
