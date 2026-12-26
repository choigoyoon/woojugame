# Google Play Console 정식 제출·심사 통과 가이드 (`v1.1.0` / API 36 AAB)

이 문서는 **「우주 스타 특급 오락실」(`io.github.choigoyoon.woojugame`)** 을 Google Play 스토어에 제출할 때 필요한 기술 빌드 규격, 스토어 등록정보 복사용 문구, 그리고 **데이터 보안·가족 정책(아동 보호)·콘텐츠 등급 설문 체크표**를 정리한 실전 제출 키트입니다.

---

## 1. Google Play 심사 차단 요소 5대 기술 조치 현황 (코드 반영 완료)

| 심사 항목 | 기존 상태 (반려 위험) | 조치 완료 상태 (`v1.1.0`, `versionCode 8`) |
| :--- | :--- | :--- |
| **패키지·빌드 체인** | `.apk` 단일 생성 + AGP `8.7.3` | **AGP `8.9.1` + Gradle `8.11.1` + `bundlePlayRelease`** → **`dist/uju-star-arcade.aab`** 서명 분리 생성 |
| **Target API 레벨** | `targetSdk 34` (2026 신규 앱 제출 기준 미달) | **`compileSdk 36` / `targetSdk 36` (Android 16)** 공식 호환 상향 완료 |
| **권한·백업·프라이버시** | `INTERNET` 불필요 선언 + 앱 내 고지 화면 부재 | **`INTERNET` 제거 + `dataExtractionRules` 잠금 + 보호자 센터 내 `[개인정보처리방침 · 고지]` 화면 탑재** |
| **외부 APK 유도 금지** | 웹용 `.apk` URL 및 설치 문구가 번들에 잔존 | 네이티브 UI·실행 차단 + **`stage-android.mjs`에서 안드로이드 번들 내 `.apk` URL/설치 문구 물리 소거** |
| **대화형/대화면·키보드·시각 접근성** | `screenOrientation="portrait"` + 터치 전용 조작 | `resizeableActivity="true"` + 통합 뒤로가기(`window.__ujuBack`) + `MainActivity.dispatchKeyEvent` 포커스 락 + **크롬북·태블릿·Android TV D-Pad 전면 지원 및 WCAG 2.2 AA/AAA 준수(SC 1.4.1 유료 `🔒` vs 단계 해금 비색상 분리, SC 1.4.3 `>= 11.1:1` 고대비 다크 캡슐, SC 2.4.7 17개 전 화면 포커스 링 및 `#backup-modal` 포커스 해제 보장, SC 2.5.3 실시간 `aria-label` 1:1 동기화, SC 2.5.8 `>= 44u` 터치 영역 — 12종 게임·3대 출제실·5종 리믹스 공방 ‘클릭 0회’ 완주 검증 완료)** |
| **3인 가족 볼트 & 자작 퍼즐·리믹스 공유** | 기기 교체 시 다자녀 기록 유실 위험 | **`UJU1` 3인 형제 슬롯(`1·2·3호 대원`) 무손실 백업(보호자 PIN 해시 비노출) + `UJP1` 클리어 인증 3종 자작 퍼즐 & 5종 액션 게임 리믹스 공유 코드(개인정보·지갑 데이터 0건, `imported` 출처 분리, COPPA 안전)** |

> **16KB 메모리 페이지 호환성**: 네이티브 C/C++ `.so` 바이너리를 전혀 포함하지 않는 순수 Java + `WebViewAssetLoader` 구조이므로 Google Play의 **16KB 페이지 크기 요건을 100% 충족**합니다.

---

## 2. 중요 보안 조치: Play 업로드 전용 비공개 서명키 등록 (강력 권장)

현재 저장소의 `android/uju-release.jks.b64`는 가족 기기 직접 설치(Sideloading) 편의를 위해 커밋된 키입니다. **Google Play 스토어 제출용 `.aab`는 공개 저장소에 비밀번호가 노출되지 않은 비공개 업로드 키(Upload Key)** 로 서명해야 안전합니다.

1. 로컬 터미널(Java 설치 환경)에서 비공개 업로드 키 생성:
   ```powershell
   & "C:\Program Files\Microsoft\jdk-17.0.21.102-hotspot\bin\keytool.exe" -genkeypair -v -keystore play-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias playupload
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("play-upload.jks")) | Set-Content play-upload.b64
   ```
2. GitHub 저장소 `Settings → Secrets and variables → Actions`에 아래 4개 Secret 등록 (`play-upload.jks` 원본은 안전한 개인 보관함에 백업하고 저장소에는 절대 커밋하지 마세요):
   - `PLAY_UPLOAD_KEYSTORE_B64`: `play-upload.b64` 텍스트 내용
   - `PLAY_KEYSTORE_PASS`: 설정한 키스토어 비밀번호
   - `PLAY_KEY_ALIAS`: `playupload`
   - `PLAY_KEY_PASS`: 설정한 키 비밀번호
