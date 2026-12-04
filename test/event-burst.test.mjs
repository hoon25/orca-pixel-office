// A burst of agent events reads the bots once at once and once more for the rest, not once per
// event; the last change still shows.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { HOME, oneBot } from './one-bot.mjs'
import { statusEvent } from './office.mjs'

test('ten events in a row read twice, and the last state shows', async () => {
  const panel = await openPanel(oneBot())
  const reads = () => panel.calls().filter((call) => call === 'bot list').length
  const before = reads()
  for (let i = 0; i < 10; i++) {
    // The last event comes with the Home chat working.
    const state = i === 9 ? 'working' : i % 2 ? 'done' : 'idle'
    panel.update((current) => ({ agents: current.agents.map((row) => (row.orcaSessionId === HOME ? { ...row, state } : row)) }))
    await panel.emit('agent.status.changed', statusEvent)
  }
  assert.equal(reads(), before + 1, 'the first event reads at once')
  await panel.advance(3000 + 160)
  assert.equal(reads(), before + 2, 'one more read for the rest')
  assert.match(panel.text().counts, /작업 중 1/)
  await panel.advance(10_000)
  assert.equal(reads(), before + 2, 'and nothing after')
})
