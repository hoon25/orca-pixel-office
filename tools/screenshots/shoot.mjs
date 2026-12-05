// Drives headless Chrome over the DevTools protocol: node shoot.mjs <plan.json>
import { spawn } from 'node:child_process'
import { writeFileSync, readFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
const plan = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const port = 9333
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shoot-'))}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0; const waiting = new Map()
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id) } }
const send = (method, params = {}) => new Promise((r) => { const n = ++id; waiting.set(n, (d) => { if (d.error) console.error(method, d.error.message); r(d.result) }); ws.send(JSON.stringify({ id: n, method, params })) })
await send('Page.enable'); await send('Runtime.enable')
for (const shot of plan) {
  await send('Emulation.setDeviceMetricsOverride', { width: shot.width, height: shot.height, deviceScaleFactor: shot.scale ?? 2, mobile: false })
  await send('Page.navigate', { url: shot.url }); await sleep(shot.wait ?? 1500)
  for (const act of shot.acts ?? []) {
    if (act.move) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: act.move[0], y: act.move[1] })
    if (act.click) { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: act.click[0], y: act.click[1], button: 'left', clickCount: 1 }) }
    for (const k of ['moveTo', 'clickTo']) if (act[k]) { const r = await send('Runtime.evaluate', { expression: act[k], returnByValue: true }); const [x, y] = r.result.value; await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); if (k === 'clickTo') for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }) }
    if (act.eval) { const r = await send('Runtime.evaluate', { expression: act.eval, awaitPromise: true, returnByValue: true }); if (act.log) console.log(shot.out, JSON.stringify(r?.result?.value)) }
    await sleep(act.wait ?? 300)
  }
  mkdirSync(dirname(shot.out), { recursive: true })
  for (let f = 0; f < (shot.frames ?? 1); f++) {
    const { data } = await send('Page.captureScreenshot', { format: 'png', ...(shot.clip ? { clip: { ...shot.clip, scale: 1 } } : {}) })
    writeFileSync(shot.frames ? shot.out.replace('.png', `-${String(f).padStart(2, '0')}.png`) : shot.out, Buffer.from(data, 'base64'))
    if (shot.frames) await sleep(shot.frameGap ?? 250)
  }
  console.log('shot', shot.out)
}
ws.close(); chrome.kill()
