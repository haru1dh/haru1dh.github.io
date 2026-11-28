/**
 * Thickness-series thermal impedance analysis, independent of the flow solver.
 * R'' = t / k + R''c,total. The intercept is the sum of BOTH contact interfaces.
 * An OLS fit is a screening analysis, not ASTM certification or validation.
 * Reported standard errors describe residual scatter only: errors in thickness,
 * calibration, apparatus losses, correlated repeats and sensor errors are omitted.
 */
const REQUIRED = ['material','thickness_mm','impedance_cm2K_W','temperature_C','pressure_MPa','source_url','provenance'];
const PROVENANCE = new Set(['measured','manufacturer','synthetic']);
const MAX_BYTES = 1024 * 1024;
const MAX_ROWS = 5000;
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function exportCSVTemplate() {
  return REQUIRED.concat('cure_state','surface_condition','series_id').join(',') + '\r\n';
}

/** Synthetic demonstration ONLY. No experimental measurements are included. */
export const DEMO_CSV = exportCSVTemplate() + [
  'DEMO_SYNTHETIC,0.2,0.6,25,0.1,https://example.com/synthetic-example,synthetic,demonstration,demo-surface,DEMO-1',
  'DEMO_SYNTHETIC,0.4,1.1,25,0.1,https://example.com/synthetic-example,synthetic,demonstration,demo-surface,DEMO-1',
  'DEMO_SYNTHETIC,0.6,1.6,25,0.1,https://example.com/synthetic-example,synthetic,demonstration,demo-surface,DEMO-1',
  'DEMO_SYNTHETIC,0.8,2.1,25,0.1,https://example.com/synthetic-example,synthetic,demonstration,demo-surface,DEMO-1'
].join('\r\n') + '\r\n';

function csvRecords(text) {
  const records=[];
  let cells=[],cell='',quoted=false,closed=false,line=1,startLine=1;
  const pushCell=()=>{cells.push(cell);cell='';closed=false;};
  const pushRecord=()=>{
    pushCell();
    if(cells.some(v=>v.trim()!==''))records.push({cells,line:startLine});
    cells=[];startLine=line+1;
    if(records.length>MAX_ROWS+1)throw new RangeError('CSV 데이터는 5,000행 이하여야 합니다.');
  };
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'){
        if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}
      }else{
        if(c==='\r'&&text[i+1]==='\n'){cell+='\n';i++;line++;}
        else{cell+=c;if(c==='\n'||c==='\r')line++;}
      }
    }else if(c===',')pushCell();
    else if(c==='\n'||c==='\r'){
      pushRecord();if(c==='\r'&&text[i+1]==='\n')i++;line++;startLine=line;
    }else if(c==='"'){
      if(cell.trim()!==''||closed)throw new SyntaxError(`${line}행: 따옴표 위치가 올바르지 않습니다.`);
      cell='';quoted=true;
    }else{
      if(closed&&!/\s/.test(c))throw new SyntaxError(`${line}행: 닫는 따옴표 뒤에는 구분자만 올 수 있습니다.`);
      if(!closed)cell+=c;
    }
    if(cell.length>10000)throw new RangeError(`${line}행: 셀 내용이 너무 깁니다.`);
  }
  if(quoted)throw new SyntaxError('닫히지 않은 CSV 따옴표가 있습니다.');
  if(cell!==''||cells.length||closed)pushRecord();
  return records;
}

