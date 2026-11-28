# TIMLab PCB Design Studio

TIM 도포 조건을 입력하고, 도포 패턴·압착 후 충전율·정상상태 온도를 비교하는 연구용 웹앱입니다. 제공된 TIMLab 발표자료의 사용 흐름을 바탕으로 새로 구현했습니다. 원본 사이트의 소스나 원본 계산 엔진을 복제한 것이 아니며, 과거 발표의 온도·피복률을 고정값으로 표시하지 않습니다.

## 실행 방식

- **브라우저 버전:** `dist/` 전체가 정적 웹앱입니다. 입력 변경, 후보 계산, 도포량 탐색, 공정오차 시험, 결과 저장이 브라우저의 계산 엔진으로 실행됩니다. Python 서버가 없어도 사용할 수 있습니다.
- **선택적 서버 버전:** FastAPI가 웹 화면과 계산 API를 함께 제공합니다. API는 Node.js에서 동일한 `dist/engine.js`를 실행합니다. Python과 JavaScript에 수식을 각각 복제하지 않아 계산 로직의 불일치를 줄였습니다. 현재 Python은 HTTP 서버와 실행 제어를 담당하며, NumPy 기반의 별도 CFD 엔진이 아닙니다.
- 브라우저 계산 결과와 API 결과의 실행 시간은 서로 다릅니다. 실행 시간을 제외한 같은 입력의 수치 결과를 기준으로 비교합니다.

## 계산 모델과 해석 범위

1. **Pattern:** 경로의 공간 가중치로 입력 TIM 체적을 격자에 분배합니다.
2. **Flow:** 압착으로 감소하는 셀의 수용량을 기준으로 이웃 셀에 재분배하고 외곽 유출량을 기록합니다. 체적 보존을 검사하는 선별용 저충실도 모델입니다.
3. **Thermal:** PCB의 면내 열전도와 TIM·공기층을 통한 커버 방향 열전도를 연결하는 정상 열모델을 풉니다.

이 모델은 Reynolds 방정식의 압력장을 푸는 CFD, 실제 압착력 예측, 비뉴턴 유동, 실측 정확도 또는 전역 최적해를 보장하지 않습니다. 점도와 도포 속도 입력을 바꾸어도 현재 재분배 모델에 점성 유동의 시간 의존성이 추가되지 않습니다. 도포 속도는 경로 길이에 따른 예상 작업 시간에 사용됩니다. 실제 칩의 접합온도 대신 모델의 보드 열원면 온도를 계산합니다. 정확한 가정은 앱의 모델 설명과 결과의 `model` 필드를 함께 확인하세요.

후보는 제조 제약, 온도 및 피복 기준을 **동시에** 검토해야 합니다. 단순히 가장 적은 도포량이나 최저온도라는 이유만으로 최종 후보가 되지는 않습니다. 현재 설계 예시는 합성 입력이며 AMD 보드의 검증된 CAD 데이터가 아닙니다.

## 로컬 실행

필요 환경: Python 3.11 이상, Node.js 22.7 이상.

```bash
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8080
```

브라우저에서 `http://127.0.0.1:8080/` 또는 `/studio.html`을 엽니다. API 문서는 `/docs`, 실행 상태는 `/api/health`입니다. 정적 파일만 사용할 때는 `dist/`를 웹서버로 제공하면 됩니다. 모듈과 Web Worker를 사용하므로 HTML 파일을 `file://`로 직접 여는 방식은 권장하지 않습니다.

## GitHub와 Render에 배포

GitHub 저장소는 소스와 변경 이력을 관리하고, Render는 서버를 실행합니다. 이 프로젝트의 `Dockerfile`과 `render.yaml`을 사용하면 Python과 Node가 함께 설치된 서버를 구성할 수 있습니다.

1. 프로젝트 전체를 GitHub 저장소 또는 하위 디렉터리에 넣습니다.
2. Render에서 연결한 저장소로 Blueprint 또는 Docker Web Service를 만듭니다.
3. 하위 디렉터리에 넣었다면 해당 디렉터리를 서비스의 Root Directory로 선택합니다. 예를 들어 저장소의 `timlab/` 아래에 배치했다면 Root Directory는 `timlab`입니다.
4. 서버는 `PORT` 환경변수에 지정된 포트에서 실행되고 `/api/health`로 상태를 확인합니다.

