// The plugin's worker. A panel cannot run programs, so it asks here for the bots, and the worker
// reads them with the `orca` CLI: the plugin host API has no bot methods yet.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

// The CLI the running Orca ships, so it works without `orca` on PATH; PATH otherwise.
const bundledCli = join(process.resourcesPath ?? '', 'bin', 'orca')
const cli = existsSync(bundledCli) ? bundledCli : 'orca'

/** A bot that finished shows ✓ this long, then dozes. */
const DONE_SHOWN_MS = 10 * 60 * 1000

/** How much of a chat's last request and answer the panel gets: enough to tell the work apart. */
const CHAT_TEXT_MAX = 120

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

/** @param {string[]} args */
async function orcaJson(...args) {
  const { stdout } = await run(cli, [...args, '--json'], { maxBuffer: 16 * 1024 * 1024 })
  return JSON.parse(stdout).result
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
 * @param {any} item a row of `orca bot item list`
 * @param {string} botId the bot the item belongs to
 * @returns {import('../src/protocol').Item}
 */
function itemOf(item, botId) {
  // A PR is linked on its own, or comes with the worker that opened it.
  const prs = new Map()
  for (const link of item.links) {
    const ref = link.kind === 'pr' ? link.ref : link.pr?.ref
    if (ref) {
      prs.set(ref, link.pr?.state ?? prs.get(ref) ?? null)
    }
  }
  return {
    title: item.title,
    status: item.status,
    // A bot can also make an item in another of its own chats; that is not a handover.
    from: item.madeBy && item.madeBy.botId !== botId ? item.madeBy.name : null,
    workers: item.links
      .filter((link) => link.kind === 'dispatch' && link.state === 'working')
      .map((link) => link.title),
    prs: [...prs].map(([ref, state]) => ({ ref, state }))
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

/** @returns {Promise<import('../src/protocol').Bot[]>} */
async function listBots() {
  const [{ bots }, { agents }, avatars] = await Promise.all([
    orcaJson('bot', 'list'),
    orcaJson('agent', 'list'),
    avatarFiles()
  ])
  return Promise.all(
    bots.map(async (bot) => {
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
      // A chat's id is the Orca session id `orca agent list` gives its agent.
      const chatIds = new Set(chats.map((chat) => chat.id))
      const own = agents.filter((agent) => chatIds.has(agent.orcaSessionId))
      const home = chats.find((chat) => chat.home)
      const open = items.map((item) => itemOf(item, bot.id))
      // A worker is its own agent, never one of the bot's chats, so the same work can only show
      // twice by name: a chat titled like an open item or one of its workers is left out.
      const shown = new Set(open.flatMap((item) => [item.title, ...item.workers]))
      const working = new Set(own.filter((agent) => agent.state === 'working').map((agent) => agent.orcaSessionId))
      const waits = items
        .filter((item) => item.status === 'needs_you')
        .map((item) => item.updatedAt ?? item.lastActivityAt)
        .filter((time) => typeof time === 'number')
      return {
        id: bot.id,
        name: bot.name,
        purpose: bot.specialty ?? '',
        activity: activityOf(own),
        // `blocked` and `waiting` both mean a chat needs a person; which one depends on the agent.
        needsYou:
          items.some((item) => item.status === 'needs_you') ||
          own.some((agent) => agent.state === 'blocked' || agent.state === 'waiting'),
        // A chat waiting on its owner has no item, so it adds no time.
        needsSince: waits.length > 0 ? Math.min(...waits) : null,
        items: open.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)),
        chats: chats
          .filter((chat) => working.has(chat.id) && !shown.has(chat.title))
          .map((chat) => ({
            title: chat.title || null,
            asked: gist(chat.lastAsked, CHAT_TEXT_MAX),
            said: gist(chat.lastSaid, CHAT_TEXT_MAX)
          })),
        avatar,
        // For a bot's folder workspace this id is also the one `workspace.open` takes.
        workspaceId: own.find((agent) => agent.orcaSessionId === home?.id)?.worktreeId ?? null
      }
    })
  )
}

/** @type {import('orca/worker').Activate} */
export default function activate(orca) {
  orca.panels.handle('office.bots', async () => ({ bots: await listBots() }))
  orca.panels.handle('office.avatar', async ({ botId }) => {
    const image = await readFile((await avatarFiles()).get(botId) ?? '')
    return { dataUrl: `data:image/png;base64,${image.toString('base64')}` }
  })
  orca.panels.handle('office.open', ({ workspaceId }) =>
    orca.host.call('workspace.open', { workspaceId })
  )
}
