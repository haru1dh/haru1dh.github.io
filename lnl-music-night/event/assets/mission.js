'use strict';
(() => {
  const { missionList, randomBelow } = window.LnlEvent;
  const button = document.getElementById('draw');
  const status = document.getElementById('load-status');
  const title = document.getElementById('mission-title');
  const description = document.getElementById('mission-description');
  const card = document.querySelector('.mission-card');
  const key = 'lnl-agorium-2026-mission';
  let missions = [];
  let assigned = false;

  function reveal(mission) {
    assigned = true;
    title.textContent = mission.title;
    description.textContent = mission.description;
    button.hidden = true;
    status.textContent = '';
    card.dataset.state = 'revealed';
    try { sessionStorage.setItem(key, mission.id); } catch {}
  }

  async function load() {
    button.disabled = true;
    status.textContent = '미션 불러오는 중…';
    status.dataset.error = 'false';
    try {
      const response = await fetch('../missions.json', {cache:'no-store'});
      if (!response.ok) throw new Error('Failed to load mission list');
      missions = missionList(await response.json());
      let prev;
      try { prev = sessionStorage.getItem(key); } catch {}
      const current = missions.find(p => p.id === prev);
      if (current) { reveal(current); return; }
      button.textContent = '미션은 무엇? ✦';
      status.textContent = '';
      button.disabled = false;
    } catch {
      status.textContent = '미션 목록을 불러오지 못했어요. 다시 시도해 주세요.';
      status.dataset.error = 'true';
      button.textContent = '다시 불러오기';
      button.disabled = false;
    }
  }
  button.addEventListener('click', () => {
    if (assigned) return;
    if (!missions.length) { load(); return; }
    reveal(missions[randomBelow(missions.length)]);
  });
  load();
})();
