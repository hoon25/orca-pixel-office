// Profile images come shrunk from the worker and are stored by bot and image version: an opening
// panel uses a stored one of the same version without asking, asks again once the image changes,
// and drops the stored images of bots that are gone.
import { mkdirSync, mkdtempSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { assert, test } from 'orca/testing'
import { shrinkPng } from '../worker/shrink.mjs'

/** A plain RGBA PNG, `width` × `height`, left half red and right half blue. */
function png(width, height) {
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rows.set(x < width / 2 ? [255, 0, 0, 255] : [0, 0, 255, 255], y * (width * 4 + 1) + 1 + x * 4)
    }
  }
  const chunk = (type, body) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(body.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(zlibCrc(Buffer.concat([Buffer.from(type, 'latin1'), body])))
    return Buffer.concat([length, Buffer.from(type, 'latin1'), body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

function zlibCrc(bytes) {
  let c = 0xffffffff
  for (const byte of bytes) {
    c ^= byte
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

/** The width and height a PNG `data:` URL says it has. */
function size(dataUrl) {
  const file = Buffer.from(dataUrl.split(',')[1], 'base64')
  return [file.readUInt32BE(16), file.readUInt32BE(20)]
}

test('a large image shrinks to its middle square; anything else passes as it is', () => {
  const shrunk = shrinkPng(png(600, 400))
  assert.deepEqual(size(`data:image/png;base64,${shrunk.toString('base64')}`), [128, 128])
  const small = png(100, 100)
  assert.equal(shrinkPng(small), small)
  const other = Buffer.from('not a png')
  assert.equal(shrinkPng(other), other)
})

test('a stored image of the same version is used without asking; a new one is asked for and stored', async () => {
  // The worker reads the bots' images from ~/.orca/bots, so HOME moves before it loads.
  process.env.HOME = mkdtempSync(join(tmpdir(), 'pixel-office-home-'))
  const folder = join(process.env.HOME, '.orca', 'bots', 'omega')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'bot.json'), JSON.stringify({ id: 'bot-1' }))
  const file = join(folder, 'avatar.png')
  writeFileSync(file, png(512, 512))
  const version = statSync(file).mtimeMs
  const { openPanel } = await import('./harness.mjs')
  const { office, statusEvent } = await import('./office.mjs')

  const panel = await openPanel(office(), undefined, {
    'avatar:bot-1': { avatar: version, dataUrl: 'data:image/png;base64,c3RvcmVk' },
    'avatar:bot-gone': { avatar: 1, dataUrl: 'data:image/png;base64,Z29uZQ==' }
  })
  assert.equal(panel.requests.includes('office.avatar'), false)
  assert.equal(panel.storage.values['avatar:bot-1'].dataUrl, 'data:image/png;base64,c3RvcmVk')
  assert.equal('avatar:bot-gone' in panel.storage.values, false)

  // The bot gets a new image: the next read asks for it, shrunk, and stores it over the old one.
  utimesSync(file, new Date(), new Date(Date.now() + 60_000))
  await panel.emit('agent.status.changed', statusEvent)
  await panel.settle()
  assert.equal(panel.requests.filter((name) => name === 'office.avatar').length, 1)
  const stored = panel.storage.values['avatar:bot-1']
  assert.equal(stored.avatar, statSync(file).mtimeMs)
  assert.deepEqual(size(stored.dataUrl), [128, 128])
})
