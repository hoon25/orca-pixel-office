// '배경과 화면 모드': the gear's row opens the window; a photo kept in storage shows behind
// Office (New) when the panel opens again, follows another panel removing it, and can be removed
// here without touching the character behind the desk. The screen mode is Orca's until set; the
// mode the photo's brightness suggests is applied only when pressed.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

const PHOTO = { version: 1, dataUrl: 'data:image/webp;base64,UklGRg==', width: 1440, height: 960, light: false, name: '테스트 사진.png' }

/** The color the room's wall was last painted (the room is painted again only when it changes). */
async function wall(panel) {
  await panel.advance(160)
  return panel.room.calls.findLast(([, x, y, , height]) => x === 0 && y === 0 && height === 24)?.[0]
}

const button = (panel, text) => panel.byId.bgdialog.querySelectorAll('button').find((one) => one.textContent === text)
const caption = (panel) => panel.byId.bgdialog.querySelector('.bg-caption').textContent
const selects = (panel) => panel.byId.bgdialog.querySelectorAll('select')
const sliders = (panel) => panel.byId.bgdialog.querySelectorAll('input')

test('a kept photo shows again, follows other panels, is removed alone, and the mode is only suggested', async () => {
  const panel = await openPanel(office(), undefined, { background: PHOTO })
  const root = globalThis.document.documentElement
  const { gear, menu, bgdialog } = panel.byId

  // Opened again with a photo kept: it is behind the panel, the room see-through over it.
  assert.equal(root.dataset.photo, 'on')
  assert.equal(panel.rootStyle['--photo'], `url("${PHOTO.dataUrl}")`)
  assert.equal(panel.rootStyle['--photo-blur'], '2px')
  assert.equal(panel.rootStyle['--photo-wash'], 'rgba(248, 246, 238, 0.18)')
  assert.equal(await wall(panel), '#f3f4f676')

  // The gear's row between the theme and the character opens the window and closes the menu.
  await panel.click(gear)
  const rows = menu.querySelectorAll('.option').map((row) => row.textContent)
  assert.equal(rows[rows.indexOf('워크샵') + 1], '배경과 화면 모드›')
  assert.equal(rows[rows.indexOf('배경과 화면 모드›') + 1], '픽셀 사람')
  await panel.click(menu.querySelectorAll('.option').find((row) => row.textContent === '배경과 화면 모드›'))
  assert.equal(menu.hidden, true)
  assert.equal(bgdialog.open, true)
  assert.equal(caption(panel), '테스트 사진.png')
  assert.deepEqual(
    selects(panel).map((select) => select.value),
    ['orca', 'cover', 'center']
  )
  assert.deepEqual(
    sliders(panel).map((slider) => [slider.min, slider.max, slider.value]),
    [
      ['0', '12', '2'],
      ['0', '80', '18']
    ]
  )

  // A dark photo suggests the dark mode; nothing changes until it is pressed.
  assert.equal(button(panel, '이미지 밝기 기준 · 다크 적용').disabled, false)
  assert.deepEqual(panel.settings.sets, [])
  assert.equal(await wall(panel), '#f3f4f676')
  await panel.click(button(panel, '이미지 밝기 기준 · 다크 적용'))
  assert.deepEqual(panel.settings.sets, [['screen', 'dark']])
  assert.equal(await wall(panel), '#1e202676')
  // Orca is still light, so its dark colors are laid over the panel; the veil turns dark.
  assert.equal(panel.bodyStyle['--orca-background'], '#1c1d21')
  assert.equal(panel.rootStyle['--photo-wash'], 'rgba(20, 22, 30, 0.18)')
  assert.equal(button(panel, '이미지 밝기 기준 · 다크 적용').disabled, true)
  assert.ok(bgdialog.querySelectorAll('label').at(-1).textContent.startsWith('어둡게'))

  // Orca turning dark too: its own colors again.
  await panel.setOrcaLook('dark')
  assert.equal(panel.bodyStyle['--orca-background'], undefined)
  // Back to following Orca, from the drop-down.
  selects(panel)[0].value = 'orca'
  selects(panel)[0].listeners.change()
  await panel.settle()
  assert.deepEqual(panel.settings.sets.at(-1), ['screen', 'orca'])
  await panel.setOrcaLook('light')
  assert.equal(await wall(panel), '#f3f4f676')
  assert.equal(panel.bodyStyle['--orca-background'], undefined)

  // A slider moves the photo as it slides and saves once, where it stops.
  const blur = sliders(panel)[0]
  blur.value = '7'
  blur.listeners.input()
  assert.equal(panel.rootStyle['--photo-blur'], '7px')
  assert.deepEqual(panel.settings.sets.at(-1), ['screen', 'orca'])
  blur.listeners.change()
  await panel.settle()
  assert.deepEqual(panel.settings.sets.at(-1), ['backgroundBlur', 7])
  // A value out of range set elsewhere is kept in range.
  await panel.setInSettings('backgroundBlur', 40)
  assert.equal(panel.rootStyle['--photo-blur'], '12px')
  await panel.setInSettings('backgroundPosition', 'bottom-right')
  assert.equal(panel.rootStyle['--photo-position'], 'bottom right')

  // Another theme: the photo is kept but not shown, and the window says why.
  await panel.setInSettings('theme', 'cafe')
  assert.equal(root.dataset.photo, '')
  assert.equal(bgdialog.querySelector('.bg-hint').textContent, '배경 이미지는 기본 사무실(NEW) 테마에서만 보입니다.')
  await panel.setInSettings('theme', 'office')
  assert.equal(root.dataset.photo, 'on')

  // Removing fails: the photo stays and the window says why.
  await panel.setInSettings('character', 'image')
  panel.storage.refuse = '디스크가 가득 찼습니다'
  await panel.click(button(panel, '지우기'))
  assert.equal(caption(panel), '배경을 지우지 못했습니다: 디스크가 가득 찼습니다')
  assert.equal(root.dataset.photo, 'on')
  panel.storage.refuse = null

  // Removed: the pixel office as before; the character behind the desk stays the bot image.
  await panel.click(button(panel, '지우기'))
  assert.deepEqual(panel.storage.writes.at(-1), ['delete', 'background'])
  assert.equal(root.dataset.photo, '')
  assert.equal(panel.rootStyle['--photo'], 'none')
  assert.equal(await wall(panel), '#f3f4f6')
  assert.equal(caption(panel), '배경 이미지 없음')
  assert.equal(button(panel, '지우기').disabled, true)
  assert.equal(selects(panel).length, 1)
  assert.equal(panel.settings.values.character, 'image')
  assert.equal(root.dataset.character, 'image')

  // Another panel keeps a photo, then removes it: this one follows both times.
  await panel.setInStorage('background', { ...PHOTO, light: true, name: '다른 사진.jpg' })
  assert.equal(root.dataset.photo, 'on')
  assert.equal(caption(panel), '다른 사진.jpg')
  assert.ok(button(panel, '이미지 밝기 기준 · 밝음 적용'))
  await panel.setInStorage('background', null)
  assert.equal(root.dataset.photo, '')
  // A broken record is not shown.
  await panel.setInStorage('background', { version: 1, dataUrl: 'https://example.com/a.png' })
  assert.equal(root.dataset.photo, '')

})
