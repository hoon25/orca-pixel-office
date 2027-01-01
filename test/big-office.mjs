// Made-up offices too large for one stored value: bots as the worker reads them (src/protocol.ts),
// and the same as the stand-in `orca` CLI's state (test/bin/orca). Titles are 40 Korean
// characters, the longest texts the worker cuts to (120 characters) are full.

const TITLE = '가'.repeat(40)
const LONG = '나'.repeat(120)
const REPLY = '다'.repeat(60)

/** A bot's open item as the worker sends it: one worker and one PR, or a question when it needs you. */
export function itemOf(i, status = 'in_progress') {
  return {
    number: i + 1,
    title: TITLE,
    status,
    ask:
      status === 'needs_you'
        ? {
            text: LONG,
            decisions: Array.from({ length: 4 }, () => ({
              question: LONG,
              replies: Array.from({ length: 3 }, (_, r) => ({ label: REPLY, recommended: r === 0 }))
            }))
          }
        : null,
    wait: null,
    snoozedUntil: null,
    from: null,
    fromId: null,
    parent: null,
    above: i,
    traced: false,
    movedAt: 1_700_000_000_000,
    chatWorking: false,
    chatClosed: false,
    workers: status === 'needs_you' ? [] : [{ title: TITLE, waiting: false, session: 'session-1', since: 1 }],
    prs: status === 'needs_you' ? [] : [{ ref: `owner/repo#${i + 1}`, state: 'OPEN', url: `https://github.com/owner/repo/pull/${i + 1}` }]
  }
}

/** Bot number `b` with `items` open items, two working chats, two mails out and one Run. */
export function botOf(b, items = 0, status = 'in_progress') {
  return {
    id: `bot-${b}`,
    name: `봇${b}`,
    activity: 'working',
    needsYou: status === 'needs_you',
    needsSince: status === 'needs_you' ? 1 : null,
    snoozed: 0,
    lastActivityAt: 1,
    lastClosed: { title: TITLE, closedAt: 1, note: LONG },
    lastSaid: LONG,
    items: Array.from({ length: items }, (_, i) => itemOf(i, status)),
    chats: Array.from({ length: 2 }, (_, c) => ({ id: `chat-${b}-${c}`, title: TITLE, asked: LONG, said: LONG })),
    mail: Array.from({ length: 2 }, () => ({ toId: 'bot-0', to: '봇0', kind: 'question', subject: TITLE })),
    runs: [{ objective: LONG, done: 1, total: 3, gates: [LONG] }],
    avatar: null,
    error: null
  }
}

/** `count` bots with `items` open items each. */
export function botsOf(count, items = 0, status = 'in_progress') {
  return Array.from({ length: count }, (_, b) => botOf(b, items, status))
}

/**
 * The stand-in CLI's state for `count` bots with `items` open items each, every item with a
 * worker on a paired server (so the worker asks nothing more about it) and a PR. `name` makes each
 * bot's name.
 */
export function cliOffice(count, items, name = (b) => `봇${b}`) {
  const bots = Array.from({ length: count }, (_, b) => ({ id: `bot-${b}`, name: name(b) }))
  return {
    bots,
    agents: [],
    chats: Object.fromEntries(bots.map((bot) => [bot.name, []])),
    items: Object.fromEntries(
      bots.map((bot) => [
        bot.name,
        Array.from({ length: items }, (_, i) => ({
          uid: `${bot.id}-item-${i}`,
          number: i + 1,
          owner: { botId: bot.id, name: bot.name },
          title: TITLE,
          status: 'in_progress',
          madeBy: null,
          question: null,
          wait: null,
          snoozedUntil: null,
          links: [
            { kind: 'dispatch', ref: `${bot.id}-ctx-${i}`, title: TITLE, state: 'working', host: 'paired', pr: null },
            { kind: 'pr', ref: `owner/repo#${i + 1}`, pr: { ref: `owner/repo#${i + 1}`, state: 'OPEN', url: null } }
          ],
          updatedAt: 1,
          lastActivityAt: 1
        }))
      ])
    ),
    dispatches: {}
  }
}
