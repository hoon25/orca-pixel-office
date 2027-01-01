// Runs the real panel (src/panel.ts) against the real worker (worker/main.mjs) in plain Node: a
// small fake DOM, a clock the test moves, and a stand-in `orca` CLI (test/bin/orca) that reads
// the bots, agents and items from a JSON file the test rewrites.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mountWorker } from 'orca/testing'
import * as worker from '../worker/main.mjs'

const bin = fileURLToPath(new URL('./bin', import.meta.url))

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase()
    this.children = []
    this.className = ''
    this.dataset = {}
    this.style = { setProperty() {}, removeProperty() {} }
    this.hidden = false
    this.offsetTop = 0
    this.offsetHeight = 0
    this.scrollTop = 0
    this.listeners = {}
    this.attributes = {}
    this.calls = []
    const element = this
    this.classList = {
      contains: (name) => element.className.split(/\s+/).includes(name),
      add: (name) => element.classList.toggle(name, true),
      remove: (name) => element.classList.toggle(name, false),
      toggle(name, on) {
        const names = element.className.split(/\s+/).filter((n) => n && n !== name)
        if (on ?? !element.classList.contains(name)) {
          names.push(name)
        }
        element.className = names.join(' ')
      }
    }
  }
  get childElementCount() {
    return this.children.filter((child) => typeof child !== 'string').length
  }
  get textContent() {
    return this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join('')
  }
  set textContent(text) {
    this.children = text ? [String(text)] : []
  }
  append(...nodes) {
    this.children.push(...nodes)
  }
  prepend(...nodes) {
    this.children.unshift(...nodes)
  }
  /** Takes every child out first, as the browser does: one with the keyboard loses it, put back or not. */
  replaceChildren(...nodes) {
    if (document.activeElement !== this && this.contains(document.activeElement)) {
      document.activeElement = null
    }
    this.children = nodes
  }
  addEventListener(event, handler) {
    this.listeners[event] = handler
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value)
  }
  getAttribute(name) {
    return this.attributes[name] ?? null
  }
  contains(node) {
    return node === this || [...this.descendants()].includes(node)
  }
  focus() {
    document.activeElement = this
  }
  /** A <dialog>: `open` while shown. */
  showModal() {
    this.open = true
  }
  close() {
    this.open = false
  }
  /** A click focuses a button, as Chromium does. */
  click() {
    this.focus()
    this.listeners.click?.({ target: this, preventDefault() {}, stopPropagation() {} })
  }
  /** Every element under this one, depth first. */
  *descendants() {
    for (const child of this.children) {
      if (typeof child !== 'string') {
        yield child
        yield* child.descendants()
      }
    }
  }
  /** Only `.class` and tag selectors; the panel's other queries find nothing, which it handles. */
  querySelectorAll(selector) {
    const match = /^\.([\w-]+)$/.exec(selector)
    if (/^[a-z]+$/.test(selector)) {
      return [...this.descendants()].filter((node) => node.tagName === selector.toUpperCase())
    }
    return match ? [...this.descendants()].filter((node) => node.classList.contains(match[1])) : []
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null
  }
  closest() {
    return null
  }
  getContext() {
    const canvas = this
    return new Proxy(
      {},
      {
        get(target, key) {
          if (key === 'fillRect') {
            return (...rect) => canvas.calls.push([target.fillStyle, ...rect])
          }
          return key in target ? target[key] : () => {}
        },
        set(target, key, value) {
          target[key] = value
          return true
        }
      }
    )
  }
}

/**
 * Starts the panel and its worker on `state` (see test/bin/orca); once per test file. The clock starts at `now` and
 * moves only with `advance`; the panel's timers run as it passes their times. `stored` is what the
 * plugin's storage holds before the panel opens. With `settled` false it returns as soon as the
 * panel module has loaded, before its first read lands; `settle` then waits for it. `locale` is
 * Orca's UI language as the panel's frame gets it: Korean unless a test asks for another. With
 * `cli` false the worker finds no `orca` CLI at all: PATH holds an empty folder. Reading a stored
 * key in `slow` waits for `storage.release`.
 */
