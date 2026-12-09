# 쉘터 구조 정보 사이트 (QR 프로토타입)

원터치 에어 쉘터 외피의 QR을 구조대원 휴대폰이나 수색 드론 카메라로 스캔하면 열리는 웹사이트입니다.
학생 산업디자인 프로젝트의 **시연용 프로토타입**이며, 실제 구조 서비스나 의료 정보 시스템이 아닙니다.
실제 개인정보를 입력하지 마세요.

## 동작

- QR 주소: `<BASE_URL>?id=SH-0001`
- 첫 화면: 「일반 사용자」 / 「구조대」 버튼 두 개. URL에 `id`가 없으면 쉘터 ID 입력부터 받습니다.
- 일반 사용자: 이름, 나이, 성별, 혈액형(A/B/O/AB, Rh+/-), 지병·질환, 복용 중인 약, 알레르기, 비상연락처(이름·관계·전화), 등산 계획(출발지·예정 경로·하산 예정 시각), 특이사항을 입력·수정·저장합니다.
- 구조대: 접근 코드를 입력하면 응급 카드(혈액형·지병·알레르기 크게 → 비상연락처와 전화 버튼 → 등산 계획 → 약·특이사항)를 보여 줍니다. 「정보 초기화」는 확인 창을 거쳐 해당 ID의 정보만 삭제해 쉘터를 재사용할 수 있게 합니다. 인증은 15분 후 만료됩니다.
- 저장 방식은 화면 상단 띠에 표시됩니다. Firebase 설정이 비어 있으면 자동으로 **데모 모드**(이 브라우저의 localStorage)입니다.

## 파일

| 파일 | 내용 |
|---|---|
| `index.html`, `styles.css`, `app.js` | 화면 (빌드 없음, 정적 파일) |
| `storage.js` | 저장소 어댑터: `local`(데모) / `firebase`(Firestore) |
| `config.js` | BASE_URL, 모드, 데모 코드 해시, Firebase 웹 설정 |
| `firestore.rules`, `firebase.json` | Firestore 보안 규칙과 Firebase CLI 설정 |
| `make_qr.py`, `requirements.txt` | QR 생성 스크립트 |
| `qr/SH-0001.png` (2401px), `qr/SH-0001.svg` | 오류 정정 H, 흑/백, 여백 4모듈 |
| `qr/pattern_tile.svg` | 외피 반복 타일 (160×160mm, QR 104mm, 진한 빨강 테두리, "SCAN · 구조 정보") |
| `qr/manifest.json` | 생성된 ID·URL·해상도 기록 |
| `scripts/hash-code.mjs` | 구조대 코드의 SHA-256 해시 계산 |
| `tests/browser_smoke.py` | Orca 브라우저로 돌리는 화면 테스트 (18개 항목) |
| `screenshots/` | landing / user-form / rescuer-card 캡처와 테스트 결과 |

## 로컬에서 열기

ES 모듈과 Web Crypto를 쓰므로 `file://`로 열면 동작하지 않습니다. 로컬 서버로 여세요.

```sh
cd 05_QR구조정보사이트
python -m http.server 8765 --bind 127.0.0.1
# 브라우저에서 http://127.0.0.1:8765/?id=SH-0001
```

데모 구조대 코드 기본값은 `119119`입니다 (화면에는 표시되지 않음).

## QR 다시 만들기 (BASE_URL 바꾸기)

```sh
pip install -r requirements.txt
python make_qr.py --base-url https://<아이디>.github.io/<저장소>/ --ids SH-0001 SH-0002 SH-0003
```

- `qr/<ID>.png`, `qr/<ID>.svg`, `qr/manifest.json`이 다시 생성되고, 첫 번째 ID로 `qr/pattern_tile.svg`를 만듭니다.
- `config.js`의 `baseUrl`도 같은 주소로 바꿔 두세요 (기록용, 화면 동작에는 영향 없음).
- 주소가 길수록 QR 모듈이 촘촘해져 멀리서 인식이 어려워집니다. 드론 인식을 생각하면 짧은 도메인이 유리합니다.
- 패턴 타일을 원단에 반복할 때 QR 주변 흰 여백(quiet zone)을 줄이거나 색을 넣지 마세요. 여백이 없으면 인식되지 않습니다.

## 구조대 코드 바꾸기

1. `node scripts/hash-code.mjs` 실행 → 새 코드 입력 → 64자리 해시 출력
2. **데모 모드:** `config.js`의 `localRescuerCodeHash`를 그 해시로 교체
3. **Firebase 모드:** Firestore 콘솔에서 `privateConfig/rescuerGate` 문서의 `codeHash` 필드를 그 해시로 교체 (아래 5단계). `config.js`에는 넣지 마세요.

## 배포 체크리스트 (GitHub Pages + Firebase)

계정 만들기·배포는 직접 하셔야 합니다. 순서대로 하나씩 체크하세요.

1. **Firebase 프로젝트 만들기**
   console.firebase.google.com → 「프로젝트 추가」 → 이름 입력 → Google 애널리틱스는 끔 → 만들기.
2. **익명 로그인 켜기**
   왼쪽 메뉴 「Authentication」 → 시작하기 → 「로그인 방법」 → 「익명」 → 사용 설정 → 저장.
3. **Firestore 켜고 규칙 넣기**
   「Firestore Database」 → 데이터베이스 만들기 → 위치 `asia-northeast3 (서울)` → 「프로덕션 모드」.
   만든 뒤 「규칙」 탭 → 내용을 모두 지우고 이 폴더의 `firestore.rules` 내용을 붙여 넣기 → 게시.
