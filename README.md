# MY CINEMA - 개인 홈페이지

영화관 콘셉트로 만든 GitHub Pages용 개인 홈페이지입니다. 서버나 유료 서비스 없이 index.html을 열기만 하면 작동합니다.

## 파일 구성

~~~text
personal-cinema/
├── index.html                    # 홈페이지 내용
├── styles.css                    # 디자인
├── profile-data.js               # 내 이름·소개·활동을 입력하는 파일
├── app.js                        # 프로필 입력, 활동 카드, 테마 전환 기능
└── assets/
    └── cinema-hero.jpg           # 메인 배너 이미지
~~~

## 먼저 할 일: 내 정보 입력

1. profile-data.js를 엽니다.
2. 8~25번째 줄의 큰따옴표 안 내용을 내 정보로 바꿉니다.
3. 저장한 뒤 index.html을 브라우저로 엽니다.
4. 오른쪽 위 **프로필 편집**을 눌러 화면에서 임시로 바꿔 볼 수도 있습니다.

profile-data.js에 쓴 값은 GitHub Pages를 방문하는 모든 사람에게 표시됩니다. 화면의 **프로필 편집** 기능은 지금 사용 중인 브라우저에서만 저장되므로, 최종 제출 내용은 반드시 profile-data.js에도 넣으세요.

## GitHub Pages에 올리는 순서

1. GitHub에서 haru1dh/haru1dh.github.io 저장소를 엽니다.
2. **Add file** → **Upload files**를 누릅니다.
3. 이 폴더 안의 index.html, styles.css, profile-data.js, app.js, assets를 모두 업로드합니다.
4. 아래의 초록색 **Commit changes**를 누릅니다.
5. 저장소 상단 **Settings** → 왼쪽 **Pages**를 누릅니다.
6. **Build and deployment**에서 다음처럼 설정합니다.
   - Source: Deploy from a branch
   - Branch: main
   - Folder: /(root)
7. **Save**를 누르고 1~3분 기다립니다.
8. https://haru1dh.github.io를 새로고침합니다. 안 바뀌면 Windows에서는 Ctrl + Shift + R을 누릅니다.

## 과제 체크

- 이름과 소개가 보이는가
- 활동 카드가 3개 이상 있는가
- 휴대폰에서도 보기 좋은가
- 오른쪽 위 테마 버튼이 동작하는가
- 프로필 편집으로 수정한 뒤, GitHub에 업로드하여 배포까지 확인했는가

## 공개 전 주의

전화번호, 집 주소, 학번, 비밀번호는 절대 입력하지 마세요. 이메일도 꼭 공개해도 되는 주소만 사용하세요.
