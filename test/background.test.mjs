// The background photo's rules that need no page: reading the settings, the size the copy is
// shrunk to, the steps tried to fit it in one stored value, whether a photo is light, and which
// stored records are shown.
import { assert, test } from 'orca/testing'

globalThis.orca ??= { locale: 'ko-KR' }
const { DEFAULT_LOOK, STORED_LIMIT, encodeSteps, firstFit, fits, isLight, readLook, readStored, screenDark, shrinkSize, wash, cssPosition } =
  await import('../src/background.ts')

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

test('the copy is tried at 1440px first, then at a lower quality, then smaller down to 480px, then coarser', () => {
  const steps = encodeSteps(4000, 3000)
  assert.deepEqual(steps.slice(0, 3), [
    { side: 1440, quality: 0.82 },
    { side: 1440, quality: 0.7 },
    { side: 1260, quality: 0.7 }
  ])
  const sized = steps.filter((step) => step.quality === 0.7)
  assert.ok(sized.every((step, i) => i === 0 || step.side < sized[i - 1].side))
  const smallest = sized.at(-1).side
  assert.ok(smallest >= 480 && smallest * 0.875 < 480)
  // Past 480px: lower qualities at that side, then halves at the lowest, down to 16px.
  assert.deepEqual(steps.slice(steps.indexOf(sized.at(-1)) + 1), [
    { side: smallest, quality: 0.5 },
    { side: smallest, quality: 0.3 },
    { side: smallest, quality: 0.1 },
    { side: smallest, quality: 0 },
    { side: 246, quality: 0 },
    { side: 123, quality: 0 },
    { side: 61, quality: 0 },
    { side: 30, quality: 0 }
  ])
  // A photo smaller than 1440px starts at its own size.
  assert.deepEqual(encodeSteps(800, 540)[0], { side: 800, quality: 0.82 })
  // One under 480px starts at its size and goes coarser from there.
  assert.deepEqual(encodeSteps(300, 200).slice(0, 5), [
    { side: 300, quality: 0.82 },
    { side: 300, quality: 0.5 },
    { side: 300, quality: 0.3 },
    { side: 300, quality: 0.1 },
    { side: 300, quality: 0 }
  ])
  assert.equal(encodeSteps(300, 200).at(-1).side, 18)
})

/**
 * The size Orca's panel bridge gives a message before it lets it through (it refuses one over
 * 65,536): Orca 1.4.308, app.asar `out/renderer/assets/use-plugin-frame-entry-*.js`, function `Hn`.
 * Strings count their UTF-8 bytes, numbers 8, booleans and null 1, each object key 4 plus its bytes.
 */
function bridgeBytes(value) {
  if (value === null || typeof value === 'boolean') return 1
  if (typeof value === 'number') return 8
  if (typeof value === 'string') return new TextEncoder().encode(value).length
  if (Array.isArray(value)) return 8 + value.reduce((sum, one) => sum + 4 + bridgeBytes(one), 0)
  return Object.entries(value).reduce((sum, [key, one]) => sum + 4 + bridgeBytes(key) + bridgeBytes(one), 0)
}

/** The message a panel's `orca.storage.set(key, value)` sends to Orca. */
function setMessage(key, value) {
  return { orca: 1, kind: 'req', id: 123_456, method: 'storage.set', params: { key, value } }
}

/** A record whose JSON is exactly `bytes` long, named `name`. */
function recordOf(bytes, name = 'photo.png') {
  const empty = { version: 1, dataUrl: 'data:image/webp;base64,', width: 1440, height: 960, light: true, name }
  const pad = bytes - new TextEncoder().encode(JSON.stringify(empty)).length
  return { ...empty, dataUrl: empty.dataUrl + 'A'.repeat(pad) }
}

test("a record fits up to the limit, one byte over does not, and at the limit Orca's bridge still lets it through", () => {
  assert.equal(STORED_LIMIT, 64_512)
  const at = recordOf(STORED_LIMIT)
  assert.equal(fits(at), true)
  assert.equal(fits(recordOf(STORED_LIMIT + 1)), false)
  assert.ok(bridgeBytes(setMessage('background', at)) <= 65_536)
  // The longest name kept, 200 characters of three bytes each, counts in the record and still fits.
  const named = recordOf(STORED_LIMIT, '배'.repeat(200))
  assert.equal(fits(named), true)
  assert.ok(bridgeBytes(setMessage('background', named)) <= 65_536)
  // The 1.4.0 limit, 256 KiB of JSON, is far past what the bridge takes.
  assert.ok(bridgeBytes(setMessage('background', recordOf(262_144 - 1_024))) > 65_536)
})

/** A stand-in encoder: a data URL of `perPixel(quality)` base64 characters for each pixel. */
function encoder(perPixel) {
  const calls = []
  const encode = (size, quality) => {
    calls.push({ ...size, quality })
    return 'data:image/webp;base64,' + 'A'.repeat(Math.ceil(size.width * size.height * perPixel(quality)))
  }
  return { encode, calls }
}

test('the first copy that fits is kept: a large photo at 1440px when it fits, smaller when it does not', () => {
  const about = { light: false, name: 'big.png' }
  // Fits at once.
  const light = encoder(() => 0.01)
  const kept = firstFit(4000, 3000, light.encode, about)
  assert.deepEqual([kept.width, kept.height], [1440, 1080])
  assert.equal(light.calls.length, 1)
  // Just over at 1440px and quality 0.82, just under at 0.7.
  const pixels = 1440 * 1080
  const edge = encoder((quality) => (quality === 0.82 ? (STORED_LIMIT + 1) / pixels : (STORED_LIMIT - 200) / pixels))
  const second = firstFit(4000, 3000, edge.encode, about)
  assert.deepEqual(edge.calls.map((call) => call.quality), [0.82, 0.7])
  assert.deepEqual([second.width, second.height], [1440, 1080])
  assert.ok(fits(second))
  // Too much at 1440px for any quality: kept smaller, still above 480px.
  const busy = encoder((quality) => 0.06 * (quality + 0.2))
  const smaller = firstFit(4000, 3000, busy.encode, about)
  assert.ok(smaller.width < 1440 && smaller.width >= 480, String(smaller.width))
  assert.ok(fits(smaller))
  assert.deepEqual(smaller, { ...smaller, version: 1, light: false, name: 'big.png' })
})

test('a photo that does not fit even at 480px and quality 0.7 is still kept, coarser or smaller', () => {
  const about = { light: null, name: 'noise.png' }
  // Fits at 480px only at quality 0.1.
  const grainy = encoder((quality) => (quality > 0.1 ? 1 : 0.2))
  const coarse = firstFit(4000, 3000, grainy.encode, about)
  assert.ok(Math.max(coarse.width, coarse.height) >= 480 && Math.max(coarse.width, coarse.height) * 0.875 < 480)
  assert.equal(grainy.calls.at(-1).quality, 0.1)
  // Fits only once it is a few hundred pixels: halved at quality 0 until it does.
  const worst = encoder(() => 1)
  const tiny = firstFit(4000, 3000, worst.encode, about)
  assert.ok(fits(tiny))
  assert.ok(tiny.width * tiny.height <= STORED_LIMIT)
  assert.equal(worst.calls.at(-1).quality, 0)
  // A photo under 480px to begin with goes the same way.
  const small = firstFit(300, 200, encoder((quality) => (quality > 0 ? 2 : 1)).encode, about)
  assert.ok(fits(small))
  // Nothing fits at all: none.
  assert.equal(firstFit(4000, 3000, () => 'data:image/webp;base64,' + 'A'.repeat(STORED_LIMIT), about), null)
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
