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

QR을 안내판에 띄우거나 PNG를 인쇄합니다. 참가자가 미션을 완료하면 진행자가 내용을 확인하고 돌림판을 한 번 눌러 경품을 지급합니다. 돌림판은 클릭마다 독립 추첨(꽝 50%, 눈오리 40%, 머플러 7%, 쿠키 세트 3%)이며, 재고와 인증은 현장에서 진행자가 확인합니다.