4. **설정값을 `config.js`에 붙여 넣기**
   톱니바퀴(프로젝트 설정) → 「내 앱」 → 웹(`</>`) 아이콘 → 앱 이름 입력 → 등록.
   화면에 나온 `apiKey`, `authDomain`, `projectId`, `appId` 네 값을 `config.js`의 `firebase: { ... }` 안 같은 이름 칸의 `''` 사이에 붙여 넣고 저장.
   (이 값들은 공개되어도 되는 웹 설정입니다. 실제 보호는 3번 규칙이 합니다.)
5. **구조대 코드 정하기**
   이 폴더에서 `node scripts/hash-code.mjs` 실행 → 새 코드 입력 → 64자리 영문·숫자가 출력됨.
   Firestore 「데이터」 탭 → 「컬렉션 시작」 → 컬렉션 ID `privateConfig` → 문서 ID `rescuerGate` → 필드 이름 `codeHash`, 유형 string, 값에 출력된 64자리 붙여 넣기 → 저장.
   코드는 길게(예: 10자리 이상) 정하는 것이 안전합니다. 코드를 `config.js`나 화면에 적지 마세요.
6. **GitHub에 올리기**
   github.com → 「New repository」 → 이름 `shelter-rescue`, Public → Create.
   「uploading an existing file」 링크 → 이 폴더 안의 파일과 폴더(`qr`, `scripts` 포함)를 끌어다 놓기 → Commit changes.
   (`screenshots`, `tests` 폴더는 올리지 않아도 됩니다.)
7. **GitHub Pages 켜기**
   저장소 「Settings」 → 「Pages」 → Source `Deploy from a branch`, Branch `main` / `/(root)` → Save.
   1~2분 뒤 위쪽에 주소 `https://<아이디>.github.io/shelter-rescue/` 가 표시됩니다.
8. **Firebase에 그 주소 허용**
   Firebase 「Authentication」 → 「설정」 → 「승인된 도메인」 → 도메인 추가 → `<아이디>.github.io`.
9. **실제 주소로 QR 다시 만들기**
   ```sh
   pip install -r requirements.txt
   python make_qr.py --base-url https://<아이디>.github.io/shelter-rescue/ --ids SH-0001
   ```
   쉘터가 여러 개면 `--ids SH-0001 SH-0002 SH-0003` 처럼 이어 씁니다. `config.js`의 `baseUrl`도 같은 주소로 바꾸고, 새 `qr/` 파일을 GitHub에 다시 올리세요.
10. **확인**
    휴대폰 A로 QR 스캔 → 상단 띠가 「Firebase 연결」인지 확인 → 일반 사용자로 가상 정보 저장.
    휴대폰 B로 같은 QR 스캔 → 구조대 → 코드 입력 → 같은 정보가 보이면 완료.

Firebase 설정(4번)을 하지 않으면 자동으로 데모 모드가 됩니다. 이때 정보는 입력한 그 휴대폰에만 저장됩니다.

## 보안 한계 (솔직하게)

이 프로토타입은 "구조대만 볼 수 있다"는 개념을 보여 주는 수준이며, 실제 의료·개인정보를 다룰 수준이 아닙니다.

- **데모 모드:** 코드 해시가 `config.js`에 공개되어 있고 6자리 숫자는 해시만으로 즉시 역산됩니다. 데이터도 그 브라우저 localStorage에 평문 저장됩니다. 보안 기능이 없습니다.
- **Firebase 모드:**
  - 코드 해시는 브라우저가 읽을 수 없는 `privateConfig`에 있고, 규칙이 세션 문서의 해시와 비교해 맞을 때만 15분간 읽기·삭제를 허용합니다.
  - 그러나 규칙에는 시도 횟수 제한이 없어 짧은 코드(예: 6자리 숫자)는 반복 시도로 뚫릴 수 있습니다. 실제로 쓰려면 긴 코드, App Check, 서버 함수 기반 인증·기록이 필요합니다.
  - 코드를 아는 사람은 **모든** 쉘터 ID의 정보를 볼 수 있습니다 (코드가 공용이기 때문).
  - 일반 사용자 수정 권한은 처음 등록한 브라우저의 익명 계정에 묶입니다. 다른 기기나 브라우저 데이터 삭제 후에는 수정할 수 없고, 구조대 초기화가 필요합니다.
  - 아직 등록되지 않은 ID는 누구나 먼저 등록할 수 있습니다. ID가 순번(`SH-0001`)이면 추측이 쉬우므로 실제로는 무작위 ID를 쓰는 편이 낫습니다.
  - 데이터는 Firestore에 암호화되어 저장되지만 종단간 암호화는 아닙니다.
- QR 스캔만으로 구조 요청이나 위치 전송이 일어나지 않습니다 (화면 하단에도 표시).

## 테스트

`tests/browser_smoke.py`는 Orca 내장 브라우저(`orca` CLI)로 실행합니다.

```sh
python -m http.server 8765 --bind 127.0.0.1    # 다른 터미널
orca tab create --url "http://127.0.0.1:8765/?id=SH-0001" --json   # browserPageId 확인
python tests/browser_smoke.py --page <browserPageId>
```

확인 항목: 첫 화면·데모 표시, 15개 입력 항목, 동의 없는 저장 차단, 저장·재수정, 틀린 코드 거부, 맞는 코드로 응급 카드, `tel:` 링크, 390px·320px 가로 넘침 없음, 초기화 확인 창(취소 시 유지·확인 시 삭제), 초기화 후 빈 양식, ID 없는 URL·잘못된 ID 처리.
QR은 PNG, SVG, 패턴 타일 모두 OpenCV로 디코딩해 `https://example.github.io/shelter-rescue/?id=SH-0001`이 나오는 것을 확인했습니다.
Firebase 모드는 실제 프로젝트가 없어 실행해 보지 않았습니다.
