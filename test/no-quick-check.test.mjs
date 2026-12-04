// Once the owner approves a stopped worker or answers a question, every red sign goes at once:
// the ❗, the blinking row, the summary's 확인 필요 count, the waited time, the 승인 대기 chip.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { assertCalm, BOT, office, setItem, setWorker, statusEvent, stoppedWorker } from './office.mjs'

test('with nobody waiting on the owner, there is no quick check', async () => {
  const panel = await openPanel(office())
  const before = panel.calls().length
  await panel.advance(9000)
  assert.deepEqual(panel.calls().slice(before), [])
})
