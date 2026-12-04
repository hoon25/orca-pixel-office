// Shrinks a bot's profile image to what the panel shows, with only Node's zlib: a PNG is read,
// cropped to its middle square, averaged down and written again. The panel shows it at most
// 64 CSS pixels wide (16 sprite pixels at 4×), so 128 pixels stays sharp on a 2× screen.
import { deflateSync, inflateSync } from 'node:zlib'

/** How wide (and tall) a shrunk image is. */
export const SHRUNK = 128

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
/** Channels per pixel by PNG color type: gray, RGB, palette, gray + alpha, RGBA. */
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }

/**
 * The image as a PNG at most `SHRUNK` wide, cut to its middle square. One this can not read (not
 * an 8-bit PNG, or interlaced), or one small enough already, comes back as it was.
 * @param {Buffer} file
 * @returns {Buffer}
 */
export function shrinkPng(file) {
  const image = readPng(file)
  if (!image || Math.min(image.width, image.height) <= SHRUNK) {
    return file
  }
  return writePng(SHRUNK, SHRUNK, squareDown(image, SHRUNK))
}

/**
 * @param {Buffer} file
 * @returns {{ width: number, height: number, rgba: Uint8Array } | null}
 */
function readPng(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) {
    return null
  }
  let header = null
  let palette = null
  let alpha = null
  const data = []
  for (let at = 8; at + 8 <= file.length; ) {
    const length = file.readUInt32BE(at)
    const type = file.toString('latin1', at + 4, at + 8)
    const body = file.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], color: body[9], interlace: body[12] }
    } else if (type === 'PLTE') {
      palette = body
    } else if (type === 'tRNS') {
      alpha = body
    } else if (type === 'IDAT') {
      data.push(body)
    } else if (type === 'IEND') {
      break
    }
    at += 12 + length
  }
  const channels = CHANNELS[header?.color]
  if (!header || header.depth !== 8 || header.interlace !== 0 || !channels || (header.color === 3 && !palette)) {
    return null
  }
  const { width, height, color } = header
  const raw = unfilter(inflateSync(Buffer.concat(data)), width, height, channels)
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0, j = 0; i < width * height; i++, j += channels) {
    const o = i * 4
    if (color === 6) {
      rgba.set(raw.subarray(j, j + 4), o)
    } else if (color === 2) {
      rgba.set(raw.subarray(j, j + 3), o)
      rgba[o + 3] = 255
    } else if (color === 3) {
      const index = raw[j]
      rgba.set(palette.subarray(index * 3, index * 3 + 3), o)
      rgba[o + 3] = alpha && index < alpha.length ? alpha[index] : 255
    } else {
      rgba[o] = rgba[o + 1] = rgba[o + 2] = raw[j]
      rgba[o + 3] = color === 4 ? raw[j + 1] : 255
    }
  }
  return { width, height, rgba }
}

/** Undoes each row's PNG filter. */
function unfilter(data, width, height, channels) {
  const stride = width * channels
  const out = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = data[y * (stride + 1)]
    const row = data.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const at = y * stride
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? out[at + x - channels] : 0
      const up = y > 0 ? out[at + x - stride] : 0
      const corner = y > 0 && x >= channels ? out[at + x - stride - channels] : 0
      const guess = filter === 1 ? left : filter === 2 ? up : filter === 3 ? (left + up) >> 1 : filter === 4 ? paeth(left, up, corner) : 0
      out[at + x] = (row[x] + guess) & 255
    }
  }
  return out
}

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

/**
 * The middle square of the image averaged down to `size` × `size`: each new pixel is the mean of
 * the source pixels it covers, weighted by how much of each it covers, colors weighted by alpha.
 */
function squareDown({ width, height, rgba }, size) {
  const side = Math.min(width, height)
  const left = Math.floor((width - side) / 2)
  const top = Math.floor((height - side) / 2)
  const spans = coverage(side, size)
  const out = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let total = 0
      for (const [sy, wy] of spans[y]) {
        for (const [sx, wx] of spans[x]) {
          const o = ((top + sy) * width + left + sx) * 4
          const w = wx * wy
          const wa = w * rgba[o + 3]
          r += rgba[o] * wa
          g += rgba[o + 1] * wa
          b += rgba[o + 2] * wa
          a += wa
          total += w
        }
      }
      const o = (y * size + x) * 4
      if (a > 0) {
        out[o] = Math.round(r / a)
        out[o + 1] = Math.round(g / a)
        out[o + 2] = Math.round(b / a)
      }
      out[o + 3] = Math.round(a / total)
    }
  }
  return out
}

/** For each of `size` new pixels along a side, the source pixels it covers and how much of each. */
function coverage(side, size) {
  const step = side / size
  return Array.from({ length: size }, (_, i) => {
    const start = i * step
    const end = start + step
    const spans = []
    for (let s = Math.floor(start); s < Math.ceil(end); s++) {
      spans.push([s, Math.min(end, s + 1) - Math.max(start, s)])
    }
    return spans
  })
}

/** An 8-bit RGBA PNG, every row Paeth-filtered. */
function writePng(width, height, rgba) {
  const stride = width * 4
  const rows = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const at = y * (stride + 1)
    rows[at] = 4
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[y * stride + x - 4] : 0
      const up = y > 0 ? rgba[(y - 1) * stride + x] : 0
      const corner = y > 0 && x >= 4 ? rgba[(y - 1) * stride + x - 4] : 0
      rows[at + 1 + x] = (rgba[y * stride + x] - paeth(left, up, corner)) & 255
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length)
  out.writeUInt32BE(body.length, 0)
  out.write(type, 4, 'latin1')
  body.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length)
  return out
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  return c >>> 0
})

function crc32(bytes) {
  let c = 0xffffffff
  for (const byte of bytes) {
    c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}