export async function openPanel(state, now = Date.parse('2026-12-04T10:00:00Z'), stored = {}, { settled = true, locale = 'ko-KR', cli = true, unreadable = [], slow = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pixel-office-'))
  const file = join(dir, 'state.json')
  writeFileSync(file, JSON.stringify(state))
  writeFileSync(`${file}.calls`, '')
  writeFileSync(`${file}.hung`, '')
  process.env.FAKE_ORCA_STATE = file
  process.env.PATH = cli ? `${bin}:${process.env.PATH}` : mkdtempSync(join(tmpdir(), 'pixel-office-path-'))

  let clock = now
  Date.now = () => clock
  const timers = []
  globalThis.setInterval = (fn, ms) => {
    const timer = { fn, ms, due: clock + ms }
    timers.push(timer)
    return timer
  }
  globalThis.clearInterval = (timer) => {
    const at = timers.indexOf(timer)
    if (at !== -1) {
      timers.splice(at, 1)
    }
  }

  const ids = ['office', 'roomwrap', 'up', 'down', 'labels', 'tip', 'note', 'counts', 'tasks', 'updated', 'portraits', 'menu', 'empty', 'bgdialog', 'bgfile', 'tabs', 'byitem']
  const byId = Object.fromEntries(ids.map((id) => [id, new FakeElement('div')]))
  byId.menu.hidden = true
  byId.gear = new FakeElement('button')
  // The room (and its blinking floors) at the back; the bots, and the pointer, on the front layer.
  const room = new FakeElement('canvas')
  const desks = new FakeElement('canvas')
  Object.assign(byId, { room, desks })
  let look = 'light'
  /** The page's own properties: the photo and how it is laid on <html>, Orca's colors laid over on <body>. */
  const rootStyle = {}
  const bodyStyle = {}
  const styleOf = (values) => ({
    setProperty: (name, value) => {
      values[name] = value
    },
    removeProperty: (name) => {
      delete values[name]
    }
  })
  globalThis.document = {
    getElementById: (id) => byId[id],
    querySelector: () => null,
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_, tag) => new FakeElement(tag),
    activeElement: null,
    // Orca keeps its look as a `light` or `dark` class on <html>; `setOrcaLook` changes it.
    documentElement: { style: styleOf(rootStyle), dataset: {}, classList: { contains: (name) => name === look } },
    body: { style: styleOf(bodyStyle) },
    hidden: false,
    addEventListener: (event, handler) => {
      documentListeners[event] = handler
    }
  }
  const documentListeners = {}
  const windowListeners = {}
  // The panel's frame: the room is sized from this and the number of bots only.
  globalThis.window = {
    innerWidth: 400,
    innerHeight: 1000,
    addEventListener: (event, handler) => {
      windowListeners[event] = handler
    }
  }
  // An image counts as loaded once it has a `src`, as a `data:` URL soon does in the browser.
  globalThis.Image = class extends FakeElement {
    constructor() {
      super('img')
    }
    get complete() {
      return Boolean(this.src)
    }
    get naturalWidth() {
      return this.src ? 128 : 0
    }
  }

  // The OS opener is run by its full path; here the stand-in in test/bin runs instead.
  worker.openWith.opener = (url) => [join(bin, 'open'), [url]]
  const host = await mountWorker(worker)
  let inFlight = 0
  /** The name of each request the panel made of its worker, in order. */
  const requests = []
  const listeners = {}
  /** The addresses the panel asked Orca to open in the browser. */
  const browsed = []
  globalThis.orca = {
    locale,
    shell: {
      async openExternal(url) {
        browsed.push(url)
      }
    },
    plugin: {
      request(name, input) {
        requests.push(name)
        inFlight++
        return host.request(name, input).finally(() => inFlight--)
      }
    },
    on: (event, handler) => {
      ;(listeners[event] ??= []).push(handler)
    },
    settings: {
      get: async (key) => settings.values[key] ?? null,
      async set(key, value) {
        settings.sets.push([key, value])
        if (settings.refuse) {
          throw new Error(settings.refuse)
        }
        changeSetting(key, value)
      },
      onDidChange: (handler) => settingListeners.push(handler)
    },
    storage: {
      async get(key) {
        if (storage.unreadable.includes(key)) {
          throw new Error('storage is broken')
        }
        if (slow.includes(key)) {
          await released
        }
        return storage.values[key] ?? null
      },
      async set(key, value) {
        storage.writes.push(['set', key, value])
        if (storage.refuse) {
          throw new Error(storage.refuse)
        }
        storage.values[key] = value
      },
      async delete(key) {
        storage.writes.push(['delete', key])
        if (storage.refuse) {
          throw new Error(storage.refuse)
        }
        delete storage.values[key]
      },
      keys: async () => Object.keys(storage.values),
      onDidChange: (handler) => storageListeners.push(handler)
    }
  }
  const storageListeners = []
  /** The plugin's storage and each write to it; `refuse` makes writes fail with that message, and reading a key in `unreadable` fails. */
  const storage = { values: { ...stored }, writes: [], refuse: null, unreadable, release: null }
  const released = new Promise((resolve) => (storage.release = resolve))
  /** What the host stores; `refuse` makes `settings.set` fail with that message. */
  const settings = { values: {}, sets: [], refuse: null }
  const settingListeners = []
  function changeSetting(key, value) {
    settings.values[key] = value
    for (const handler of settingListeners) {
      handler({ key })
    }
  }

  /** Waits until no request is out and the panel has drawn what came back. */
  async function settle() {
    for (let quiet = 0; quiet < 3; ) {
      await new Promise((resolve) => setImmediate(resolve))
      quiet = inFlight === 0 ? quiet + 1 : 0
    }
  }

  // The panel starts when its module loads, so a test file opens one panel only: each file runs
  // in its own process.
  await import('../src/panel.ts')
  if (settled) {
    await settle()
  }

  const panel = {
    byId,
    room,
    settings,
    storage,
    rootStyle,
    bodyStyle,
    /** Changes a stored value the way another panel of the plugin does, and tells this one. */
    async setInStorage(key, value) {
      if (value === null) {
        delete storage.values[key]
      } else {
        storage.values[key] = value
      }
      for (const handler of storageListeners) {
        handler({ key })
      }
      await settle()
    },
    /** Changes a setting the way Orca's Settings screen does. */
    async setInSettings(key, value) {
      changeSetting(key, value)
      await settle()
    },
    /** Delivers a window event (`pointerdown`, `keydown`) as the browser would. */
    async dispatch(event, payload) {
      windowListeners[event]?.({ preventDefault() {}, ...payload })
      await settle()
    },
    /** Clicks an element and waits for what it started. */
    async click(element) {
      element.click()
      await settle()
    },
    /** Replaces part of the state the stand-in CLI answers from. */
    update(change) {
      Object.assign(state, change(state) ?? {})
      writeFileSync(file, JSON.stringify(state))
    },
    /** Moves the clock, running each panel timer that comes due, and waits for what they started. */
    async advance(ms) {
      const end = clock + ms
      for (;;) {
        const next = timers.filter((timer) => timer.due <= end).sort((a, b) => a.due - b.due)[0]
        if (!next) {
          break
        }
        clock = next.due
        next.due += next.ms
        next.fn()
        await settle()
      }
      clock = end
    },
    /** Hides or shows the panel as the browser does: `document.hidden`, then `visibilitychange`. */
    async setHidden(hidden) {
      document.hidden = hidden
      documentListeners.visibilitychange?.()
      await settle()
    },
    /** Delivers an Orca event as the host would. */
    async emit(event, payload) {
      for (const handler of listeners[event] ?? []) {
        handler(payload)
      }
      await settle()
    },
    /** Moves the pointer over bot number `index`'s desk. */
    hover(index) {
      const event = { offsetX: 10 * 3, offsetY: (24 + index * 52 + 20) * 3 }
      desks.listeners.pointermove(event)
    },
    /** Clicks bot number `index`'s character and waits for what it started. */
    async clickBot(index) {
      desks.listeners.click({ offsetX: 10 * 3, offsetY: (24 + index * 52 + 20) * 3 })
      await settle()
    },
    /** The mock Orca host the worker calls (`respond`, `callsOf`). */
    host: host.host,
    /** The summary line, the tooltip (when shown) and the list under the room. */
    text() {
      return {
        counts: byId.counts.textContent,
        tip: byId.tip.hidden ? '' : byId.tip.textContent,
        tasks: byId.tasks.textContent
      }
    },
    /** Switches Orca between its `light` and `dark` looks, as the host does: the class first, then the `theme` event. */
    async setOrcaLook(next) {
      look = next
      await panel.emit('theme', { colorScheme: next })
    },
    /** Whether the last frame drew a row's blinking floor, over the next blink-lit frames. */
    async flashing() {
      let seen = false
      // Three frames on, three off: six frames always include a lit one.
      for (let i = 0; i < 6; i++) {
        room.calls = []
        await panel.advance(160)
        // The blink in the light and dark modes.
        seen ||= room.calls.some(([color]) => ['#f8cfd066', '#3a2a3166'].includes(color))
      }
      return seen
    },
    requests,
    /** Asks the worker directly, as the panel does. */
    request: (name, input) => host.request(name, input),
    browsed,
    settle,
    /** The `orca` commands run so far. */
    calls() {
      return readFileSync(`${file}.calls`, 'utf8').split('\n').filter(Boolean)
    },
    /** The process ids of the `orca` commands that hung (`state.hang`, see test/bin/orca). */
    hung() {
      return readFileSync(`${file}.hung`, 'utf8').split('\n').filter(Boolean).map(Number)
    }
  }
  return panel
}
