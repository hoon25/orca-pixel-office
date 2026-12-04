// A hidden panel neither draws nor reads; shown again, it reads at once and goes on as before.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { oneBot } from './one-bot.mjs'

test('hidden, the panel stops its frames and reads; shown, it reads at once and resumes', async () => {
  // Its Home chat waits on the owner, so the 3-second check runs too.
  const panel = await openPanel(oneBot('blocked'))
  const { desks } = panel.byId
  await panel.advance(3000)
  assert.ok(panel.calls().includes('agent list'))

  await panel.setHidden(true)
  const calls = panel.calls().length
  desks.calls = []
  await panel.advance(60_000)
  assert.equal(panel.calls().length, calls, 'no command runs while hidden')
  assert.equal(desks.calls.length, 0, 'no frame is drawn while hidden')

  await panel.setHidden(false)
  assert.equal(panel.calls().slice(calls).filter((call) => call === 'bot list').length, 1, 'shown again, it reads at once')
  await panel.advance(160)
  assert.ok(desks.calls.length > 0, 'frames resume')
  const shown = panel.calls().length
  await panel.advance(15_000)
  assert.ok(panel.calls().length > shown, 'reads resume')
})
