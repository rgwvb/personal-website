(function(root){
'use strict';
const kinds=['schedule','plans','tasks','portfolio','tracking','opportunities','templates'];
const empty=()=>({version:1,profile:{date:'',name:'',bio:'',doubleGoal:0,doublePassed:0},schedule:[],plans:[],tasks:[],portfolio:[],tracking:[],opportunities:[],templates:[]});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=(x,max=200)=>typeof x==='string'&&x.length<=max,
 int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max, choice=(x,values)=>values.includes(x);
const date=x=>x===''||typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const time=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const url=x=>x===''||str(x,500)&&/^https:\/\//i.test(x)&&!/[\s<>]/.test(x);
const common=r=>obj(r)&&str(r.id,80)&&/^[a-zA-Z0-9_-]+$/.test(r.id)&&str(r.name,160)&&r.name.trim().length>0;
const checks={
 schedule:r=>int(r.day,1,7)&&time(r.start)&&time(r.end)&&r.start<r.end&&str(r.room,80)&&str(r.teacher,80)&&str(r.term,24),
 plans:r=>int(r.term,0,7)&&int(r.credits,0,12)&&int(r.cat,0,6)&&str(r.prereq,160)&&typeof r.prereqOk==='boolean'&&str(r.note,300)&&choice(r.minorType,['必修','選修','待確認'])&&int(r.area,-1,7),
 tasks:r=>date(r.date)&&choice(r.kind,['作業','考試','報告','專題','選課','證照','其他'])&&typeof r.done==='boolean'&&str(r.note,300),
 portfolio:r=>date(r.date)&&choice(r.kind,['證照','競賽','專題','助教','志工','獎學金','其他'])&&str(r.org,120)&&str(r.result,160)&&str(r.note,500),
 tracking:r=>choice(r.kind,['重修','學分抵免','雙主修','先修條件'])&&int(r.credits,0,12)&&choice(r.status,['待處理','申請中','完成','未通過'])&&str(r.note,300),
 opportunities:r=>choice(r.kind,['獎學金','競賽','校園公告'])&&date(r.date)&&int(r.minimum,0,100)&&choice(r.status,['待確認','有意申請','已申請','完成'])&&url(r.link)&&str(r.note,300),
 templates:r=>int(r.year,100,150)&&str(r.rev,40)&&r.rev.trim().length>0&&url(r.link)&&Array.isArray(r.goals)&&r.goals.length===5&&r.goals.every(x=>int(x,0,300))&&str(r.note,300)
};
const fields={schedule:['day','start','end','room','teacher','term'],plans:['term','credits','cat','prereq','prereqOk','note','minorType','area'],tasks:['date','kind','done','note'],portfolio:['date','kind','org','result','note'],tracking:['kind','credits','status','note'],opportunities:['kind','date','minimum','status','link','note'],templates:['year','rev','link','goals','note']};
function validate(v){
 if(!obj(v)||v.version!==1||!obj(v.profile)||!date(v.profile.date)||!str(v.profile.name,100)||!str(v.profile.bio,500)||!int(v.profile.doubleGoal,0,300)||!int(v.profile.doublePassed,0,300))throw Error('學生管理資料格式錯誤');
 const p=v.profile,result={version:1,profile:{date:p.date,name:p.name,bio:p.bio,doubleGoal:p.doubleGoal,doublePassed:p.doublePassed}};
 for(const k of kinds){
  if(!Array.isArray(v[k])||v[k].length>250||v[k].some(r=>!common(r)||!checks[k](r))||new Set(v[k].map(r=>r.id)).size!==v[k].length)throw Error('學生管理欄位錯誤：'+k);
  result[k]=v[k].map(r=>Object.fromEntries(['id','name',...fields[k]].map(f=>[f,r[f]])));
 }
 if(new TextEncoder().encode(JSON.stringify(result)).length>400000)throw Error('學生管理資料超出 400 KB，請先備份並精簡紀錄');
 return result;
}
function conflicts(rows){let map=new Set(); for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if(a.term===b.term&&a.day===b.day&&a.start<b.end&&b.start<a.end){map.add(a.id);map.add(b.id)}}return map}
function planEstimate(rows,req,plans,custom,term){
 let selected=plans.filter(p=>p.term===term&&(!p.prereq||p.prereqOk)),blocked=plans.filter(p=>p.term===term&&p.prereq&&!p.prereqOk);
 // Distinct names already present in the selected record are excluded to avoid double counting.
 const norm=x=>String(x).normalize('NFKC').replace(/\s/g,'').toLowerCase();
 let used=new Set(rows.filter(r=>r.t===term||r.s===2).map(r=>norm(r.n)));
 let duplicate=[];selected=selected.filter(p=>{const key=norm(p.name);if(used.has(key)){duplicate.push(p);return false}used.add(key);return true});
 const final=rows.filter(r=>[1,2,4].includes(r.s)).map(r=>({...r}));
 for(const p of selected)final.push({n:p.name,u:p.credits,k:p.cat,g:p.area,s:4,im:p.minorType,t:term});
 function calc(r){const nums=req.map((q,k)=>Math.min(q,r.filter(x=>x.k===k).reduce((s,x)=>s+x.u,0)));if(!custom)nums[1]=[0,1,2,3].reduce((s,i)=>s+Math.min(2,r.filter(x=>x.k===1&&x.g===i).reduce((a,x)=>a+x.u,0)),0);return nums;}
 const before=calc(rows.filter(r=>[1,2,4].includes(r.s))),after=calc(final),missing=req.map((q,i)=>Math.max(0,q-after[i]));
 return {before,after,missing,selected,blocked,duplicate,credits:selected.reduce((s,p)=>s+p.credits,0)};
}
function requiredScore(current,weight,target){if(!Number.isFinite(current)||current<0||current>100||!Number.isFinite(weight)||weight<0||weight>=100||!Number.isFinite(target)||target<0||target>100)return null;return (target-current*weight/100)/(1-weight/100)}
function averageNeeded(avg,credits,additional,target){if(![avg,credits,additional,target].every(Number.isFinite)||avg<0||avg>100||target<0||target>100||credits<0||additional<=0)return null;return (target*(credits+additional)-avg*credits)/additional}
// Daytime period reference: official AEUST app guide (1101 example, verify current term).
const periods=[null,['08:10','09:00'],['09:10','10:00'],['10:10','11:00'],['11:10','12:00'],['13:10','14:00'],['14:10','15:00'],['15:10','16:00'],['16:10','17:00'],['17:10','17:50'],['18:00','18:20']];
const norm=x=>String(x??'').normalize('NFKC').trim();
const sameName=x=>norm(x).replace(/\s+/g,'').toLowerCase();
function dayNumber(x){x=norm(x);const m=x.match(/^(?:(?:星期|週|周|禮拜)\s*)?([一二三四五六日天1-7])$/);return m?({'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'日':7,'天':7}[m[1]]||Number(m[1])):0}
function clock(x){const m=norm(x).match(/^(\d{1,2})\s*:\s*(\d{2})$/);let v=m?m[1].padStart(2,'0')+':'+m[2]:'';return time(v)?v:''}
function span(x,allowPeriod){const s=norm(x),m=s.match(/(\d{1,2}\s*:\s*\d{2})\s*(?:[-–—~～]|至)\s*(\d{1,2}\s*:\s*\d{2})/);
 if(m){const a=clock(m[1]),b=clock(m[2]);return a&&b&&a<b?[a,b]:null}
 if(!allowPeriod)return null;
 const p=s.match(/^(?:第\s*)?([1-9一二三四五六七八九])\s*(?:節)?(?:\s*[-–—~～至、,]\s*(?:第\s*)?([1-9一二三四五六七八九])\s*(?:節)?)?$/);
 if(!p)return null;const num=x=>Number(x)||'一二三四五六七八九'.indexOf(x)+1,a=num(p[1]),b=p[2]?num(p[2]):a;
 return a<=b&&periods[a]&&periods[b]?[periods[a][0],periods[b][1]]:null;
}
function splitRecord(line){if(line.includes('\t'))return line.split('\t').map(norm);if(line.includes('|'))return line.replace(/^\s*\||\|\s*$/g,'').split('|').map(norm);if(line.includes(',')){let out=[],buf='',quote=false;for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'){if(quote&&line[i+1]==='"'){buf+='"';i++}else quote=!quote}else if(c===','&&!quote){out.push(norm(buf));buf=''}else buf+=c}out.push(norm(buf));return out}return line.trim().split(/\s{2,}/).map(norm)}
// Recognize the school portal's 7-column purple "修課清單" grid, not the identity card above it.
// Coordinates are discovered from long white grid rules and the repeated row spacing.
function scheduleListGeometry(p,w,h){
 if(!p||p.length!==w*h*4||w<300||h<120)return null;
 const white=(x,y)=>{let i=(y*w+x)*4,a=p[i],b=p[i+1],c=p[i+2];return Math.min(a,b,c)>235&&Math.max(a,b,c)-Math.min(a,b,c)<18};
 const purple=(x,y)=>{let i=(y*w+x)*4,a=p[i],b=p[i+1],c=p[i+2];return a>=75&&a<=175&&b>=45&&b<=135&&c-b>=35&&a-b>=15&&c>=a};
 const groups=(a,limit)=>{let g=[];for(let i=0;i<a.length;i++)if(a[i]>=limit){let last=g.at(-1);if(last&&i-last.at(-1)<=2)last.push(i);else g.push([i])}return g.map(v=>Math.round((v[0]+v.at(-1))/2))};
 const counts=new Uint32Array(h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(white(x,y))counts[y]++;
 const hs=groups(counts,w*.65);let best=null;
 for(let i=0;i<hs.length-2;i++){
  const step=hs[i+1]-hs[i];if(step<12||step>h*.25)continue;
  let j=i+1;while(j+1<hs.length&&Math.abs(hs[j+1]-hs[j]-step)<=Math.max(2,step*.12))j++;
  if(j-i<2)continue;
  const headerY=Math.round((hs[i]+hs[i+1])/2);let pc=0;for(let x=0;x<w;x++)if(purple(x,headerY))pc++;
  // i is the rule above the header row; next is the start of the course rows.
  if(pc<w*.4)continue;
  const ys=hs.slice(i+1,j+1);if(ys.length<2||ys.length>101)continue;
  const cols=new Uint32Array(w);for(let y=ys[0]+2;y<ys.at(-1)-1;y++)for(let x=0;x<w;x++)if(white(x,y))cols[x]++;
  const xs=groups(cols,(ys.at(-1)-ys[0])*.70);if(xs.length!==8)continue;
  const width=xs.at(-1)-xs[0],widths=xs.slice(1).map((x,k)=>(x-xs[k])/width);
  if(width<w*.65||widths[3]<.22||widths[6]<.17||widths[0]>.15||widths[4]>.14||widths[5]>.16||widths.some(x=>x<.035))continue;
  if(!best||ys.length>best.ys.length)best={xs,ys};
 }
 return best;
}
function normalizeTermLabel(s){const m=norm(s).replace(/\s/g,'').match(/^(\d{3})-?([12])$/);return m?m[1]+'-'+m[2]:''}
function looseScheduleRow(line){
 const s=norm(line);if(line.includes('\t')||line.includes('|'))return null;
 const m=s.match(/^(\d{3}-?[12])\s+(?:(?:專必|專選|博通|基通|核心|必修|選修)\s+)?([A-Z0-9]{5,16})\s+(.+?)\s+([1-7]\d{2}(?:\s*[,，、；;.。·•:：]\s*[1-7]\d{2}|\s+[1-7]\d{2})*\s*[\[【〔(][^\]】〕)]+[\]】〕)])$/i);
 if(!m)return null;
 let middle=m[3].trim(),teacher='',name=middle;
 const separated=middle.match(/^(.+?)\s+(?:[0-9]{1,2}\s+)?([\u3400-\u9fff]{2,4}|[A-Z]{2,5})$/);
 if(separated){name=separated[1].trim();teacher=separated[2]}
 return {term:normalizeTermLabel(m[1]),code:m[2],name,teacher,slot:m[4]};
}
function scheduleSourceTerms(raw){
 const out=new Set();let idx=-1;
 for(const line of String(raw).split(/\r?\n/)){const loose=looseScheduleRow(line);if(loose?.term){out.add(loose.term);continue}const cols=splitRecord(line),h=cols.findIndex(x=>/^(學期|學年度學期)$/.test(x.replace(/\s/g,'')));if(h>=0){idx=h;continue}if(idx>=0){const t=normalizeTermLabel(cols[idx]);if(t)out.add(t)}}
 return [...out];
}
// AEUST three-digit code: first digit weekday, final two digits period. Room is in brackets.
function decodeScheduleCodes(value){
 // Period separators often become dots, middle dots or spaces during OCR.
 // Repair only between complete three-digit codes; leave room punctuation untouched.
 const s=norm(value).replace(/[【〔(]/g,'[').replace(/[】〕)]/g,']').split(/(\[[^\]]*\])/g).map((part,i)=>i%2?part.replace(/\s+/g,''):part.replace(/([1-7]\d{2})\s*[.。·•:：]+\s*(?=[1-7]\d{2}(?!\d))/g,'$1,').replace(/([1-7]\d{2})\s+(?=[1-7]\d{2}(?!\d))/g,'$1,').replace(/\s+/g,'').replace(/[，、；;]/g,',')).join('');
 if(!s)return null;
 const result=[];let rest=s;
 while(rest){const m=rest.match(/^([1-7]\d{2}(?:,[1-7]\d{2})*)(?:\[([^\]]+)\])?(?:,|$)/);
  if(!m)return null;
  const room=(m[2]||'').replace(/教室$/,'');for(const code of m[1].split(',')){const day=+code[0],period=+code.slice(1);if(!periods[period])return null;result.push({day,period,room})}
  rest=rest.slice(m[0].length);
 }
 const unique=[...new Map(result.map(v=>[v.day+':'+v.period+':'+v.room,v])).values()].sort((a,b)=>a.day-b.day||a.period-b.period||a.room.localeCompare(b.room));
 const blocks=[];for(const v of unique){const prev=blocks.at(-1),range=periods[v.period],minutes=t=>+t.slice(0,2)*60+ +t.slice(3);
  if(prev&&prev.day===v.day&&prev.room===v.room&&prev.last===v.period-1&&minutes(range[0])-minutes(prev.range[1])<=20){prev.range[1]=range[1];prev.last=v.period}
  else blocks.push({day:v.day,room:v.room,range:[...range],last:v.period});
 }
 return blocks;
}

function parseSchedule(raw,{term='',allowPeriod=false,courses=[]}={}){
 if(typeof raw!=='string'||raw.length>80000)throw Error('課表文字過長，請分次匯入（每次 80,000 字元以內）');
 if(!term.trim()||term.length>24)throw Error('請先填寫學期');
 const records=[],warnings=[];let header=null,grid=null;const seen=new Set();
 const aliases={name:['課程名稱','課名','課程','科目','科目名稱','名稱'],code:['課號','課程代號','課程代碼','科目代號'],day:['星期','週','周','上課日'],start:['開始','開始時間','上課時間起'],end:['結束','結束時間','下課時間'],term:['學期','學年度學期'],slot:['課程時間','上課時間','上課時間[教室]','上課時間(教室)','上課時間教室','時段','節次','上課節次','時間'],room:['教室','上課教室','地點'],teacher:['授課教師','授課老師','教師','老師']};
 const find=(cols,k)=>cols.findIndex(x=>aliases[k].includes(x.replace(/\s/g,'')));
 function add(name,code,day,range,room,teacher,line){
  name=norm(name);code=norm(code);room=norm(room);teacher=norm(teacher);
  const codeMatches=code?courses.filter(r=>[r.code,r.id].some(v=>v&&sameName(v)===sameName(code))):[];
  const names=courses.filter(r=>[r.actual,r.n].some(v=>v&&sameName(v)===sameName(name)));
  const matches=codeMatches.length?codeMatches:names,matched=matches.length===1;
  if(codeMatches.length===1)name=norm(codeMatches[0].actual||codeMatches[0].n)||name;
  if(!name||!day||!range||name.length>160||room.length>80||teacher.length>80){warnings.push('第 '+line+' 行：缺少有效課名、星期或時間，未加入');return}
  const r={name,term:term.trim(),day,start:range[0],end:range[1],room,teacher};
  const k=scheduleKey(r);if(seen.has(k))return;seen.add(k);
  if(records.length>=250)throw Error('每次最多匯入 250 個時段');
  records.push({record:r,matched,code,line});
 }
 const lines=raw.replace(/\r/g,'').split('\n');
 for(let i=0;i<lines.length;i++){
  const rawLine=lines[i];if(!rawLine.trim()||/^\s*[|:\-\t ]+\s*$/.test(rawLine))continue;
  const cols=splitRecord(rawLine),n=i+1;
  // A grid is only interpreted with explicit, unambiguous weekday columns.
  const weekdays=cols.map(x=>/^(星期|週|周|禮拜)/.test(x)?dayNumber(x):0);
  if(weekdays.filter(Boolean).length>=2&&new Set(weekdays.filter(Boolean)).size===weekdays.filter(Boolean).length){grid={days:weekdays,width:cols.length};header=null;continue}
  const idx=Object.fromEntries(Object.keys(aliases).map(k=>[k,find(cols,k)]));
  if(idx.name>=0&&(idx.day>=0||idx.slot>=0)&&(idx.start>=0||idx.slot>=0)){header=idx;grid=null;continue}
  const loose=!grid?looseScheduleRow(rawLine):null;
  if(loose){if(loose.term!==normalizeTermLabel(term)){warnings.push('第 '+n+' 行：學期與所選學期不同');continue}
   const decoded=decodeScheduleCodes(loose.slot);if(!allowPeriod||!decoded){warnings.push('第 '+n+' 行：節次代碼無法換算（請確認使用節次參考或修正原文）');continue}
   for(const b of decoded)add(loose.name,loose.code,b.day,b.range,b.room,loose.teacher,n);continue;
  }
  if(grid){if(cols.length!==grid.width){warnings.push('第 '+n+' 行：表格欄位數不一致，未推測星期');continue}
   const prefix=cols.filter((_,j)=>!grid.days[j]).join(' '),range=span(prefix,allowPeriod)||span(cols.find((_,j)=>!grid.days[j])||'',allowPeriod);
   if(!range){warnings.push('第 '+n+' 行：無法辨識節次或時間');continue}
   cols.forEach((v,j)=>{if(grid.days[j]&&v&&!/^(?:-|—|空堂|無課|無)$/.test(v)){const p=v.split(/\s*[／/]\s*/);add(p[0],'',grid.days[j],range,p[1]||'',p[2]||'',n)}});continue;
  }
  if(header){const get=k=>header[k]>=0?cols[header[k]]||'':'';let d=dayNumber(get('day')),slot=get('slot');
   if(header.term>=0){const source=normalizeTermLabel(get('term'));if(!source||source!==normalizeTermLabel(term)){warnings.push('第 '+n+' 行：學期無法確認或與所選學期不同');continue}}
   if(!d&&/^[1-7]\d{2}/.test(norm(slot).replace(/\s/g,''))){const decoded=decodeScheduleCodes(slot);if(!allowPeriod||!decoded){warnings.push('第 '+n+' 行：'+(get('code')||get('name')||'課程')+'，時間欄「'+slot.slice(0,100)+'」無法換算（請核對節次代碼）');continue}for(const b of decoded)add(get('name'),get('code'),b.day,b.range,b.room||get('room'),get('teacher'),n);continue}

   if(!d){const m=slot.match(/^(?:星期|週|周|禮拜)\s*([一二三四五六日天1-7])\s*[:：]?\s*/);if(m){d=dayNumber(m[1]);slot=slot.slice(m[0].length)}}
   const start=clock(get('start')),end=clock(get('end'));add(get('name'),get('code'),d,start&&end&&start<end?[start,end]:span(slot,allowPeriod),get('room'),get('teacher'),n);continue;
  }
  // OCR / human-readable list: explicit weekday and clock range, with course on same line.
  let m=norm(rawLine).match(/^(.+?)\s+(星期|週|周|禮拜)\s*([一二三四五六日天1-7])\s*[:：]?\s*(.+)$/);
  if(m){let tail=m[4],range=span(tail,allowPeriod);if(range){add(m[1],'',dayNumber(m[3]),range,'','',n);continue}}
  m=norm(rawLine).match(/^(星期|週|周|禮拜)\s*([一二三四五六日天1-7])\s*[:：]?\s*(\d{1,2}\s*:\s*\d{2}\s*(?:[-–—~～]|至)\s*\d{1,2}\s*:\s*\d{2})\s+(.+)$/);
  if(m){const p=m[4].split(/\s*[／/]\s*/);add(p[0],'',dayNumber(m[2]),span(m[3],false),p[1]||'',p[2]||'',n);continue}
  warnings.push('第 '+n+' 行：未辨識，請核對原文');
 }
 return {records,warnings};
}
function scheduleKey(r){return JSON.stringify([sameName(r.name),norm(r.term),r.day,r.start,r.end])}
function mergeSchedule(existing,candidates,makeId){const seen=new Set(existing.map(scheduleKey)),added=[];let duplicates=0;for(const r of candidates){if(!checks.schedule(r)||!str(r.name,160)||!r.name.trim())throw Error('請核對課程欄位及開始／結束時間');const k=scheduleKey(r);if(seen.has(k)){duplicates++;continue}seen.add(k);added.push({...r,id:makeId()})}if(existing.length+added.length>250)throw Error('課表最多 250 個時段，請先整理既有紀錄');return {schedule:[...existing,...added],added:added.length,duplicates}}

// Display-only period reference. Evening/lunch labels are user-provided; OCR mapping remains unchanged.
const weekPeriods=[...periods.slice(1).map((v,i)=>({label:'第 '+(i+1)+' 節',start:v[0],end:v[1]})),{label:'第 16 節（午間）',start:'12:10',end:'13:00'},...[
 ['18:30','19:15'],['19:15','20:00'],['20:10','20:55'],['20:55','21:40'],['21:40','22:25']
].map((v,i)=>({label:'第 '+(i+11)+' 節',start:v[0],end:v[1]}))].sort((a,b)=>a.start.localeCompare(b.start));
const planPrefix='規劃/';
function scheduleTerm(label,planned=false){return (planned?planPrefix:'')+String(label).trim()}
function timetableRows(records){
 const rows=weekPeriods.map(p=>({...p}));
 const overlaps=(a,b)=>a.start<b.end&&b.start<a.end;
 for(const r of records)if(!rows.some(p=>overlaps(p,r)))rows.push({label:'自訂時間',start:r.start,end:r.end});
 return rows.sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)).map(p=>({...p,days:Array.from({length:7},(_,d)=>records.filter(r=>r.day===d+1&&overlaps(p,r)))}));
}
function scheduleCredits(records,courses){
 const unique=new Map();for(const r of records)if(!unique.has(sameName(r.name)))unique.set(sameName(r.name),r.name);
 const items=[...unique].map(([key,name])=>{const matches=courses.filter(c=>[c.name,c.n,c.actual].some(v=>v&&sameName(v)===key));const cr=matches.length===1?(matches[0].credits??matches[0].u):null;return {name,credits:Number.isFinite(cr)&&cr>=0?cr:null}});
 return {items,credits:items.reduce((n,r)=>n+(r.credits??0),0),unknown:items.filter(r=>r.credits===null).length};
}
// OCR grid reconstruction only when weekday and explicit time anchors are visible.
// No guessed column/row labels, no hidden information; user must review candidates.
function ocrScheduleGrid(blocks){
 const words=[];for(const b of blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])for(const w of l.words||[]){
  const z=w.bbox,t=norm(w.text);if(t&&z&&[z.x0,z.x1,z.y0,z.y1].every(Number.isFinite)&&z.x1>z.x0&&z.y1>z.y0)words.push({t,x:(z.x0+z.x1)/2,y:(z.y0+z.y1)/2,h:z.y1-z.y0,x0:z.x0,x1:z.x1});
 }
 if(words.length<8)return '';const hs=words.map(w=>w.h).sort((a,b)=>a-b),h=hs[Math.floor(hs.length/2)],lines=[];
 for(const w of words.sort((a,b)=>a.y-b.y)){let l=lines.find(l=>Math.abs(l.y-w.y)<=h*.65);if(l)l.ws.push(w);else lines.push({y:w.y,ws:[w]})}
 for(const l of lines)l.ws.sort((a,b)=>a.x-b.x);
 let header=null;
 for(const l of lines){let ds=[];for(let j=0;j<l.ws.length;j++){const w=l.ws[j],v=dayNumber(w.t);
   if(v&&/^(星期|週|周|禮拜)/.test(w.t))ds.push({day:v,x:w.x});
   else if(/^(星期|週|周|禮拜)$/.test(w.t)&&l.ws[j+1]&&l.ws[j+1].x0-w.x1<h*2){const next=l.ws[j+1],d=dayNumber(next.t);if(d){ds.push({day:d,x:(w.x0+next.x1)/2});j++}}
  }
  if(ds.length>=3&&ds.every((d,j)=>!j||d.day===ds[j-1].day+1)){const gaps=ds.slice(1).map((d,j)=>d.x-ds[j].x),step=gaps.reduce((a,b)=>a+b,0)/gaps.length;if(step>h*2&&gaps.every(g=>Math.abs(g-step)<step*.35)){header={y:l.y,ds,step};break}}
 }
 if(!header)return '';const {ds,step}=header,left=ds[0].x-step/2,right=ds.at(-1).x+step/2,anchors=[];
 for(const l of lines.filter(l=>l.y>header.y+h)){const t=l.ws.filter(w=>w.x<left).map(w=>w.t).join(' '),r=span(t,false);if(r)anchors.push({y:l.y,t:r.join('-')})}
 if(anchors.length<2||anchors.some((a,i)=>i&&a.y-anchors[i-1].y<h*1.5))return '';
 const gap=anchors.slice(1).map((a,i)=>a.y-anchors[i].y).sort((a,b)=>a-b),typical=gap[Math.floor(gap.length/2)];
 if(gap.some(g=>g<typical*.5||g>typical*1.7))return '';
 const cells=anchors.map(()=>ds.map(()=>[]));
 for(const w of words){if(w.y<header.y+h||w.x<left||w.x>right||w.y<anchors[0].y-typical/2||w.y>anchors.at(-1).y+typical/2)continue;
  const x=ds.reduce((best,d,i)=>Math.abs(d.x-w.x)<Math.abs(ds[best].x-w.x)?i:best,0),y=anchors.reduce((best,a,i)=>Math.abs(a.y-w.y)<Math.abs(anchors[best].y-w.y)?i:best,0);cells[y][x].push(w)}
 const text=['時間\t'+ds.map(d=>'星期'+'一二三四五六日'[d.day-1]).join('\t'),...anchors.map((a,i)=>a.t+'\t'+cells[i].map(ws=>ws.sort((a,b)=>Math.abs(a.y-b.y)>h*.65?a.y-b.y:a.x-b.x).map(w=>w.t).join(' ').replace(/[\t\r\n]/g,' ')).join('\t'))].join('\n');
 return cells.some(row=>row.some(ws=>ws.length))?text:'';
}

const api={weekPeriods,planPrefix,scheduleTerm,timetableRows,scheduleCredits,scheduleListGeometry,scheduleSourceTerms,decodeScheduleCodes,ocrScheduleGrid,parseSchedule,mergeSchedule,empty,validate,conflicts,planEstimate,requiredScore,averageNeeded,kinds};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HubCore=api;
})(typeof window==='undefined'?globalThis:window);
