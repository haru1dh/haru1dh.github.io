const STORAGE_KEY = "my-cinema-profile-v1";

const defaultProfile = window.CINEMA_PROFILE || {
  name: "YOUR NAME",
  tagline: "호기심을 장면으로, 경험을 다음 이야기로 연결하는 사람입니다.",
  intro:
    "새로운 사람과 아이디어를 만나며, 함께 성장하는 경험을 좋아합니다. 관찰한 문제를 더 좋은 장면으로 바꾸기 위해 오늘도 배우고 있습니다.",
  email: "hello@example.com",
  github: "https://github.com/haru1dh",
  activities: [
    {
      title: "활동명",
      role: "나의 역할",
      year: "2026",
      description: "이 활동에서 만든 경험을 입력해 주세요."
    },
    {
      title: "두 번째 활동",
      role: "나의 역할",
      year: "2026",
      description: "이 활동에서 만든 경험을 입력해 주세요."
    },
    {
      title: "세 번째 활동",
      role: "나의 역할",
      year: "2026",
      description: "이 활동에서 만든 경험을 입력해 주세요."
    }
  ]
};

const profileDialog = document.querySelector("#profile-dialog");
const profileForm = document.querySelector("#profile-form");
const activityFields = document.querySelector("#activity-fields");
const activityGrid = document.querySelector("#activity-grid");
const toast = document.querySelector("#toast");
let toastTimer;
let profile = loadProfile();

function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeProfile(candidate) {
  const fallback = deepCopy(defaultProfile);

  if (!candidate || typeof candidate !== "object") {
    return fallback;
  }

  const cleanedActivities = Array.isArray(candidate.activities)
    ? candidate.activities
        .filter((activity) => activity && typeof activity === "object")
        .map((activity) => ({
          title: cleanText(activity.title, 60) || "새 활동",
          role: cleanText(activity.role, 80) || "나의 역할",
          year: cleanText(activity.year, 30) || "2026",
          description: cleanText(activity.description, 240) || "이 활동에 대한 설명을 입력해 주세요."
        }))
        .slice(0, 12)
    : fallback.activities;

  return {
    name: cleanText(candidate.name, 40) || fallback.name,
    tagline: cleanText(candidate.tagline, 100) || fallback.tagline,
    intro: cleanText(candidate.intro, 350) || fallback.intro,
    email: cleanText(candidate.email, 80) || fallback.email,
    github: cleanText(candidate.github, 180),
    activities: cleanedActivities.length ? cleanedActivities : fallback.activities
  };
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function loadProfile() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return normalizeProfile(saved ? JSON.parse(saved) : defaultProfile);
  } catch (error) {
    return deepCopy(defaultProfile);
  }
}

function saveProfile() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch (error) {
    showToast("브라우저 저장 공간을 사용할 수 없어 화면에만 반영했어요.");
  }
}

function renderProfile() {
  document.querySelectorAll("[data-profile='name']").forEach((element) => {
    element.textContent = profile.name;
  });

  document.querySelectorAll("[data-profile='tagline']").forEach((element) => {
    element.textContent = profile.tagline;
  });

  document.querySelectorAll("[data-profile='intro']").forEach((element) => {
    element.textContent = profile.intro;
  });

  document.title = profile.name + " | MY CINEMA";

  const emailLink = document.querySelector("#email-link");
  const copyEmailButton = document.querySelector("#copy-email-button");
  const hasEmail = Boolean(profile.email);
  emailLink.hidden = !hasEmail;
  copyEmailButton.hidden = !hasEmail;
  if (hasEmail) {
    emailLink.textContent = profile.email;
    emailLink.href = "mailto:" + profile.email;
  }

  const githubLink = document.querySelector("#github-link");
  if (isSafeUrl(profile.github)) {
    githubLink.href = profile.github;
    githubLink.hidden = false;
  } else {
    githubLink.hidden = true;
  }

  document.querySelector("#activity-count").textContent = String(profile.activities.length).padStart(2, "0");
  document.querySelector("#current-year").textContent = new Date().getFullYear();
  renderActivities();
}

function renderActivities() {
  activityGrid.replaceChildren();

  profile.activities.forEach((activity, index) => {
    const card = document.createElement("article");
    card.className = "activity-card";

    const top = document.createElement("div");
    top.className = "activity-card-top";
    const activityIndex = document.createElement("span");
    activityIndex.className = "activity-index";
    activityIndex.textContent = "CREDIT " + String(index + 1).padStart(2, "0");
    const title = document.createElement("h3");
    title.className = "activity-title";
    title.textContent = activity.title;
    top.append(activityIndex, title);

    const bottom = document.createElement("div");
    bottom.className = "activity-card-bottom";
    const role = document.createElement("p");
    role.className = "activity-role";
    role.textContent = activity.role;
    const description = document.createElement("p");
    description.className = "activity-description";
    description.textContent = activity.description;
    const year = document.createElement("span");
    year.className = "activity-year";
    year.textContent = activity.year;
    bottom.append(role, description, year);

    card.append(top, bottom);
    activityGrid.append(card);
  });
}

function isSafeUrl(value) {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch (error) {
    return false;
  }
}

function openEditor() {
  fillForm(profile);

  if (typeof profileDialog.showModal === "function") {
    profileDialog.showModal();
  } else {
    profileDialog.setAttribute("open", "");
  }
}

function closeEditor() {
  if (typeof profileDialog.close === "function") {
    profileDialog.close();
  } else {
    profileDialog.removeAttribute("open");
  }
}

