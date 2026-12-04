// Once the owner approves a stopped worker or answers a question, every red sign goes at once:
// the ❗, the blinking row, the summary's 확인 필요 count, the waited time, the 승인 대기 chip.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { assertCalm, BOT, office, setItem, setWorker, statusEvent, stoppedWorker } from './office.mjs'

test('an approved worker with no event: red is gone within 3 seconds, not at the 15-second read', async () => {
  const panel = await stoppedWorker()
  panel.update(setWorker('working'))
  await panel.advance(3000)
  assertCalm(panel)
  assert.equal(await panel.flashing(), false)
})
