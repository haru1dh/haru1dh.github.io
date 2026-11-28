/*
 * TIMLab reconstruction — transparent, low-fidelity screening model.
 * Lengths/volumes exposed by the API: mm, mm², mm³. Thermal assembly: SI.
 * Flow is a conservative capacity/nearest-neighbour redistribution surrogate;
 * it does NOT solve Reynolds pressure, predict reaction force, trapped-air
 * compression, wetting, pressure-dependent contact, or non-Newtonian rheology.
 * Thermal columns may include a prescribed effective, area-specific contact
 * resistance (the sum of both interfaces), supplied in cm² K/W.
 */
export const MODEL_VERSION = 'capacity-fvm-1.1.0';
const PATTERNS = ['chip-lines', 'cross', 'dots', 'serpentine'];
const LABELS = {'chip-lines':'칩 집중 평행선',cross:'교차 도포',dots:'점 배열',serpentine:'보드 지그재그'};
const EPS = 1e-10;
const clone = value => JSON.parse(JSON.stringify(value));
const sum = values => values.reduce((s,v)=>s+v,0);
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));

export function defaultDesign() {
  return {name:'C · 배치 탐색',width:50,height:50,pcbThickness:1.2,pcbK:12,coverT:25,timK:4,contactR:0,airK:0.04,viscosity:100,dose:750,grid:2,steps:40,beadWidth:3,maxBeadHeight:3.5,dispenseSpeed:8,coverHeight:2.5,chips:[
    {id:'U1',x:18,y:18,width:14,height:14,power:6,gap:0.7},
    {id:'U2',x:5,y:6,width:8,height:10,power:1.5,gap:1},
    {id:'U3',x:36,y:33,width:8,height:10,power:1.5,gap:0.5}
  ]};
}
export function validateDesign(d) {
  const errors=[],warnings=[];
  if (!d || typeof d!=='object' || Array.isArray(d)) return {valid:false,errors:['설계 객체가 필요합니다.'],warnings};
  const positive=['width','height','pcbThickness','pcbK','timK','airK','viscosity','grid','beadWidth','maxBeadHeight','dispenseSpeed','coverHeight'];
  for(const key of positive) if(!Number.isFinite(d[key]) || d[key]<=0) errors.push(`${key}: 0보다 큰 유한한 숫자가 필요합니다.`);
  if(d.contactR!==undefined&&(!Number.isFinite(d.contactR)||d.contactR<0||d.contactR>1000)) errors.push('contactR: 양면 합산 유효 접촉 열저항은 0~1000 cm²·K/W의 유한한 숫자여야 합니다.');
  if(!Number.isFinite(d.coverT)||d.coverT < -273.15||d.coverT>2000) errors.push('coverT: 절대영도 이상, 2000°C 이하의 온도가 필요합니다.');
  if(!Number.isFinite(d.dose)||d.dose<0||d.dose>1e7) errors.push('dose: 0 이상 10⁷ mm³ 이하의 도포량이 필요합니다.');
  if(!Number.isInteger(d.steps)||d.steps<1||d.steps>100) errors.push('steps: 1~100의 정수가 필요합니다.');
  if(Number.isFinite(d.width)&&Number.isFinite(d.height)&&Number.isFinite(d.grid)&&d.grid>0){
    if(Math.ceil(d.width/d.grid)>42||Math.ceil(d.height/d.grid)>42) errors.push('계산 격자는 축마다 최대 42셀입니다. 격자 간격을 늘려 주세요.');
    if(Math.ceil(d.width/d.grid)<2||Math.ceil(d.height/d.grid)<2) errors.push('계산 격자는 축마다 최소 2셀이 필요합니다.');
  }
  if(!Array.isArray(d.chips)||d.chips.length<1||d.chips.length>20) errors.push('칩은 1~20개여야 합니다.');
  else {
    const ids=new Set();
    d.chips.forEach((c,i)=>{
      if(!c||typeof c!=='object'){errors.push(`칩 ${i+1}: 올바른 객체가 필요합니다.`);return;}
      if(typeof c.id!=='string'||!c.id.trim()||c.id.length>50||ids.has(c.id)) errors.push(`칩 ${i+1}: 고유한 이름이 필요합니다.`);ids.add(c.id);
      for(const key of ['x','y','width','height','power','gap']) if(!Number.isFinite(c[key])) errors.push(`${c.id||i+1}.${key}: 유한한 숫자가 필요합니다.`);
      if(c.width<=0||c.height<=0||c.gap<=0||c.power<0) errors.push(`${c.id}: 칩 크기·간극은 양수, 발열은 0 이상이어야 합니다.`);
      if(c.x<0||c.y<0||c.x+c.width>d.width+EPS||c.y+c.height>d.height+EPS) errors.push(`${c.id}: 칩이 보드 밖에 있습니다.`);
      if(c.gap>d.coverHeight+EPS) warnings.push(`${c.id}: 칩 간극이 보드-커버 간격보다 큽니다. 형상 정의를 확인하세요.`);
      if(c.width<d.grid||c.height<d.grid) warnings.push(`${c.id}: 칩이 격자보다 작아 피복률의 공간 해상도가 제한됩니다.`);
    });
    for(let i=0;i<d.chips.length;i++)for(let j=0;j<i;j++){
      const a=d.chips[i],b=d.chips[j];if(!a||!b)continue;
      if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>EPS) errors.push(`${a.id}와 ${b.id}: 칩이 겹칩니다.`);
    }
  }
  if(d.timK<d.airK) warnings.push('TIM 열전도율이 공기보다 작습니다. 입력 단위를 확인하세요.');
  return {valid:errors.length===0,errors,warnings};
}
function validateOptions(d,o){
  const errors=[];
  if(o.pattern!==undefined&&!PATTERNS.includes(o.pattern))errors.push('지원하지 않는 도포 패턴입니다.');
  for(const k of ['dose','offsetX','offsetY','gapDelta','powerScale','variant'])if(o[k]!==undefined&&!Number.isFinite(o[k]))errors.push(`${k}: 유한한 숫자가 필요합니다.`);
  if(o.dose!==undefined&&(o.dose<0||o.dose>1e7))errors.push('도포량은 0 이상 10⁷ mm³ 이하여야 합니다.');
  if(o.powerScale!==undefined&&(o.powerScale<0||o.powerScale>100))errors.push('발열 배율은 0~100이어야 합니다.');
  if(o.variant!==undefined&&(!Number.isInteger(o.variant)||o.variant<0||o.variant>2))errors.push('패턴 밀도 variant는 0, 1, 2 중 하나여야 합니다.');
  if(o.steps!==undefined&&(!Number.isInteger(o.steps)||o.steps<1||o.steps>100))errors.push('압착 단계 수는 1~100의 정수여야 합니다.');
  const dg=o.gapDelta??0;if(d.coverHeight+dg<=0||d.chips.some(c=>c.gap+dg<=0)) errors.push('간극 오차를 적용한 최종 간극이 0 이하입니다.');
  if(Math.abs(o.offsetX??0)>d.width/4||Math.abs(o.offsetY??0)>d.height/4)errors.push('위치 오차는 보드 크기의 1/4 이하로 설정하세요.');
  if(errors.length)throw new RangeError(errors.join('\n'));
}
function segmentDistance(x,y,s){const vx=s.x2-s.x1,vy=s.y2-s.y1;const u=clamp(((x-s.x1)*vx+(y-s.y1)*vy)/(vx*vx+vy*vy||1),0,1);return Math.hypot(x-s.x1-u*vx,y-s.y1-u*vy);}
function makePaths(d,o){
  const variant=o.variant??0, paths=[]; const inset=Math.min(d.width,d.height)*.09;
  const add=(x1,y1,x2,y2)=>paths.push({x1:x1+(o.offsetX??0),y1:y1+(o.offsetY??0),x2:x2+(o.offsetX??0),y2:y2+(o.offsetY??0)});
  const p=o.pattern??'chip-lines';
  if(p==='chip-lines')for(const c of d.chips){const n=3+variant*2;for(let j=0;j<n;j++){const y=c.y+c.height*(j+.5)/n;add(Math.max(0,c.x-1),y,Math.min(d.width,c.x+c.width+1),y);}}
  if(p==='cross'){
    add(inset,inset,d.width-inset,d.height-inset);add(inset,d.height-inset,d.width-inset,inset);
    if(variant>0){add(inset,d.height/2,d.width-inset,d.height/2);add(d.width/2,inset,d.width/2,d.height-inset);}
    if(variant>1)for(const c of d.chips){add(c.x,c.y+c.height/2,c.x+c.width,c.y+c.height/2);add(c.x+c.width/2,c.y,c.x+c.width/2,c.y+c.height);}
  }
  if(p==='dots')for(const c of d.chips){const n=3+variant;for(let iy=0;iy<n;iy++)for(let ix=0;ix<n;ix++){const x=c.x+c.width*(ix+.5)/n,y=c.y+c.height*(iy+.5)/n;add(x,y,x,y);}}
  if(p==='serpentine'){
    const rows=5+variant*2;for(let j=0;j<rows;j++){
      const y=inset+(d.height-2*inset)*j/(rows-1),left=j%2===0;
      add(left?inset:d.width-inset,y,left?d.width-inset:inset,y);
      if(j<rows-1)add(left?d.width-inset:inset,y,left?d.width-inset:inset,inset+(d.height-2*inset)*(j+1)/(rows-1));
    }
  }
  return paths;
}
function topology(nx,ny){
  return Array.from({length:nx*ny},(_,i)=>{const x=i%nx,y=Math.floor(i/nx),n=[];if(x>0)n.push(i-1);if(x<nx-1)n.push(i+1);if(y>0)n.push(i-nx);if(y<ny-1)n.push(i+nx);return n;});
}
/* Excess walks outwards through saturated neighbours until unused capacity or
 * an open board edge is reached. No inaccessible mass is silently discarded. */
