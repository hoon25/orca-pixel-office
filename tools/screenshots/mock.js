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
  const settings = { theme: q.get('theme') || 'office', character: q.get('character') || 'pixel' }
  const listeners = []
  const store = new Map()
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
