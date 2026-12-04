// One bot, 오메가, for the approval tests: its Home chat, one item and the worker on it.
import { assert } from 'orca/testing'
import { openPanel } from './harness.mjs'

export const BOT = { id: 'bot-1', name: '오메가' }
export const HOME = 'chat-home'
export const WORKER = 'worker-1'

export function agent(id, state, title) {
  return { orcaSessionId: id, kind: 'chat', agent: 'claude', state, worktreeId: `folder:${id}`, title, updatedAt: Date.parse('2026-12-04T09:00:00Z') }
}

export function item(status, links = []) {
  return {
    uid: 'item-1',
    number: 1,
    owner: { botId: BOT.id, name: BOT.name },
    title: '버그 고치기',
    status,
    madeBy: null,
    question: status === 'needs_you' ? { gist: 'PR을 머지할까요?', decisions: [] } : null,
    wait: null,
    snoozedUntil: null,
    links,
    updatedAt: Date.parse('2026-12-04T08:00:00Z'),
    lastActivityAt: Date.parse('2026-12-04T08:00:00Z')
  }
}

export const dispatch = { kind: 'dispatch', ref: 'ctx_1', title: '워커 일', state: 'working', host: null, pr: null }

/** 오메가 with its Home chat done and one item whose worker is in `workerState`. */
export function office({ workerState = 'working', itemStatus = 'in_progress' } = {}) {
  return {
    bots: [BOT],
    agents: [agent(HOME, 'done', 'Home'), agent(WORKER, workerState, '워커 일')],
    chats: { [BOT.name]: [{ id: HOME, title: 'Home', home: true, lastActivityAt: Date.parse('2026-12-04T09:00:00Z'), lastSaid: '', lastAsked: '' }] },
    items: { [BOT.name]: [item(itemStatus, itemStatus === 'needs_you' ? [] : [dispatch])] },
    dispatches: { ctx_1: { processIncarnation: `structured:${WORKER}`, runId: null } }
  }
}

export function setWorker(state) {
  return (current) => ({ agents: current.agents.map((row) => (row.orcaSessionId === WORKER ? { ...row, state } : row)) })
}

export function setItem(status) {
  return (current) => ({ items: { [BOT.name]: [item(status, status === 'needs_you' ? [] : [dispatch])] } })
}

export const statusEvent = { workspaceId: null, paneKey: 'pane-1', state: 'working', receivedAt: 0 }

/** The panel with 오메가's worker stopped at a permission prompt: red, blinking, tooltip open. */
export async function stoppedWorker() {
  const panel = await openPanel(office())
  panel.update(setWorker('blocked'))
  await panel.emit('agent.status.changed', { ...statusEvent, state: 'blocked' })
  panel.hover(0)
  const red = panel.text()
  assert.match(red.counts, /확인 필요 1/)
  assert.match(red.tip, /워커 승인 대기/)
  assert.match(red.tasks, /승인 대기/)
  assert.ok(await panel.flashing(), 'the row blinks once the worker stops')
  return panel
}

export function assertCalm(panel) {
  const { counts, tip, tasks } = panel.text()
  assert.doesNotMatch(counts, /확인 필요/)
  assert.doesNotMatch(tip, /확인 필요|승인 대기|❗/)
  assert.doesNotMatch(tasks, /승인 대기|질문 대기/)
}
