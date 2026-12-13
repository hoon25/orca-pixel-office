// Stand-in for Orca's panel host: fake bots from data.js, settings from the URL.
document.write('<script src="data.js"><\/script><script src="avatars.js"><\/script>')
;(() => {
  const q = new URLSearchParams(location.search)
  const dark = q.get('ui') !== 'light'
  const vars = dark
    ? { background: '#1c1d21', foreground: '#e3e4e8', 'muted-foreground': '#9a9ca5', border: '#3a3b42', popover: '#2a2b31', 'popover-foreground': '#e3e4e8', accent: '#ffffff18', ring: '#7fb8ff' }
    : { background: '#ffffff', foreground: '#1f2328', 'muted-foreground': '#6b7280', border: '#d5d8de', popover: '#ffffff', 'popover-foreground': '#1f2328', accent: '#0000000f', ring: '#3b82f6' }
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(`--orca-${k}`, v)
  // Orca keeps its look as a class on <html>; Office (New) follows it.
  document.documentElement.classList.add(dark ? 'dark' : 'light')
  const settings = { theme: q.get('theme') || 'office', character: q.get('character') || 'pixel', screen: q.get('screen') || 'orca' }
  const listeners = []
  const store = new Map()
  // photo=lake|harbor|weave lays a test image drawn here behind the panel, as one picked under the gear would be.
  if (q.get('photo')) store.set('background', testPhoto(q.get('photo')))
  function testPhoto(kind) {
    const c = document.createElement('canvas')
    c.width = 960
    c.height = 640
    const g = c.getContext('2d')
    if (kind === 'weave') {
      // Light and dark bands crossing: the busiest of the three.
      for (let y = 0; y < 640; y += 40) for (let x = 0; x < 960; x += 40) {
        g.fillStyle = (x / 40 + y / 40) % 2 ? '#e8dcc4' : '#3b4a5c'
        g.fillRect(x, y, 40, 40)
        g.fillStyle = (x / 40) % 3 ? '#c46a4a' : '#f4efe3'
        g.fillRect(x + 16, y, 8, 40)
      }
    } else {
      const lake = kind === 'lake'
      const sky = g.createLinearGradient(0, 0, 0, 640)
      sky.addColorStop(0, lake ? '#dfe9f2' : '#1b2230')
      sky.addColorStop(0.55, lake ? '#f6f1e6' : '#2c3445')
      sky.addColorStop(1, lake ? '#9fb7c9' : '#0f131b')
      g.fillStyle = sky
      g.fillRect(0, 0, 960, 640)
      g.fillStyle = lake ? '#7f97a8' : '#0a0d13'
      for (let x = 0; x < 960; x += 60) g.fillRect(x, 330 - ((x * 7) % 90), 50, 60 + ((x * 7) % 90))
      g.fillStyle = lake ? '#ffffff' : '#f2c46a'
      for (let y = 420; y < 640; y += 18) for (let x = (y % 36) * 2; x < 960; x += 70) g.fillRect(x, y, lake ? 40 : 6, 2)
    }
    return { version: 1, dataUrl: c.toDataURL('image/webp', 0.82), width: 960, height: 640, light: kind === 'lake', name: `${kind}.webp` }
  }
  const storeListeners = []
  window.orca = {
    locale: q.get('lang') === 'ko' ? 'ko-KR' : 'en',
    plugin: {
      async request(name, input) {
        const demo = window.DEMO(q.get('lang') || 'en', q.get('scene') || 'main')
        if (settings.character === 'image' || q.get('avatars')) demo.bots.forEach((b) => (b.avatar = 1))
        if (name === 'office.avatar' && window.AVATARS?.[input.botId]) return { dataUrl: window.AVATARS[input.botId] }
        if (name === 'office.bots' || name === 'office.rest') return { bots: demo.bots }
        if (name === 'office.needs') return { changed: false }
        if (name === 'office.history') return { items: demo.history[input.bot] || [] }
        if (name === 'office.open') return { opened: true }
        throw new Error('not in the demo')
      }
    },
    storage: {
      async get(k) { return store.get(k) },
      async set(k, v) { store.set(k, v); storeListeners.forEach((f) => f({ key: k })) },
      async keys() { return [...store.keys()] },
      async delete(k) { store.delete(k); storeListeners.forEach((f) => f({ key: k })) },
      onDidChange(f) { storeListeners.push(f) }
    },
    settings: {
      async get(k) { return settings[k] },
      async set(k, v) { settings[k] = v; listeners.forEach((f) => f({ key: k })) },
      onDidChange(f) { listeners.push(f) }
    },
    on() {}
  }
})()
