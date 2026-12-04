// The rest of a read the worker keeps for `office.rest` does not stay behind: an opening panel takes
// it at once, and one a panel never asked for (it closed first) is dropped a minute later.
import { assert, mountWorker, test } from 'orca/testing'
import * as worker from '../worker/main.mjs'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

test('an opening panel takes the rest at once, and a closed one leaves none behind', async () => {
  const panel = await openPanel(office())
  assert.deepEqual(panel.requests.slice(0, 2), ['office.bots', 'office.rest'])
  assert.equal(worker.rests.size, 0)

  // A second panel asks for its bots first, then closes before it asks for the rest.
  const host = await mountWorker(worker)
  const realSetTimeout = globalThis.setTimeout
  const held = []
  globalThis.setTimeout = (fn, ms, ...args) => {
    if (ms === 60_000) {
      held.push(fn)
      return { unref() {} }
    }
    return realSetTimeout(fn, ms, ...args)
  }
  try {
    await host.request('office.bots', { first: true })
  } finally {
    globalThis.setTimeout = realSetTimeout
  }
  assert.equal(worker.rests.size, 1)
  assert.equal(held.length, 1)

  // A minute on, nobody has taken it: it is gone.
  held[0]()
  assert.equal(worker.rests.size, 0)
})
