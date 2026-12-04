// Bots for the '봇 순서와 숨김' tests, and readers for where they sit: the room, the list under
// it, the menu's bot list and the summary line.
import { item } from './office.mjs'

export const ALPHA = { id: 'bot-1', name: '알파' }
export const BETA = { id: 'bot-2', name: '베타' }
export const GAMMA = { id: 'bot-3', name: '감마' }
export const DELTA = { id: 'bot-4', name: '델타' }

/** `bots` in the order they were made; the ones named in `needing` have a question for their owner. */
export function office(bots, needing = []) {
  return { bots, agents: [], chats: {}, items: itemsFor(needing), dispatches: {} }
}

export function itemsFor(needing) {
  return Object.fromEntries(needing.map((bot) => [bot.name, [{ ...item('needs_you'), uid: `item-${bot.id}`, owner: { botId: bot.id, name: bot.name } }]]))
}

/** The bots' names on their desks, top seat first. */
export function room(panel) {
  return panel.byId.labels.querySelectorAll('.name').map((name) => name.children.find((child) => typeof child === 'string'))
}

/** The bots' names heading their work in the list under the room. */
export function list(panel) {
  return panel.byId.tasks.querySelectorAll('.group-name').map((name) => name.children[0])
}

/** The menu's bot list, a row per bot: its seat number, name, '확인 필요' when shown, and 보임/숨김. */
export function menuRows(panel) {
  return panel.byId.menu.querySelectorAll('.seat').map((row) => {
    const chip = row.querySelector('.chip')
    return `${row.querySelector('.seat-number').textContent} ${row.querySelector('.seat-name').textContent}${chip ? ` [${chip.textContent}]` : ''} ${row.querySelector('.toggle').textContent}`
  })
}

/** A button in the menu by what a redraw keeps the keyboard on: `up:<id>`, `down:<id>`, `toggle:<id>`, `reset`, `show-all`, `back`, `seats`. */
export function button(panel, focus) {
  return panel.byId.menu.querySelectorAll('button').find((one) => one.dataset.focus === focus)
}

/** Opens the gear's menu and its '봇 순서와 숨김' screen. */
export async function openSeats(panel) {
  await panel.click(panel.byId.gear)
  await panel.click(button(panel, 'seats'))
}
