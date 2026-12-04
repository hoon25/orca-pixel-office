// Once the owner approves a stopped worker or answers a question, every red sign goes at once:
// the ❗, the blinking row, the summary's 확인 필요 count, the waited time, the 승인 대기 chip.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { assertCalm, BOT, office, setItem, setWorker, statusEvent, stoppedWorker } from './office.mjs'

test('an approved worker: the event clears every red sign at once, the blink and the open tooltip too', async () => {
  const panel = await stoppedWorker()
  // Past the 3 seconds between reads for events, with the worker still stopped when the quick
  // check runs, so the event's own read clears it.
  await panel.advance(2100)
  panel.update(setWorker('working'))
  await panel.emit('agent.status.changed', statusEvent)
  assert.equal(await panel.flashing(), false, 'the row stops blinking')
  assertCalm(panel)
})
