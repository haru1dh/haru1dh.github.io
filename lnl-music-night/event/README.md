# Music Night in Agorium · 1층 이벤트

- [QR 안내판](https://haru1dh.github.io/lnl-music-night/event/)
- [참가자용 미션](https://haru1dh.github.io/lnl-music-night/event/mission/)
- [진행자용 돌림판](https://haru1dh.github.io/lnl-music-night/event/wheel/)

## 미션 추가·수정

[GitHub에서 missions.json 편집](https://github.com/haru1dh/haru1dh.github.io/edit/main/lnl-music-night/event/missions.json)을 엽니다. 한 미션은 다음 형식입니다.

```json
{
  "id": "unique-mission",
  "title": "화면에 뜰 미션 제목",
  "description": "참가자가 할 일"
}
```

각 미션의 id는 서로 달라야 합니다. 잠시 제외하려면 해당 항목에 `"enabled": false`를 더합니다. 대괄호 안의 항목은 쉼표로 구분하고 마지막 항목 뒤에는 쉼표를 넣지 않습니다. 커밋 후 GitHub Pages 배포가 끝나면 같은 QR에서 수정된 목록을 불러옵니다. 새로 뽑을 때는 사용 중인 미션을 같은 확률로 선택합니다. 같은 탭에서 새로고침하면 이미 뽑은 미션이 유지됩니다.

## 현장에서

QR을 안내판에 띄우거나 PNG를 인쇄합니다. 돌림판을 열면 연습 모드입니다. **시작**을 누르기 전에는 돌려도 재고가 차감되지 않습니다. 실제 운영은 진행자 한 명이 **시작**을 누른 뒤, 참가자의 미션 완료를 확인할 때마다 한 번씩 돌립니다.

초기 재고는 눈오리 20개, 머플러 2개, 쿠키 세트 1개입니다. 당첨된 경품만 1개 줄고, 소진된 경품은 결과를 표시한 뒤 다음 추첨부터 제외됩니다. 최초 추첨 가중치는 꽝 50, 눈오리 40, 머플러 7, 쿠키 세트 3으로, 경품이 소진되면 남은 칸끼리 가중치 비율을 유지합니다.

재고와 마지막 운영 결과는 같은 브라우저에 저장됩니다. 새로고침해도 유지되지만 다른 기기나 브라우저로 공유되지 않으므로 현장 운영에는 한 브라우저를 사용하세요.

**관리자 재고**를 처음 열면 그 브라우저에서 쓸 숫자 PIN을 설정합니다. 이후 PIN을 입력해야 수량을 볼 수 있고, 창을 닫거나 새로고침하면 수량이 다시 숨겨집니다. PIN은 진행자 화면의 표시를 잠그는 장치이며, 사이트 계정 로그인과는 별개입니다.
