// What is being read stays where it is when a read changes the lines above it in the same card, in
// one column (the columns scroll together) and in two (each on its own).
import { assert, test } from 'orca/testing'
import { find } from './clicks.mjs'
import { openPanel } from './harness.mjs'
import { NOW, relayOffice, row } from './relay.mjs'

const LINE = 22
const LINES = ['rq-head', 'strip', 'now', 'lost', 'task', 'loose-name', 'loose-why', 'over-fold']

/** Gives the fake page a layout: one line under the other, 22px each, the two columns side by side when `two`. */
function layOut(root, two) {
  const Element = Object.getPrototypeOf(root)
  const rects = () => {
    const found = new Map()
    const place = (node, top) => {
      let height = 0
      if (!node.hidden) {
        if (LINES.some((name) => node.classList.contains(name))) {
          height = LINE
        } else {
          const start = top - node.scrollTop
          for (const child of node.children.filter((one) => typeof one !== 'string')) {
            const beside = two() && node.classList.contains('cols')
            const taken = place(child, beside ? start : start + height)
            height = beside ? Math.max(height, taken) : height + taken
          }
        }
      }
      found.set(node, { top, bottom: top + height })
      return height
    }
    place(root, 0)
    return found
  }
  Element.getBoundingClientRect = function () {
    return rects().get(this) ?? { top: 0, bottom: 0 }
  }
  const query = Element.querySelectorAll
  Element.querySelectorAll = function (selector) {
    return selector === '[data-key]' ? [...this.descendants()].filter((node) => node.dataset.key) : query.call(this, selector)
  }
}

test('the line being read stays put', async () => {
  const children = Array.from({ length: 30 }, (_, i) => row(i + 2, 'planned', { above: 1, ago: i + 10 }))
  const singles = Array.from({ length: 30 }, (_, i) => row(i + 200, 'planned', { ago: i + 10 }))
  const panel = await openPanel(relayOffice({ Atlas: [row(1, 'planned', { ago: 500 }), ...children, ...singles] }), NOW, { view: 'item' })
  const { byitem } = panel.byId
  let two = false
  layOut(byitem, () => two)
  const lineOf = (title) => find(byitem, 'task', title)[0]
  const at = (title) => lineOf(title).getBoundingClientRect().top
  const change = async (edit) => {
    panel.update((state) => edit(state.items.Atlas))
    await panel.advance(15_000)
  }

  for (const wide of [false, true]) {
    two = wide
    window.innerWidth = wide ? 720 : 360
    await panel.advance(15_000)
    const [box] = find(byitem, wide ? 'main' : 'cols')
    box.scrollTop = 10 * LINE + 6
    const before = at('Item 15')
    assert.ok(before > 0 && before < 15 * LINE)
    // One more above it; one under it moves up; two above it go.
    const extra = wide ? 101 : 100
    await change((items) => void items.push(row(extra, 'in_progress', { above: 1 })))
    assert.equal(at('Item 15'), before)
    await change((items) => void (items.find((one) => one.number === (wide ? 31 : 30)).status = 'in_progress'))
    assert.equal(at('Item 15'), before)
    await change((items) => void items.splice(items.findIndex((one) => one.number === (wide ? 4 : 2)), 2))
    assert.equal(at('Item 15'), before)
    // At the card's own head, that is the line.
    box.scrollTop = 6
    const head = () => find(byitem, 'rq-head')[0].getBoundingClientRect().top
    assert.equal(head(), -6)
    await change((items) => void items.push(row(extra + 10, 'in_progress', { above: 1 })))
    assert.equal(head(), -6)
    box.scrollTop = 0
  }

  // The right column keeps its own place.
  const [rest] = find(byitem, 'rest')
  rest.scrollTop = 10 * LINE + 6
  const before = at('Item 220')
  await change((items) => void items.push(row(300, 'in_progress')))
  assert.equal(at('Item 220'), before)
})
