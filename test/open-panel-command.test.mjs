// The command a key is bound to (`contributes.keybindings`) shows the panel with `orca plugin open`.
// The worker is not told its plugin key, so it finds its own among the running plugins by its
// manifest id; another plugin's panel, or a copy of this one that is not running, is left alone.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assert, mountWorker, test } from 'orca/testing'
import * as worker from '../worker/main.mjs'

const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))

/** Points the worker's `orca` at the stand-in in test/bin, answering from `state`; returns its calls. */
function fakeCli(state) {
  const file = join(mkdtempSync(join(tmpdir(), 'pixel-office-')), 'state.json')
  writeFileSync(file, JSON.stringify(state))
  writeFileSync(`${file}.calls`, '')
  process.env.FAKE_ORCA_STATE = file
  process.env.PATH = `${fileURLToPath(new URL('./bin', import.meta.url))}:${process.env.PATH}`
  return () => readFileSync(`${file}.calls`, 'utf8').trim().split('\n')
}

test('the bound command is declared, has a key, and opens this plugin’s panel', async () => {
  const [command] = manifest.contributes.commands
  assert.equal(command.title, 'Open Pixel Office')
  assert.deepEqual(
    manifest.contributes.keybindings.map(({ command, key }) => ({ command, key })),
    [{ command: command.id, key: 'Alt+O' }]
  )

  const calls = fakeCli({
    plugins: [
      { pluginKey: 'acme.pixel-office-extras', publisher: 'acme', status: 'running' },
      { pluginKey: `someone.${manifest.id}`, publisher: 'someone', status: 'disabled' },
      { pluginKey: `local.${manifest.id}`, publisher: 'local', status: 'running' }
    ]
  })
  const host = await mountWorker(worker)
  assert.equal(await host.command(command.id), undefined)
  assert.deepEqual(calls(), ['plugin list', `plugin open local.${manifest.id} --panel office`])
  await host.deactivate()
})

test('with no running copy of this plugin listed, the command fails and opens nothing', async () => {
  const calls = fakeCli({ plugins: [{ pluginKey: 'acme.other', publisher: 'acme', status: 'running' }] })
  const host = await mountWorker(worker)
  await assert.rejects(host.command(manifest.contributes.commands[0].id), /no running plugin/)
  assert.deepEqual(calls(), ['plugin list'])
  await host.deactivate()
})
