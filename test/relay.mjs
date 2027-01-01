// Made-up bots whose items are made for one another's, for the 'By item' view's tests, and readers
// for what the view shows.
import { find } from './clicks.mjs'

export const NOW = Date.parse('2026-12-04T10:00:00Z')
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const id = (n) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`
export const ATLAS = { id: id(1), name: 'Atlas' }
export const JUNO = { id: id(2), name: 'Juno' }
export const PICO = { id: id(3), name: 'Pico' }

/**
 * A row of `orca bot item list`: `above` the number on its description's first line, `by` the bot
 * that made it, `ago` how many minutes ago it moved (and closed, when it is over).
 */
export function row(number, status, { above, by, ago = 10, text, workers = [], ...more } = {}) {
  const time = NOW - ago * MINUTE
  const over = status === 'done' || status === 'canceled'
  return {
    uid: `item-${number}`,
    number,
    title: `Item ${number}`,
    status,
    description: text ?? (above ? `상위 항목: item:${above}` : ''),
    madeBy: by ? { botId: by.id, name: by.name } : null,
    question: null,
    wait: null,
    snoozedUntil: null,
    links: workers.map((worker, i) => ({ kind: 'dispatch', ref: `ctx-${number}-${i}`, title: worker, state: 'working', host: null, pr: null })),
    updatedAt: time,
    lastActivityAt: time,
    ...(over ? { closedAt: time, closeNote: '' } : {}),
    ...more
  }
}

export const days = (n) => (n * DAY) / MINUTE

/** The office with each bot's items; a worker named `stuck…` is stopped at a prompt in terminal `term_<its name>`. */
export function relayOffice(items, more = {}) {
  const bots = [ATLAS, JUNO, PICO]
  const links = Object.values(items).flatMap((rows) => rows.flatMap((one) => one.links.filter((link) => link.kind === 'dispatch')))
  return {
    bots,
    agents: links.map((link) => ({ orcaSessionId: link.title, state: link.title.startsWith('stuck') ? 'blocked' : 'working', title: link.title, paneKey: `${link.title}:leaf`, updatedAt: NOW })),
    chats: {},
    items,
    dispatches: Object.fromEntries(links.map((link) => [link.ref, { processIncarnation: `structured:${link.title}`, runId: null }])),
    terminals: links.map((link) => ({ handle: `term_${link.title}`, tabId: link.title, leafId: 'leaf' })),
    ...more
  }
}

/** The switch's two buttons and the one that folds every group. */
export const byBot = (panel) => find(panel.byId.tabs, 'view')[0]
export const byItem = (panel) => find(panel.byId.tabs, 'view')[1]
export const foldAll = (panel) => find(panel.byId.tabs, 'fold-all')[0]

/** The groups' cards, top first. */
export const cards = (panel) => find(panel.byId.byitem, 'rq')
export const titles = (panel) => cards(panel).map((card) => card.querySelector('.rq-head').querySelector('.title').textContent)
/** Each item line under `root`: `chip title tail`. */
export const lines = (root) =>
  find(root, 'task').filter((line) => line.querySelector('.state')).map((line) => line.children.map((part) => part.textContent).join(' | '))
export const nows = (root) => find(root, 'now').map((line) => line.children.map((part) => part.textContent).join(' | '))
export const notice = (panel) => {
  const [line] = find(panel.byId.byitem, 'notice')
  return line.hidden ? '' : line.textContent
}
export const empty = (panel) => !find(panel.byId.byitem, 'none')[0].hidden
/** How many times the panel made a request. */
export const asked = (panel, name) => panel.requests.filter((one) => one === name).length

/** Every text the groups' column has shown from now on. */
export function watch(panel) {
  const [main] = find(panel.byId.byitem, 'main')
  const shown = []
  const replace = main.replaceChildren
  main.replaceChildren = function (...nodes) {
    replace.call(this, ...nodes)
    shown.push(this.textContent)
  }
  return shown
}
