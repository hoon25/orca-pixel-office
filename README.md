# orca-pixel-office

Orca 플러그인입니다. 오른쪽 사이드 패널에 2D 도트 사무실을 그리고, Orca 봇마다 책상 하나와 캐릭터 하나를 놓아 지금 상태를 보여 줍니다.

| Orca에서 본 패널 | 알파봇가 일하는 순간 | 네 가지 상태 |
| --- | --- | --- |
| ![Orca 패널 스크린샷](docs/panel.png) | ![작업 중 스크린샷](docs/working.png) | ![상태별 그림](docs/states.png) |

왼쪽 두 장은 Orca에서 `orca plugin shot`으로 찍은 것입니다. 오른쪽 그림은 그리기 코드(`src/scene.ts`)로 뽑은 것이고, 왼쪽 위부터 작업 중, 확인 필요, 완료, 대기 중입니다.

## 상태

| 상태 | 그림 | 기준 |
| --- | --- | --- |
| 작업 중 | 타이핑 | 봇의 채팅 중 하나가 `working` |
| 확인 필요 | 머리 위 ❗ 말풍선 | 봇에 `needs_you` 항목이 있거나, 채팅이 `blocked`·`waiting` |
| 완료 | ✓ 말풍선 | 채팅이 끝난 지 10분 이내 |
| 대기 중 | 졸기, Zzz | 그 밖의 경우 |

확인 필요인 봇이 일하는 중이면 ❗ 말풍선과 타이핑을 함께 보여 줍니다.

캐릭터에 마우스를 올리거나 클릭하면 봇 이름, 상태, 역할, 확인이 필요한 항목 제목이 툴팁으로 나옵니다.

## 불러오기

Orca 1.4.246 이상이 필요합니다.

```sh
orca plugin dev load .                 # 처음에는 승인이 필요합니다. 출력된 --approve 명령을 다시 실행합니다.
orca plugin open local.pixel-office    # 오른쪽 사이드바에 패널을 엽니다.
npx tsc -p .                           # 선택: 타입 검사
```

빌드 단계는 없습니다. Orca가 `src/*.ts`를 패널을 열 때 변환하고, 파일을 저장하면 다시 불러옵니다.

플러그인이 요청하는 권한은 두 가지입니다.

- `trusted-worker`: 워커가 `orca` CLI를 실행합니다.
- `agent:read`: 에이전트 상태가 바뀌면 알림을 받습니다.

## 동작 방식

```
panel.html        캔버스와 툴팁이 들어 있는 패널 페이지
src/panel.ts      워커에 봇 목록을 묻고, 캔버스를 움직이고, 툴팁을 띄움
src/scene.ts      방과 봇을 96px 폭의 작은 격자에 그림
src/sprites.ts    도트 그림(문자열 배열)과 색
src/protocol.ts   패널과 워커가 주고받는 타입
worker/main.mjs   orca CLI로 봇 상태를 읽는 워커
```

- 플러그인 호스트 API에는 봇을 읽는 메서드가 없어서, 워커가 `orca bot list`, `orca bot chats`, `orca bot item list --status needs_you`, `orca agent list`를 실행해 상태를 계산합니다.
- 패널은 `agent.status.changed` 이벤트를 받을 때마다, 그리고 15초마다 워커에 다시 묻습니다.
- 캔버스는 96px 폭으로 그린 뒤 정수 배율로 키웁니다(`image-rendering: pixelated`). 한 줄에 책상 두 개가 들어갑니다.

## 아직 안 되는 것

- 클릭해서 봇 채팅 열기: 플러그인 API로는 채팅 탭을 지정해 열 수 없습니다. 봇의 워크스페이스를 여는 `workspace.open`은 `workspace:write` 권한이 필요해서 넣지 않았습니다. 넣기로 하면 `src/panel.ts`의 클릭 핸들러와 워커에 요청 하나를 추가하면 됩니다.
- 멀티플레이, 회의실, 칸반, 3D는 범위 밖입니다.

## 그림

모든 스프라이트는 이 저장소의 `src/sprites.ts`에 코드(픽셀 배열)로 직접 그렸습니다. 외부 에셋은 쓰지 않았습니다.
