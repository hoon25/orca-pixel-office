// With Orca in English (or any language but Korean) the panel speaks English, and its settings
// menu matches what Orca's Settings screen shows from the manifest.
import { readFileSync } from 'node:fs'
import { assert, test } from 'orca/testing'
import { checkWords } from './locale.mjs'

const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))

test('in English the panel shows English words, and its menu matches the manifest', async () => {
  const { menu } = await checkWords('en-US', {
    allIdle: 'All idle',
    calmTip: ['Idle', 'In progress · Tidy the docs', 'Worker working: Write the tests', "Click to open this bot's top item."],
    calmTasks: ['Working', 'Last 7 days'],
    justNow: 'just now',
    needsOne: 'Needs you 1',
    stoppedTip: '❗ Worker needs approval · Write the tests',
    stoppedTasks: 'Approval',
    gear: 'Settings',
    settingsLabel: 'Pixel Office settings',
    menu: [
      { title: 'Theme', rows: ['Office (New) ✓', 'Office (Classic)', 'Night office', 'Café', 'Workshop'] },
      { title: 'Behind the desk', rows: ['Pixel person ✓', 'Bot image'] }
    ],
    seats: 'Bot order & hiding'
  })
  assert.deepEqual(
    menu.map(({ title, rows }) => ({ title, enumLabels: rows.map((row) => row.replace(' ✓', '')) })),
    manifest.contributes.settings.filter(({ key }) => ['theme', 'character'].includes(key)).map(({ title, enumLabels }) => ({ title, enumLabels }))
  )
  // The background window's choices are named as Settings names them.
  const { wordsFor } = await import('../src/strings.ts')
  const words = wordsFor('en')
  const labels = (key) => manifest.contributes.settings.find((setting) => setting.key === key).enumLabels
  assert.deepEqual(Object.values(words.screenModes), labels('screen'))
  assert.deepEqual(Object.values(words.fits), labels('backgroundFit'))
  assert.deepEqual(Object.values(words.positions), labels('backgroundPosition'))
})

test('Korean tags pick Korean; every other tag, or none, picks English', async () => {
  const { wordsFor } = await import('../src/strings.ts')
  for (const tag of ['ko', 'ko-KR', 'KO-kr']) {
    assert.equal(wordsFor(tag).allIdle, '모두 대기 중', tag)
  }
  for (const tag of ['en', 'en-US', 'ja-JP', 'kok', '', undefined]) {
    assert.equal(wordsFor(tag).allIdle, 'All idle', String(tag))
  }
})
