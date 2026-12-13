// A profile image Orca would refuse to store, its message over 64 KiB, is shown but not stored:
// the panel asks the worker for it again next time instead of sending a message Orca refuses.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, test } from 'orca/testing'

test('an image too large to store is shown, not stored', async () => {
  // The worker reads the bots' images from ~/.orca/bots, so HOME moves before it loads.
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'omega')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: 'bot-1' }))
  // Not a PNG the worker can shrink, so it passes as it is: 60,000 bytes, 80,000 in base64.
  writeFileSync(join(folder, 'avatar.png'), Buffer.alloc(60_000, 7))
  const { openPanel } = await import('./harness.mjs')
  const { office } = await import('./office.mjs')

  const panel = await openPanel(office())
  assert.equal(panel.requests.filter((name) => name === 'office.avatar').length, 1)
  assert.equal(panel.storage.writes.some(([, key]) => key === 'avatar:bot-1'), false)
})
