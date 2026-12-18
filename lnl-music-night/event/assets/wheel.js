'use strict';
(() => {
  const { segments, randomBelow, prizeFor, mod360, stopAngle, easeOut } = window.LnlEvent;
  const svg = document.getElementById('wheel-dial');
  const spin = document.getElementById('spin');
  const hub = document.getElementById('spin-hub');
  const box = document.getElementById('result-box');
  const label = document.getElementById('result-title');
  const status = document.getElementById('result-kicker');
  const copy = document.getElementById('result-copy');
  const icon = document.getElementById('result-icon');
  const odds = document.getElementById('odds');
  const full = document.getElementById('fullscreen');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  let current = 0;
  let moving = false;

  function node(tag, attrs, text) {
    const element = document.createElementNS(NS, tag);
    for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
    if (text !== undefined) element.textContent = text;
    svg.appendChild(element);
    return element;
  }
  function point(angle, radius) {
    const a = angle*Math.PI/180;
    return [240+radius*Math.sin(a), 240-radius*Math.cos(a)];
  }
  for (const segment of segments) {
    const a = point(segment.from, 235), b = point(segment.to, 235);
    const arc = segment.to-segment.from>180?1:0;
    node('path', {d:`M 240 240 L ${a.join(' ')} A 235 235 0 ${arc} 1 ${b.join(' ')} Z`,fill:segment.color,stroke:'#f4ead3','stroke-width':2});
    const [x,y] = point(segment.center,segment.weight<=7?180:151);
    node('text', {x,y,fill:segment.ink,'text-anchor':'middle','dominant-baseline':'central','font-size':segment.weight===3?22:segment.weight===7?30:42,'font-weight':'800',class:'wheel-letter'}, segment.wheelMark);
    if (segment.id === 'duck') {
      const [sx,sy] = point(segment.center,111);
      node('text',{x:sx,y:sy,fill:segment.ink,'text-anchor':'middle','dominant-baseline':'central','font-size':20,'font-weight':'800',class:'wheel-letter'},'눈오리');
    }
    const item = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'swatch'; swatch.style.backgroundColor = segment.color;
    swatch.setAttribute('aria-hidden','true');
    const name = document.createElement('span');
    name.textContent = segment.id === 'miss' ? '꽝' : `${segment.icon} ${segment.label}`;
    const pct = document.createElement('b');
    pct.textContent = `${segment.weight}%`;
    item.append(swatch,name,pct);
    odds.appendChild(item);
  }
  node('circle',{cx:240,cy:240,r:235,fill:'none',stroke:'#e0bc6b','stroke-width':5});
  node('circle',{cx:240,cy:240,r:225,fill:'none',stroke:'#fff0c2','stroke-opacity':0.48,'stroke-width':1.3,'stroke-dasharray':'1 6','stroke-linecap':'round'});

  function paint(angle) { svg.style.transform = `rotate(${angle}deg)`; }
  function setMoving(value) {
    moving = value;
    spin.disabled = value;
    hub.disabled = value;
    box.dataset.state = value ? 'spinning' : 'finished';
  }
  function finish(prize, target) {
    current = mod360(target);
    paint(current);
    setMoving(false);
    box.dataset.prize = prize.id;
    icon.textContent = prize.icon;
    icon.hidden = prize.id === 'miss';
    status.textContent = prize.id === 'miss' ? 'LUCKY SPIN · RESULT' : 'LUCKY SPIN · WINNER';
    label.textContent = prize.id === 'miss' ? '꽝' : `${prize.label} 당첨!`;
    copy.textContent = prize.id === 'miss' ? '참여해 주셔서 감사합니다!' : '진행자가 당첨 경품을 드립니다.';
    spin.innerHTML = '다음 참가자 돌리기 <span aria-hidden="true">↻</span>';
  }
  function runSpin() {
    if (moving) return;
    const prize = prizeFor(randomBelow(100));
    const from = current, target = stopAngle(from, prize), ms = 4800;
    setMoving(true);
    icon.hidden = true;
    delete box.dataset.prize;
    status.textContent = 'LUCKY SPIN · SPINNING';
    label.textContent = '돌아가는 중…';
    copy.textContent = '화살표가 가리키는 경품이 당첨돼요.';
    if (reduce.matches) { finish(prize,target); return; }
    const start = performance.now();
    function frame(now) {
      const t = (now - start) / ms;
      if (t >= 1) { finish(prize,target); return; }
      paint(from + (target - from) * easeOut(t));
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  spin.addEventListener('click', runSpin);
  hub.addEventListener('click', runSpin);
  spin.disabled = hub.disabled = false;
  if(document.fullscreenEnabled) {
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
