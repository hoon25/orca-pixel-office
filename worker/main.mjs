// The plugin's worker. A panel cannot run programs, so it asks here for the bots, and the worker
// reads them with the `orca` CLI: the plugin host API has no bot methods yet.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir, platform } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { shrinkPng } from './shrink.mjs'

const run = promisify(execFile)

// The CLI the running Orca ships, so it works without `orca` on PATH; PATH otherwise.
const bundledCli = process.resourcesPath ? join(process.resourcesPath, 'bin', 'orca') : null
const cli = bundledCli && existsSync(bundledCli) ? bundledCli : 'orca'

/**
 * How long one `orca` command may take before it is killed and counts as failed. Each answers in
 * well under a second; this leaves room for a busy machine, and keeps a read that waits on a
 * stuck one from holding the panel's reads up for long.
 */
const CLI_TIMEOUT_MS = 10_000

/** What the panel gets when there is no `orca` CLI to run: `CLI_MISSING` in src/protocol.ts. */
const CLI_MISSING = 'cli-missing'

/** A bot that finished shows ✓ this long, then dozes. */
const DONE_SHOWN_MS = 10 * 60 * 1000

/** How much of a chat's last request and answer the panel gets: enough to tell the work apart. */
const CHAT_TEXT_MAX = 120

/** How much of a waiting item's reason, and of a quick reply's label, the panel gets. */
const WAIT_TEXT_MAX = 200
const REPLY_TEXT_MAX = 60

/** Agent mail read per refresh when looking for questions and handovers still out between bots. */
const MAIL_PAGE = 200

/** Closed items read per page when looking for the last one closed. */
const CLOSED_PAGE = 20

/** How far back a bot's '지난 일' goes, and how many closed items it reads at most. */
const HISTORY_MS = 7 * 24 * 60 * 60 * 1000
const HISTORY_PAGE = 50
const HISTORY_PAGES = 3

/** Which open item a bot shows first. */
const STATUS_ORDER = ['needs_you', 'in_progress', 'waiting', 'planned']

// Not an official API: Orca keeps each bot's files in a folder here, with the bot's id in bot.json.
const botsDir = join(homedir(), '.orca', 'bots')

/** @returns {Promise<Map<string, string>>} where each bot's profile image is, by bot id */
async function avatarFiles() {
  const files = new Map()
  for (const folder of await readdir(botsDir).catch(() => [])) {
    try {
      const { id } = JSON.parse(await readFile(join(botsDir, folder, 'bot.json'), 'utf8'))
      files.set(id, join(botsDir, folder, 'avatar.png'))
    } catch {
      // Not a bot's folder.
    }
  }
  return files
}

/** What `office.open` fails with when Orca lists no folder workspace for the bot: `NO_WORKSPACE` in src/protocol.ts. */
const NO_WORKSPACE = 'no-workspace'

/**
 * The id `workspace.open` takes for a bot's folder workspace (~/.orca/bots/<folder>), the one its
 * chats run in; null when the bot has no folder or Orca lists no folder workspace for it.
 * @param {import('orca/worker').OrcaWorkerApi} orca
 * @param {string} botId
 */
async function botWorkspace(orca, botId) {
  const avatar = (await avatarFiles()).get(botId)
  if (!avatar) {
    return null
  }
  const { workspaces } = await orca.host.call('workspace.list', {})
  return workspaces.find((row) => row.kind === 'folder' && resolve(row.path) === dirname(avatar))?.id ?? null
}

/** What a request to open something fails with when its bot id or item number is not one: `BAD_TARGET` in src/protocol.ts. */
const BAD_TARGET = 'bad-target'

/** What `office.item` fails with when no bot has an item of that number, and Orca's code for an unknown one: `NOT_FOUND` in src/protocol.ts. */
const NOT_FOUND = 'not_found'

/** What `office.terminal` fails with when no Orca terminal runs the worker's agent: `NO_TERMINAL` in src/protocol.ts. */
const NO_TERMINAL = 'no-terminal'

/** A bot's id and a chat's id are UUIDs (`orca bot list`, ~/.orca/bots/<folder>/bot.json, `orca bot chats`). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The link Orca opens a bot's home at, or one of its items with the chat the item belongs to; null
 * unless the bot id is a UUID and the item number, when there is one, a positive whole number. The
 * link is built here from those two only: nothing a panel sends goes into it as text.
 * @param {unknown} botId
 * @param {unknown} item
 */
export function orcaLink(botId, item) {
  if (typeof botId !== 'string' || !UUID.test(botId)) {
    return null
  }
  if (item === undefined || item === null) {
    return `orca://bot/${botId}`
  }
  return Number.isSafeInteger(item) && item > 0 ? `orca://bot/${botId}?botItem=${item}` : null
}

/**
 * The program, and its arguments, that hands a link to the app registered for it, as clicking it
 * would: no shell, the link one argument. The plugin host API opens only http, https and mailto.
 * @param {string} url
 * @param {string} os what `os.platform()` says
 * @param {Record<string, string | undefined>} env where Windows is installed (`SystemRoot`)
 * @returns {[string, string[]]}
 */
