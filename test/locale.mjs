// The panel in one language: one made-up bot, Pip, working on an item through a worker; then the
// worker stops at a permission prompt. What each language must show is in its own test file.
import { assert } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { agent, dispatch, HOME, item, setWorker, statusEvent, WORKER } from './office.mjs'

const BOT = { id: 'bot-1', name: 'Pip' }

function office() {
  return {
    bots: [BOT],
    agents: [agent(HOME, 'done', 'Home'), agent(WORKER, 'working', 'Write the tests')],
    chats: { [BOT.name]: [{ id: HOME, title: 'Home', home: true, lastActivityAt: Date.parse('2026-12-04T09:00:00Z'), lastSaid: '', lastAsked: '' }] },
    items: { [BOT.name]: [{ ...item('in_progress', [{ ...dispatch, title: 'Write the tests' }]), owner: { botId: BOT.id, name: BOT.name }, title: 'Tidy the docs' }] },
    dispatches: { ctx_1: { processIncarnation: `structured:${WORKER}`, runId: null } }
  }
}

/** Each setting's title and its rows, a checked row marked with ✓. */
function menuText(panel) {
  return panel.byId.menu.querySelectorAll('.section').filter((section) => section.querySelector('.section-title')).map((section) => ({
    title: section.querySelector('.section-title').textContent,
    rows: section
      .querySelectorAll('.option')
      .map((row) => (row.getAttribute('aria-checked') === 'true' ? `${row.textContent} ✓` : row.textContent))
  }))
}

/**
 * Opens the panel in `locale` and checks the words `words` names: on the summary, the tooltip,
 * the list, the last read's age, the gear and its menu, calm and then with the worker stopped.
 */
export async function checkWords(locale, words) {
  const panel = await openPanel(office(), undefined, {}, { locale })
  panel.hover(0)
  const calm = panel.text()
  assert.equal(calm.counts, words.allIdle)
  for (const text of words.calmTip) {
    assert.ok(calm.tip.includes(text), `the tooltip has ${text}: ${calm.tip}`)
  }
  for (const text of words.calmTasks) {
    assert.ok(calm.tasks.includes(text), `the list has ${text}: ${calm.tasks}`)
  }
  assert.equal(panel.byId.updated.textContent, words.justNow)

  panel.update(setWorker('blocked'))
  await panel.emit('agent.status.changed', { ...statusEvent, state: 'blocked' })
  panel.hover(0)
  const red = panel.text()
  assert.equal(red.counts, words.needsOne)
  assert.ok(red.tip.includes(words.stoppedTip), `the tooltip has ${words.stoppedTip}: ${red.tip}`)
  assert.ok(red.tasks.includes(words.stoppedTasks), `the list has ${words.stoppedTasks}: ${red.tasks}`)

  const { gear, menu } = panel.byId
  assert.equal(gear.title, words.gear)
  assert.equal(gear.getAttribute('aria-label'), words.settingsLabel)
  assert.equal(menu.getAttribute('aria-label'), words.settingsLabel)
  await panel.click(gear)
  assert.deepEqual(menuText(panel), words.menu)
  assert.equal(menu.querySelectorAll('.option').at(-1).textContent, `${words.seats}›`)
  return { panel, menu: menuText(panel) }
}
