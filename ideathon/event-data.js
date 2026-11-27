/* 행사 정보는 이 파일에서 수정합니다. 미정인 값은 null로 남겨 두세요.
   신청 상태는 실제 접수 폼의 운영 상태와 함께 확인해야 합니다. */
window.EVENT_DATA = {
  title: "아이디어톤",
  tagline: "문제를 발견하고,\n함께 해법을 만듭니다.",
  description: "익숙한 일상을 새로운 시선으로 바라보고, 서로의 생각을 더해 하나의 제안으로 구체화하는 시간. 행사 안내와 준비 자료를 이곳에서 확인하세요.",
  registrationUrl: null,
  registrationClosed: false,
  registrationOpensAt: null,
  registrationClosesAt: null,
  contactEmail: null,
  organizer: null,
  venue: null,
  participantEligibility: null,
  teamFormat: null,
  schedule: [
    { step: "01", title: "참가 신청", date: null, description: "참가 안내를 확인하고 신청서를 제출합니다." },
    { step: "02", title: "아이디어톤", date: null, description: "문제를 함께 살펴보고 팀의 아이디어를 구체화합니다." },
    { step: "03", title: "결과 안내", date: null, description: "행사 결과와 이후 안내를 확인합니다." }
  ],
  resources: [
    { label: "준비용 참고 양식", title: "아이디어 제안 양식", description: "발견한 문제와 제안할 해법을 한 장의 흐름으로 정리해 보세요.", href: "./assets/idea-proposal-template.md", format: "MD" },
    { label: "참가 준비", title: "준비 체크리스트", description: "참가 전에 확인할 내용과 아이디어를 다듬는 질문을 모았습니다.", href: "./assets/preparation-checklist.md", format: "MD" },
    { label: "이용 안내", title: "사이트 안내", description: "행사 정보, 참가 신청과 준비 자료를 확인하는 방법입니다.", href: "./assets/site-guide.md", format: "MD" }
  ],
  faq: [
    { question: "누가 참가할 수 있나요?", answer: "참가 대상과 자격은 정식 행사 안내에서 확정해 알려드릴 예정입니다. 참가 안내 영역을 확인해 주세요." },
    { question: "팀으로만 신청할 수 있나요?", answer: "개인 참가 가능 여부와 팀 구성 기준은 추후 공지합니다. 아직 확정되지 않은 기준으로 팀을 구성하실 필요는 없습니다." },
    { question: "코딩 경험이 꼭 필요한가요?", answer: "필요한 경험과 준비물은 행사 주제 및 진행 방식과 함께 안내할 예정입니다. 현재 제공되는 참고 양식으로 문제와 아이디어부터 정리해 보실 수 있습니다." },
    { id: "registration", question: "지금 신청할 수 있나요?", answer: "현재는 행사 안내를 준비하고 있습니다. 신청 일정과 접수 주소가 확정되면 이 페이지의 신청 버튼을 통해 안내하겠습니다." },
    { question: "준비 자료를 그대로 제출하면 되나요?", answer: "현재 자료는 생각을 정리하기 위한 참고 양식입니다. 실제 제출물의 형식과 제출 방법은 정식 행사 안내를 확인해 주세요." }
  ]
};
