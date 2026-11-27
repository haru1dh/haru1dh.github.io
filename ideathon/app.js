(function (global) {
  "use strict";

  function normalizeWebUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      var url = new URL(value.trim());
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
      return url.href;
    } catch (_) { return null; }
  }
  function normalizeEmail(value) {
    if (typeof value !== "string") return null;
    var email = value.trim();
    return /^[A-Z0-9.!#$%&'*+/=?^_{}|~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(email) ? email : null;
  }
  function parseDate(value) {
    if (typeof value !== "string") return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(value);
    if (!m) return null;
    var day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (day.getUTCFullYear() !== Number(m[1]) || day.getUTCMonth() !== Number(m[2]) - 1 || day.getUTCDate() !== Number(m[3])) return null;
    var timestamp = Date.parse(value.length === 10 ? value + "T00:00:00+09:00" : value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  function formatDate(value) {
    var timestamp = parseDate(value);
    if (timestamp === null) return "추후 공지";
    var options = { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" };
    if (value.length > 10) { options.hour = "2-digit"; options.minute = "2-digit"; options.hour12 = false; }
    return new Intl.DateTimeFormat("ko-KR", options).format(new Date(timestamp));
  }
  function registrationState(data, now) {
    data = data || {};
    now = typeof now === "number" ? now : Date.now();
    var url = normalizeWebUrl(data.registrationUrl);
    var start = parseDate(data.registrationOpensAt);
    var end = parseDate(data.registrationClosesAt);
    if (data.registrationClosed === true) return { enabled: false, state: "closed", label: "신청 마감", url: null, note: "참가 신청이 마감되었습니다. 이후 안내를 확인해 주세요." };
    if ((data.registrationOpensAt && start === null) || (data.registrationClosesAt && end === null) || (start !== null && end !== null && start >= end)) {
      return { enabled: false, state: "preparing", label: "신청 준비 중", url: null, note: "접수 일정을 확인하고 있습니다. 확정된 안내를 기다려 주세요." };
    }
    if (end !== null && now >= end) return { enabled: false, state: "closed", label: "신청 마감", url: null, note: "안내된 접수 기간이 종료되었습니다. 이후 안내를 확인해 주세요." };
    if (start !== null && now < start) return { enabled: false, state: "upcoming", label: "신청 오픈 예정", url: null, note: formatDate(data.registrationOpensAt) + "부터 신청할 수 있습니다." };
    if (!url) return { enabled: false, state: "preparing", label: "신청 준비 중", url: null, note: "신청 일정과 접수 주소가 확정되면 안내하겠습니다." };
    return { enabled: true, state: "open", label: "참가 신청하기", url: url, note: "신청은 연결된 외부 접수 페이지에서 진행됩니다." };
  }
  function safeResourceHref(value) {
    return typeof value === "string" && /^\.\/assets\/[a-z0-9][a-z0-9._-]*\.(?:md|pdf|docx|zip|txt)$/i.test(value) ? value : null;
  }
  var helpers = { normalizeWebUrl: normalizeWebUrl, normalizeEmail: normalizeEmail, parseDate: parseDate, formatDate: formatDate, registrationState: registrationState, safeResourceHref: safeResourceHref };
  if (typeof module !== "undefined" && module.exports) module.exports = helpers;
  if (!global.document) return;

  var document = global.document;
  var data = global.EVENT_DATA || {};
  var all = function (selector) { return Array.from(document.querySelectorAll(selector)); };
  var one = function (selector) { return document.querySelector(selector); };
  function put(selector, value) { all(selector).forEach(function (element) { element.textContent = value; }); }
  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }
  if (typeof data.title === "string" && data.title.trim()) document.title = data.title.trim() + " | 행사 안내";
  if (data.tagline) put("[data-tagline]", data.tagline);
  if (data.description) put("[data-description]", data.description);
  all("[data-config-field]").forEach(function (element) { element.textContent = data[element.dataset.configField] || "추후 공지"; });

  var list = one("[data-schedule-list]");
  if (list && Array.isArray(data.schedule)) {
    list.replaceChildren();
    data.schedule.forEach(function (item, index) {
      var row = make("li");
      row.append(make("span", "schedule-index", String(index + 1).padStart(2, "0")));
      var copy = make("div"); copy.append(make("h3", "", item.title || "일정 안내"), make("p", "", item.description || ""));
      row.append(copy, make("span", "schedule-date", formatDate(item.date))); list.append(row);
    });
  }
  var resources = one("[data-resources-list]");
  if (resources && Array.isArray(data.resources)) {
    resources.replaceChildren();
    data.resources.forEach(function (item) {
      var href = safeResourceHref(item.href);
      if (!href) return;
      var link = make("a", "resource-item"); link.href = href; link.setAttribute("download", "");
      link.append(make("span", "resource-label", item.label || "준비 자료"));
      var copy = make("div"); copy.append(make("h3", "", item.title || "준비 자료"), make("p", "", item.description || ""));
      var download = make("span", "resource-download");
      download.append(make("span", "", item.format || "파일"), make("span", "", "내려받기"));
      link.append(copy, download); resources.append(link);
    });
  }
  var faqNodes = [];
  var faq = one("[data-faq-list]");
  if (faq && Array.isArray(data.faq)) {
    faq.replaceChildren();
    data.faq.forEach(function (item) {
      var details = make("details");
      var answer = make("p", "", item.answer || "");
      details.append(make("summary", "", item.question || "질문"), answer); faq.append(details);
      if (item.id === "registration") faqNodes.push(answer);
    });
  }
  function updateRegistration() {
    var state = registrationState(data);
    all("[data-registration]").forEach(function (button) {
      button.disabled = !state.enabled;
      button.textContent = state.label;
      button.setAttribute("aria-describedby", "registration-note");
    });
    put("[data-registration-note]", state.note);
    faqNodes.forEach(function (node) { node.textContent = state.note; });
    var labels = { preparing: "새로운 만남을 준비하고 있습니다", upcoming: "참가 신청을 준비하고 있습니다", open: "참가 신청을 받고 있습니다", closed: "참가 신청이 마감되었습니다" };
    put("[data-status-label]", labels[state.state]);
    var start = parseDate(data.registrationOpensAt), end = parseDate(data.registrationClosesAt);
    put("[data-registration-date]", start !== null || end !== null ? (start !== null ? formatDate(data.registrationOpensAt) : "시작일 추후 공지") + " – " + (end !== null ? formatDate(data.registrationClosesAt) : "마감일 추후 공지") : (state.enabled ? "접수 페이지에서 확인" : "일정 준비 중"));
    var event = (Array.isArray(data.schedule) ? data.schedule : [])[1];
    put("[data-event-date]", formatDate(event && event.date));
    var footer = one(".site-footer p");
    if (footer) footer.textContent = state.state === "preparing" ? "현재 정식 행사 안내를 준비 중입니다. 확정된 정보는 이 페이지에서 안내합니다." : "행사 정보와 준비 자료를 이 페이지에서 확인하세요.";
    return state;
  }
  all("[data-registration]").forEach(function (button) {
    button.addEventListener("click", function () {
      var state = updateRegistration();
      if (state.enabled) global.location.assign(state.url);
    });
  });
  updateRegistration();
  global.addEventListener("focus", updateRegistration);
  global.setInterval(updateRegistration, 60000);

  var email = normalizeEmail(data.contactEmail), contact = one("[data-contact-link]"), contactStatus = one("[data-contact-status]");
  if (email && contact) {
    contact.href = "mailto:" + encodeURIComponent(email);
    contact.hidden = false;
    if (contactStatus) contactStatus.hidden = true;
    put("[data-contact-note]", "추가로 궁금한 점은 운영진에게 문의해 주세요.");
  }
  var header = one("[data-header]"), toggle = one("[data-menu-toggle]"), navigation = one("[data-navigation]");
  function setMenu(open, focusToggle) {
    if (!header || !toggle) return;
    header.dataset.menuOpen = String(open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    if (focusToggle) toggle.focus();
  }
  if (toggle && navigation) {
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    navigation.addEventListener("click", function (event) { if (event.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") setMenu(false, true); });
    document.addEventListener("click", function (event) { if (!header.contains(event.target)) setMenu(false); });
    global.addEventListener("resize", function () { if (global.innerWidth > 900) setMenu(false); });
    setMenu(false);
  }
})(typeof window !== "undefined" ? window : globalThis);
