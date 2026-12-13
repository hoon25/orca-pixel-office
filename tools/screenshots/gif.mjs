// Turns frames from plan-demo.json into a GIF: node gif.mjs <frames dir> <out.gif>
// Chrome takes each frame as fast as it can, so the time between frames varies; each frame is shown
// for as long as it was on screen (its file's write time), then the first 10 s are kept at 12 fps.
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
const [dir, out] = process.argv.slice(2)
const frames = readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => join(resolve(dir), f))
  .map((f) => ({ f, t: statSync(f).mtimeMs })).sort((a, b) => a.t - b.t)
const list = frames.map(({ f, t }, i) => `file '${f}'\nduration ${((frames[i + 1]?.t ?? t + 100) - t) / 1000}`).join('\n')
writeFileSync(join(dir, 'frames.txt'), list + `\nfile '${frames.at(-1).f}'\n`)
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'frames.txt'), '-t', '10',
  '-vf', 'fps=12,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', out], { stdio: 'inherit' })
