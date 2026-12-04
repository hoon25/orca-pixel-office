// '봇 순서와 숨김' in the gear menu, the hiding part: a hidden bot leaves the room, the list and the
// counts, and shows as a quiet '숨김 N' (with an outlined '확인 필요 N' when it needs its owner); it
// keeps its seat; '만든 순서로 되돌리기' and '모두 보이기' leave each other's part alone; new bots
// show; deleted ones leave the saved hiding at the next save; with every bot hidden the room stays
// empty with a way back.
import { assert, test } from 'orca/testing'
import { openPanel } from './harness.mjs'
import { ALPHA, BETA, button, DELTA, GAMMA, itemsFor, list, menuRows, office, openSeats, room } from './seats.mjs'

/** The summary line's '숨김 N' button, or null. */
function hiddenCount(panel) {
  return panel.byId.counts.querySelector('.hidden-count')
}

test('hidden bots: out of the room, the list and the counts; counted apart; back in their seats', async () => {
  const panel = await openPanel(office([ALPHA, BETA, GAMMA]))
  const { menu, counts, empty, note } = panel.byId
  assert.equal(hiddenCount(panel), null)
  assert.equal(empty.hidden, true)

  // Hiding 베타: out of the room and the list, '숨김 1' in the summary, its row dimmed and unnumbered.
  await openSeats(panel)
  await panel.click(button(panel, `toggle:${BETA.id}`))
  assert.deepEqual(panel.storage.values.seats, { order: null, hidden: [BETA.id] })
  assert.deepEqual(room(panel), ['알파', '감마'])
  assert.deepEqual(list(panel), ['알파', '감마'])
  assert.deepEqual(menuRows(panel), ['1 알파 보임', '– 베타 숨김', '2 감마 보임'])
  assert.equal(menu.querySelectorAll('.seat')[1].classList.contains('off'), true)
  assert.equal(button(panel, `toggle:${BETA.id}`).getAttribute('aria-pressed'), 'true')
  assert.equal(document.activeElement, button(panel, `toggle:${BETA.id}`))
  assert.equal(hiddenCount(panel).textContent, '숨김 1')
  assert.equal(counts.textContent, '모두 대기 중숨김 1')
  assert.equal(button(panel, 'show-all').disabled, false)

  // A hidden bot keeps its seat and still moves with ▲ ▼.
  await panel.click(button(panel, `down:${BETA.id}`))
  assert.deepEqual(menuRows(panel), ['1 알파 보임', '2 감마 보임', '– 베타 숨김'])
  assert.deepEqual(panel.storage.values.seats, { order: [ALPHA.id, GAMMA.id, BETA.id], hidden: [BETA.id] })

  // 알파 hidden, then needing its owner: no red count, no blinking row; an outlined '확인 필요 1'
  // beside '숨김 2' instead, and a '확인 필요' chip on its row in the list.
  await panel.click(button(panel, `toggle:${ALPHA.id}`))
  panel.update(() => ({ items: itemsFor([ALPHA]) }))
  await panel.advance(15_000)
  assert.equal(counts.querySelector('.st-needs'), null)
  assert.equal(await panel.flashing(), false)
  assert.equal(hiddenCount(panel).textContent, '숨김 2확인 필요 1')
  assert.ok(hiddenCount(panel).querySelector('.chip').classList.contains('st-approval'))
  assert.deepEqual(menuRows(panel), ['– 알파 [확인 필요] 숨김', '1 감마 보임', '– 베타 숨김'])
  // Shown again, it is counted as usual, in the seat it kept.
  await panel.click(button(panel, `toggle:${ALPHA.id}`))
  assert.match(counts.textContent, /^확인 필요 1/)
  assert.equal(hiddenCount(panel).textContent, '숨김 1')
  assert.deepEqual(room(panel), ['알파', '감마'])

  // '모두 보이기' shows every bot and keeps the order; '만든 순서로 되돌리기' keeps the hiding.
  await panel.click(button(panel, 'show-all'))
  assert.deepEqual(panel.storage.values.seats, { order: [ALPHA.id, GAMMA.id, BETA.id], hidden: [] })
  assert.deepEqual(room(panel), ['알파', '감마', '베타'])
  assert.equal(hiddenCount(panel), null)
  assert.equal(button(panel, 'show-all').disabled, true)
  await panel.click(button(panel, `toggle:${GAMMA.id}`))
  await panel.click(button(panel, 'reset'))
  assert.deepEqual(panel.storage.values.seats, { order: null, hidden: [GAMMA.id] })
  assert.deepEqual(room(panel), ['알파', '베타'])

  // A refused save puts the bot back as it was.
  panel.storage.refuse = '저장소에 쓸 수 없습니다'
  await panel.click(button(panel, `toggle:${BETA.id}`))
  assert.deepEqual(room(panel), ['알파', '베타'])
  assert.deepEqual(menuRows(panel), ['1 알파 보임', '2 베타 보임', '– 감마 숨김'])
  assert.equal(note.textContent, '설정을 바꾸지 못했습니다: 저장소에 쓸 수 없습니다')
  panel.storage.refuse = null

  // A new bot shows; a deleted hidden bot leaves the saved hiding at the next save.
  panel.update((state) => ({ bots: [...state.bots.filter((bot) => bot.id !== GAMMA.id), DELTA] }))
  await panel.advance(15_000)
  assert.deepEqual(room(panel), ['알파', '베타', '델타'])
  assert.equal(hiddenCount(panel), null)
  assert.deepEqual(panel.storage.values.seats.hidden, [GAMMA.id])
  await panel.click(button(panel, `toggle:${DELTA.id}`))
  assert.deepEqual(panel.storage.values.seats, { order: null, hidden: [DELTA.id] })

  // Every bot hidden: the room stays, empty; the line under it says so with '모두 보이기'; the
  // summary keeps only '숨김 3', with 알파's question beside it.
  await panel.click(button(panel, `toggle:${ALPHA.id}`))
  await panel.click(button(panel, `toggle:${BETA.id}`))
  assert.deepEqual(room(panel), [])
  assert.deepEqual(list(panel), [])
  assert.equal(empty.hidden, false)
  assert.equal(empty.textContent, "봇을 모두 숨겼습니다. 톱니의 '봇 순서와 숨김'에서 봇마다 다시 보이게 할 수 있습니다.모두 보이기")
  assert.equal(counts.textContent, '숨김 3확인 필요 1')
  assert.equal(note.textContent, '')

  // '숨김 3' opens the menu right on the bot list.
  await panel.dispatch('keydown', { key: 'Escape' })
  assert.equal(menu.hidden, true)
  await panel.click(hiddenCount(panel))
  assert.equal(menu.hidden, false)
  assert.ok(menu.classList.contains('seats'))
  assert.equal(document.activeElement, button(panel, 'back'))

  // '모두 보이기' under the room brings them all back, in their seats.
  await panel.click(empty.querySelector('.show-all'))
  assert.deepEqual(room(panel), ['알파', '베타', '델타'])
  assert.equal(empty.hidden, true)
  assert.deepEqual(panel.storage.values.seats, { order: null, hidden: [] })
})
