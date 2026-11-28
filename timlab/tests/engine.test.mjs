import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultDesign,validateDesign,simulate,generateCandidates,MODEL_VERSION} from '../dist/engine.js';
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} differs from ${b}`);
function uniformDesign(){const d=defaultDesign();Object.assign(d,{width:10,height:10,grid:2,dose:20000,coverHeight:1,chips:[{id:'heater',x:0,y:0,width:10,height:10,power:2,gap:1}]});return d;}

test('uniform full film reproduces the analytical 1D thermal resistance',()=>{
  const d=uniformDesign(),r=simulate(d,{pattern:'serpentine'});
  assert.ok(r.fill.every(a=>a>1-1e-10));
  const expected=d.coverT+2*(.001/(d.timK*.0001));
  for(const t of r.temperature)close(t,expected,1e-7);
  assert.ok(r.metrics.energyError<1e-9);assert.ok(r.metrics.thermalConverged);
});
test('zero input power gives the cover temperature without solver artifacts',()=>{
  const d=defaultDesign();d.chips.forEach(c=>c.power=0);const r=simulate(d);
  assert.ok(r.temperature.every(t=>t===d.coverT));close(r.metrics.totalPower,0);assert.ok(r.metrics.thermalConverged);
});
test('mass and capacity are conserved including substantial edge overflow',()=>{
  const d=uniformDesign(),r=simulate(d,{pattern:'cross'}),retained=r.fill.reduce((v,a,i)=>v+a*r.gaps[i]*r.grid.dx*r.grid.dy,0);
  close(r.initial.reduce((a,b)=>a+b,0),d.dose,1e-8);
  close(retained+r.metrics.overflow,d.dose,1e-7);
  close(retained,r.metrics.retained,1e-8);assert.ok(r.metrics.overflow>10000);
  assert.ok(r.fill.every(a=>a>=0&&a<=1));assert.ok(r.metrics.massError<1e-10);
});
test('thermal assembly is linear in heating at fixed material distribution',()=>{
  const d=defaultDesign(),a=simulate(d,{pattern:'dots'}),b=simulate(d,{pattern:'dots',powerScale:2});
  for(let i=0;i<a.temperature.length;i++)close(b.temperature[i]-d.coverT,2*(a.temperature[i]-d.coverT),1e-7);
  assert.ok(b.metrics.maxT>a.metrics.maxT);assert.ok(a.metrics.thermalResidual<1e-8);
});
test('a larger uniform TIM gap increases analytical thermal resistance',()=>{
  const d=uniformDesign(),a=simulate(d,{pattern:'serpentine'}),b=simulate(d,{pattern:'serpentine',gapDelta:.25});
  close(b.metrics.maxT-d.coverT,1.25*(a.metrics.maxT-d.coverT),1e-7);
});
test('rejects overlaps, out of bounds, nonfinite units, excessive grids and invalid options',()=>{
  const d=defaultDesign();d.chips[1].x=20;d.chips[1].y=20;assert.equal(validateDesign(d).valid,false);assert.throws(()=>simulate(d),RangeError);
  for(const value of [-1,NaN,Infinity]){const x=defaultDesign();x.timK=value;assert.equal(validateDesign(x).valid,false);}
  const x=defaultDesign();x.grid=.1;assert.equal(validateDesign(x).valid,false);
  const out=defaultDesign();out.chips[0].x=49;assert.equal(validateDesign(out).valid,false);
  assert.throws(()=>simulate(defaultDesign(),{gapDelta:-1}),RangeError);
  assert.throws(()=>simulate(defaultDesign(),{pattern:'fakeCFD'}),RangeError);
  assert.throws(()=>simulate(defaultDesign(),{dose:-10}),RangeError);
  assert.throws(()=>simulate(defaultDesign(),{variant:3}),RangeError);
});
test('selected candidate dose overrides saved design dose and remains reproducible',()=>{
  const d=defaultDesign();d.dose=2000;const r=simulate(d,{id:'selected750',pattern:'dots',dose:750,variant:1});
  assert.equal(r.id,'selected750');assert.equal(r.dose,750);assert.equal(r.inputs.design.dose,2000);assert.equal(r.inputs.options.dose,750);
  const again=simulate(r.inputs.design,r.inputs.options);assert.deepEqual(again.fill,r.fill);assert.deepEqual(again.temperature,r.temperature);
  d.chips[0].power=100;assert.equal(r.inputs.design.chips[0].power,6);
});
test('manufacturing checks are transparent and density variants affect the path',()=>{
  const d=defaultDesign();const thin=simulate(d,{pattern:'chip-lines',variant:0,dose:2000}),dense=simulate(d,{pattern:'chip-lines',variant:2,dose:2000});
  assert.equal(thin.metrics.manufacturable,false);assert.equal(dense.metrics.manufacturable,true);assert.ok(dense.metrics.pathLength>thin.metrics.pathLength);
  assert.ok(Number.isFinite(thin.metrics.maxT)); // Invalid manufacturing does not falsify physics.
  assert.notDeepEqual(thin.initial,dense.initial);
});
test('viscosity is metadata and dispensing speed changes only operation duration',()=>{
  const d=defaultDesign(),a=simulate(d,{pattern:'dots'});d.viscosity*=10;d.dispenseSpeed*=2;const b=simulate(d,{pattern:'dots'});
  assert.deepEqual(a.fill,b.fill);assert.deepEqual(a.temperature,b.temperature);close(a.metrics.dispenseTime,2*b.metrics.dispenseTime);
});
test('partial-cell chip overlaps conserve heat and use actual grid spacing',()=>{
  const d=defaultDesign();d.width=51;d.height=49;const r=simulate(d,{pattern:'dots'});
  close(r.grid.nx*r.grid.dx,d.width);close(r.grid.ny*r.grid.dy,d.height);close(r.metrics.totalPower,9,1e-10);
  assert.ok(r.chipMetrics.every(c=>c.coverage>=0&&c.coverage<=100+1e-9));
});
test('candidate IDs are unique and a viable default dose is available',()=>{
  const d=defaultDesign(),candidates=generateCandidates(d,12);assert.equal(new Set(candidates.map(c=>c.id)).size,12);
  const results=candidates.map(c=>simulate(d,c));assert.ok(results.some(r=>r.metrics.manufacturable&&r.metrics.minCoverage>=95));
  assert.ok(results.every(r=>r.metrics.massError<1e-9&&r.metrics.energyError<1e-8));assert.ok(MODEL_VERSION);
});


test('uniform film with prescribed contact resistance matches SI analytical units',()=>{
  const d=uniformDesign();d.contactR=.8;
  const r=simulate(d,{pattern:'serpentine'}),area=d.width*d.height*1e-6;
  const expected=d.coverT+2*(.001/d.timK+d.contactR*1e-4)/area;
  assert.ok(r.fill.every(a=>a>1-1e-10));
  for(const t of r.temperature)close(t,expected,1e-7);
  const without=simulate({...d,contactR:0},{pattern:'serpentine'});
  close(r.metrics.maxT-without.metrics.maxT,2*.8*1e-4/area,1e-7);
  assert.equal(r.inputs.design.contactR,.8);
  assert.equal(r.model.contactResistance.value,.8);
  assert.ok(r.metrics.energyError<1e-9);
});
test('high bulk conductivity retains a positive prescribed contact-resistance floor',()=>{
  const d=uniformDesign();d.contactR=2;
  const lowerK=simulate(d,{pattern:'serpentine'});
  d.timK=1e9;
  const higherK=simulate(d,{pattern:'serpentine'});
  const floor=2*d.contactR*1e-4/(d.width*d.height*1e-6);
  assert.ok(higherK.metrics.maxT<lowerK.metrics.maxT);
  assert.ok(higherK.metrics.maxT-d.coverT>=floor-1e-9);
  close(higherK.metrics.maxT-d.coverT,floor,1e-6);
});
test('changing contact resistance leaves Pattern, Flow and mass balance unchanged',()=>{
  const d=defaultDesign(),a=simulate(d,{pattern:'dots'});
  d.contactR=.65;
  const b=simulate(d,{pattern:'dots'});
  assert.deepEqual(a.initial,b.initial);
  assert.deepEqual(a.fill,b.fill);
  assert.deepEqual(a.gaps,b.gaps);
  assert.equal(a.metrics.retained,b.metrics.retained);
  assert.equal(a.metrics.overflow,b.metrics.overflow);
  assert.equal(a.metrics.massError,b.metrics.massError);
  assert.ok(b.metrics.maxT>a.metrics.maxT);
});
test('legacy designs default to zero contact resistance and invalid contact inputs fail',()=>{
  const legacy=defaultDesign();delete legacy.contactR;
  assert.equal(validateDesign(legacy).valid,true);
  const result=simulate(legacy),explicit=simulate({...legacy,contactR:0});
  assert.deepEqual(result.temperature,explicit.temperature);
  assert.equal(result.inputs.design.contactR,0);
  assert.equal(Object.hasOwn(legacy,'contactR'),false);
  for(const contactR of [-1,NaN,Infinity,null,'0.5',1000.01]){
    const d={...legacy,contactR};
    assert.equal(validateDesign(d).valid,false);
    assert.throws(()=>simulate(d),RangeError);
  }
  assert.equal(validateDesign({...legacy,contactR:1000}).valid,true);
});