function numeric(value,name,rowNo){
  if(typeof value==='number'){
    if(Number.isFinite(value))return value;
  }else if(typeof value==='string'&&NUMBER.test(value.trim())){
    const n=Number(value.trim());if(Number.isFinite(n))return n;
  }
  throw new TypeError(`${rowNo}행 ${name}: 빈칸이나 수식 대신 유한한 숫자를 입력하세요.`);
}
function validateRow(row,rowNo){
  if(!row||typeof row!=='object'||Array.isArray(row))throw new TypeError(`${rowNo}행: 올바른 데이터 객체가 필요합니다.`);
  const material=typeof row.material==='string'?row.material.trim():'';
  if(!material||material.length>200)throw new TypeError(`${rowNo}행: 소재명은 1–200자로 입력하세요.`);
  const provenance=typeof row.provenance==='string'?row.provenance.trim():'';
  if(!PROVENANCE.has(provenance))throw new TypeError(`${rowNo}행: provenance는 measured, manufacturer, synthetic 중 하나여야 합니다.`);
  const source_url=typeof row.source_url==='string'?row.source_url.trim():'';
  let url;
  try{url=new URL(source_url);}catch{throw new TypeError(`${rowNo}행: 절대 경로의 HTTP(S) 출처 URL이 필요합니다.`);}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||/[\x00-\x1f\x7f]/.test(source_url))throw new TypeError(`${rowNo}행: 자격증명 없는 HTTP(S) 출처 URL을 입력하세요.`);
  const thickness_mm=numeric(row.thickness_mm,'thickness_mm',rowNo);
  const impedance_cm2K_W=numeric(row.impedance_cm2K_W,'impedance_cm2K_W',rowNo);
  const temperature_C=numeric(row.temperature_C,'temperature_C',rowNo);
  const pressure_MPa=numeric(row.pressure_MPa,'pressure_MPa',rowNo);
  if(thickness_mm<=0||impedance_cm2K_W<0||temperature_C< -273.15||pressure_MPa<0)throw new RangeError(`${rowNo}행: 두께는 양수, 열임피던스·압력은 0 이상, 온도는 절대영도 이상이어야 합니다.`);
  const cure_state=row.cure_state==null?'':String(row.cure_state).trim();
  if(cure_state.length>200)throw new RangeError(`${rowNo}행: 경화 상태 설명은 200자 이하여야 합니다.`);
  const surface_condition=row.surface_condition==null?'':String(row.surface_condition).trim();
  const series_id=row.series_id==null?'':String(row.series_id).trim();
  if(surface_condition.length>200||series_id.length>200)throw new RangeError(`${rowNo}행: 표면 조건·시험 계열 설명은 200자 이하여야 합니다.`);
  return {material,thickness_mm,impedance_cm2K_W,temperature_C,pressure_MPa,source_url,provenance,cure_state,surface_condition,series_id,rowNo};
}
function validatedRows(rows){
  if(!Array.isArray(rows)||!rows.length)throw new TypeError('분석할 측정 행이 없습니다.');
  if(rows.length>MAX_ROWS)throw new RangeError('측정 데이터는 5,000행 이하여야 합니다.');
  return rows.map((r,i)=>validateRow(r,Number.isInteger(r?.rowNo)?r.rowNo:i+2));
}

export function parseMeasurementCSV(text){
  if(typeof text!=='string')throw new TypeError('CSV 텍스트가 필요합니다.');
  if(new TextEncoder().encode(text).length>MAX_BYTES)throw new RangeError('CSV 파일은 1 MiB 이하여야 합니다.');
  const records=csvRecords(text.replace(/^\uFEFF/,''));
  if(!records.length)throw new TypeError('CSV 헤더와 데이터가 필요합니다.');
  const headers=records[0].cells.map(x=>x.trim());
  if(new Set(headers).size!==headers.length||headers.some(x=>!x))throw new TypeError('중복되거나 빈 CSV 헤더가 있습니다.');
  const missing=REQUIRED.filter(x=>!headers.includes(x));
  if(missing.length)throw new TypeError('필수 헤더가 없습니다: '+missing.join(', '));
  if(records.length===1)throw new TypeError('헤더 다음에 측정 데이터를 입력하세요.');
  return records.slice(1).map(({cells,line})=>{
    if(cells.length!==headers.length)throw new TypeError(`${line}행: 헤더와 열 수가 다릅니다.`);
    return validateRow(Object.fromEntries(headers.map((h,i)=>[h,cells[i]])),line);
  });
}
function groupKey(row){return JSON.stringify([row.material,row.temperature_C,row.pressure_MPa,row.cure_state,row.provenance,row.source_url,row.surface_condition,row.series_id]);}
export function groupMeasurements(rows){
  const groups=new Map();
  for(const r of validatedRows(rows)){
    const key=groupKey(r);
    if(!groups.has(key))groups.set(key,{id:`group-${groups.size+1}`,label:`${r.material} · ${r.temperature_C} °C · ${r.pressure_MPa} MPa${r.cure_state?' · '+r.cure_state:''} · ${r.provenance}${r.surface_condition?' · '+r.surface_condition:''}${r.series_id?' · '+r.series_id:''}`,rows:[]});
    groups.get(key).rows.push(r);
  }
  return [...groups.values()];
}