function compress(initial,gaps,area,nx,ny,steps){
  const n=initial.length,v=initial.slice(),adj=topology(nx,ny),caps=new Float64Array(n),seen=new Int32Array(n),queue=new Int32Array(n);let stamp=0,overflow=0;
  let extra=3.5;for(let i=0;i<n;i++)extra=Math.max(extra,initial[i]/area-gaps[i]+.001);
  const edge=i=>i%nx===0||i%nx===nx-1||i<nx||i>=n-nx;
  for(let step=1;step<=steps;step++){
    const hExtra=extra*(1-step/steps);for(let i=0;i<n;i++)caps[i]=area*(gaps[i]+hExtra);
    for(let source=0;source<n;source++){
      let excess=v[source]-caps[source];if(excess<=EPS)continue;v[source]=caps[source];
      stamp++;let head=0,tail=0;queue[tail++]=source;seen[source]=stamp;
      while(head<tail&&excess>EPS){
        const layerEnd=tail,targets=[];let free=0,open=false;
        while(head<layerEnd){const at=queue[head++];if(at!==source&&caps[at]-v[at]>EPS){targets.push(at);free+=caps[at]-v[at];}if(edge(at))open=true;
          for(const j of adj[at])if(seen[j]!==stamp){seen[j]=stamp;queue[tail++]=j;}
        }
        if(free>EPS){const moved=Math.min(excess,free);for(const j of targets)v[j]+=moved*(caps[j]-v[j])/free;excess-=moved;}
        if(open&&excess>EPS){overflow+=excess;excess=0;}
      }
      if(excess>0)overflow+=excess;
    }
  }
  // Account for the last sub-EPS capacity excess explicitly; the balance
  // remains an independent check rather than defining overflow by subtraction.
  for(let i=0;i<n;i++){const before=v[i];v[i]=clamp(v[i],0,area*gaps[i]);overflow+=Math.max(0,before-v[i]);}
  return {retainedMap:v,overflow};
}
function solveThermal(d,g,fill,regions,heat,powerScale){
  const {nx,ny,dx,dy}=g,n=nx*ny,area=dx*dy,diag=new Float64Array(n),top=new Float64Array(n),gx=d.pcbK*d.pcbThickness*.001*dy/dx,gy=d.pcbK*d.pcbThickness*.001*dx/dy;
  const b=Float64Array.from(heat,x=>x*powerScale);
  for(let i=0;i<n;i++){
    const keff=1/(fill[i]/d.timK+(1-fill[i])/d.airK);
    // R'' = gap/k_eff + R''c,1 + R''c,2. 1 cm² K/W = 1e-4 m² K/W.
    // This prescribed constant is applied to each equivalent column; it is
    // not a pressure law or a resolved chip/package multilayer model.
    const contactSI=d.contactR*1e-4;
    let gt=0;for(const r of regions[i])gt+=r.area*1e-6/(r.gap*.001/keff+contactSI);top[i]=gt;
    const x=i%nx,y=Math.floor(i/nx);diag[i]=gt+(x>0?gx:0)+(x<nx-1?gx:0)+(y>0?gy:0)+(y<ny-1?gy:0);
  }
  const apply=(x,out)=>{for(let i=0;i<n;i++){const ix=i%nx,iy=Math.floor(i/nx);out[i]=diag[i]*x[i]-(ix>0?gx*x[i-1]:0)-(ix<nx-1?gx*x[i+1]:0)-(iy>0?gy*x[i-nx]:0)-(iy<ny-1?gy*x[i+nx]:0);}};
  const theta=new Float64Array(n),r=b.slice(),z=new Float64Array(n),p=new Float64Array(n),ap=new Float64Array(n);let rz=0,normB=0;
  for(let i=0;i<n;i++){z[i]=r[i]/diag[i];p[i]=z[i];rz+=r[i]*z[i];normB+=b[i]*b[i];}
  const tolerance=1e-11*Math.max(Math.sqrt(normB),1);let iterations=0;
  for(;iterations<Math.min(n*2,3500)&&Math.sqrt(sumSquares(r))>tolerance;iterations++){
    apply(p,ap);let pap=0;for(let i=0;i<n;i++)pap+=p[i]*ap[i];if(pap<=0)break;const alpha=rz/pap;
    for(let i=0;i<n;i++){theta[i]+=alpha*p[i];r[i]-=alpha*ap[i];z[i]=r[i]/diag[i];}
    let next=0;for(let i=0;i<n;i++)next+=r[i]*z[i];const beta=next/(rz||1);for(let i=0;i<n;i++)p[i]=z[i]+beta*p[i];rz=next;
  }
  apply(theta,ap);let residual=0,energy=0;for(let i=0;i<n;i++){residual+=(ap[i]-b[i])**2;energy+=top[i]*theta[i];}
  const total=sum(b);return {temperature:Array.from(theta,x=>d.coverT+x),residual:Math.sqrt(residual)/Math.max(1,Math.sqrt(normB)),energyError:Math.abs(energy-total)/Math.max(1,total),iterations,totalPower:total,topConductance:Array.from(top)};
}
function sumSquares(a){let s=0;for(const x of a)s+=x*x;return s;}
export function simulate(design,options={}){
  if(!options||typeof options!=='object'||Array.isArray(options))throw new RangeError('계산 옵션 객체가 필요합니다.');
  const start=globalThis.performance?.now?.()??Date.now(),d=clone(design),o=clone(options),valid=validateDesign(d);if(!valid.valid)throw new RangeError(valid.errors.join('\n'));validateOptions(d,o);d.contactR??=0;
  const dose=o.dose??d.dose,pattern=o.pattern??'chip-lines',nx=Math.ceil(d.width/d.grid),ny=Math.ceil(d.height/d.grid),dx=d.width/nx,dy=d.height/ny,area=dx*dy,n=nx*ny,grid={nx,ny,dx,dy},paths=makePaths(d,{...o,pattern});
  const pathLength=sum(paths.map(s=>Math.hypot(s.x2-s.x1,s.y2-s.y1)||d.beadWidth)),beadHeight=dose/(Math.max(EPS,pathLength*d.beadWidth));
  const gaps=new Array(n),heat=new Array(n).fill(0),regions=new Array(n),chipAreas=d.chips.map(()=>new Array(n).fill(0));const dg=o.gapDelta??0;
  const initial=new Array(n).fill(0);const sigma=Math.max(.15,d.beadWidth/2.355);let totalWeight=0;
  for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){
    const i=iy*nx+ix,x=(ix+.5)*dx,y=(iy+.5)*dy;let chipArea=0,gapVolume=0;regions[i]=[];
    for(let k=0;k<d.chips.length;k++){
      const c=d.chips[k],a=Math.max(0,Math.min((ix+1)*dx,c.x+c.width)-Math.max(ix*dx,c.x))*Math.max(0,Math.min((iy+1)*dy,c.y+c.height)-Math.max(iy*dy,c.y));
      if(a>0){chipAreas[k][i]=a;chipArea+=a;gapVolume+=a*(c.gap+dg);regions[i].push({area:a,gap:c.gap+dg});heat[i]+=c.power*a/(c.width*c.height);}
    }
    if(area-chipArea>EPS){const a=area-chipArea;regions[i].push({area:a,gap:d.coverHeight+dg});gapVolume+=a*(d.coverHeight+dg);}gaps[i]=gapVolume/area;
    // Superpose finite-width bead footprints; do not invent thermal output.
    let w=0;for(const s of paths){const distance=segmentDistance(x,y,s);if(distance<sigma*5)w+=Math.exp(-.5*(distance/sigma)**2);}initial[i]=w;totalWeight+=w;
  }
  if(totalWeight<EPS)throw new RangeError('도포 경로가 계산 영역에 닿지 않습니다.');
  for(let i=0;i<n;i++)initial[i]*=dose/totalWeight;
  const flow=compress(initial,gaps,area,nx,ny,o.steps??d.steps),fill=flow.retainedMap.map((v,i)=>clamp(v/(area*gaps[i]),0,1));
  const thermal=solveThermal(d,grid,fill,regions,heat,o.powerScale??1);
  const chipMetrics=d.chips.map((c,k)=>{
    let covered=0,weightedT=0,maxT=-Infinity;for(let i=0;i<n;i++)if(chipAreas[k][i]>0){const a=chipAreas[k][i];if(fill[i]>=.99-1e-12)covered+=a;weightedT+=a*thermal.temperature[i];maxT=Math.max(maxT,thermal.temperature[i]);}
    return {id:c.id,power:c.power*(o.powerScale??1),coverage:100*covered/(c.width*c.height),maxT,meanT:weightedT/(c.width*c.height)};
  });
  const retained=sum(flow.retainedMap),overflow=flow.overflow;
  return {id:o.id??`${pattern}-v${o.variant??0}-${dose}`,pattern,label:o.label??LABELS[pattern],dose,inputs:{design:d,options:{...o,pattern,dose,variant:o.variant??0,offsetX:o.offsetX??0,offsetY:o.offsetY??0,gapDelta:o.gapDelta??0,powerScale:o.powerScale??1,steps:o.steps??d.steps}},grid,paths,initial,fill,temperature:thermal.temperature,gaps,chipMetrics,
    metrics:{maxT:Math.max(...thermal.temperature),minCoverage:Math.min(...chipMetrics.map(c=>c.coverage)),overflow,retained,massError:Math.abs(dose-retained-overflow)/Math.max(1,dose),thermalResidual:thermal.residual,energyError:thermal.energyError,pathLength,dispenseTime:pathLength/d.dispenseSpeed,beadHeight,manufacturable:beadHeight<=d.maxBeadHeight+EPS,thermalIterations:thermal.iterations,thermalConverged:thermal.residual<1e-8,totalPower:thermal.totalPower},
    model:{name:'체적 보존형 용량 재분배 + PCB 2D 정상 열전도',version:MODEL_VERSION,contactResistance:{value:d.contactR,unit:'cm²·K/W',scope:'양면 합산·면적 비저항·모든 등가 열경로에 일정 적용'},coverageThreshold:.99,thermalMixing:'두께 방향 TIM/air 직렬 가정',warnings:valid.warnings,limitations:['원본 TIMLab 엔진의 복제본이 아닌 독립 재구현입니다.','압력·압착력·점도 의존 유동·표면장력·밀폐기체 압축은 계산하지 않습니다.','점도는 기록용이며 도포 속도는 예상 작업시간에만 반영됩니다.','정상 열전도: 등가 PCB, 일정 커버 온도, 측면·바닥 단열, 선택한 양면 합산 유효 접촉 열저항을 적용합니다.','유효 접촉 열저항은 공간적으로 일정한 입력값이며 온도·압력·표면 거칠기 의존성과 접촉 역학은 풀지 않습니다.','셀 내 동일 충전율 및 두께 방향 TIM/air 직렬 열저항을 가정합니다.','칩 온도는 격자 PCB 표면의 추정값이며 실측 접합온도가 아닙니다.','도포량을 보드 내부 격자에 정규화하며, 노즐 궤적의 보드 밖 직접 토출은 모델링하지 않습니다.','최근접 용량 재분배에서 격자·처리 순서에 따른 편향이 있을 수 있습니다.']},elapsedMs:(globalThis.performance?.now?.()??Date.now())-start};
}
export function generateCandidates(design,count=12){
  const valid=validateDesign(design);if(!valid.valid)throw new RangeError(valid.errors.join('\n'));
  if(!Number.isInteger(count)||count<1||count>64)throw new RangeError('후보 수는 1~64의 정수여야 합니다.');
  return Array.from({length:count},(_,i)=>{const pattern=PATTERNS[i%4],variant=Math.floor(i/4)%3;return {id:`c${String(i+1).padStart(2,'0')}`,label:`${LABELS[pattern]} · ${['기본','조밀','고밀도'][variant]}`,pattern,dose:design.dose,variant,offsetX:i>=12?((i%3)-1)*.3:0,offsetY:i>=12?((Math.floor(i/3)%3)-1)*.3:0};});
}
