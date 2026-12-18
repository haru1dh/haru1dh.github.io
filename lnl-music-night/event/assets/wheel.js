'use strict';
(() => {
  const { prizes, initialStock, availableSegments, randomBelow, prizeFor,
    subtractPrize, mod360, stopAngle, easeOut } = window.LnlEvent;
  const get = id => document.getElementById(id);
  const svg = get('wheel-dial'), spin = get('spin'), hub = get('spin-hub');
  const start = get('start'), box = get('result-box'), label = get('result-title');
  const status = get('result-kicker'), copy = get('result-copy'), icon = get('result-icon');
  const legend = get('odds'), inventory = get('stock'), badge = get('mode-badge');
  const notice = get('wheel-notice'), full = get('fullscreen');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const stockKey = 'lnl-agorium-2026-prize-stock-v1';
  const prizeItems = prizes.filter(p => p.initial !== undefined);
  const freshState = () => ({version:1,started:false,stock:{...initialStock},last:null});
  let state = freshState();
  let segments = availableSegments();
  let current = 0, busy = false, readable = true, faceKey = '';

  function readState() {
    const raw = localStorage.getItem(stockKey);
    if (raw === null) return freshState();
    const saved = JSON.parse(raw);
    if (saved?.version !== 1 || typeof saved.started !== 'boolean' ||
        !prizeItems.every(p => Number.isInteger(saved.stock?.[p.id]) &&
          saved.stock[p.id] >= 0 && saved.stock[p.id] <= p.initial) ||
        !(saved.last === null || prizes.some(p => p.id === saved.last))) {
      throw new Error('Invalid saved inventory');
    }
    return saved;
  }
  function saveState(next) {
    localStorage.setItem(stockKey, JSON.stringify(next));
    return next;
  }
  function withInventoryLock(fn) {
    if (navigator.locks?.request) return navigator.locks.request(stockKey,fn);
    return fn();
  }
  function message(text = '') {
    notice.textContent = text;
    notice.hidden = !text;
  }

  function svgNode(tag, attrs, text) {
    const element = document.createElementNS(NS, tag);
    for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
    if (text !== undefined) element.textContent = text;
    svg.appendChild(element);
    return element;
  }
  function point(angle,radius) {
    const a = angle*Math.PI/180;
    return [240+radius*Math.sin(a),240-radius*Math.cos(a)];
  }
  function paint(angle) { svg.style.transform = `rotate(${angle}deg)`; }
  function setFace(active) {
    segments = active;
    const key = active.map(p => p.id).join('|');
    if (faceKey === key) return;
    faceKey = key;
    svg.replaceChildren();
    legend.replaceChildren();
    current = 0;
    paint(current);
    for (const p of active) {
      if (p.to-p.from === 360) {
        svgNode('circle',{cx:240,cy:240,r:235,fill:p.color});
      } else {
        const a = point(p.from,235), b = point(p.to,235);
        svgNode('path',{d:`M 240 240 L ${a.join(' ')} A 235 235 0 ${p.to-p.from>180?1:0} 1 ${b.join(' ')} Z`,
          fill:p.color,stroke:'#f4ead3','stroke-width':2});
      }
      const [x,y] = point(p.center,p.weight<=7?180:151);
      svgNode('text',{x,y,fill:p.ink,'text-anchor':'middle','dominant-baseline':'central',
        'font-size':p.weight===3?22:p.weight===7?30:42,'font-weight':'800',class:'wheel-letter'},p.wheelMark);
      if (p.id === 'duck') {
        const [sx,sy] = point(p.center,111);
        svgNode('text',{x:sx,y:sy,fill:p.ink,'text-anchor':'middle','dominant-baseline':'central',
          'font-size':20,'font-weight':'800',class:'wheel-letter'},'눈오리');
      }
      const item = document.createElement('li');
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.backgroundColor = p.color;
      swatch.setAttribute('aria-hidden','true');
      const name = document.createElement('span');
      name.textContent = p.id === 'miss' ? p.label : `${p.icon} ${p.label}`;
      item.append(swatch,name);
      legend.appendChild(item);
    }
    svgNode('circle',{cx:240,cy:240,r:235,fill:'none',stroke:'#e0bc6b','stroke-width':5});
    svgNode('circle',{cx:240,cy:240,r:225,fill:'none',stroke:'#fff0c2','stroke-opacity':0.48,
      'stroke-width':1.3,'stroke-dasharray':'1 6','stroke-linecap':'round'});
  }
  function soldOut() { return state.started && !prizeItems.some(p => state.stock[p.id] > 0); }
  function syncControls() {
    const ended = soldOut();
    start.hidden = state.started;
    start.disabled = busy || !readable || state.started;
    spin.disabled = hub.disabled = busy || ended;
    spin.classList.toggle('button-practice',!state.started);
    spin.classList.toggle('button-dark',state.started);
    spin.textContent = ended ? '경품 소진' : state.started ? '돌림판 돌리기 ↻' : '연습으로 돌리기 ↻';
    hub.setAttribute('aria-label',state.started ? '돌림판 돌리기' : '연습으로 돌리기');
  }
  function renderInventory(changed = null) {
    inventory.replaceChildren();
    badge.dataset.live = String(state.started);
    badge.textContent = soldOut() ? '운영 · 경품 소진' : state.started ? '운영 · 차감 중' : '연습 · 차감 없음';
    for (const p of prizeItems) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      const amount = document.createElement('b');
      const remaining = state.stock[p.id];
      row.dataset.empty = String(remaining === 0);
      name.textContent = `${p.icon} ${p.label}`;
      amount.textContent = remaining === 0 ? '소진' : `${remaining}개`;
      if (changed === p.id) row.className = 'stock-changed';
      row.append(name,amount);
      inventory.appendChild(row);
    }
  }
  function ready() {
    box.dataset.state = 'ready';
    delete box.dataset.prize;
    icon.hidden = true;
    status.textContent = state.started ? 'LUCKY SPIN · LIVE' : 'LUCKY SPIN · PRACTICE';
    label.textContent = state.started ? '운영을 시작했어요' : '연습 모드';
    copy.textContent = state.started ? '미션을 확인한 뒤 돌려 주세요. 당첨된 경품만 1개 차감됩니다.' :
      '시작을 누르기 전에는 돌려도 재고가 줄지 않아요.';
  }
  function showResult(prize,live) {
    box.dataset.state = 'finished';
    box.dataset.prize = prize.id;
    icon.textContent = prize.icon;
    icon.hidden = prize.id === 'miss';
    status.textContent = !live ? 'LUCKY SPIN · PRACTICE' :
      prize.id === 'miss' ? 'LUCKY SPIN · RESULT' : 'LUCKY SPIN · WINNER';
    label.textContent = prize.id === 'miss' ? '꽝' : `${prize.label} 당첨!`;
    copy.textContent = !live ? '연습 결과예요. 재고를 차감하지 않았어요.' :
      prize.id === 'miss' ? '참여해 주셔서 감사합니다!' :
      state.stock[prize.id] === 0 ? '재고 1개 차감 · 이 경품은 모두 소진됐어요.' :
      `재고 1개 차감 · ${state.stock[prize.id]}개 남았어요.`;
  }

  start.addEventListener('click', async () => {
    if (busy || state.started || !readable) return;
    busy = true; syncControls(); message();
    try {
      state = await withInventoryLock(() => {
        const latest = readState();
        return latest.started ? latest : saveState({...latest,started:true});
      });
      setFace(availableSegments(state.stock)); renderInventory(); ready();
    } catch {
      message('재고를 저장할 수 없어 운영을 시작하지 않았어요. 브라우저의 저장 설정을 확인해 주세요.');
    } finally {
      busy = false; syncControls();
    }
  });
  function finish(prize,target,live,next) {
    current = mod360(target);
    paint(current);
    if (live) {
      state = next;
      renderInventory(prize.id === 'miss' ? null : prize.id);
    }
    showResult(prize,live);
    const after = availableSegments(state.stock);
    const changed = after.length < segments.length;
    function unlock() {
      try { if (readable) state = readState(); } catch {
        message('저장된 재고를 읽을 수 없어요. 다음 추첨 전 브라우저 상태를 확인해 주세요.');
      }
      setFace(availableSegments(state.stock));
      renderInventory(live && prize.id !== 'miss' ? prize.id : null);
      busy = false; syncControls();
    }
    if (changed && !reduce.matches) setTimeout(unlock,950);
    else unlock();
  }
  async function runSpin() {
    if (busy || soldOut()) return;
    const live = state.started;
    busy = true; syncControls(); message();
    let draw;
    try {
      if (live) {
        draw = await withInventoryLock(() => {
          const latest = readState();
          const active = availableSegments(latest.stock);
          if (!latest.started || active.length === 1) return {latest,active};
          const prize = prizeFor(randomBelow(active.at(-1).end),active);
          // Save the result once, before the animation, so a refresh cannot undo the draw.
          const next = saveState({...latest,stock:subtractPrize(latest.stock,prize),last:prize.id});
          return {latest,active,prize,next};
        });
        state = draw.latest;
      } else {
        const active = availableSegments();
        draw = {active,prize:prizeFor(randomBelow(active.at(-1).end),active)};
      }
      setFace(draw.active); renderInventory();
    } catch {
      busy = false; syncControls();
      message(live ? '재고를 저장하지 못해 이번 추첨을 진행하지 않았어요.' : '돌림판을 시작하지 못했어요. 페이지를 새로고침해 주세요.');
      return;
    }
    if (!draw.prize) {
      busy = false; syncControls();
      message('남은 경품이 없어 추첨을 종료했어요.');
      return;
    }
    const from = current, target = stopAngle(from,draw.prize), ms = 4800;
    box.dataset.state = 'spinning';
    delete box.dataset.prize;
    icon.hidden = true;
    status.textContent = live ? 'LUCKY SPIN · SPINNING' : 'LUCKY SPIN · PRACTICE';
    label.textContent = '돌아가는 중…';
    copy.textContent = '화살표가 가리키는 칸에서 결과가 나와요.';
    if (reduce.matches) { finish(draw.prize,target,live,draw.next); return; }
    const began = performance.now();
    function frame(now) {
      const t = (now - began)/ms;
      if (t >= 1) { finish(draw.prize,target,live,draw.next); return; }
      paint(from + (target-from)*easeOut(t));
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  spin.addEventListener('click',runSpin);
  hub.addEventListener('click',runSpin);
  function loadSavedView() {
    try { state = readState(); }
    catch {
      readable = false;
      message('이 브라우저에서 재고를 불러올 수 없어요. 연습만 할 수 있습니다.');
    }
    setFace(availableSegments(state.stock)); renderInventory(); syncControls();
    if (!state.started || !state.last) { ready(); return; }
    const last = prizes.find(p => p.id === state.last);
    const wedge = segments.find(p => p.id === last.id);
    if (wedge) { current = mod360(-wedge.center); paint(current); }
    showResult(last,true);
  }
  loadSavedView();
  window.addEventListener('storage',e => {
    if (e.key === stockKey && !busy) loadSavedView();
  });
  if (document.fullscreenEnabled) {
    full.hidden = false;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { full.textContent = 'F11로 전체 화면'; }
    });
    document.addEventListener('fullscreenchange', () => {
      full.textContent = document.fullscreenElement ? '전체 화면 종료' : '전체 화면';
    });
  }
})();
