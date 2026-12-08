// Two made-up bots for the click tests, with UUID ids as Orca gives them. Desk A works on item 7
// in its Home chat (a worker of it stopped at a prompt, in a terminal; PR #41 with an address),
// waits on item 8, handed over by Desk B for Desk B's item 3 and made in an earlier Home Chat that
// is closed now (PR #42 without an address), has item 9 planned that Desk B made for it in Desk
// B's own Home chat, which is open, and item 10 planned that Desk B handed over through a Run
// (its chat a `run:` address, no bot chat), works in a side chat no item belongs to, asks Desk B
// a question, and closed item 5 yesterday. Its worker belongs to a Run.

export const A = '3f1c2b9e-5d6a-4e7f-8a1b-2c3d4e5f6a70'
export const B = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b'
const HOME_A = '11111111-2222-4333-8444-555555555555'
const OLD_HOME_A = '11111111-2222-4333-8444-000000000000'
export const SIDE_A = '66666666-7777-4888-9999-aaaaaaaaaaaa'
const HOME_B = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff'
export const WORKER = 'worker-session-1'

const at = Date.parse('2026-12-04T09:00:00Z')

function agent(id, state, title, paneKey = `structured-agent-session-${id}:pane`) {
  return { orcaSessionId: id, kind: 'chat', agent: 'claude', state, worktreeId: `folder:${id}`, title, paneKey, updatedAt: at }
}

function chat(id, title, home, lastAsked = '') {
  return { id, title, home, closed: false, lastActivityAt: at, lastSaid: '', lastAsked }
}

function item(number, owner, status, extra = {}) {
  return {
    uid: `item-${owner.id}-${number}`,
    number,
    owner,
    title: `Item ${number}`,
    status,
    description: '',
    madeBy: null,
    question: null,
    wait: null,
    snoozedUntil: null,
    links: [],
    updatedAt: at,
    lastActivityAt: at,
    ...extra
  }
}

const DESK_A = { id: A, name: 'Desk A' }
const DESK_B = { id: B, name: 'Desk B' }

export function clicksOffice() {
  return {
    bots: [DESK_A, DESK_B],
    agents: [
      agent(HOME_A, 'working', 'Home'),
      agent(SIDE_A, 'working', 'Release notes'),
      agent(HOME_B, 'done', 'Home'),
      // The worker runs in a terminal: its pane is that terminal's tab and leaf.
      agent(WORKER, 'blocked', 'Checkout tests', 'tab-1:leaf-1')
    ],
    chats: {
      [DESK_A.name]: [chat(HOME_A, 'Home', true, 'Fix the coupon total'), chat(SIDE_A, 'Release notes', false, 'Tidy the release notes')],
      [DESK_B.name]: [chat(HOME_B, 'Home', true)]
    },
    items: {
      [DESK_A.name]: [
        item(7, DESK_A, 'in_progress', {
          title: 'Fix the coupon total',
          chat: { id: HOME_A, kind: 'chat', title: 'Home' },
          links: [
            { kind: 'dispatch', ref: 'ctx_1', title: 'Checkout tests', state: 'working', host: null, pr: null },
            { kind: 'pr', ref: 'acme/shop#41', pr: { ref: 'acme/shop#41', number: 41, state: 'OPEN', url: 'https://github.com/acme/shop/pull/41' } }
          ]
        }),
        item(8, DESK_A, 'waiting', {
          title: 'Sort the order list',
          wait: { text: 'design review' },
          chat: { id: OLD_HOME_A, kind: 'chat', title: 'Home' },
          madeBy: { botId: B, chatId: HOME_B, name: 'Desk B' },
          description: '상위 항목: item:3 (Desk B, Checkout)\n\nSort it newest first.',
          links: [{ kind: 'pr', ref: 'acme/shop#42', pr: { ref: 'acme/shop#42', state: 'DRAFT' } }]
        }),
        item(9, DESK_A, 'planned', {
          title: 'Check the coupon copy',
          chat: { id: HOME_B, kind: 'chat', title: 'Home' },
          madeBy: { botId: B, chatId: HOME_B, name: 'Desk B' }
        }),
        item(10, DESK_A, 'planned', {
          title: 'Count the coupon uses',
          chat: { id: 'run:run_1', kind: 'chat', title: 'Run' },
          madeBy: { botId: B, chatId: HOME_B, name: 'Desk B' }
        }),
        item(5, DESK_A, 'done', {
          title: 'Gift card balance',
          closedAt: at - 60 * 60 * 1000,
          closeNote: '',
          links: [
            {
              kind: 'dispatch',
              ref: 'ctx_0',
              title: 'Gift card',
              state: 'done',
              settledAt: at,
              report: { subject: 'Balance fixed' },
              pr: { ref: 'acme/shop#27', number: 27, state: 'MERGED', url: 'https://github.com/acme/shop/pull/27' }
            }
          ]
        })
      ],
      [DESK_B.name]: [item(3, DESK_B, 'in_progress', { title: 'Checkout', chat: { id: HOME_B, kind: 'chat', title: 'Home' } })]
    },
    dispatches: { ctx_1: { processIncarnation: `structured:${WORKER}`, runId: 'run-1' } },
    runs: [{ id: 'run-1', objective: 'Better checkout' }],
    tasks: { 'run-1': [{ status: 'completed' }, { status: 'pending' }] },
    terminals: [{ handle: 'term_1', tabId: 'tab-1', leafId: 'leaf-1', title: 'Checkout tests' }],
    messages: [
      { id: 'msg_1', from: `orca_session_id:${HOME_A}`, to: `orca_session_id:${HOME_B}`, type: 'question', subject: 'Which coupon API?', handled: false, payload: {} }
    ]
  }
}

/** Every element under `root` with the class `name` whose words include `text`. */
export function find(root, name, text = '') {
  return [...root.descendants()].filter((node) => node.classList.contains(name) && node.textContent.includes(text))
}

/** The links handed to the OS opener so far. */
export function opened(panel) {
  return panel.calls().filter((call) => call.startsWith('open '))
}
