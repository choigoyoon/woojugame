# CLAUDE.md — 블록 점프 월드: 별빛특급 구출 작전 개발 헌장

이 문서는 저장소에서 작업하는 AI 에이전트와 개발자가 반드시 지켜야 하는 **핵심 설계 원칙, 아키텍처 경계, 빌드·검증 규칙**을 정의합니다. 전체 설계와 단계별 로드맵은 [`PLAN.md`](file:///C:/Users/woojupapa/.gemini/antigravity/scratch/woojugame/PLAN.md)를 단일 진실 공급원(Single Source of Truth)으로 삼습니다.

---

## 1. 절대 설계 원칙 (Doubt-Driven & Game-First 80:20)

1. **항상 의심하고 검증하라 (`이게 맞나? 더 나은 건 없나?`)**:
   - 기능을 추가하거나 수정할 때마다 *"아이가 이걸 재미있는 게임으로 느낄까, 아니면 학교 숙제로 느낄까?"*, *"색깔만 보고 찍게 만드는 스포일러는 없나?"*, *"UI가 겹치거나 가짜 완료가 뜨지 않나?"* 를 스스로 반문하고 검증한다.
2. **게임의 재미 80% : 인지 부스터 20%**:
   - 조작의 손맛, 레고 브릭 조립의 시각적 성취감, 별빛특급 구출 스토리가 중심(80%)이다. 판단·기억·수량·언어 요소는 플레이 흐름을 끊지 않는 인게임 부스터·단서(20%)로만 작동해야 한다.
3. **금지어 및 훈계 노출 절대 금지**:
   - 화면·코드·문구 어디에도 `'교육'`, `'훈련'`, `'집중력'`, `'치료'`, `'학습'`, `'선생님 말씀'` 등의 단어를 노출하지 않는다 (`scripts/build-pwa.mjs` 및 `tests/harbor.test.js`가 자동 검사함).
4. **제로 외부 런타임 의존성 (로컬 2D 일러스트 아틀라스 & Web Audio API)**:
   - 외부 CDN·네트워크 요청 없이 로컬 번들된 2D 손그림 스프라이트 아틀라스(`assets/*.webp`, `js/sprites.js`), 내장 `Jua` 폰트(`assets/jua-game.ttf`), Canvas 2D(`js/art.js`, `js/harbor-art.js`), Web Audio API + ZzFX(`js/audio.js`, `js/music.js`, `js/zzfx.js`)만으로 100% 오프라인 동작한다.

---

## 2. 기술 가드레일 (모바일 9:16 & 60fps)

- **해상도 및 안전 영역**: 논리 캔버스 `720×1280` (9:16 FIT). 상단·하단 `max(48px, env(safe-area-inset-*))` 안전 영역 안쪽에 모든 터치 버튼을 배치한다.
- **오터치 방지 (`800ms`)**: 모드 전환 직후 800ms 동안 홈/뒤로가기 버튼을 비활성화해 빠른 연타 중 실수로 로비로 나가는 현상을 막는다.
- **고정 물리 스텝 (`5ms`) & 프레임 클램프 (`50ms`)**: `requestAnimationFrame` 루프에서 `dt`를 최대 50ms로 클램프하고, 시뮬레이션은 5ms 고정 타임스텝으로 실행해 주사율(60Hz/120Hz)과 무관하게 동일한 물리 결과를 보장한다.
- **별빛특급 4파츠 엄격 판정 (`trainParts`)**:
  - `loco`(배틀), `beacon`(계단 등대 완주), `coach`(러너 객차 도킹), `reactor`(광장 엔진 납품) 4개 파츠와 배틀 3라운드 클리어가 **모두 충족될 때만** `complete === true`가 된다. 단일 모드 클리어나 브레이크 1회 성공만으로 전체 완료를 띄워서는 안 된다.

---

## 3. 모듈 구조 및 책임 경계

```text
index.html                  # 단일 진입점 (9:16 캔버스 + 접근성 라이브 영역)
manifest.json / sw.js       # 오프라인 PWA 매니페스트 및 자동 생성 서비스 워커
css/style.css               # 반응형 뷰포트, 안전 영역, 터치 액션 제어, Jua @font-face
assets/                     # 2D 손그림 스프라이트 아틀라스, 배경, 10장 스토리 컷신(.webp), Jua 폰트(.ttf)
js/
├── boot.js / pwa.js        # 서비스 워커 설치·일관성 보장 부트스트랩 및 안전한 버전 업데이트 배너
├── main.js                 # 앱 상태 머신 (lobby/story/profile/parents + 8종 게임 모드), 입력·렌더 루프
├── arcade.js               # 8종 게임 통합 시뮬레이션 클럭, 홈 오터치 가드(800ms), 공유 지갑 연동
├── config.js / catalog.js  # 캔버스 규격, 물리·밸런스 상수, 코스튬 파츠 카탈로그 및 팔레트
├── engine.js               # 고정 타임스텝(5ms), 오브젝트 풀, 입력 버퍼, 카메라 리그, 콜아웃 풀, 햅틱
├── frame-budget.js         # 60fps 페이서(FramePacer) 및 적응형 해상도 스케일러(FrameBudget)
├── profile.js              # Profile v4 (스키마 검증, 마이그레이션, 이중 백업, PBKDF2 보호자 PIN)
├── audio.js / music.js     # Web Audio API 10모드 시퀀서, ZzFX 효과음, 한국어 로컬 TTS 안전 가드
├── sprites.js / art.js     # 2D 스프라이트 아틀라스 로더 및 2D 캐릭터·UI 드로잉 프리미티브
├── harbor-art.js           # 별빛특급 4파츠(trainParts), 열차·객차, 피코(picoToy), 코코(cocoToy)
├── story.js                # 10장(40장면) 동화 극장 및 인게임 8모드 4단계(기·승·전·결) 실시간 말풍선 디렉터
├── lobby.js / center.js    # 8종 오락실 로비 쇼케이스, 커스텀 공방(Shop), 보호자 센터
├── fun-games.js            # [1~4구역] 행성 팡팡 머지, 멀티볼 벽돌깨기, 은하 제트 슈팅, 스타 서바이벌 코어
├── fun-renderer.js         # [1~4구역] 4종 아케이드 전용 2D 렌더러 및 게임오버·복구 목표 오버레이
├── battle.js / campaign.js # [5구역: 다리 배틀 런] 분대·연산 게이트·무기 진화·체크포인트 시뮬레이션
├── harbor.js               # [5구역] 크라켄 잠금 볼트, 보급 갈림길, 기차 구출 미션 디렉터
├── battle-renderer.js      # [5구역] 대왕 크라켄 보스전, 분대 사격, 전술 신호 배너 및 결과 렌더러
├── game.js / scenarios.js  # [6구역: 블록 계단 점프] 계단 등반, 돌풍 브레이크, 50층 다리 퍼즐 코어
├── renderer.js             # [6구역] 2D 구름돌·별빛 계단 쿠션, 등대 배경, 스프링 물리 렌더러
├── puzzle-renderer.js      # [6구역] 구름 등대 스타 브릿지 퍼즐 렌더러
├── adventure.js            # [7~8구역] 공통 고정 스텝 어드벤처 체크포인트 베이스
├── runner.js / sentences.js# [7구역: 슈퍼 블록 런] 폭주 객차 추격, 3단 부스터 합체, 황금 질주 코어
├── plaza.js                # [8구역: 우주 광장 도킹] 쿼터뷰 스타 코어 수거 및 원자로 도킹 코어
├── adventure-renderer.js   # [7~8구역] 슈퍼 블록 런 및 우주 광장 도킹 통합 2D 렌더러
└── juice.js                # 히트스톱(50ms), 바운싱 크리스탈 파편, 지갑 코인 궤적, 아케이드 콜아웃
```

---

## 4. 개발 및 검증 워크플로우

코드를 수정한 뒤에는 반드시 아래 순서로 빌드와 테스트를 통과시켜야 합니다.

```bash
# 1. 서비스 워커(sw.js) SHA-256 에셋 해시 갱신 및 정적 금지어/구문 검증
npm run build

# 2. 115개 이상 Node.js 헤드리스 단위/시뮬레이션 테스트 실행
npm test

# 3. 로컬 정적 서버 실행 (기본 포트 3000)
npm run dev
```

- **주의사항**: `js/`, `css/`, `index.html`, `manifest.json`, `assets/` 파일을 수정하면 해시가 바뀌므로 커밋 전 반드시 `npm run build`를 실행해 갱신된 `sw.js`를 함께 커밋해야 `tests/pwa.test.js`가 통과합니다.