export function opener(url, os = platform(), env = process.env) {
  // By full path where the OS keeps it in one place, so a program of the same name earlier on PATH is not run.
  if (os === 'darwin') {
    return ['/usr/bin/open', [url]]
  }
  // What `start` does, without cmd.exe: cmd would read the link as a command line.
  if (os === 'win32') {
    return [`${env.SystemRoot || 'C:\\Windows'}\\System32\\rundll32.exe`, ['url.dll,FileProtocolHandler', url]]
  }
  // xdg-open lives in different folders on different distributions, so PATH finds it.
  return ['xdg-open', [url]]
}

/** The opener `openLink` runs; the tests point it at a stand-in that runs nothing. */
export const openWith = { opener }

/**
 * Opens a bot's home, or one of its items, in Orca; fails with `BAD_TARGET` before running
 * anything when the bot id or item number is not one.
 * @param {unknown} botId
 * @param {unknown} item
 */
async function openLink(botId, item) {
  const url = orcaLink(botId, item)
  if (!url) {
    throw new Error(BAD_TARGET)
  }
  const [command, args] = openWith.opener(url)
  try {
    await run(command, args, { timeout: CLI_TIMEOUT_MS, killSignal: 'SIGKILL' })
  } catch (error) {
    // What the opener said, rather than the whole command line.
    throw new Error(String(error.stderr ?? '').trim() || error.message)
  }
  return { opened: true }
}

/**
 * Gives one of a bot's chats its tab and makes it the active one: `orca bot chats open --focus`,
 * which takes the bot's name. Fails with `BAD_TARGET` unless both ids are UUIDs.
 * @param {unknown} botId
 * @param {unknown} chatId
 */
async function openChat(botId, chatId) {
  if (typeof botId !== 'string' || !UUID.test(botId) || typeof chatId !== 'string' || !UUID.test(chatId)) {
    throw new Error(BAD_TARGET)
  }
  const bot = (await orcaJson('bot', 'list')).bots.find((one) => one.id === botId)
  if (!bot) {
    throw new Error(BAD_TARGET)
  }
  await orcaJson('bot', 'chats', 'open', chatId, '--bot', bot.name, '--focus')
  return { opened: true }
}

/**
 * Shows the terminal a worker's agent runs in. `orca agent list` gives the agent's pane as
 * `<tab id>:<leaf id>`, `orca terminal list` each terminal's tab and leaf and its handle. An agent
 * that runs in a chat, not a terminal, has none: `NO_TERMINAL`.
 * @param {unknown} session the agent's Orca session id
 */
async function openTerminal(session) {
  const { agents } = await orcaJson('agent', 'list')
  const pane = agents.find((agent) => agent.orcaSessionId === session)?.paneKey
  const { terminals } = pane ? await orcaJson('terminal', 'list') : { terminals: [] }
  const terminal = terminals.find((one) => `${one.tabId}:${one.leafId}` === pane)
  if (!terminal) {
    throw new Error(NO_TERMINAL)
  }
  await orcaJson('terminal', 'switch', '--terminal', terminal.handle)
  return { opened: true }
}

/** The command `contributes.keybindings` binds a key to: shows the panel. */
const OPEN_PANEL = 'office.openPanel'

/**
 * Shows this plugin's panel in Orca's right sidebar, opening the sidebar if it is closed. The
 * plugin host API can neither show, close nor see a plugin's panel, so this only opens, with
 * `orca plugin open`, which takes the plugin's key (`<publisher>.<id>`: `local.pixel-office` for a
 * loaded folder). The worker is not told its key, so it looks for its own manifest id among the
 * running plugins.
 */