3. 이후 GitHub Actions `Build Android APK & Play Store AAB` 워크플로우가 가족 기기 QR 설치용 `uju-star-arcade.apk`(기존 서명 유지)와 스토어 제출용 비공개 서명 **`uju-star-arcade.aab`**(`bundlePlayRelease`)를 서로 간섭 없이 분리 생성합니다.

---

## 3. Google Play Console 설문 항목별 정확한 체크 답안

### A. 개인정보처리방침 URL
- URL 입력란: `https://choigoyoon.github.io/woojugame/privacy.html`

### B. 앱 액세스 권한 (App Access)
- **"모든 기능을 특별한 액세스 제한 없이 사용할 수 있음"** 선택
- *(참고: 보호자 센터는 무작위 산술 곱셈 게이트를 통과하면 바로 열리며 그 안에서 `[개인정보처리방침 · 고지]`까지 오프라인으로 확인할 수 있습니다. 아동 노출 상점 키패드에는 초기 PIN을 노출하지 않으므로, 심사관 안내 메모에 `전설 코스튬 테스트용 초기 보호자 PIN: 0808 (보호자 센터 내부 안내)` 한 줄을 적어 두면 더욱 매끄럽습니다.)*

### C. 광고 (Ads)
- **"아니요, 앱에 광고가 없습니다"** 선택

### D. 데이터 보안 (Data Safety)
- **앱에서 필수 사용자 데이터 유형을 수집하거나 공유하나요?** → **`아니요`** (네트워크 `INTERNET` 권한 자체가 없으며 기기 외부로 나가는 데이터가 0건입니다.)

### E. 타겟층 및 콘텐츠 (Target Audience & Families Policy)
- **타겟 연령층**: `만 6~8세`, `만 9~12세` (또는 전체 연령 포함 시 **가족 정책(Designed for Families)** 자동 적용)
- **앱에서 어린이로부터 개인 정보나 민감한 정보를 수집하나요?** → **`아니요`**
- **인증되지 않은 광고 SDK/분석 SDK 사용 여부**: **사용 안 함 (외부 SDK 0개 — AndroidX 공식 라이브러리만 포함)**

### F. 콘텐츠 등급 (IARC 설문)
- 카테고리: **게임 (Game)**
- 폭력성: 만화풍의 경미한 아케이드 연출(슬라임·운석·UFO 블록 파편, 유혈·사실적 폭력 전혀 없음) → **전체이용가 (대한민국 GRAC 전체이용가 / ESRB Everyone)**
- 사용자 상호작용 / 온라인 채팅 / 위치 공유 / 현금성 도박 / 인앱 구매: **모두 `아니요`**

---

## 4. 스토어 등록정보 복사용 텍스트 및 그래픽 에셋

- **앱 이름 (30자 이내)**: `우주 스타 특급 오락실`
- **간단한 설명 (80자 이내)**: `12종 우주 아케이드와 코딩·광학·중력 퍼즐! 광고·과금 없이 100% 오프라인으로 즐기는 사고력 게임`
- **자세한 설명**:
  ```text
  우주와 은하 수호대 동료들이 함께 떠나는 12종 올인원 우주 아케이드 & 사고력 탐험!

  [1층 메인 오락실 10종]
  • 우주의 별빛 런: 슬라이드와 2단 점프로 별자리를 모으는 러닝 액션
  • 우주의 코딩 공방: 블록 코딩 퍼즐 16판 + 내가 직접 5종 게임 규칙을 바꾸는 재설계 스튜디오 & 나만의 문제 출제
  • 은하 수호대 8구역: 행성 팡팡 머지, 멀티볼 벽돌깨기, 은하 제트 슈팅, 스타 서바이벌, 다리 배틀 런, 블록 계단 점프, 슈퍼 블록 런, 우주 광장 도킹

  [2층 신작·창작 출제 & 가족 대결관]
  • 프리즘 레이저 미로: 거울 반사·분광기·색채 필터·포털을 조합하는 6x6 광학 추론 퍼즐
  • 중력 궤도 슬링샷: 행성 인력과 반중력 펄서를 이용해 스윙바이 궤도를 설계하는 천체 물리 퍼즐
  • 3대 창작 출제실 & UJP1 가족 대결 도크: 코딩·광학·중력 문제를 직접 만들고 클리어 검증(출제 인증)을 거치거나 5종 액션 게임을 리믹스해 UJP1 코드 하나로 형제·친구 기기에서 원탭 대결!

  [안심 오프라인 & 온 가족 창작·음성 안내 설계]
  • 광고 0개 · 인터넷 권한 불필요 (비행기 모드에서도 100% 작동)
  • 3인 형제·남매 대원 슬롯(UJU1 오프라인 백업) & 클리어 인증을 거친 나만의 퍼즐 공유 코드(UJP1) 지원
  • 40장면 은하계 재건 동화 극장·3대 사고력 공방 생각 단서·퀴즈 보기까지 읽어 주는 친절한 한국어 음성 안내(TTS)
  • 연령별(7~8세 / 9~10세 / 11세+) 맞춤 난이도, 270문항 국어·수리·과학 추론 도감, 일일 이용시간 가드, 크롬북·외장 키보드·TV 리모컨 완벽 지원
  ```
