import test from 'node:test';
import assert from 'node:assert/strict';
import {exportCSVTemplate,DEMO_CSV,parseMeasurementCSV,groupMeasurements,fitMeasurements} from '../dist/measurement.js';
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
const measured=()=>parseMeasurementCSV(DEMO_CSV.replaceAll('DEMO_SYNTHETIC','LAB A').replaceAll(',synthetic,',',measured,'));

test('SI regression recovers conductivity and the two-interface contact sum',()=>{
 const fit=fitMeasurements(measured());close(fit.k,4);close(fit.contactR_cm2K_W,.1);close(fit.slopeSI,.25);close(fit.interceptSI,1e-5);close(fit.r2,1);assert.ok(fit.canApply);assert.equal(fit.n,4);assert.equal(fit.distinctThickness,4);assert.ok(fit.slopeSE<1e-12);
});
test('synthetic demo is clearly labelled and can never be applied',()=>{
 const rows=parseMeasurementCSV(DEMO_CSV),fit=fitMeasurements(rows);assert.equal(rows[0].material,'DEMO_SYNTHETIC');assert.equal(fit.provenance,'synthetic');assert.equal(fit.canApply,false);assert.ok(fit.warnings.some(s=>s.includes('합성')));assert.equal(exportCSVTemplate().trim().split('\n').length,1);assert.throws(()=>parseMeasurementCSV(exportCSVTemplate()),/측정 데이터/);
});
test('CSV supports BOM, CRLF, blank lines, commas and escaped quotes in quoted names',()=>{
 const csv='\uFEFF'+DEMO_CSV.replaceAll('DEMO_SYNTHETIC','"A, ""quoted"""')+'\r\n';const rows=parseMeasurementCSV(csv);assert.equal(rows.length,4);assert.equal(rows[0].material,'A, "quoted"');assert.equal(rows[0].rowNo,2);
});
test('different experimental conditions, provenance and sources form separate groups',()=>{
 const rows=measured(),base=rows[0];for(const change of [{temperature_C:50},{pressure_MPa:.2},{cure_state:'uncured'},{source_url:'https://example.org/other'},{provenance:'manufacturer'},{material:'OTHER'},{surface_condition:'different surface'},{series_id:'RUN-2'}])rows.push({...base,...change});assert.equal(groupMeasurements(rows).length,9);assert.throws(()=>fitMeasurements(rows),/같은 행/);
});
test('negative slopes are rejected and negative intercepts are retained with apply blocked',()=>{
 let rows=measured();rows.forEach((r,i)=>r.impedance_cm2K_W=4-i);assert.throws(()=>fitMeasurements(rows),/양의 기울기/);
 rows=measured();rows.forEach(r=>r.impedance_cm2K_W=2.5*r.thickness_mm-.1);const fit=fitMeasurements(rows);close(fit.contactR_cm2K_W,-.1);assert.equal(fit.canApply,false);assert.ok(fit.warnings.some(s=>s.includes('음수')));
});
test('at least three distinct thicknesses are required even with repeated readings',()=>{
 const rows=measured();assert.throws(()=>fitMeasurements(rows.slice(0,2)),/최소 3개/);assert.throws(()=>fitMeasurements([rows[0],rows[0],rows[1],rows[1]]),/최소 3개/);
});
test('CSV rejects missing and duplicate headers, empty numeric values and formulas',()=>{
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('pressure_MPa','pressure')),/필수 헤더/);
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('cure_state','material')),/중복/);
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('0.2,0.6',',0.6')),/빈칸/);
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('0.2,0.6','=1+1,0.6')),/유한한 숫자/);
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace(',synthetic,',',invented,')),/provenance/);
});
test('source URLs reject unsafe schemes, embedded credentials and control characters',()=>{
 for(const source of ['javascript:alert(1)','data:text/plain,foo','https://secret:pass@example.com/','https://exam\tple.com/']){
  const rows=measured();rows[0].source_url=source;assert.throws(()=>fitMeasurements(rows),/출처 URL/);
 }
});
test('malformed CSV quotes, invalid values and row or byte limits are rejected',()=>{
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('DEMO_SYNTHETIC','"unterminated')),/따옴표|열 수/);
 assert.throws(()=>parseMeasurementCSV(DEMO_CSV.replace('0.2,0.6','-0.2,0.6')),/양수/);
 assert.throws(()=>parseMeasurementCSV('가'.repeat(400000)),/1 MiB/);
 const lines=DEMO_CSV.trim().split(/\r?\n/);assert.throws(()=>parseMeasurementCSV(lines[0]+'\n'+Array(5001).fill(lines[1]).join('\n')),/5,000행/);
});
test('low linear agreement and manufacturer provenance are not accepted as measured fits',()=>{
 const rows=measured();rows.forEach((r,i)=>r.impedance_cm2K_W=[.2,4,.3,5][i]);const fit=fitMeasurements(rows);assert.ok(fit.r2<.95);assert.equal(fit.canApply,false);assert.ok(fit.warnings.some(s=>s.includes('앱의 선별 기준')));
 const spec=measured().map(r=>({...r,provenance:'manufacturer'}));assert.equal(fitMeasurements(spec).canApply,false);
});