async function openPanel() {
  const { id } = JSON.parse(await readFile(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
  const { plugins } = await orcaJson('plugin', 'list')
  const self = plugins.find((plugin) => plugin.pluginKey === `${plugin.publisher}.${id}` && plugin.status === 'running')
  if (!self) {
    throw new Error(`orca plugin list: no running plugin with the id ${id}`)
  }
  await orcaJson('plugin', 'open', self.pluginKey, '--panel', 'office')
}

/** @param {string[]} args */
async function orcaJson(...args) {
  try {
    const { stdout } = await run(cli, [...args, '--json'], {
      maxBuffer: 16 * 1024 * 1024,
      timeout: CLI_TIMEOUT_MS,
      killSignal: 'SIGKILL'
    })
    return JSON.parse(stdout).result
  } catch (error) {
    // No `orca` to run: the panel says so in its own words.
    if (error.code === 'ENOENT') {
      throw new Error(CLI_MISSING)
    }
    // Killed at CLI_TIMEOUT_MS (a full output buffer kills it too, with a code of its own).
    if (error.killed && !error.code) {
      throw new Error(`orca ${args.join(' ')}: no answer in ${CLI_TIMEOUT_MS / 1000} s`)
    }
    // A failed command still prints its JSON, whose message says why (`No bot named …`).
    let message, code
    try {
      ;({ message, code } = JSON.parse(error.stdout).error)
    } catch {
      throw error
    }
    throw Object.assign(new Error(message), { code })
  }
}

/** Agent states that mean it waits on a person: a permission prompt, a question. */
const NEEDS_PERSON = ['blocked', 'waiting']

/**
 * What made each bot need its owner at the last read, so `office.needs` can check just that: the
 * Orca session ids of its stopped workers and chats, and the uids of its `needs_you` items by bot
 * name. Snoozed items are not in it.
 */
let needs = { sessions: new Set(), items: new Map() }

/** The agent and Run of each worker's dispatch, by dispatch id; a dispatch keeps both. */
const dispatches = new Map()
/** The same once answered, for a read that does not wait for `worker-show`. */
const knownDispatches = new Map()

/**
 * The Orca session id of the agent a dispatch runs and the Run it belongs to, each null when Orca
 * does not say. An item's dispatch link carries only the dispatch id (`ref`);
 * `orca orchestration worker-show --full` names its agent in `dispatch.processIncarnation` as
 * `structured:<orcaSessionId>`, and its Run in `dispatch.runId`.
 * @param {any} link
 * @returns {Promise<{ session: string | null, runId: string | null }>}
 */
function dispatchInfo(link) {
  if (!dispatches.has(link.ref)) {
    // A worker on a paired server would be asked about on that server; it falls back to its title.
    const info = link.host
      ? Promise.resolve({ session: null, runId: null })
      : orcaJson('orchestration', 'worker-show', '--dispatch', link.ref, '--full').then(
          (result) => ({
            session: /^structured:(.+)$/.exec(result.dispatch?.processIncarnation ?? '')?.[1] ?? null,
            runId: result.dispatch?.runId ?? null
          }),
          () => ({ session: null, runId: null })
        )
    dispatches.set(link.ref, info)
    // Only an answer is kept; a miss is asked again next time.
    info.then((known) => (known.session ? knownDispatches.set(link.ref, known) : dispatches.delete(link.ref)))
  }
  return dispatches.get(link.ref)
}

/**
 * What `dispatchInfo` already knows, without waiting: nothing yet for a dispatch not asked about
 * before, which it starts asking about.
 * @param {any} link
 * @returns {{ session: string | null, runId: string | null }}
 */
function knownDispatch(link) {
  void dispatchInfo(link)
  return knownDispatches.get(link.ref) ?? { session: null, runId: null }
}

/**
 * The `orca agent list` row of the agent a working dispatch runs; by title when Orca does not
 * name the agent and exactly one agent has the worker's title.
 * @param {any} link
 * @param {any[]} agents
 * @param {{ session: string | null }} info the dispatch's, from `dispatchInfo`
 */
function workerAgent(link, agents, { session }) {
  if (session) {
    return agents.find((agent) => agent.orcaSessionId === session) ?? null
  }
  const named = agents.filter((agent) => agent.title === link.title)
  return named.length === 1 ? named[0] : null
}

/**
 * @param {{ state: string, updatedAt: number }[]} agents the bot's own chats
 * @returns {import('../src/protocol').Activity}
 */
function activityOf(agents) {
  if (agents.some((agent) => agent.state === 'working')) {
    return 'working'
  }
  const now = Date.now()
  return agents.some((agent) => agent.state === 'done' && now - agent.updatedAt < DONE_SHOWN_MS)
    ? 'done'
    : 'idle'
}

/**
 * Until when the owner put an open item off, while that is still to come (ms); Orca keeps a past
 * `snoozedUntil` after the item wakes.
 * @param {any} item
 * @param {number} now
 */
function snoozedUntil(item, now) {
  return typeof item.snoozedUntil === 'number' && item.snoozedUntil > now ? item.snoozedUntil : null
}

/**
 * The number of the item a handed-over item was made for, by its description's first line:
 * exactly `상위 항목: item:<number>`, then the end of the line or a space; null otherwise.
 * @param {unknown} description
 */
function parentOf(description) {
  const first = typeof description === 'string' ? description.split('\n')[0].trim() : ''
  const number = Number(/^상위 항목: item:(\d+)(?:\s|$)/.exec(first)?.[1])
  return Number.isSafeInteger(number) && number > 0 ? number : null
}

/** @param {unknown} description */
function firstLine(description) {
  return typeof description === 'string' ? description.split('\n')[0].trim() : ''
}

/**
 * The number of the item any item was made for, whoever made it: `상위 항목: item:<number>` at the
 * start of its description, whatever but a digit follows; null otherwise. `parentOf` stays
 * stricter: what the '○○에게서 N건' chip opens depends on it.
 * @param {unknown} description
 */
export function aboveOf(description) {
  return itemNumber(Number(/^상위 항목: item:(\d+)(?!\d)/.exec(firstLine(description))?.[1]))
}

/**
 * Whether the description says whom the result goes back to, but that it was made for no item:
 * `상위 항목: 없음 — 결과는 …`.
 * @param {unknown} description
 */
export function tracedOf(description) {
  return /^상위 항목: 없음\s*[—–-]+\s*결과는\s/.test(firstLine(description))
}

/** @param {unknown} number */
function itemNumber(number) {
  return Number.isSafeInteger(number) && Number(number) > 0 ? Number(number) : null
}

/**
 * @param {any} item a row of `orca bot item list`
 * @param {string} botId the bot the item belongs to
 * @param {Map<string, any>} workers the agent row of each working dispatch, by dispatch id
 * @param {{ open: Set<string>, working: Set<string> }} chats the ids of the bot's chats `orca bot chats` lists, and of those working now
 * @param {number} now
 * @returns {import('../src/protocol').Item}
 */
function itemOf(item, botId, workers, chats, now) {
  // A PR is linked on its own, or comes with the worker that opened it.
  const prs = new Map()
  for (const link of item.links) {
    const ref = link.kind === 'pr' ? link.ref : link.pr?.ref
    if (ref) {
      const known = prs.get(ref)
      prs.set(ref, { ref, state: link.pr?.state ?? known?.state ?? null, url: link.pr?.url ?? known?.url ?? null })
    }
  }
  const handed = item.madeBy && item.madeBy.botId !== botId
  // The chat the item was made in. One `orca bot chats` does not list for this bot may be another
  // bot's (an item made with `--for bot:`): `closedElsewhere` decides once every bot is read.
  const chat = typeof item.chat?.id === 'string' ? item.chat.id : null
  return {
    number: itemNumber(item.number),
    title: item.title,
    status: item.status,
    ask: askOf(item),
    // What it waits on and what wakes it: `orca bot item set --status waiting --note`.
    wait: item.status === 'waiting' && item.wait?.text ? gist(item.wait.text, WAIT_TEXT_MAX) : null,
    snoozedUntil: snoozedUntil(item, now),
    // A bot can also make an item in another of its own chats; that is not a handover.
    from: handed ? item.madeBy.name : null,
    fromId: handed && typeof item.madeBy.botId === 'string' ? item.madeBy.botId : null,
    parent: handed ? parentOf(item.description) : null,
    above: aboveOf(item.description),
    traced: tracedOf(item.description),
    movedAt: item.updatedAt ?? item.lastActivityAt ?? null,
    chatWorking: chat !== null && chats.working.has(chat),
    chatClosed: chat !== null && !chats.open.has(chat),
    workers: workingLinks(item).map((link) => {
      const agent = workers.get(link.ref)
      return {
        title: link.title,
        waiting: NEEDS_PERSON.includes(agent?.state),
        session: agent?.orcaSessionId ?? null,
        since: typeof agent?.updatedAt === 'number' ? agent.updatedAt : null
      }
    }),
    prs: [...prs.values()]
  }
}

/**
 * The first meaningful line of a chat message, cut to `max` characters. Agent mail starts with a
 * `──── From: … ────` banner, then `Subject: …`, and may carry `[Reply: …]` and `[Agent mail …]`
 * lines: the banner and those lines go. The CLI can fold a message onto one line, running the
 * subject into the body; then only the `Subject:` label goes.
 * @param {string | null | undefined} text
 * @param {number} max
 */
function gist(text, max) {
  const lines = (text ?? '')
    .replace(/─{2,}[^─]*─{2,}/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const body = lines.find((line) => !/^(Subject:|\[Reply:|\[Agent mail)/i.test(line)) ?? lines[0] ?? ''
  const line = body.replace(/^Subject:\s*/i, '').replace(/\s+/g, ' ')
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/**
 * What a `needs_you` item asks its owner: the question's gist (or its text's first line) and each
 * decision with its quick replies, read only: the panel has no way to answer. Orca leaves
 * `decisions` out when there are none.
 * @param {any} item
 * @returns {import('../src/protocol').Ask | null}
 */
function askOf(item) {
  const question = item.status === 'needs_you' ? item.question : null
  if (!question) {
    return null
  }
  return {
    text: gist(question.gist || question.text, CHAT_TEXT_MAX),
    decisions: (question.decisions ?? []).map((decision) => ({
      question: gist(decision.question, CHAT_TEXT_MAX),
      replies: (decision.replies ?? []).map((reply) => ({
        label: gist(reply.label, REPLY_TEXT_MAX),
        recommended: reply.recommended === true
      }))
    }))
  }
}

/**
 * The item the bot closed last, done or canceled. Items come newest change first and an item
 * changes when it closes, so a page whose last row changed before the latest close found so far
 * holds nothing closed later: usually one page is enough.
 * @param {string} name the bot's name
 * @returns {Promise<import('../src/protocol').Closed | null>}
 */
async function lastClosed(name) {
  let best = null
  let cursor = null
  do {
    const page = await orcaJson(
      'bot', 'item', 'list', '--bot', name, '--status', 'done,canceled', '--limit', String(CLOSED_PAGE),
      ...(cursor ? ['--cursor', cursor] : [])
    )
    for (const item of page.items) {
      if (typeof item.closedAt === 'number' && item.closedAt > (best?.closedAt ?? 0)) {
        best = item
      }
    }
    const last = page.items.at(-1)
    cursor = best && last && last.updatedAt < best.closedAt ? null : page.nextCursor
  } while (cursor)
  return best && { title: best.title, closedAt: best.closedAt, note: gist(best.closeNote, CHAT_TEXT_MAX) }
}

/**
 * What a bot closed in the last seven days, closed last first. Items come newest change first and
 * an item changes when it closes, so a page whose last row changed before then holds the last
 * one needed; at most three pages are read.
 * @param {string} name the bot's name
 * @returns {Promise<import('../src/protocol').HistoryItem[]>}
 */
async function history(name) {
  const since = Date.now() - HISTORY_MS
  const rows = []
  let cursor = null
  for (let pages = 0; pages < HISTORY_PAGES; pages++) {
    const page = await orcaJson(
      'bot', 'item', 'list', '--bot', name, '--status', 'done,canceled', '--limit', String(HISTORY_PAGE),
      ...(cursor ? ['--cursor', cursor] : [])
    )
    rows.push(...page.items)
    const last = page.items.at(-1)
    cursor = last && last.updatedAt >= since ? page.nextCursor : null
    if (!cursor) {
      break
    }
  }
  return rows
    .filter((item) => typeof item.closedAt === 'number' && item.closedAt >= since)
    .sort((a, b) => b.closedAt - a.closedAt)
    .map(historyOf)
}

/**
 * @param {any} item a closed row of `orca bot item list`
 * @returns {import('../src/protocol').HistoryItem}
 */
function historyOf(item) {
  // The worker that settled last speaks for the item; one that has not reported says nothing.
  const reported = item.links
    .filter((link) => link.kind === 'dispatch' && link.report?.subject)
    .sort((a, b) => (b.settledAt ?? 0) - (a.settledAt ?? 0))[0]
  // A PR is linked on its own, or comes with the worker that opened it.
  const prs = new Map()
  for (const link of item.links) {
    const pr = link.pr ?? null
    const ref = link.kind === 'pr' ? link.ref : pr?.ref
    if (ref) {
      const known = prs.get(ref)
      prs.set(ref, {
        ref,
        number: pr?.number ?? known?.number ?? null,
        state: pr?.state ?? known?.state ?? null,
        url: pr?.url ?? known?.url ?? null
      })
    }
  }
  return {
    number: itemNumber(item.number),
    title: item.title,
    status: item.status,
    above: aboveOf(item.description),
    closedAt: item.closedAt,
    note: gist(item.closeNote, CHAT_TEXT_MAX),
    report: reported ? gist(reported.report.subject, CHAT_TEXT_MAX) : null,
    prs: [...prs.values()]
  }
}

/**
 * One item by its number, with the bot that has it. Fails with `BAD_TARGET` before running
 * anything when the number is not one, and with `NOT_FOUND` when no bot has such an item. An open
 * one comes without its workers and its chat's state, which only a whole read knows.
 * @param {unknown} number
 * @returns {Promise<{ botId: string, bot: string, item: import('../src/protocol').Item | import('../src/protocol').HistoryItem }>}
 */
async function itemByNumber(number) {
  if (itemNumber(number) === null) {
    throw new Error(BAD_TARGET)
  }
  const { item } = await orcaJson('bot', 'item', 'show', `item:${number}`).catch((error) => {
    throw error.code === NOT_FOUND ? new Error(NOT_FOUND) : error
  })
  const owner = item.assignee
  if (owner?.kind !== 'bot') {
    throw new Error(NOT_FOUND)
  }
  const closed = item.status === 'done' || item.status === 'canceled'
  const none = { open: new Set(), working: new Set() }
  return {
    botId: owner.botId,
    bot: owner.name,
    item: closed
      ? historyOf(item)
      : { ...itemOf(item, owner.botId, new Map(), none, Date.now()), workers: [], chatWorking: false, chatClosed: false }
  }
}

/** @param {any} item */
function workingLinks(item) {
  return item.links.filter((link) => link.kind === 'dispatch' && link.state === 'working')
}

/**
 * A bot whose chats or items could not be read: its name and why, nothing else; `'unknown'`
 * (`UNKNOWN_ERROR` in src/protocol.ts) when the error says nothing.
 * @param {any} bot a row of `orca bot list`
 * @param {unknown} error
 * @returns {import('../src/protocol').Bot}
 */
function unreadable(bot, error) {
  return {
    id: bot.id,
    name: bot.name,
    activity: 'idle',
    needsYou: false,
    needsSince: null,
    snoozed: 0,
    lastActivityAt: null,
    lastClosed: null,
    lastSaid: '',
    items: [],
    chats: [],
    mail: [],
    runs: [],
    avatar: null,
    error: gist(error instanceof Error ? error.message : String(error), CHAT_TEXT_MAX) || 'unknown'
  }
}

/**
 * A bot as read, with the addresses agent mail reaches it at: its chats, and the Runs its working
 * workers belong to (mail to `run:<id>` goes to that Run's coordinator); and what makes it need
 * its owner: its stopped workers' and chats' session ids, its `needs_you` items' uids.
 * @typedef {{ bot: import('../src/protocol').Bot, chatIds: string[], runIds: string[], stuckIds?: string[], needUids?: string[], elsewhere?: [import('../src/protocol').Item, string][] }} Read
 */

/**
 * The first part of a read, which every bot's status needs: `orca bot list`, `orca agent list`,
 * then each bot's chats, open items and image version. The agent mail and the Runs' objectives,
 * which only the rest needs, are asked for at the same time and come in `extras`.
 * @typedef {{ bot: any, chats: any[], items: any[], avatar: number | null, closed?: Promise<import('../src/protocol').Closed | null> }} Fetched
 * @returns {Promise<{ agents: any[], fetched: (Fetched | { bot: any, error: unknown })[], extras: Promise<[any[], Map<string, string>]> }>}
 */
async function readOffice() {
  const extras = Promise.all([
    // One read for every bot's mail; when it fails the bots show without it.
    orcaJson('orchestration', 'inbox', '--limit', String(MAIL_PAGE)).then(
      (result) => result.messages,
      () => []
    ),
    // The Runs' objectives, for the tooltip; a Run without one shows its id.
    orcaJson('orchestration', 'run-list').then(
      (result) => new Map(result.runs.map((run) => [run.id, run.objective])),
      () => new Map()
    )
  ])
  const [{ bots }, { agents }, avatars] = await Promise.all([orcaJson('bot', 'list'), orcaJson('agent', 'list'), avatarFiles()])
  // One bot that cannot be read (gone, or living on a paired server) leaves the others shown.
  const fetched = await Promise.all(bots.map((bot) => fetchBot(bot, avatars).catch((error) => ({ bot, error }))))
  return { agents, fetched, extras }
}

/**
 * The bots from `readOffice`. `quick` does not wait for anything more: a worker whose dispatch
 * was never asked about is found by its title only, and mail, Runs and what each bot closed last
 * stay empty. Otherwise it waits for all of that, and keeps what made each bot need its owner for
 * `office.needs`.
 * @param {Awaited<ReturnType<typeof readOffice>>} office
 * @param {boolean} quick
 * @returns {Promise<import('../src/protocol').Bot[]>}
 */
async function botsOf({ agents, fetched, extras }, quick) {
  const read = await Promise.all(
    fetched.map((one) =>
      'error' in one
        ? { bot: unreadable(one.bot, one.error), chatIds: [], runIds: [] }
        : readBot(one, agents, quick).catch((error) => ({ bot: unreadable(one.bot, error), chatIds: [], runIds: [] }))
    )
  )
  closedElsewhere(read)
  if (!quick) {
    const [messages, objectives] = await extras
    addMail(read, messages)
    await addRuns(read, objectives)
    needs = {
      sessions: new Set(read.flatMap((one) => one.stuckIds ?? [])),
      items: new Map(read.flatMap((one) => (one.needUids?.length ? [[one.bot.name, new Set(one.needUids)]] : [])))
    }
  }
  return read.map(({ bot }) => bot)
}

/**
 * An open item made in a chat its own bot does not list is closed only when no bot lists that
 * chat, which may be another bot's. Uses the chats every bot's read already has. A chat that is
 * not a bot chat's id (a handed-over item can carry `run:<id>`) is not one `orca bot chats`
 * lists, and Orca opens such an item with its bot's Home Chat, so it is not called closed; nor
 * is any while a bot could not be read, its chats unknown.
 * @param {Read[]} read
 */
function closedElsewhere(read) {
  const open = new Set(read.flatMap(({ chatIds }) => chatIds))
  const unknown = read.some(({ bot }) => bot.error !== null)
  for (const [item, chat] of read.flatMap(({ elsewhere }) => elsewhere ?? [])) {
    item.chatClosed = !unknown && UUID.test(chat) && !open.has(chat)
  }
}

/**
 * The rest of a read a panel asked for with `first`, by the panel that asked: `office.rest`
 * answers with it. One no panel took within `REST_KEEP_MS` is dropped (its panel closed first).
 * @type {Map<string, Promise<import('../src/protocol').Bot[]>>}
 */
export const rests = new Map()
/** How long the rest of a read waits for its panel's `office.rest`; an opening panel asks at once. */
const REST_KEEP_MS = 60_000

/**
 * Whether anything that made a bot need its owner at the last read has stopped: a stopped worker
 * or chat no longer `blocked`/`waiting` (or gone), or a `needs_you` item answered, closed or
 * snoozed. Reads only that: `orca agent list` when an agent was stopped, and each such bot's
 * `needs_you` items. The panel asks every few seconds while a bot needs its owner, because an
 * answered item sends no agent event, and reads everything again when this says so.
 * @returns {Promise<boolean>}
 */
async function needsChanged() {
  const { sessions, items } = needs
  const checks = [...items].map(async ([name, uids]) => {
    const page = await orcaJson('bot', 'item', 'list', '--bot', name, '--status', 'needs_you', '--limit', '100')
    const now = Date.now()
    const still = new Set(page.items.filter((item) => snoozedUntil(item, now) === null).map((item) => item.uid))
    return [...uids].some((uid) => !still.has(uid))
  })
  if (sessions.size > 0) {
    checks.push(
      orcaJson('agent', 'list').then(({ agents }) => {
        const stopped = new Set(agents.filter((agent) => NEEDS_PERSON.includes(agent.state)).map((agent) => agent.orcaSessionId))
        return [...sessions].some((id) => !stopped.has(id))
      })
    )
  }
  // A check that fails says nothing changed; the 15-second read still comes.
  return (await Promise.all(checks.map((check) => check.catch(() => false)))).some(Boolean)
}

/**
 * Gives each bot the questions and handovers it sent another bot that are still out: a question
 * no reply points back to (`payload.requestId`), a handover not yet picked up (`handled`). Items
 * handed over with `--for bot:` come as `msg_item_…` mail; the receiving bot already shows those
 * as "○○에게서 N건", so they are left out here.
 * @param {Read[]} read
 * @param {any[]} messages rows of `orca orchestration inbox`, newest first
 */
function addMail(read, messages) {
  const bots = new Map()
  for (const { bot, chatIds, runIds } of read) {
    chatIds.forEach((id) => bots.set(`orca_session_id:${id}`, bot))
    runIds.forEach((id) => bots.set(`run:${id}`, bot))
  }
  const answered = new Set(messages.map((message) => message.payload?.requestId).filter(Boolean))
  for (const message of messages) {
    const from = bots.get(message.from)
    const to = bots.get(message.to)
    if (!from || !to || from === to || message.id.startsWith('msg_item_')) {
      continue
    }
    const out =
      (message.type === 'question' && !answered.has(message.id)) || (message.type === 'handoff' && !message.handled)
    if (out) {
      from.mail.push({ toId: to.id, to: to.name, kind: message.type, subject: gist(message.subject, CHAT_TEXT_MAX) })
    }
  }
}

/**
 * Gives each bot the progress of the Runs its working workers belong to: tasks completed out of
 * all, and the decision gates still pending. A Run that cannot be read is left out.
 * @param {Read[]} read
 * @param {Map<string, string>} objectives each Run's objective, by Run id
 */
async function addRuns(read, objectives) {
  const ids = [...new Set(read.flatMap(({ runIds }) => runIds))]
  const runs = new Map(
    await Promise.all(ids.map(async (id) => [id, await runOf(id, objectives.get(id)).catch(() => null)]))
  )
  for (const { bot, runIds } of read) {
    bot.runs = runIds.flatMap((id) => runs.get(id) ?? [])
  }
}

/**
 * @param {string} id
 * @param {string | undefined} objective
 * @returns {Promise<import('../src/protocol').Run>}
 */
async function runOf(id, objective) {
  const [{ tasks }, { gates }] = await Promise.all([
    orcaJson('orchestration', 'task-list', '--run', id),
    orcaJson('orchestration', 'gate-list', '--run', id, '--status', 'pending')
  ])
  return {
    objective: gist(objective, CHAT_TEXT_MAX) || id,
    done: tasks.filter((task) => task.status === 'completed').length,
    total: tasks.length,
    gates: gates.map((gate) => gist(gate.question, CHAT_TEXT_MAX))
  }
}

/**
 * @param {any} bot a row of `orca bot list`
 * @param {Map<string, string>} avatars
 * @returns {Promise<Fetched>}
 */
async function fetchBot(bot, avatars) {
  const [{ chats }, { items }, avatar] = await Promise.all([
    orcaJson('bot', 'chats', '--bot', bot.name),
    // Open items only, newest change first.
    orcaJson('bot', 'item', 'list', '--bot', bot.name),
    // No folder or no image: `stat` fails and the bot is drawn without one.
    stat(avatars.get(bot.id) ?? '').then(
      (file) => file.mtimeMs,
      () => null
    )
  ])
  return { bot, chats, items, avatar }
}

/**
 * @param {Fetched} fetched
 * @param {any[]} agents the rows of `orca agent list`
 * @param {boolean} quick only what is known of each worker's dispatch, without asking
 * @returns {Promise<Read>}
 */
async function readBot(fetched, agents, quick) {
  const { bot, chats, items, avatar } = fetched
  // A chat's id is the Orca session id `orca agent list` gives its agent.
  const chatIds = new Set(chats.map((chat) => chat.id))
  const own = agents.filter((agent) => chatIds.has(agent.orcaSessionId))
  const links = items.flatMap(workingLinks)
  const infos = await Promise.all(links.map((link) => (quick ? knownDispatch(link) : dispatchInfo(link))))
  const workers = new Map(links.map((link, i) => [link.ref, workerAgent(link, agents, infos[i])]))
  const runIds = [...new Set(infos.flatMap(({ runId }) => runId ?? []))]
  const now = Date.now()
  // A worker stopped at a permission prompt needs the owner as much as an item does.
  const stuck = [...workers.values()].filter((agent) => NEEDS_PERSON.includes(agent?.state))
  const working = new Set(own.filter((agent) => agent.state === 'working').map((agent) => agent.orcaSessionId))
  const open = items.map((item) => itemOf(item, bot.id, workers, { open: chatIds, working }, now))
  // Items whose chat this bot does not list, with that chat; `closedElsewhere` looks in the other bots' chats.
  const elsewhere = open.flatMap((one, i) => (one.chatClosed ? [[one, items[i].chat.id]] : []))
  // A chat an open item was made in shows as a mark on that item; the list has a line only for
  // the chats no open item belongs to.
  const linked = new Set(items.map((item) => item.chat?.id).filter(Boolean))
  // An item the owner snoozed needs them only once it wakes.
  const asking = items.filter((item) => item.status === 'needs_you')
  const needing = asking.filter((item) => snoozedUntil(item, now) === null)
  const waits = needing
    .map((item) => item.updatedAt ?? item.lastActivityAt)
    .concat(stuck.map((agent) => agent.updatedAt))
    .filter((time) => typeof time === 'number')
  const activity = activityOf(own)
  // `blocked` and `waiting` both mean a chat needs a person; which one depends on the agent.
  const needsYou =
    needing.length > 0 ||
    stuck.length > 0 ||
    own.some((agent) => NEEDS_PERSON.includes(agent.state))
  const latest = chats.reduce(
    (newest, chat) => (typeof chat.lastActivityAt === 'number' && chat.lastActivityAt > (newest?.lastActivityAt ?? 0) ? chat : newest),
    null
  )
  // Only a bot that is done or idle shows what it closed, so only those pay for the extra read,
  // once per read; a quick read starts it and leaves it to the rest. One that fails falls back to
  // the last answer instead of hiding the bot.
  const closed = needsYou || activity === 'working' ? null : (fetched.closed ??= lastClosed(bot.name).catch(() => null))
  const result = {
    id: bot.id,
    name: bot.name,
    activity,
    needsYou,
    // A chat waiting on its owner has no item, so it adds no time; a stuck worker counts from
    // its agent's last change.
    needsSince: waits.length > 0 ? Math.min(...waits) : null,
    snoozed: asking.length - needing.length,
    lastActivityAt: latest?.lastActivityAt ?? null,
    lastClosed: closed && !quick ? await closed : null,
    lastSaid: gist(latest?.lastSaid, CHAT_TEXT_MAX),
    // Snoozed items go after the rest, so the row shows one that matters now.
    items: open.sort(
      (a, b) =>
        Number(a.snoozedUntil !== null) - Number(b.snoozedUntil !== null) ||
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
    ),
    chats: chats
      .filter((chat) => working.has(chat.id) && !linked.has(chat.id))
      .map((chat) => ({
        id: chat.id,
        title: chat.title || null,
        asked: gist(chat.lastAsked, CHAT_TEXT_MAX),
        said: gist(chat.lastSaid, CHAT_TEXT_MAX)
      })),
    avatar,
    error: null,
    // Filled in once every bot is read.
    mail: [],
    runs: []
  }
  return {
    bot: result,
    chatIds: chats.map((chat) => chat.id),
    runIds,
    stuckIds: [...stuck, ...own.filter((agent) => NEEDS_PERSON.includes(agent.state))].map((agent) => agent.orcaSessionId),
    needUids: needing.map((item) => item.uid),
    elsewhere
  }
}

/** @type {import('orca/worker').Activate} */
export default function activate(orca) {
  orca.commands.register(OPEN_PANEL, () => openPanel())
  orca.panels.handle('office.bots', async (input, { panel }) => {
    const office = await readOffice()
    if (!input?.first) {
      return { bots: await botsOf(office, false) }
    }
    const rest = botsOf(office, false)
    // A panel that closes before asking for the rest leaves no unhandled rejection behind.
    rest.catch(() => {})
    rests.set(panel.id, rest)
    setTimeout(() => {
      if (rests.get(panel.id) === rest) {
        rests.delete(panel.id)
      }
    }, REST_KEEP_MS).unref()
    return { bots: await botsOf(office, true) }
  })
  orca.panels.handle('office.rest', async (input, { panel }) => {
    const rest = rests.get(panel.id)
    rests.delete(panel.id)
    return { bots: await (rest ?? readOffice().then((office) => botsOf(office, false))) }
  })
  orca.panels.handle('office.needs', async () => ({ changed: await needsChanged() }))
  orca.panels.handle('office.avatar', async ({ botId }) => {
    const image = shrinkPng(await readFile((await avatarFiles()).get(botId) ?? ''))
    return { dataUrl: `data:image/png;base64,${image.toString('base64')}` }
  })
  orca.panels.handle('office.history', async ({ bot }) => ({ items: await history(bot) }))
  orca.panels.handle('office.item', async (input) => itemByNumber(input?.number))
  orca.panels.handle('office.go', async (input) => openLink(input?.botId, input?.item))
  orca.panels.handle('office.chat', async (input) => openChat(input?.botId, input?.chatId))
  orca.panels.handle('office.terminal', async (input) => openTerminal(input?.session))
  orca.panels.handle('office.open', async ({ botId }) => {
    const workspaceId = await botWorkspace(orca, botId)
    if (!workspaceId) {
      throw new Error(NO_WORKSPACE)
    }
    return orca.host.call('workspace.open', { workspaceId })
  })
}