function fillForm(currentProfile) {
  profileForm.elements.name.value = currentProfile.name;
  profileForm.elements.email.value = currentProfile.email;
  profileForm.elements.tagline.value = currentProfile.tagline;
  profileForm.elements.intro.value = currentProfile.intro;
  profileForm.elements.github.value = currentProfile.github;
  renderActivityFields(currentProfile.activities);
}

function renderActivityFields(activities) {
  activityFields.replaceChildren();
  activities.forEach((activity, index) => {
    activityFields.append(createActivityField(activity, index));
  });
}

function createActivityField(activity, index) {
  const row = document.createElement("fieldset");
  row.className = "activity-fields-row";
  row.dataset.activityIndex = String(index);
  row.setAttribute("aria-label", String(index + 1) + "번째 활동");

  const title = createInputLabel("활동명", "activity-title", activity.title, "예: title");
  const role = createInputLabel("역할", "activity-role", activity.role, "예: 3기 단장");
  const year = createInputLabel("기간", "activity-year", activity.year, "예: 2025 - 2026");
  const description = createInputLabel(
    "짧은 설명",
    "activity-description",
    activity.description,
    "이 활동에서 만든 경험을 적어 주세요.",
    true
  );
  description.classList.add("wide-field");

  const removeButton = document.createElement("button");
  removeButton.className = "remove-activity";
  removeButton.type = "button";
  removeButton.title = "이 활동 삭제";
  removeButton.setAttribute("aria-label", String(index + 1) + "번째 활동 삭제");
  removeButton.textContent = "×";
  removeButton.addEventListener("click", () => {
    const rows = Array.from(activityFields.querySelectorAll(".activity-fields-row"));
    if (rows.length === 1) {
      showToast("활동은 최소 하나가 필요해요.");
      return;
    }
    row.remove();
    renumberActivityFields();
  });

  row.append(title, role, year, description, removeButton);
  return row;
}

function createInputLabel(labelText, className, value, placeholder, isWide) {
  const label = document.createElement("label");
  if (isWide) {
    label.className = "wide-field";
  }

  const labelSpan = document.createElement("span");
  labelSpan.textContent = labelText;
  const input = document.createElement("input");
  input.className = className;
  input.type = "text";
  input.maxLength = className === "activity-description" ? 240 : 80;
  input.value = value;
  input.placeholder = placeholder;
  input.required = true;
  label.append(labelSpan, input);
  return label;
}

function renumberActivityFields() {
  activityFields.querySelectorAll(".activity-fields-row").forEach((row, index) => {
    row.dataset.activityIndex = String(index);
    row.setAttribute("aria-label", String(index + 1) + "번째 활동");
    const button = row.querySelector(".remove-activity");
    button.setAttribute("aria-label", String(index + 1) + "번째 활동 삭제");
  });
}

function readActivitiesFromForm() {
  return Array.from(activityFields.querySelectorAll(".activity-fields-row")).map((row) => ({
    title: row.querySelector(".activity-title").value,
    role: row.querySelector(".activity-role").value,
    year: row.querySelector(".activity-year").value,
    description: row.querySelector(".activity-description").value
  }));
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

document.querySelectorAll("#open-editor, #hero-edit-button, #spotlight-edit-button").forEach((button) => {
  button.addEventListener("click", openEditor);
});

document.querySelector("#close-editor").addEventListener("click", closeEditor);

profileDialog.addEventListener("click", (event) => {
  if (event.target === profileDialog) {
    closeEditor();
  }
});

document.querySelector("#add-activity").addEventListener("click", () => {
  const index = activityFields.querySelectorAll(".activity-fields-row").length;
  activityFields.append(
    createActivityField(
      {
        title: "새 활동",
        role: "나의 역할",
        year: "2026",
        description: "이 활동에서 한 일을 짧게 설명해 주세요."
      },
      index
    )
  );
  activityFields.lastElementChild.querySelector(".activity-title").focus();
});

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();

  profile = normalizeProfile({
    name: profileForm.elements.name.value,
    email: profileForm.elements.email.value,
    tagline: profileForm.elements.tagline.value,
    intro: profileForm.elements.intro.value,
    github: profileForm.elements.github.value,
    activities: readActivitiesFromForm()
  });

  saveProfile();
  renderProfile();
  closeEditor();
  showToast("크레디트가 저장되고 페이지에 반영됐어요.");
});

document.querySelector("#reset-profile").addEventListener("click", () => {
  fillForm(deepCopy(defaultProfile));
  showToast("예시 내용을 다시 불러왔어요. 저장을 눌러 적용하세요.");
});

document.querySelector("#copy-email-button").addEventListener("click", async () => {
  if (!profile.email) {
    return;
  }
  try {
    await navigator.clipboard.writeText(profile.email);
    showToast("이메일 주소를 복사했어요.");
  } catch (error) {
    showToast("복사에 실패했어요. 이메일 주소를 직접 선택해 복사해 주세요.");
  }
});

document.querySelector("#theme-toggle").addEventListener("click", (event) => {
  const isLight = document.body.dataset.theme === "light";
  if (isLight) {
    delete document.body.dataset.theme;
    event.currentTarget.setAttribute("aria-label", "밝은 테마로 전환");
    event.currentTarget.firstElementChild.textContent = "☼";
  } else {
    document.body.dataset.theme = "light";
    event.currentTarget.setAttribute("aria-label", "어두운 테마로 전환");
    event.currentTarget.firstElementChild.textContent = "◐";
  }
});

renderProfile();
