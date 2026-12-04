// A bot waiting on another bot's answer: its card points ↑ or ↓ at that bot's row, and with that
// bot hidden (out of the room) it points nowhere and keeps only the name.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ALPHA, BETA, button, GAMMA, office, openSeats } from './seats.mjs'

/** 알파 asked 감마 a question that is still unanswered; each bot has its Home chat. */
function waiting() {
  const state = office([ALPHA, BETA, GAMMA])
  state.chats = Object.fromEntries([ALPHA, BETA, GAMMA].map((bot) => [bot.name, [{ id: `home-${bot.id}`, title: 'Home', home: true }]]))
  state.messages = [
    { id: 'msg-1', type: 'question', from: `orca_session_id:home-${ALPHA.id}`, to: `orca_session_id:home-${GAMMA.id}`, subject: '배포해도 될까요?' }
  ]
  return state
}

/** The mail line on the cards in the room, as text. */
function mailLines(panel) {
  return panel.byId.labels.querySelectorAll('.mail').map((line) => line.textContent)
}

test('a card waiting on a hidden bot shows no arrow, only the name', async () => {
  const panel = await openPanel(waiting())
  assert.deepEqual(mailLines(panel), ['✉️↓ 감마의 답을 기다림'])

  await openSeats(panel)
  await panel.click(button(panel, `toggle:${GAMMA.id}`))
  assert.deepEqual(mailLines(panel), ['✉️감마의 답을 기다림'])

  await panel.click(button(panel, `toggle:${GAMMA.id}`))
  assert.deepEqual(mailLines(panel), ['✉️↓ 감마의 답을 기다림'])
})
