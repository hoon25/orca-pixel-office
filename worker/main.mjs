// The plugin's worker. A panel cannot run programs, so it asks here for the bots, and the worker
// reads them with the `orca` CLI: the plugin host API has no bot methods yet.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

// The CLI the running Orca ships, so it works without `orca` on PATH; PATH otherwise.
const bundledCli = join(process.resourcesPath ?? '', 'bin', 'orca')
const cli = existsSync(bundledCli) ? bundledCli : 'orca'

/** A bot that finished shows ✓ this long, then dozes. */
const DONE_SHOWN_MS = 10 * 60 * 1000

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

/** @returns {Promise<import('../src/protocol').Bot[]>} */
async function listBots() {
  const [{ bots }, { agents }] = await Promise.all([
    orcaJson('bot', 'list'),
    orcaJson('agent', 'list')
  ])
  return Promise.all(
    bots.map(async (bot) => {
      const [{ chats }, { items }] = await Promise.all([
        orcaJson('bot', 'chats', '--bot', bot.name),
        orcaJson('bot', 'item', 'list', '--bot', bot.name, '--status', 'needs_you')
      ])
      // A chat's id is the Orca session id `orca agent list` gives its agent.
      const chatIds = new Set(chats.map((chat) => chat.id))
      const own = agents.filter((agent) => chatIds.has(agent.orcaSessionId))
      return {
        name: bot.name,
        purpose: bot.specialty ?? '',
        activity: activityOf(own),
        // `blocked` and `waiting` both mean a chat needs a person; which one depends on the agent.
        needsYou:
          items.length > 0 ||
          own.some((agent) => agent.state === 'blocked' || agent.state === 'waiting'),
        needs: items[0]?.title ?? null
      }
    })
  )
}

/** @type {import('orca/worker').Activate} */
export default function activate(orca) {
  orca.panels.handle('office.bots', async () => ({ bots: await listBots() }))
}
