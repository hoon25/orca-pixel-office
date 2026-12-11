// The gear's menu changes the same settings as Orca's Settings screen: a pick is saved at once,
// a refused save puts the check back and says why, and a change made in Settings moves the check.
import { readFileSync } from 'node:fs'
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))

/** Each setting's title and its rows, a checked row marked with ✓. */
function menuText(panel) {
  return panel.byId.menu.querySelectorAll('.section').filter((section) => section.querySelector('.section-title')).map((section) => ({
    title: section.querySelector('.section-title').textContent,
    rows: section
      .querySelectorAll('.option')
      .map((row) => (row.getAttribute('aria-checked') === 'true' ? `${row.textContent} ✓` : row.textContent))
  }))
}

function row(panel, label) {
  return panel.byId.menu.querySelectorAll('.option').find((option) => option.textContent === label)
}

/** Whether the room was last painted with the night theme's wall. */
async function nightWall(panel) {
  await panel.advance(160)
  // The room is painted again only when it changes, so this is its last wall, not this frame's.
  const wall = panel.room.calls.findLast(([, x, y, , height]) => x === 0 && y === 0 && height === 24)
  return wall?.[0] === '#2e3550'
}

test('the gear menu saves a pick at once, puts it back when refused, and follows Settings', async () => {
  const panel = await openPanel(office())
  const { gear, menu, note } = panel.byId

  await panel.click(gear)
  assert.equal(menu.hidden, false)
  assert.equal(gear.getAttribute('aria-expanded'), 'true')
  // The same settings as the Settings screen, in Korean (the manifest's English is checked in
  // locale-en.test.mjs), the defaults checked.
  assert.deepEqual(
    menuText(panel).map(({ rows }) => rows.length),
    manifest.contributes.settings.filter(({ key }) => ['theme', 'character'].includes(key)).map(({ enumLabels }) => enumLabels.length)
  )
  assert.deepEqual(menuText(panel), [
    { title: '테마', rows: ['기본 사무실(NEW) ✓', '기본 사무실(클래식)', '야간 사무실', '카페', '워크샵'] },
    { title: '책상 뒤 캐릭터', rows: ['픽셀 사람 ✓', '봇 이미지'] }
  ])
  assert.equal(document.activeElement, row(panel, '기본 사무실(NEW)'))
  // Under the settings, the row that opens the bot list.
  assert.equal(menu.querySelectorAll('.option').at(-1).textContent, '봇 순서와 숨김›')

  // A pick: saved, checked, applied to the room, the menu still open.
  await panel.click(row(panel, '야간 사무실'))
  assert.deepEqual(panel.settings.sets, [['theme', 'night']])
  assert.deepEqual(menuText(panel)[0].rows, ['기본 사무실(NEW)', '기본 사무실(클래식)', '야간 사무실 ✓', '카페', '워크샵'])
  assert.equal(await nightWall(panel), true)
  assert.equal(menu.hidden, false)

  // A refused save: the check goes back and the note under the room says why.
  panel.settings.refuse = '권한이 없습니다'
  await panel.click(row(panel, '봇 이미지'))
  assert.deepEqual(panel.settings.sets.at(-1), ['character', 'image'])
  assert.deepEqual(menuText(panel)[1].rows, ['픽셀 사람 ✓', '봇 이미지'])
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 권한이 없습니다')
  panel.settings.refuse = null

  // A change in Orca's Settings screen moves the check in the open menu.
  await panel.setInSettings('theme', 'cafe')
  await panel.setInSettings('character', 'image')
  assert.deepEqual(menuText(panel), [
    { title: '테마', rows: ['기본 사무실(NEW)', '기본 사무실(클래식)', '야간 사무실', '카페 ✓', '워크샵'] },
    { title: '책상 뒤 캐릭터', rows: ['픽셀 사람', '봇 이미지 ✓'] }
  ])

  // The keyboard stays on the row it pressed through every redraw; the arrow keys move along the
  // rows, round from the last to the first; Esc closes and gives the keyboard back to the gear.
  assert.equal(document.activeElement, row(panel, '봇 이미지'))
  await panel.dispatch('keydown', { key: 'ArrowDown' })
  assert.equal(document.activeElement, row(panel, '봇 순서와 숨김›'))
  await panel.dispatch('keydown', { key: 'ArrowDown' })
  assert.equal(document.activeElement, row(panel, '기본 사무실(NEW)'))
  await panel.dispatch('keydown', { key: 'ArrowUp' })
  await panel.dispatch('keydown', { key: 'ArrowUp' })
  assert.equal(document.activeElement, row(panel, '봇 이미지'))
  await panel.dispatch('keydown', { key: 'Escape' })
  assert.equal(menu.hidden, true)
  assert.equal(gear.getAttribute('aria-expanded'), 'false')
  assert.equal(document.activeElement, gear)

  // A press outside closes it; a press inside does not.
  await panel.click(gear)
  await panel.dispatch('pointerdown', { target: row(panel, '카페') })
  assert.equal(menu.hidden, false)
  await panel.dispatch('pointerdown', { target: panel.room })
  assert.equal(menu.hidden, true)
})
