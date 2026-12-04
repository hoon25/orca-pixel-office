// '봇 순서와 숨김' in the gear menu, the order part: the room and the list under it follow the saved
// order, ▲ ▼ move a bot one seat and save at once, new bots sit at the bottom, deleted ones are
// skipped and leave the saved order at the next save, '만든 순서로 되돌리기' clears it, and a
// refused save puts the bots back.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ALPHA, BETA, button, DELTA, GAMMA, list, menuRows, office, openSeats, room } from './seats.mjs'

test('the seat order: saved by bot id, moved one seat at a time, new bots last, deleted ones dropped', async () => {
  // 감마 then 알파 were put in order; 베타 came after that, and the saved order still names a deleted bot.
  const panel = await openPanel(office([ALPHA, BETA, GAMMA]), undefined, {
    seats: { order: [GAMMA.id, 'bot-gone', ALPHA.id], hidden: [] }
  })
  const { menu, note } = panel.byId
  assert.deepEqual(room(panel), ['감마', '알파', '베타'])
  assert.deepEqual(list(panel), ['감마', '알파', '베타'])

  await openSeats(panel)
  assert.ok(menu.classList.contains('seats'))
  assert.equal(button(panel, 'back').textContent, '‹ 봇 순서와 숨김')
  assert.equal(document.activeElement, button(panel, 'back'))
  assert.deepEqual(menuRows(panel), ['1 감마 보임', '2 알파 보임', '3 베타 보임'])
  assert.equal(menu.querySelector('.foot').textContent, '새 봇은 보이는 상태로 맨 아래 자리에 앉습니다.')
  // The top bot's ▲ and the bottom bot's ▼ are off; so is '모두 보이기' with nothing hidden.
  assert.equal(button(panel, `up:${GAMMA.id}`).disabled, true)
  assert.equal(button(panel, `down:${GAMMA.id}`).disabled, false)
  assert.equal(button(panel, `down:${BETA.id}`).disabled, true)
  assert.equal(button(panel, 'reset').disabled, false)
  assert.equal(button(panel, 'show-all').disabled, true)

  // ▲ moves 베타 one seat: saved at once without the deleted bot, the room and the list redrawn,
  // the keyboard still on 베타's ▲.
  await panel.click(button(panel, `up:${BETA.id}`))
  assert.deepEqual(panel.storage.values.seats, { order: [GAMMA.id, BETA.id, ALPHA.id], hidden: [] })
  assert.deepEqual(room(panel), ['감마', '베타', '알파'])
  assert.deepEqual(list(panel), ['감마', '베타', '알파'])
  assert.deepEqual(menuRows(panel), ['1 감마 보임', '2 베타 보임', '3 알파 보임'])
  assert.equal(document.activeElement, button(panel, `up:${BETA.id}`))
  // At the top its ▲ goes off, and the keyboard moves to its ▼.
  await panel.click(button(panel, `up:${BETA.id}`))
  assert.deepEqual(room(panel), ['베타', '감마', '알파'])
  assert.equal(button(panel, `up:${BETA.id}`).disabled, true)
  assert.equal(document.activeElement, button(panel, `down:${BETA.id}`))

  // A refused save puts the bots back and says why under the room.
  panel.storage.refuse = '저장소에 쓸 수 없습니다'
  await panel.click(button(panel, `down:${BETA.id}`))
  assert.deepEqual(room(panel), ['베타', '감마', '알파'])
  assert.deepEqual(menuRows(panel), ['1 베타 보임', '2 감마 보임', '3 알파 보임'])
  assert.deepEqual(panel.storage.values.seats.order, [BETA.id, GAMMA.id, ALPHA.id])
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 저장소에 쓸 수 없습니다')
  panel.storage.refuse = null

  // A bot that could not be read is listed and moves like the others.
  panel.update(() => ({ unreadable: [ALPHA.name] }))
  await panel.advance(15_000)
  assert.match(panel.text().tasks, /알파정보를 못 읽음/)
  await panel.click(button(panel, `up:${ALPHA.id}`))
  assert.deepEqual(room(panel), ['베타', '알파', '감마'])
  assert.deepEqual(panel.storage.values.seats.order, [BETA.id, ALPHA.id, GAMMA.id])

  // A new bot sits at the bottom; the open list follows the next read.
  panel.update((state) => ({ unreadable: [], bots: [...state.bots, DELTA] }))
  await panel.advance(15_000)
  assert.deepEqual(room(panel), ['베타', '알파', '감마', '델타'])
  assert.deepEqual(menuRows(panel), ['1 베타 보임', '2 알파 보임', '3 감마 보임', '4 델타 보임'])

  // A deleted bot leaves its seat and the others keep theirs; the saved order drops it at the next save.
  panel.update((state) => ({ bots: state.bots.filter((bot) => bot.id !== ALPHA.id) }))
  await panel.advance(15_000)
  assert.deepEqual(room(panel), ['베타', '감마', '델타'])
  assert.deepEqual(panel.storage.values.seats.order, [BETA.id, ALPHA.id, GAMMA.id])
  await panel.click(button(panel, `up:${DELTA.id}`))
  assert.deepEqual(panel.storage.values.seats.order, [BETA.id, DELTA.id, GAMMA.id])
  assert.deepEqual(room(panel), ['베타', '델타', '감마'])

  // '만든 순서로 되돌리기' clears the order: the bots sit as made again and the button goes off.
  await panel.click(button(panel, 'reset'))
  assert.deepEqual(panel.storage.values.seats, { order: null, hidden: [] })
  assert.deepEqual(room(panel), ['베타', '감마', '델타'])
  assert.deepEqual(list(panel), ['베타', '감마', '델타'])
  assert.equal(button(panel, 'reset').disabled, true)
  assert.equal(document.activeElement, button(panel, 'back'))

  // ‹ goes back to the settings; closing and opening again starts there too.
  await panel.click(button(panel, 'back'))
  assert.equal(menu.classList.contains('seats'), false)
  assert.equal(document.activeElement, button(panel, 'seats'))
  await panel.click(button(panel, 'seats'))
  assert.ok(menu.classList.contains('seats'))
  await panel.dispatch('keydown', { key: 'Escape' })
  await panel.click(panel.byId.gear)
  assert.equal(menu.classList.contains('seats'), false)
})
