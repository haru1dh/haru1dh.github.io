(function (root) {
  'use strict';
  const prizes = Object.freeze([
    {id:'miss', label:'꽝', icon:'✦', weight:50, color:'#245444', ink:'#fff8e8', wheelMark:'꽝'},
    {id:'duck', label:'눈오리', icon:'🦆', weight:40, initial:20, color:'#ebc775', ink:'#382713', wheelMark:'🦆'},
    {id:'scarf', label:'머플러', icon:'🧣', weight:7, initial:2, color:'#8d373b', ink:'#fff8eb', wheelMark:'🧣'},
    {id:'cookie', label:'쿠키 세트', icon:'🍪', weight:3, initial:1, color:'#585074', ink:'#fff8eb', wheelMark:'🍪'}
  ].map(Object.freeze));

  function randomBelow(max, getRandom = (buffer) => root.crypto.getRandomValues(buffer)) {
    if (!Number.isSafeInteger(max) || max < 1 || max > 0x100000000) throw new RangeError('Invalid random bound');
    const limit = 0x100000000 - (0x100000000 % max);
    const sample = new Uint32Array(1);
    do { getRandom(sample); } while (sample[0] >= limit);
    return sample[0] % max;
  }

  const initialStock = Object.freeze(Object.fromEntries(
    prizes.filter(p => p.initial !== undefined).map(p => [p.id, p.initial])
  ));
  function availableSegments(stock = initialStock) {
    const active = prizes.filter(p => p.id === 'miss' || stock[p.id] > 0);
    const total = active.reduce((sum,p) => sum + p.weight, 0);
    const degrees = value => 360*value/total;
    let last = 0;
    return Object.freeze(active.map(prize => {
      const start = last;
      last += prize.weight;
      return Object.freeze({...prize,start,end:last,from:degrees(start),to:degrees(last),center:degrees((start+last)/2)});
    }));
  }
  const segments = availableSegments();
  if (segments.at(-1).end !== 100) throw new RangeError('Initial wheel weights must total 100');

  function prizeFor(roll, active = segments) {
    if (!Number.isInteger(roll) || roll < 0 || roll >= active.at(-1).end) throw new RangeError('Invalid spin');
    return active.find(s => roll < s.end);
  }
  function subtractPrize(stock, prize) {
    if (prize.id === 'miss') return {...stock};
    const n = stock[prize.id];
    if (!Number.isInteger(n) || n < 1) throw new RangeError('Prize is out of stock');
    return {...stock, [prize.id]:n-1};
  }
  const mod360 = value => ((value % 360) + 360) % 360;
  function stopAngle(current, segment, rotations = 6) {
    return current + 360*rotations + mod360(-segment.center - current);
  }
  function easeOut(progress) {
    return 1 - (1 - Math.min(1, Math.max(0, progress))) ** 4;
  }
  function missionList(data) {
    if (!Array.isArray(data)) throw new TypeError('Mission list must be an array');
    const seen = new Set();
    const active = [];
    for (const row of data) {
      if (!row || row.enabled === false) continue;
      if (![row.id, row.title, row.description].every(v => typeof v === 'string' && v.trim())) throw new TypeError('Invalid mission');
      const id = row.id.trim();
      if (seen.has(id)) throw new TypeError('Duplicate mission id');
      seen.add(id);
      active.push({id, title:row.title.trim(), description:row.description.trim()});
    }
    if (!active.length) throw new Error('No active missions');
    return active;
  }
  const api = {prizes, initialStock, segments, availableSegments, randomBelow, prizeFor, subtractPrize, mod360, stopAngle, easeOut, missionList};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LnlEvent = api;
})(globalThis);
