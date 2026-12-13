// Four themes: Office (the default), the evening office, the night office and the workshop. A saved
// theme the panel no longer has (`classic`, `cafe`) or does not know opens Office, and Office is
// saved in its place, so the gear's check and Orca's Settings say what the room shows. Every theme
// takes the screen mode (Orca's look, or light or dark): Office, the evening office and the workshop
// repaint the room and the cards; the night office keeps its room at night and repaints only the
// cards, chips and name tags. All four show the background photo.
import { readFileSync } from 'node:fs'
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { office } from './office.mjs'

const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
const PHOTO = { version: 1, dataUrl: 'data:image/webp;base64,UklGRg==', width: 1440, height: 960, light: false, name: '테스트 사진.png' }

/** The color the room's wall was last painted (the room is painted again only when it changes). */
async function wall(panel) {
  await panel.advance(160)
  return panel.room.calls.findLast(([, x, y, , height]) => x === 0 && y === 0 && height === 24)?.[0]
}

/** The theme rows of the gear's menu, the checked one marked with ✓. */
async function themeRows(panel) {
  const { gear, menu } = panel.byId
  if (menu.hidden) {
    await panel.click(gear)
  }
  const rows = menu
    .querySelectorAll('.section')[0]
    .querySelectorAll('.option')
    .map((row) => (row.getAttribute('aria-checked') === 'true' ? `${row.textContent} ✓` : row.textContent))
  await panel.dispatch('keydown', { key: 'Escape' })
  return rows
}

/** Each office's wall and card in the light and dark modes. */
const LOOKS = {
  office: { light: ['#f3f4f6', '#ffffff'], dark: ['#1e2026', '#2f323b'] },
  dusk: { light: ['#f1d4bf', '#fff8f3'], dark: ['#352e43', '#342e39'] },
  night: { light: ['#233653', '#f6f9ff'], dark: ['#233653', '#283547'] },
  workshop: { light: ['#f4e6c9', '#fbf7e8'], dark: ['#283c32', '#27352b'] }
}

test('four themes, in the manifest, the panel and the gear menu', async () => {
  const { THEMES } = await import('../src/themes.ts')
  const setting = manifest.contributes.settings.find(({ key }) => key === 'theme')
  assert.deepEqual(setting.enum, ['office', 'dusk', 'night', 'workshop'])
  assert.deepEqual(Object.keys(THEMES), setting.enum)
  assert.equal(setting.default, 'office')
})

test('a removed or unknown theme opens Office and saves it; every theme follows the screen mode and shows the photo', async () => {
  const panel = await openPanel(office(), undefined, { background: PHOTO })
  const root = globalThis.document.documentElement

  // Nothing set: Office, nothing saved.
  assert.equal(await wall(panel), LOOKS.office.light[0] + '76')
  assert.deepEqual(await themeRows(panel), ['기본 사무실 ✓', '퇴근시간 사무실', '야간 사무실', '워크샵'])
  assert.deepEqual(panel.settings.sets, [])

  // A theme removed (`classic`, `cafe`) or one the panel does not know: Office on screen, checked
  // in the menu, and saved in its place.
  for (const gone of ['classic', 'cafe', 'no-such-theme']) {
    await panel.setInSettings('theme', 'night')
    panel.settings.sets = []
    await panel.setInSettings('theme', gone)
    assert.equal(root.dataset.room, 'office')
    assert.deepEqual(panel.settings.sets, [['theme', 'office']])
    assert.equal(panel.settings.values.theme, 'office')
    assert.deepEqual(await themeRows(panel), ['기본 사무실 ✓', '퇴근시간 사무실', '야간 사무실', '워크샵'])
  }

  // Each theme in the light and dark modes, and following Orca's look: its room, its cards, the photo behind.
  for (const [key, looks] of Object.entries(LOOKS)) {
    await panel.setInSettings('theme', key)
    assert.equal(root.dataset.look, 'surface')
    assert.equal(root.dataset.room, key)
    assert.equal(root.dataset.photo, 'on')
    for (const mode of ['light', 'dark']) {
      await panel.setInSettings('screen', mode)
      assert.equal(await wall(panel), looks[mode][0] + '76', `${key} ${mode}`)
      assert.equal(panel.rootStyle['--card-bg'], looks[mode][1], `${key} ${mode}`)
    }
    await panel.setInSettings('screen', 'orca')
    await panel.setOrcaLook('dark')
    assert.equal(panel.rootStyle['--card-bg'], looks.dark[1], `${key} orca dark`)
    await panel.setOrcaLook('light')
    assert.equal(panel.rootStyle['--card-bg'], looks.light[1], `${key} orca light`)
  }

  // The window: a low sun in the evening, a crescent moon and stars at night (the loop above ends at the workshop).
  panel.room.calls = []
  await panel.setInSettings('theme', 'dusk')
  await wall(panel)
  assert.ok(panel.room.calls.some(([color, , y, width]) => color === '#fff3cd' && y === 9 && width === 6))
  assert.equal(panel.room.calls.some(([color]) => color === '#cbdcec'), false)
  panel.room.calls = []
  await panel.setInSettings('theme', 'night')
  await wall(panel)
  assert.ok(panel.room.calls.some(([color]) => color === '#cbdcec'))
  assert.equal(panel.room.calls.some(([color]) => color === '#fff3cd'), false)

  // The workshop: pressed plants on paper where the board was.
  panel.room.calls = []
  await panel.setInSettings('theme', 'workshop')
  await wall(panel)
  assert.ok(panel.room.calls.some(([color, , , width, height]) => color === '#f4ebc9' && width === 28 && height === 10))
})

test('the workshop hangs its planter only where it ends clear of the pressed plants', async () => {
  const { drawSurfaceBack } = await import('../src/surface.ts')
  const { themeFor } = await import('../src/themes.ts')
  const workshop = themeFor('workshop')
  /** Whether the room `width` wide has the hanging planter: its pot, 8 by 3, in the planters' color. */
  function hangs(width) {
    const calls = []
    const ctx = { fillStyle: '', clearRect() {}, fillRect(x, y, w, h) { calls.push([this.fillStyle, x, y, w, h]) } }
    drawSurfaceBack(ctx, 1, width, 100, [], workshop, [false])
    return calls.some(([color, , y, w, h]) => color === workshop.garden.pot && y === 8 && w === 8 && h === 3)
  }
  // Too narrow; one window with room to spare; two windows where the board would touch it; two windows, wide.
  assert.deepEqual([120, 144, 150, 164, 165, 215].map(hangs), [false, true, false, false, true, true])
})