export function fitMeasurements(rows){
  const checked=validatedRows(rows),first=checked[0];
  if(checked.some(r=>groupKey(r)!==groupKey(first)))throw new RangeError('소재·온도·압력·경화 상태·표면 조건·시험 계열·출처·데이터 종류가 같은 행만 함께 회귀할 수 있습니다.');
  const n=checked.length,distinctThickness=new Set(checked.map(r=>r.thickness_mm)).size;
  if(n<3||distinctThickness<3)throw new RangeError('서로 다른 두께가 최소 3개인 측정 계열이 필요합니다.');
  const x=checked.map(r=>r.thickness_mm*1e-3),y=checked.map(r=>r.impedance_cm2K_W*1e-4);
  const meanX=x.reduce((s,v)=>s+v,0)/n,meanY=y.reduce((s,v)=>s+v,0)/n;
  let sxx=0,sxy=0,syy=0;
  for(let i=0;i<n;i++){sxx+=(x[i]-meanX)**2;sxy+=(x[i]-meanX)*(y[i]-meanY);syy+=(y[i]-meanY)**2;}
  const slopeSI=sxy/sxx,interceptSI=meanY-slopeSI*meanX;
  if(!Number.isFinite(slopeSI)||slopeSI<=0)throw new RangeError('양의 기울기를 얻지 못했습니다. 두께·임피던스 단위와 측정 계열을 확인하세요.');
  const k=1/slopeSI,contactR_cm2K_W=interceptSI/1e-4;
  let sse=0;
  const points=checked.map((r,i)=>{
    const predicted=slopeSI*x[i]+interceptSI;sse+=(y[i]-predicted)**2;
    return {thickness_mm:r.thickness_mm,impedance_cm2K_W:r.impedance_cm2K_W,predicted_cm2K_W:predicted/1e-4};
  });
  const r2=syy>0?1-sse/syy:0,rmseSI=Math.sqrt(sse/n),sigma2=sse/(n-2);
  const slopeSE=Math.sqrt(sigma2/sxx),interceptSE=Math.sqrt(sigma2*(1/n+meanX*meanX/sxx)),kApproxSE=slopeSE/(slopeSI*slopeSI);
  if(![k,contactR_cm2K_W,r2,rmseSI,slopeSE,interceptSE,kApproxSE].every(Number.isFinite))throw new RangeError('회귀 수치 범위를 벗어났습니다. 입력 단위와 값의 크기를 확인하세요.');
  const warnings=['OLS 표준오차는 회귀 잔차만 반영합니다. 두께 오차·장비 보정·열손실·반복 측정의 상관성은 포함하지 않습니다.','데이터 종류는 업로더의 선언이며 앱이 실측 여부나 출처의 정확성을 독립 검증하지 않습니다.'];
  if(!first.surface_condition||!first.series_id)warnings.push('표면 조건 또는 시험 계열이 기록되지 않았습니다. 접촉면 재질·거칠기·처리가 다르면 분리해 등록하세요.');
  if(interceptSI<0)warnings.push('접촉저항 절편이 음수입니다. 값을 0으로 자르지 않으며 시뮬레이터 적용을 차단합니다.');
  if(r2<.95)warnings.push('R²가 0.95 미만이어서 적용을 차단합니다. 0.95는 앱의 선별 기준이며 ASTM 합격 기준이 아닙니다.');
  if(first.provenance==='synthetic')warnings.push('합성 예제입니다. 실측 데이터가 아니므로 시뮬레이터에 적용할 수 없습니다.');
  if(first.provenance==='manufacturer')warnings.push('제조사 사양으로 표시된 행입니다. 이 회귀를 독립 실측값으로 적용할 수 없습니다.');
  return {n,distinctThickness,slopeSI,interceptSI,k,contactR_cm2K_W,r2,rmseSI,slopeSE,kApproxSE,interceptSE,canApply:first.provenance==='measured'&&interceptSI>=0&&r2>=.95,provenance:first.provenance,warnings,points,temperature_C:first.temperature_C,pressure_MPa:first.pressure_MPa,material:first.material,source_url:first.source_url,cure_state:first.cure_state,surface_condition:first.surface_condition,series_id:first.series_id};
}