Render 계정 연결이나 서비스 생성은 이 소스 파일만으로 수행되지 않습니다. 이미 배포된 정적 웹앱의 주소와 Render 서버의 실제 생성 여부는 구분해야 합니다. 서버를 배포한 뒤 주소에 `?engine=server`를 붙이면 화면이 동일 출처의 `/api/simulate`를 호출합니다. 기본 주소는 브라우저에서 직접 계산합니다. `?mode=viewer`로 설계 편집을 잠근 뷰어 모드도 열 수 있습니다. 정적 호스팅 주소에서는 서버 모드를 사용할 수 없습니다. API 계약은 아래와 같습니다.

## 계산 API

모든 길이는 mm, 체적은 mm³, 발열량은 W, 온도는 °C, 열전도율은 W/(m·K)입니다. 피복률 결과는 0–100 범위의 백분율입니다. 위치는 보드 좌하단 기준입니다.

### `POST /api/simulate`

```json
{
  "design": {
    "name": "C · 설계안",
    "width": 50,
    "height": 50,
    "pcbThickness": 1.2,
    "pcbK": 12,
    "coverT": 25,
    "coverHeight": 2.5,
    "timK": 4,
    "airK": 0.04,
    "viscosity": 100,
    "dose": 750,
    "grid": 2,
    "steps": 40,
    "beadWidth": 3,
    "maxBeadHeight": 3.5,
    "dispenseSpeed": 8,
    "chips": [
      {"id": "U1", "x": 18, "y": 18, "width": 14, "height": 14, "power": 6, "gap": 0.7}
    ]
  },
  "options": {"pattern": "chip-lines", "dose": 750}
}
```

`options.dose`는 해당 시험의 도포량이며 설계의 기준 도포량보다 우선합니다. 패턴은 `chip-lines`, `cross`, `dots`, `serpentine`을 지원합니다. 공정오차 시험에는 `offsetX`, `offsetY`, `gapDelta`, `powerScale` 옵션을 사용할 수 있습니다.

응답은 격자 정보, 초기 체적 분포, 최종 충전율, 온도, 칩별 지표, 체적·열 수지 지표, 제조 제약 판정 및 모델 설명을 포함한 실제 계산 결과입니다. 결과의 제조 적합 여부는 `metrics.manufacturable`로 확인합니다.

### `POST /api/candidates`

브라우저에서 앞의 요청 객체를 `payload`로 보관했다면 다음처럼 호출합니다.

```javascript
const response = await fetch('/api/candidates', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ design: payload.design, count: 8 })
});
const results = await response.json();
```

서버는 최대 12개 후보를 생성하고 각각 계산한 결과 배열을 반환합니다.

### 제한과 오류

- 요청 본문 최대 128 KiB, 각 축 최대 42셀, 칩 1–20개, 압착 단계 최대 100, 후보 최대 12개.
- 서버는 동시에 최대 2개 요청을 계산하고, 대기 제한을 넘으면 HTTP 429를 반환합니다.
- 입력 오류 HTTP 422, 본문 크기 초과 413, 엔진 준비 전 503, 계산 시간 초과 504, 내부 계산 오류 500.
- 사용자 입력은 셸 명령, 파일 경로 또는 외부 URL로 실행하지 않습니다.

## 검증과 확장

수치 검사는 체적 보존, 무발열 상태의 주변온도, 균일 조건의 해석해 및 발열량 변화에 따른 응답을 중심으로 수행합니다. 이런 검사를 통과해도 실측 정확도가 입증되는 것은 아닙니다. 실제 TIM 물성·형상·경계조건과 격자 수렴, 압착 분포·열 실측의 대조가 추가로 필요합니다.

팀의 기존 Python Pattern·Flow·Thermal 코드를 확보하면 `backend/main.py`의 `_calculate()` 내부 실행 경로를 해당 함수 호출로 교체할 수 있습니다. 입력·출력 스키마와 단위를 유지하고, 브라우저의 선별 모델과 서버의 정밀 모델을 UI에서 명확히 구분해야 합니다. 원본 데이터로 보정하거나 학습하지 않은 모델을 실험 검증 또는 ML 최적화 완료로 표시하면 안 됩니다.

## 자동 검사

```bash
node --test tests/*.test.mjs
pip install -r requirements-dev.txt
python -m unittest discover -s tests -p "test_*.py" -v
```

JavaScript 검사는 수치 모델 11개와 흐름 연결 3개를 포함합니다. 흐름 검사는 최소 DOM 대역을 이용하므로 실제 브라우저의 표시·드래그 검증을 대신하지 않습니다. API 검사는 8개이며 동일 엔진의 수치 결과 일치와 잘못된 입력 거부를 확인합니다.
