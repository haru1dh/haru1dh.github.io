import test from 'node:test';
import assert from 'node:assert/strict';
import { powerEstimate, stackEstimate, materialThermalComparison } from '../dist/knowledge-app.js';
import { defaultDesign } from '../dist/engine.js';
import { MATERIALS } from '../dist/knowledge-data.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('CMOS calculator converts pF/GHz/mA to W and preserves the voltage-square term',()=>{
 const p={alpha:.15,capacitancePF:20000,voltage:1,frequencyGHz:2,leakageMA:100},a=powerEstimate(p),b=powerEstimate({...p,voltage:2});
 close(a.dynamic,6);close(a.leakage,.1);close(a.total,6.1);close(b.dynamic,24);close(b.leakage,.2);assert.throws(()=>powerEstimate({...p,alpha:1.1}));
});
test('BLT calculator converts mm/mm2/cm2 contact units independently and conserves resistance',()=>{
 const p={k:4,thicknessMM:.5,contactR:.1,areaMM2:100,powerW:6},a=stackEstimate(p),b=stackEstimate({...p,areaMM2:200});
 close(a.bulkR,1.25);close(a.interfaceR,.1);close(a.totalR,1.35);close(a.deltaT,8.1);close(a.flux,60000);close(b.totalR,a.totalR/2);assert.throws(()=>stackEstimate({...p,contactR:-.1}));
});
test('material sensitivity changes k while preserving identical flow, dose and contact',()=>{
 const d={...defaultDesign(),contactR:.2};const rows=materialThermalComparison(d,{pattern:'dots',dose:500},MATERIALS);assert.equal(rows.length,5);
 for(const row of rows){assert.deepEqual(row.result.fill,rows[0].result.fill);assert.deepEqual(row.result.initial,rows[0].result.initial);close(row.result.dose,500);close(row.result.inputs.design.contactR,.2);assert.ok(row.result.metrics.thermalConverged);}
 const low=rows.find(r=>r.k===2.4),high=rows.find(r=>r.k===5);assert.ok(high.result.metrics.maxT<low.result.metrics.maxT);assert.match(low.scope,/민감도/);
});
