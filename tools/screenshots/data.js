// Fake bots for screenshots. Every name, task and PR here is made up.
window.DEMO = (lang, scene) => {
  const now = Date.now(), min = 60e3, hour = 3600e3
  const T = {
    en: {
      names: ['Atlas', 'Juno', 'Pico', 'Mabel', 'Otto'],
      coupon: 'Fix the coupon applied twice at checkout', couponAsk: 'Merge the fix now, or wait for the Monday release?',
      d1: 'Which one should ship?', r1: ['Merge now', 'Wait for Monday'],
      w1: 'Reproduce with two coupons', w2: 'Checkout total tests',
      onboard: 'Rewrite the onboarding consent copy', ow: ['Sign-up screen', 'Email templates', 'Help center', 'Release notes'],
      run: 'Onboarding copy refresh', sort: 'Sort the order list by newest', wait: 'Waits for the design review, wakes on its reply',
      chatT: 'Weekly release table', chatA: 'Put this week\'s releases in a table', chatS: 'Collecting the 12 merged pull requests…',
      closed: 'Notification toggle did not save', closedNote: 'Fixed and merged; the toggle now saves on blur.',
      mail: 'Can you review the coupon fix?', said: 'All quiet. Ask me anything.',
      hist: [['Notification toggle did not save', 'Fixed and merged; the toggle now saves on blur.'], ['Add dark mode to the invoice PDF', 'Shipped in 2.4.0.'], ['Flaky login test', 'Fixed by the retry change.'], ['Export orders as CSV', 'Merged after review.']],
      hist2: [['Gift card balance shows the old amount', 'Fixed; the balance refreshes after each order.'], ['Shorten the password reset email', 'Merged after copy review.'], ['Move search to the new index', 'Dropped; the index work moved to next month.'], ['Show delivery dates in the cart', 'Shipped in 2.3.2.']]
    },
    ko: {
      names: ['알파', '베타', '감마', '델타', '오토'],
      coupon: '결제 화면에서 쿠폰이 두 번 적용되는 문제 고치기', couponAsk: '지금 머지할까요, 월요일 배포까지 기다릴까요?',
      d1: '어느 쪽으로 할까요?', r1: ['지금 머지', '월요일까지 대기'],
      w1: '쿠폰 두 장으로 재현', w2: '결제 금액 테스트',
      onboard: '가입 단계 약관 동의 문구 다시 쓰기', ow: ['가입 화면', '메일 템플릿', '도움말', '배포 노트'],
      run: '가입 문구 정리', sort: '주문 목록을 최신순으로 정렬', wait: '디자인 검토를 기다림, 답이 오면 깨어남',
      chatT: '주간 배포 표', chatA: '이번 주 배포 내역을 표로 정리해 줘', chatS: '머지된 PR 12개를 모으는 중…',
      closed: '알림 설정 토글이 저장되지 않는 문제', closedNote: '고쳐서 머지했습니다. 이제 포커스를 잃을 때 저장됩니다.',
      mail: '쿠폰 수정 검토해 줄 수 있어?', said: '조용합니다. 무엇이든 물어보세요.',
      hist: [['알림 설정 토글이 저장되지 않는 문제', '고쳐서 머지했습니다.'], ['청구서 PDF에 다크 모드 추가', '2.4.0에 배포했습니다.'], ['불안정한 로그인 테스트', '재시도 변경으로 해결됨.'], ['주문 내역 CSV 내보내기', '검토 뒤 머지했습니다.']],
      hist2: [['기프트 카드 잔액이 예전 금액으로 보이는 문제', '고쳤습니다. 주문마다 잔액을 새로 읽습니다.'], ['비밀번호 재설정 메일 줄이기', '문구 검토 뒤 머지했습니다.'], ['검색을 새 색인으로 옮기기', '색인 작업이 다음 달로 밀려 취소.'], ['장바구니에 배송일 보이기', '2.3.2에 배포했습니다.']]
    }
  }[lang]
  const base = (i, over) => ({
    id: `bot-${i}`, name: T.names[i], activity: 'idle', needsYou: false, needsSince: null, snoozed: 0,
    lastActivityAt: now - 5 * min, lastClosed: null, lastSaid: '', items: [], chats: [], mail: [], runs: [],
    avatar: null, workspaceId: `ws-${i}`, error: null, ...over
  })
  const item = (title, status, over) => ({ title, status, ask: null, wait: null, snoozedUntil: null, from: null, workers: [], prs: [], ...over })
  const bots = [
    base(0, {
      activity: 'working', needsYou: true, needsSince: now - 2 * hour - 4 * min,
      items: [
        item(T.coupon, 'needs_you', { ask: { text: T.couponAsk, decisions: [{ question: T.d1, replies: [{ label: T.r1[0], recommended: true }, { label: T.r1[1], recommended: false }] }] }, from: T.names[1], workers: [{ title: T.w1, waiting: false }, { title: T.w2, waiting: false }], prs: [{ ref: 'acme/shop#41', state: 'open' }] }),
        item(T.sort, 'waiting', { wait: T.wait })
      ]
    }),
    base(1, {
      activity: 'working',
      items: [item(T.onboard, 'in_progress', { workers: T.ow.map((title) => ({ title, waiting: false })), prs: [{ ref: 'acme/shop#52', state: 'open' }] })],
      runs: [{ objective: T.run, done: 3, total: 7, gates: [] }],
      mail: [{ toId: 'bot-0', to: T.names[0], kind: 'question', subject: T.mail }]
    }),
    base(2, { activity: 'working', chats: [{ title: T.chatT, asked: T.chatA, said: T.chatS }] }),
    base(3, { activity: 'done', lastActivityAt: now - 3 * min, lastClosed: { title: T.closed, closedAt: now - 3 * min, note: T.closedNote } }),
    base(4, { activity: 'idle', lastActivityAt: now - 6 * hour, lastSaid: T.said })
  ]
  const history = {}
  for (const b of bots) history[b.name] = T.hist.map(([title, note], i) => ({ title, status: i === 2 ? 'canceled' : 'done', closedAt: now - (i * 20 + 3) * hour / (i ? 1 : 20), note, report: null, prs: i === 2 ? [] : [{ ref: `acme/shop#${38 - i * 3}`, number: 38 - i * 3, state: 'merged', url: null }] }))
  if (scene === 'calm') {
    return { bots: bots.map((b, i) => base(i, i === 1 ? { activity: 'done', lastClosed: bots[3].lastClosed } : { lastSaid: T.said })), history }
  }
  // Scene 'two' shows both bots' last seven days side by side, so the first bot gets its own.
  if (scene === 'two') {
    history[bots[0].name] = T.hist2.map(([title, note], i) => ({ title, status: i === 2 ? 'canceled' : 'done', closedAt: now - [50 * min, 9 * hour, 31 * hour, 70 * hour][i], note, report: null, prs: i === 2 ? [] : [{ ref: `acme/shop#${27 - i * 4}`, number: 27 - i * 4, state: 'merged', url: null }] }))
    return { bots: [bots[0], bots[3]], history }
  }
  if (scene === 'four') return { bots: [bots[0], bots[1], bots[3], bots[4]], history }
  return { bots, history }
}
