// A refused save from the gear menu (a theme or character pick, or the bots' order and hiding)
// keeps '설정을 바꾸지 못했습니다: 이유' under the room through the reads every 15 seconds, and
// the next save that goes through clears it.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { BOT, office } from './office.mjs'
import { button, openSeats } from './seats.mjs'

function row(panel, label) {
  return panel.byId.menu.querySelectorAll('.option').find((option) => option.textContent === label)
}

test('a refused save stays noted through the 15-second reads until a later save goes through', async () => {
  const panel = await openPanel(office())
  const { note } = panel.byId

  panel.settings.refuse = '권한이 없습니다'
  await panel.click(panel.byId.gear)
  await panel.click(row(panel, '야간 사무실'))
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 권한이 없습니다')
  await panel.advance(15_000)
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 권한이 없습니다')
  panel.settings.refuse = null
  await panel.click(row(panel, '워크샵'))
  assert.equal(note.textContent, '')
  await panel.dispatch('keydown', { key: 'Escape' })

  panel.storage.refuse = '저장소에 쓸 수 없습니다'
  await openSeats(panel)
  await panel.click(button(panel, `toggle:${BOT.id}`))
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 저장소에 쓸 수 없습니다')
  await panel.advance(15_000)
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 저장소에 쓸 수 없습니다')
  panel.storage.refuse = null
  await panel.click(button(panel, `toggle:${BOT.id}`))
  assert.equal(note.textContent, '')
  // Hidden now, the one bot leaves the room empty, with the line saying how to bring it back.
  assert.equal(panel.byId.empty.hidden, false)
})