- **그래픽 에셋 위치 (전수 24-bit RGB · 알파 채널 제거 검증 완료)**:
  - 앱 아이콘 (`512×512` 24-bit RGB PNG): `dist/play-store-kit/playstore-icon-512-rgb24.png`
  - 그래픽 이미지 (`1024×500` 24-bit RGB PNG): `dist/play-store-kit/playstore-feature-1024x500-rgb24.png`
  - 휴대전화 스크린샷 (`1080×1920` 24-bit RGB PNG 8종 풀 슬롯 — 1·2층 오락실, 별빛 런, 코딩 공방, 광학 미로, 중력 슬링샷, 보호자 3인 형제 통합 포트폴리오 센터, 별빛 아카데미·3인 프로필·7일 완주 도장판): `dist/play-store-kit/playstore-01..08-*.png`
  - 7인치 태블릿·폴더블 스크린샷 (`1200×1920` 24-bit RGB PNG 4종, 각 변 `>= 1,080px` 충족): `dist/play-store-kit/playstore-tab7-01..04-*.png`
  - 10인치 태블릿·크롬북 스크린샷 (`1600×2560` 24-bit RGB PNG 4종, 각 변 `>= 1,080px` 충족): `dist/play-store-kit/playstore-tab10-01..04-*.png`

---

## 5. 개인 개발자 계정 제출 시 유의사항 (12명 · 14일 비공개 테스트)

- 2023년 11월 이후 신규 개설한 **개인(Personal) Google Play 개발자 계정**(\$25 일회성 등록비 + 본인 신원 확인)은 프로덕션(전체 공개) 신청 전 **최소 12명의 테스터가 14일 연속 옵트인(설치 유지)하는 비공개 테스트(Closed Testing)** 단계를 먼저 통과해야 프로덕션 게시 버튼이 열립니다. (사업자 DUNS 인증 **조직 계정**은 12명 테스트 면제)

---

## 6. 수익화(돈과 닿는 구조) 2가지 실전 출시 전략

서버 유지비·외부 LLM API 원가가 **0원**인 100% 로컬 엔진이므로 스토어 수수료(Google Play 최초 \$1M 매출 구간 **15%**) 외에는 매출의 85%가 그대로 순이익이 됩니다. 가족 정책(Families Policy) 리스크가 큰 아동 광고 SDK는 배제하고 아래 두 가지 경로 중 선택할 수 있습니다.

1. **전략 A (즉시 출시 가능 · 코드 추가 0줄) — 유료 프리미엄 앱 출시 (예: ₩4,900 ~ ₩9,900)**
   - 지금 완성된 무권한(`INTERNET` 0개)·무광고·무인앱결제 `.aab` 그대로 Play Console에서 유료 가격만 책정해 즉시 심사·판매 가능.
   - 장점: 결제 모듈 연동·환불 분쟁·어린이 오결제 민원이 원천 0건이며 ‘광고·추가과금 없는 안전 사고력 오락실’ 포지셔닝이 가장 선명함.
2. **전략 B (전환 볼륨 확대형) — 무료 다운로드 + 보호자 게이트 뒤 1회성 ‘올인원 스타 패스’ 인앱 해금 (`Google Play Billing Library 7+`)**
   - 1층 대표 액션·초반 퍼즐을 무료 개방해 설치 모수를 키우고, **보호자 산술+PIN 게이트 내부(`Center.stage === 'dashboard'`)**에서만 황금 `#pass-unlock` CTA로 `2층 광학·천체물리 + 내 게임 재설계/출제 공방 + 270문항 오답 도감 + 3인 형제 슬롯 영구 개방` 1회성 상품(`uju_all_in_one_star_pass`)을 노출(*Thinkrolls* · *Toca Boca* 검증 모델).
   - **런타임 브리지 & 원탭 창작·해금 복귀 퍼널 탑재 완료 (`js/center.js`, `js/main.js`, `js/game-mods.js`, `js/fun-renderer.js`, `js/star-run.js`)**: 체험판(`?trial=1`) 전환 시 앱 내 개인정보처리방침 고지가 자동으로 인앱 해금 안내로 전환되며, 5종 액션 게임 종료 카드의 1탭 리믹스 개조 버튼(`#fun-remix`)과 3대 출제실·리믹스 공방의 `🔒 패스 해금` CTA가 곧장 보호자 게이트로 안내합니다. 보호자 대시보드의 `#pass-unlock` 버튼이 `window.__ujuNativeBilling.purchasePass('uju_all_in_one_star_pass')`를 호출하고 결제·복원 완료 콜백에서 `window.__ujuBilling.grant('play_billing')`을 호출하면 3인 가족 슬롯 전체에 즉시 영구 해금이 반영된 뒤 보호자 세션을 자동 잠그고 원래 작업하던 출제실·리믹스 탭으로 무잔상 자동 복귀합니다.
   - 네이티브 추가 작업: Android `com.android.billingclient:billing` 의존성 연결 및 `MainActivity.java`에서 `__ujuNativeBilling` `@JavascriptInterface` + `queryPurchasesAsync` 복원 훅 바인딩 + 데이터 보안 설문에 결제 처리 고지 반영.
