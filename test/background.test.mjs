// The background photo's rules that need no page: reading the settings, the size the copy is
// shrunk to, the steps tried to fit it in one stored value, whether a photo is light, and which
// stored records are shown.
import { assert, test } from 'orca/testing'

globalThis.orca ??= { locale: 'ko-KR' }
const { DEFAULT_LOOK, encodeSteps, isLight, readLook, readStored, screenDark, shrinkSize, wash, cssPosition } = await import('../src/background.ts')

test('the settings read whole: unknown or missing values take the defaults, numbers stay in range', () => {
  assert.deepEqual(readLook({}), DEFAULT_LOOK)
  assert.deepEqual(DEFAULT_LOOK, { screen: 'orca', fit: 'cover', position: 'center', blur: 2, shade: 18 })
  assert.deepEqual(
    readLook({ screen: 'dark', backgroundFit: 'contain', backgroundPosition: 'top-left', backgroundBlur: 99, backgroundShade: -5 }),
    { screen: 'dark', fit: 'contain', position: 'top-left', blur: 12, shade: 0 }
  )
  assert.deepEqual(readLook({ screen: 'auto', backgroundFit: 3, backgroundPosition: null, backgroundBlur: '4', backgroundShade: 40.6 }), {
    ...DEFAULT_LOOK,
    shade: 41
  })
  assert.equal(readLook({ backgroundBlur: Number.NaN }).blur, 2)
})

test('the screen mode follows Orca until it is set; light and dark win over Orca', () => {
  assert.equal(screenDark('orca', true), true)
  assert.equal(screenDark('orca', false), false)
  assert.equal(screenDark('light', true), false)
  assert.equal(screenDark('dark', false), true)
})

test('the veil and the anchor in CSS', () => {
  assert.equal(wash(18, false), 'rgba(248, 246, 238, 0.18)')
  assert.equal(wash(80, true), 'rgba(20, 22, 30, 0.8)')
  assert.equal(cssPosition('top-left'), 'top left')
  assert.equal(cssPosition('center'), 'center')
})

test('a copy is at most 1440px on its long side, keeps its shape, and a small photo keeps its size', () => {
  assert.deepEqual(shrinkSize(4000, 6000), { width: 960, height: 1440 })
  assert.deepEqual(shrinkSize(6000, 4000), { width: 1440, height: 960 })
  // A tall phone screenshot.
  assert.deepEqual(shrinkSize(1170, 2532), { width: 665, height: 1440 })
  assert.deepEqual(shrinkSize(800, 540), { width: 800, height: 540 })
  assert.deepEqual(shrinkSize(20000, 1), { width: 1440, height: 1 })
  assert.deepEqual(shrinkSize(3000, 2000, 1000), { width: 1000, height: 667 })
})

test('the copy is tried at 1440px first, then at a lower quality, then smaller down to 480px', () => {
  const steps = encodeSteps(4000, 3000)
  assert.deepEqual(steps.slice(0, 3), [
    { side: 1440, quality: 0.82 },
    { side: 1440, quality: 0.7 },
    { side: 1260, quality: 0.7 }
  ])
  assert.ok(steps.every((step, i) => i < 2 || step.side < steps[i - 1].side))
  assert.ok(steps.at(-1).side >= 480 && steps.at(-1).side * 0.875 < 480)
  // A photo smaller than 1440px starts at its own size.
  assert.deepEqual(encodeSteps(800, 540)[0], { side: 800, quality: 0.82 })
  // One under 480px is still kept, at its size.
  assert.deepEqual(encodeSteps(300, 200), [{ side: 300, quality: 0.82 }])
})

/** RGBA bytes of `count` pixels of one color. */
function pixels(count, [r, g, b, a]) {
  return Array.from({ length: count }, () => [r, g, b, a]).flat()
}

test('a photo is light when its mean luminance, by opacity, is over 0.28; a see-through one says nothing', () => {
  assert.equal(isLight(pixels(4, [255, 255, 255, 255])), true)
  assert.equal(isLight(pixels(4, [0, 0, 0, 255])), false)
  // Mid grey (sRGB 128) is luminance 0.216: dark. 150 is 0.305: light.
  assert.equal(isLight(pixels(4, [128, 128, 128, 255])), false)
  assert.equal(isLight(pixels(4, [150, 150, 150, 255])), true)
  assert.equal(isLight(pixels(4, [255, 255, 255, 0])), null)
  // A white mark on a black ground counts by how opaque each part is.
  assert.equal(isLight([...pixels(1, [255, 255, 255, 255]), ...pixels(3, [0, 0, 0, 255])]), false)
  assert.equal(isLight([...pixels(1, [0, 0, 0, 255]), ...pixels(3, [255, 255, 255, 0])]), false)
  assert.equal(isLight([...pixels(1, [255, 255, 255, 255]), ...pixels(3, [0, 0, 0, 0])]), true)
})

test('only a whole stored record of this version is shown', () => {
  const record = { version: 1, dataUrl: 'data:image/webp;base64,AAAA', width: 10, height: 8, light: true, name: 'a.png' }
  assert.deepEqual(readStored(record), record)
  assert.deepEqual(readStored({ ...record, light: 'yes', name: 3 }), { ...record, light: null, name: '' })
  for (const broken of [
    null,
    'text',
    [record],
    { ...record, version: 2 },
    { ...record, dataUrl: 'https://example.com/a.png' },
    { ...record, dataUrl: 'data:image/svg+xml;base64,AAAA' },
    // A quote or anything else past the base64 would end the CSS url("…") it goes into.
    { ...record, dataUrl: 'data:image/webp;base64,AAAA");background:url("x' },
    { ...record, dataUrl: 'data:image/webp;base64,' },
    { ...record, width: '10' }
  ]) {
    assert.equal(readStored(broken), null, JSON.stringify(broken))
  }
})
