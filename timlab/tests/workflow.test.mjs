/* Logic-level integration checks with a minimal DOM stub, not a real browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as engine from '../dist/engine.js';
class Element {
 constructor(id=''){this.id=id;this.value='';this.dataset={};this.hidden=false;this.disabled=false;this.textContent='';this.innerHTML='';this.parentElement={querySelector:()=>null};this.width=480;this.height=480;this.classList={add(){},remove(){},toggle(){return false;}};}
 setAttribute(){} addEventListener(){} querySelectorAll(){return [];} querySelector(){return null;}
 getContext(){return {clearRect(){},fillRect(){},fillText(){},strokeRect(){},strokeText(){}};}
}
function setup(){
 const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
 for(const[k,v]of Object.entries({'candidate-count':'8','pattern-select':'all','search-min':'250','search-max':'1000','search-steps':'4','search-rise':'0.1','search-coverage':'95','tol-dose':'5','tol-gap':'.05','tol-offset':'.1'}))elements.get(k).value=v;
 const document={getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[],body:new Element('body')};
 const storage=new Map();const context=vm.createContext({__engine:engine,document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},location:{search:''},window:{scrollTo(){},print(){}},URL,URLSearchParams,setTimeout,clearTimeout,performance,console});
 let code=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');code=code.replace(/^import[^;]+;/,'const {defaultDesign,validateDesign:engineValidate,simulate,generateCandidates}=globalThis.__engine;').replaceAll('import.meta.url',JSON.stringify(new URL('../dist/app.js',import.meta.url).href));
 code+='\nglobalThis.hooks={runCandidates,runSearch,runTolerance,choose,buildBundle,reportMarkdown,switchPreset,applyField,getState:()=>({design,selected,candidates,searchResults,toleranceResults,searchContext,toleranceContext})};';
 vm.runInContext(code,context);
 return {h:context.hooks,e:elements,bridge:context.window.TIMLab};
}
test('workflow keeps selected search dose through nine tolerance cases and export',async()=>{
 const {h,e}=setup();await h.runCandidates();let state=h.getState();assert.equal(state.candidates.length,8);assert.ok(state.selected);assert.equal(state.selected.dose,750);
 await h.runSearch();state=h.getState();assert.equal(state.searchResults.length,12);assert.equal(state.searchContext.baselineDose,750);
 const reduced=state.searchResults.find(r=>r.dose===500);assert.ok(reduced);h.choose(reduced);await h.runTolerance();state=h.getState();assert.equal(state.toleranceResults.length,9);assert.equal(state.toleranceContext.dose,500);assert.equal(state.toleranceResults[0].dose,500);assert.equal(state.toleranceResults[1].dose,475);assert.equal(state.toleranceResults[2].dose,525);
 const bundle=h.buildBundle();assert.equal(bundle.selectedCandidate.dose,500);assert.equal(bundle.design.dose,750);assert.equal(bundle.tolerance.context.dose,500);assert.match(h.reportMarkdown(),/500/);assert.ok(bundle.tolerance.results.every(r=>r.metrics.massError<1e-8));
});
test('editing design invalidates results and rejects invalid geometry',async()=>{
 const {h,e}=setup();await h.runCandidates();assert.equal(h.getState().candidates.length,8);
 e.get('chip-x').value='-10';h.applyField(e.get('chip-x'),'x',true);assert.equal(h.getState().design.chips[0].x,18);assert.equal(h.getState().candidates.length,8);
 e.get('chip-power').value='8';h.applyField(e.get('chip-power'),'power',true);assert.equal(h.getState().design.chips[0].power,8);assert.equal(h.getState().candidates.length,0);assert.equal(h.getState().selected,null);
});
test('a single selected pattern produces three distinct density variants',async()=>{
 const {h,e}=setup();e.get('pattern-select').value='cross';await h.runCandidates();const rows=h.getState().candidates;assert.equal(rows.length,3);assert.deepEqual([...new Set(rows.map(r=>r.runOptions.variant))],[0,1,2]);assert.ok(rows.every(r=>r.pattern==='cross'));
});

test('material provenance, measured contact and power estimates reach design exports',async()=>{
 const {h,e,bridge}=setup();await h.runCandidates();
 bridge.applyMaterial({k:4,contactR:.2,metadata:{kind:'user-declared-measured-fit',name:'Measured TIM',source_url:'https://example.org/experiment'}});
 assert.equal(h.getState().candidates.length,0);assert.equal(h.getState().design.contactR,.2);
 assert.equal(h.getState().design.propertySources.contactR.kind,'user-declared-measured-fit');
 e.get('timK').value='5';h.applyField(e.get('timK'),'timK');
 assert.equal(h.getState().design.propertySources.timK.kind,'manual');assert.equal(h.getState().design.propertySources.contactR.kind,'user-declared-measured-fit');
 bridge.applyPower(6.1,{kind:'educational-estimate'});assert.equal(h.getState().design.chips[0].power,6.1);assert.equal(h.getState().design.chips[0].powerProvenance.kind,'educational-estimate');
 bridge.recordResearch('measurement',{test:'recorded'});assert.equal(h.buildBundle().materialsStudy.measurement.test,'recorded');assert.match(h.reportMarkdown(),/양면 합산 유효 접촉저항/);
 e.get('viewer-mode').onclick();assert.throws(()=>bridge.applyMaterial({k:3,metadata:{kind:'manual'}}));
});
