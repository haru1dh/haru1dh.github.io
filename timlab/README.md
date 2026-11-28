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

이 모델은 Reynolds 방정식의 압력장을 푸는 CFD, 실제 압착력 예측, 비뉴턴 유동, 실측 정확도 또는 전역 최적해를 보장하지 않습니다. 점도와 도포 속도 입력을 바꾸어도 현재 재분배 모델에 점성 유동의 시간 의존성이 추가되지 않습니다. 도포 속도는 경로 길이에 따른 예상 작업 시간에 사용됩니다. 양면 합산 유효 접촉저항 `contactR`을 일정한 면적 비저항으로 추가할 수 있습니다. 실제 칩의 접합온도 대신 모델의 보드 열원면 온도를 계산합니다. 정확한 가정은 앱의 모델 설명과 결과의 `model` 필드를 함께 확인하세요.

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

JavaScript 검사는 수치 모델 15개, CSV·회귀 10개, 전력·BLT·소재 민감도 3개, 흐름 연결 4개를 포함합니다. 흐름 검사는 최소 DOM 대역을 이용하므로 실제 브라우저의 표시·드래그 검증을 대신하지 않습니다. API 검사는 8개이며 동일 엔진의 수치 결과 일치와 잘못된 입력 거부를 확인합니다.


## 반도체·소재 연구 기능 (v1.1)

- `#theory`: 밴드갭·도핑, Si/SiC/GaN, CMOS 발열, 포논, 패키지 열경로, θ/Ψ 지표, 필러·계면, 물성 회귀를 다루는 카드 8개와 원문 링크.
- `#materials`: Henkel/Dow 제품 4개의 공식 대표 물성·시험 조건·판본을 확인하고, 도포형 갭필러의 k만 설계에 반영. 고체 패드는 도포 유동 프리셋에서 차단.
- 같은 경로·양·간극·계면저항에서 k만 바꾸는 소재 민감도 비교. 패드의 응력·변형·실장 성능을 계산한 제품 성능 검증이 아님.
- BLT 교육 계산기: `R'' = t/k + R''c`, `R = R''/A`, `ΔT = P R`. mm·mm²·cm²K/W를 SI로 변환.
- `#data`: Dryad 원시 온도 로그·Python 분석 코드, NIMS 문헌 실측 계면 데이터, AIST·NIST 탐색처, 제조사 자료, 국내 공동장비·시험기관의 연결과 적용 범위.
- CSV 분석: 사용자 선언 실측·제조사·합성 자료를 구분하고 소재·온도·압력·경화 상태·표면 조건·시험 계열·출처별로 분리. 서로 다른 두께가 3개 이상인 계열에서 SI 단위로 OLS 회귀.
- 양의 기울기, 음수 아닌 절편, R²≥0.95, 사용자 시험 적합성 확인 후 실측 선언 계열만 k와 접촉저항 적용. R² 0.95는 앱의 선별 기준이며 ASTM 기준이 아님.
- `measured`는 업로더의 선언이며 원본 출처·실험 여부를 앱이 인증하지 않음. OLS 표준오차는 전체 측정 불확도가 아님. 두께 오차와 장비 보정·열손실·상관성은 별도 검토.
- 새로고침 시 계산·회귀 결과는 초기화. 물성 출처가 포함된 설계는 로컬 저장되고, 분석 결과·원본 측정행·시험 조건은 JSON으로 별도 내보낼 수 있음.

### 접촉저항 입력과 역산

`design.contactR`: 양면 합산 면적 정규화 유효 접촉저항 [cm²·K/W]. 기존 설계에서 이 항목이 없으면 0을 사용합니다. 각 등가 열경로에서 `gap_m/k_eff + contactR*1e-4`를 면적 비저항으로 사용합니다. 공간·압력·온도 의존 접촉 역학은 포함하지 않습니다.

측정 CSV 헤더:

```csv
material,thickness_mm,impedance_cm2K_W,temperature_C,pressure_MPa,source_url,provenance,cure_state,surface_condition,series_id
```

`t_mm` 대 `R''_cm2K/W`의 기울기가 `s`일 때 `k=10/s`. 절편은 두 접촉면 합산 비저항입니다. 이미 계면을 포함하는 제품 전체 열임피던스를 접촉저항으로 다시 입력하면 벌크 저항이 중복됩니다. 나노박막 TBR 데이터는 거시 TIM 접촉저항으로 직접 치환하지 않습니다.

### 출처와 적용 이력

물성별 출처는 `design.propertySources`, 현재 k의 재료 정보는 `design.materialProvenance`, 교육용 발열 추정의 근거는 `chips[].powerProvenance`에 기록합니다. 결과 JSON의 `materialsStudy`에는 해당 세션의 소재 비교·선택 측정 계열·회귀 결과가 포함됩니다. 수동으로 k 또는 접촉저항을 바꾸면 해당 필드의 출처는 수동 입력으로 바뀝니다.

검증된 외부 자료의 링크·유형·용도·주의점·접근 조건은 `dist/knowledge-data.js`에 등록합니다. 마지막 출처 확인일은 2026-11-28이며, 외부 자료의 접근·판본·재사용 조건은 바뀔 수 있습니다. 제조사 대표값은 원시 측정 로그나 보증 규격과 구분합니다.
