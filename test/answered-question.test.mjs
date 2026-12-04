// Once the owner approves a stopped worker or answers a question, every red sign goes at once:
// the ❗, the blinking row, the summary's 확인 필요 count, the waited time, the 승인 대기 chip.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { assertCalm, BOT, office, setItem, setWorker, statusEvent, stoppedWorker } from './office.mjs'

test('an answered question: the item turning in progress clears red within 3 seconds, with no agent event', async () => {
  const panel = await openPanel(office())
  panel.update(setItem('needs_you'))
  await panel.advance(15_000)
  panel.hover(0)
  assert.match(panel.text().counts, /확인 필요 1/)
  assert.match(panel.text().tip, /PR을 머지할까요/)
  assert.ok(await panel.flashing())

  panel.update(setItem('in_progress'))
  await panel.advance(3000)
  assertCalm(panel)
  assert.equal(await panel.flashing(), false)
})
