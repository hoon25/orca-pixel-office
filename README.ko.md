# Pixel Office

[English](README.md) | 한국어

[Orca](https://www.onorca.dev) 사이드바에 여는 도트 사무실입니다. 봇마다 책상이 하나씩 있고, 방을 보면 각 봇이 지금 무엇을 하는지 알 수 있습니다.

![Pixel Office가 움직이는 모습: 봇들이 책상에서 타이핑하다가 한 봇이 확인을 기다리며 줄이 깜빡이고, 다른 봇이 ✓로 일을 마친다.](assets/demo-ko.gif)

- **상태가 한눈에.** 타이핑은 작업 중, 빨간 ❗ 말풍선은 확인 필요, ✓는 방금 완료, Zzz는 대기 중입니다.
- **바닥에 서 있는 워커.** 봇이 맡긴 워커가 안전모를 쓰고 책상 옆에 섭니다. 권한 승인이나 질문에서 멈춘 워커에는 따로 ❗가 붙습니다.
- **마우스를 올리면 자세히.** 열린 항목, PR, 봇이 묻는 질문이 툴팁에 나옵니다.
- **방 아래 목록.** 봇별로 열린 일과 지난 7일 동안 끝낸 일을 보여 줍니다.
- **테마 다섯 가지.** 기본값인 기본 사무실(NEW)은 Orca의 라이트·다크 모양을 따라갑니다. 기본 사무실(클래식)은 예전에 그리던 사무실입니다. 그리고 야간 사무실, 카페, 워크샵. 픽셀 사람 대신 봇 프로필 이미지를 앉힐 수도 있습니다.
- **자리 배치.** 봇 순서를 바꾸거나 보고 싶지 않은 봇을 숨깁니다.

데모 영상과 업데이트 소식: 인스타그램 [@pixeloffice.bots](https://www.instagram.com/pixeloffice.bots/)

패널의 글자는 Orca 화면 언어가 한국어이면 한국어로, 그 밖에는 영어로 나옵니다. 언어는 패널을 열 때 읽으므로, Orca 언어를 바꾸면 패널을 닫았다 다시 열어야 반영됩니다. 이 README의 맨 위 움직이는 그림은 한국어 화면이고 나머지 그림은 영어 화면이며, 모두 지어낸 봇과 일로 찍었습니다.

## 설치

**Orca 1.4.248 이상이 필요합니다.** 더 오래된 Orca는 이 플러그인을 불러오지 않습니다. 공개 레포라서 따로 접근 권한이나 Git 로그인 없이 설치할 수 있습니다.

### Orca 플러그인 디렉터리에서

디렉터리에 올라간 뒤에는 Orca 설정 → 플러그인에서 Pixel Office를 찾아 설치하거나, id로 설치합니다.

```sh
orca plugin install hoon25.pixel-office
```

### 디렉터리에 오르기 전: GitHub 레포로

```sh
orca plugin install hoon25/orca-pixel-office
# 처음에는 요청하는 권한과 fingerprint를 보여 주고 아무것도 설치하지 않습니다.
# 내용을 확인한 뒤 출력된 명령을 그대로 실행합니다.
orca plugin install hoon25/orca-pixel-office --approve ap1-…
orca plugin open hoon25.pixel-office    # 오른쪽 사이드바에 패널을 엽니다.
```

- 어느 쪽으로 설치해도 플러그인 id는 `hoon25.pixel-office`입니다(레포 주인 + manifest의 `id`).
- 버전을 고르지 않으면 가장 새 버전 태그(`vX.Y.Z`)를, 태그가 없으면 기본 브랜치를 설치합니다. 고르려면 `hoon25/orca-pixel-office@v1.2.0`처럼 붙입니다.
- 새 버전 받기는 `orca plugin update hoon25.pixel-office`, 지우기는 `orca plugin uninstall hoon25.pixel-office`입니다. 버전마다 바뀐 점은 [CHANGELOG.md](CHANGELOG.md)에 있습니다(영어).

## 요청하는 권한과 저장하는 것

- **자기 코드를 실행합니다(`trusted-worker`).** Orca 플러그인 API에는 아직 봇을 읽는 메서드가 없어서, 워커가 이 컴퓨터에서 `orca` CLI 명령으로 읽습니다: `orca bot list`, `bot chats`, `bot item list`, `agent list`, `terminal list`, 그리고 `orca orchestration worker-show`, `inbox`, `run-list`, `task-list`, `gate-list`. 봇, 항목, 오케스트레이션을 바꾸거나 메일을 보내지 않습니다. Open Pixel Office 명령은 이 플러그인의 키를 찾으려고 `orca plugin list`를, 패널을 보여 주려고 `orca plugin open <키> --panel office`를 실행합니다. 누를 때만 Orca 화면을 엽니다: 채팅 탭은 `orca bot chats open --focus`, 멈춘 워커의 터미널은 `orca terminal switch`, 그리고 플러그인 API로는 열 수 없는 `orca://bot/<봇 id>`·`orca://bot/<봇 id>?botItem=<번호>` 링크는 OS의 열기 명령(macOS `/usr/bin/open`, Windows `%SystemRoot%\System32\rundll32.exe url.dll,FileProtocolHandler`는 절대 경로로, 위치가 배포판마다 다른 Linux `xdg-open`은 PATH에서)으로 엽니다. 링크는 워커가 UUID인 봇 id와 양의 정수인 아이템 번호로만 직접 만들고, 셸을 거치지 않고 링크 하나를 인자로 넘깁니다. 그 밖의 것은 열지 않습니다. 프로필 이미지와 누르면 열 폴더를 찾으려고 `~/.orca/bots/` 아래 봇마다 `bot.json`과 `avatar.png`를 읽기만 하고, 그곳의 파일을 쓰거나 지우지 않습니다.
- **`agent:read`**: 에이전트 상태가 바뀌었다는 알림을 받아 봇을 바로 다시 읽습니다.
- **`workspace:read`**: 누른 것을 열지 못했을 때 Orca의 워크스페이스 목록에서 그 봇의 폴더 워크스페이스(`~/.orca/bots/<폴더>`)를 찾습니다. 그때만 목록을 읽고, 목록에서 아무것도 저장하지 않습니다.
- **`workspace:write`**: 그 워크스페이스를 대신 엽니다. 이 권한으로는 워크스페이스 열기만 합니다.
- **`settings:own`**: 이 플러그인의 설정 두 가지(테마, 책상 뒤 캐릭터)를 읽고 저장합니다.
- **`storage:own`**: 플러그인 저장소에 세 가지를 둡니다.
  - `seats`: 정해 둔 봇 순서와 숨긴 봇(봇 id로).
  - `avatar:<봇 id>`: 128px로 줄인 봇 프로필 이미지. 이미지가 바뀌면 덮어쓰고, 지워진 봇 것은 지웁니다.
  - `lastRead`: 패널을 열 때 바로 보여 주려고 두는, 모든 봇의 마지막 읽기 결과입니다. 읽기에 성공할 때마다(패널이 열려 있고 보이는 동안 15초마다, 그리고 에이전트 상태가 바뀌면 3초에 한 번까지) 평문 JSON으로 저장하고, 플러그인을 지우기 전까지 남습니다. 패널에 보이는 내용이 **숨긴 봇 것까지** 들어 있습니다: 봇 이름과 id, 열린 항목과 그 항목을 맡은 워커의 제목, 항목이 묻는 질문과 선택지, 대기 항목이 기다리는 것, 일을 넘긴 봇의 이름, PR 참조, 일하는 채팅의 제목과 마지막 요청·마지막 답의 앞 120자, 봇의 마지막 답 앞부분, 봇 사이에 아직 나가 있는 질문·넘김의 제목, 오케스트레이션 Run의 목표와 열린 게이트의 질문, 봇마다 마지막으로 닫은 항목의 제목과 닫을 때 남긴 메모.

### 데이터는 이 컴퓨터 밖으로 나가지 않습니다

- 패널과 워커 코드 어디에도 네트워크 요청(`fetch`, `XMLHttpRequest`, WebSocket, 외부 이미지)이 없습니다. 읽은 내용은 패널에 그리고, 위의 플러그인 저장소에만 둡니다.
- 하나의 예외는 사람이 누를 때입니다. 카드나 지난 일의 PR 번호를 누르면 그 주소를 기본 브라우저로 열고, 처음 여는 호스트는 Orca가 먼저 묻습니다. 누를 때 여는 `orca://` 링크는 이 컴퓨터 안에서 OS가 Orca에 넘깁니다.
- `orca` CLI 자체가 Orca 서버(예: 짝지은 다른 컴퓨터)와 주고받는 것은 Orca의 동작이고, 이 플러그인이 따로 보내는 것은 없습니다.
- `tools/screenshots/`의 촬영 도구는 플러그인이 불러오지 않는 개발용이며, 커버 제목 글꼴을 Google Fonts에서 받습니다.

## 기능

- **키 하나로 패널 열기**: macOS는 ⌥O, Linux·Windows는 Alt+O를 누르면 Open Pixel Office(Pixel Office 열기) 명령이 오른쪽 사이드바에 패널을 엽니다. 열기만 하고 닫지는 않습니다. Orca 플러그인 API가 패널을 닫거나 열려 있는지 알 방법을 주지 않기 때문입니다. 다른 키로 바꾸려면 Orca 설정 → 단축키 → 플러그인에서 바꿉니다(`~/.orca/keybindings.json`에 저장됩니다).
- **상태 네 가지**: 작업 중, 확인 필요, 완료(✓는 10분 동안), 대기 중. 확인 필요가 새로 생기면 그 봇의 줄이 10초 동안 깜빡입니다. 위쪽 요약 줄에 상태별 봇 수와 마지막으로 읽은 때가 나옵니다.
- **책상 옆 카드**에 마우스를 올리지 않아도 지금 하는 항목, 일하는 채팅, PR, 다른 봇에게서 넘겨받은 일이 나옵니다. 승인 대기 워커가 있으면 `승인 대기` 칩도 붙습니다. 승인하거나 답하면 빨간 표시가 3초 안에 사라집니다.
- **기다린 시간**: 확인 필요 항목이 30분 넘게 기다리면 이름표에 시간이 붙고, 2시간부터 빨갛게 바뀝니다.
- **Orca 정보**: 항목이 묻는 질문과 선택지, 대기 항목이 기다리는 것, 미뤄 둔 항목, 봇 사이에 아직 답이 없는 질문과 넘김, 오케스트레이션 Run의 진행률과 열린 결정 게이트.
- **지난 일**: 사무실 아래 목록에서 봇마다 접기 줄을 펼치면 최근 7일 동안 닫은 항목과 워커 보고, PR이 나옵니다.
- **보이는 것을 누르면 그것이 열립니다.** 봇(캐릭터·책상·이름표·카드)을 누르면 대표 아이템이 열립니다. Orca가 가운데에 그 아이템이 걸린 채팅을, 오른쪽 사이드바에 아이템을 함께 보여 줍니다. 열린 아이템이 없는 봇은 봇 홈이 열립니다. 카드에서는 아이템 제목이 그 아이템을, PR 번호가 그 PR 페이지를, `Juno에게서 1건`이 넘겨받은 일의 상위 아이템을, `승인 대기` 칩이 멈춘 워커의 터미널을 엽니다. 방 아래 목록에서는 줄마다 제 것을 엽니다: 봇 이름은 봇 홈, 아이템(그 테두리, ⏳ 줄, 작업 중 워커 줄 포함)은 그 아이템, 아이템 없는 채팅은 그 채팅 탭, 메일은 받는 봇의 홈, Run은 그 봇의 홈, 지난 일의 닫힌 아이템은 그 아이템. 아이템과 거기 딸린 줄은 한 테두리로 묶이고, 제목 뒤 💬는 그 아이템이 걸린 채팅이 작업 중이라는 뜻입니다. 아이템의 채팅이 닫혀 있으면 Orca는 아이템만 열고, 방 아래 안내가 그렇다고 알려 줍니다. 열지 못하면 안내에 이유가 나오고 그 봇의 폴더 워크스페이스(`~/.orca/bots/<폴더>`)를 대신 엽니다.
- **테마**는 모든 칩과 카드 글자의 대비를 4.5:1 이상으로 지킵니다. `책상 뒤 캐릭터` 설정으로 픽셀 사람 대신 봇의 프로필 이미지를 앉힐 수 있습니다.
- **패널의 톱니 메뉴**에서 테마와 캐릭터를 바꾸고, 봇 순서를 바꾸거나 봇을 숨깁니다. 같은 두 설정은 Orca 설정 → 플러그인 → Pixel Office에도 있습니다.

![사무실, 카페, 야간 테마의 패널 세 개. 각각 봇 네 명이 책상에 앉아 있습니다.](assets/screenshots/01.png)
*사무실, 카페, 야간.*

![확인이 필요한 봇 위에 뜬 툴팁. 봇이 묻는 질문과 빠른 답이 보이고, 옆에 워크샵 테마 패널이 있습니다.](assets/screenshots/02.png)
*봇에 마우스를 올리면 무엇을 묻는지 보입니다.*

![테마와 캐릭터를 고르는 톱니 메뉴, 봇 순서와 숨김 목록.](assets/screenshots/03.png)
*테마를 고르고 봇 순서를 바꾸거나 숨깁니다.*

![방 아래의 작업 목록. 한 봇의 최근 끝난 일이 펼쳐져 있습니다.](assets/screenshots/04.png)
*봇별로 열린 일과 지난 7일.*

![테마별 패널 네 개: 기본 사무실, 야간 사무실, 카페, 워크샵.](assets/screenshots/05.png)
*사무실, 야간, 카페, 워크샵.*

![픽셀 사람 대신 봇의 프로필 이미지가 책상 뒤에 앉아 있는 패널 두 개.](assets/screenshots/06.png)
*봇의 프로필 이미지를 책상에 앉힙니다.*

상태, 칩, 줄마다 어떻게 정하는지와 더 많은 그림은 [docs/how-it-works.md](docs/how-it-works.md)(영어)에 있습니다. 1.1.0에서 누르는 단위가 봇에서 아이템으로 바뀐 내용은 [docs/item-centric.ko.md](docs/item-centric.ko.md)에 있습니다.

## 한계

- 아이템 번호는 컴퓨터마다 따로라 아이템 링크는 이 컴퓨터의 봇에만 맞습니다. 메일에는 아이템 정보가 없어 메일 줄은 받는 봇의 홈을 엽니다. 터미널이 아니라 채팅에서 도는 워커는 보여 줄 터미널이 없어, 누르면 그 아이템을 엽니다. macOS에서만 확인했고, Linux·Windows는 각자의 열기 명령으로 대응만 했습니다.
- 메일로만 넘긴 일은 받는 봇이 받기 전까지만 보낸 봇 쪽에 보입니다. 받은 뒤에는 항목으로 넘긴 일(`orca bot item add --for bot:<이름>`)만 보입니다.
- 예약·감시 자동화(`orca automations`)는 보여 주지 않습니다.
- 프로필 이미지는 Orca의 봇 폴더(`~/.orca/bots/*/avatar.png`)에서 읽습니다. 공식 API가 아니라서 Orca가 바뀌면 이미지가 안 나올 수 있고, 이미지를 못 읽은 봇은 이름만 나옵니다.
- Orca가 한국어일 때 패널과 톱니 메뉴는 한국어지만, Orca 설정 → 플러그인 → Pixel Office 화면의 설정 이름은 영어(Theme, Behind the desk)로 보입니다. 매니페스트가 언어별 문자열을 받지 않기 때문입니다.
- 워커는 실행 중인 Orca에 들어 있는 `orca` CLI를, 없으면 `PATH`의 것을 실행합니다.

## 개발

```sh
orca plugin dev load .                 # 처음에는 승인이 필요합니다. 출력된 --approve 명령을 실행합니다.
orca plugin open local.pixel-office    # 폴더로 불러오면 id가 local.pixel-office입니다.
orca plugin test .                     # 가짜 DOM과 가짜 orca CLI로 도는 테스트
orca plugin types . && npx -p typescript tsc -p .   # 타입 검사
orca plugin dev unload .
```

빌드 단계는 없습니다. Orca가 패널을 열 때 `src/*.ts`를 변환하고, 저장하면 다시 불러옵니다. 설치한 플러그인도 켜 두면 패널이 둘 생기니 하나는 꺼 둡니다. 테마를 더하려면 `src/themes.ts`에 항목을, `src/strings.ts`에 이름을 넣고 `orca-plugin.json`의 `theme` 설정에 키와 이름을 더합니다. 기본 사무실(NEW)은 자기 방을 `src/surface.ts`에서 그리고, 자기 CSS를 `panel.html`의 `data-look='surface'` 아래에 둡니다. 다른 테마는 `src/scene.ts`를 함께 씁니다.

`assets/`의 스토어 그림은 `tools/screenshots/`로 지어낸 봇을 띄워 찍습니다(Node 22.13 이상, Google Chrome). `node tools/screenshots/build.mjs . <site>`로 만들고, `<site>`를 8765 포트로 띄운 뒤 `node tools/screenshots/shoot.mjs tools/screenshots/plan.json`을 실행합니다. 자세한 것은 [tools/screenshots/README.md](tools/screenshots/README.md)(영어)에 있습니다.

## 라이선스

MIT 라이선스입니다. [LICENSE](LICENSE)를 보세요. 모든 스프라이트는 `src/sprites.ts`와 `src/surface.ts`에 코드로 직접 그렸고, 외부 그림은 쓰지 않습니다. 기본 사무실(NEW)은 `assets/fonts/`의 IBM Plex Sans, Lilex 글꼴을 SIL Open Font License 1.1로 씁니다(`assets/fonts/LICENSE-*.txt`).
