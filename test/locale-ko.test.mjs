// With Orca in Korean the panel keeps the Korean words it has always shown.
import { test } from 'orca/testing'
import { checkWords } from './locale.mjs'

test('in Korean the panel shows the Korean words', async () => {
  await checkWords('ko-KR', {
    allIdle: '모두 대기 중',
    calmTip: ['대기 중', '진행 중 · Tidy the docs', '워커 작업 중: Write the tests', '누르면 이 봇의 대표 아이템을 엽니다.'],
    calmTasks: ['작업 중', '지난 일 7일'],
    justNow: '방금',
    needsOne: '확인 필요 1',
    stoppedTip: '❗ 워커 승인 대기 · Write the tests',
    stoppedTasks: '❗ 승인 대기',
    gear: '설정',
    settingsLabel: 'Pixel Office 설정',
    menu: [
      { title: '테마', rows: ['기본 사무실(NEW) ✓', '기본 사무실(클래식)', '야간 사무실', '카페', '워크샵'] },
      { title: '책상 뒤 캐릭터', rows: ['픽셀 사람 ✓', '봇 이미지'] }
    ],
    seats: '봇 순서와 숨김'
  })
})
