(function(root){
'use strict';
const C=root.HubCore, $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let storage,context,state,tab='schedule',term=0,readFailed=false,editing=null,dark=false;
const cats=['基礎通識','核心通識','博雅通識','專業必修','專業選修','零學分課','輔系'],days=['一','二','三','四','五','六','日'],terms=['一上','一下','二上','二下','三上','三下','四上','四下'];
const labels={schedule:'個人課表',plans:'選課規劃',tasks:'待辦提醒',portfolio:'學習歷程',tracking:'重修／抵免',opportunities:'獎學金與競賽',tools:'報告與設定',templates:'公開資料工具'};
const defs={
 schedule:[['name','課程名稱','text','',160],['term','學期標記（如 115-2）','text','',24],['day','星期','select',1,days.map((x,i)=>[i+1,'星期'+x])],['start','開始時間','time','08:10'],['end','結束時間','time','09:00'],['room','教室','text','',80],['teacher','授課教師','text','',80]],
 plans:[['name','課程名稱','text','',160],['term','預計修課學期','select',0,terms.map((x,i)=>[i,x])],['credits','學分','number',3,12],['cat','類別','select',4,cats.map((x,i)=>[i,x])],['area','通識領域（113 電子系才需）','select',-1,[[-1,'未指定'],...[0,1,2,3,4,5,6,7].map((x)=>[x,['核心・知識創新','核心・公民素養','核心・歷史文化','核心・經典閱讀','博雅・科學與社會','博雅・哲學與道德思考','博雅・文學與藝術','博雅・生涯發展'][x]])]],['minorType','輔系認列','select','待確認',['必修','選修','待確認']],['prereq','先修條件（依校方公告）','text','',160],['prereqOk','已確認符合先修條件','checkbox',false],['note','備註','textarea','',300]],
 tasks:[['name','待辦事項','text','',160],['kind','分類','select','作業',['作業','考試','報告','專題','選課','證照','其他']],['date','截止日期','date',''],['done','已完成','checkbox',false],['note','備註','textarea','',300]],
 portfolio:[['name','成果名稱','text','',160],['kind','分類','select','證照',['證照','競賽','專題','助教','志工','獎學金','其他']],['date','日期','date',''],['org','主辦／發證單位','text','',120],['result','成果／獎項／證照等級','text','',160],['note','內容與個人貢獻','textarea','',500]],
 tracking:[['name','科目或條件','text','',160],['kind','類別','select','重修',['重修','學分抵免','雙主修','先修條件']],['credits','學分','number',0,12],['status','處理狀態','select','待處理',['待處理','申請中','完成','未通過']],['note','備註（核准後請核對正式紀錄）','textarea','',300]],
 opportunities:[['name','獎學金／競賽／公告名稱','text','',160],['kind','分類','select','獎學金',['獎學金','競賽','校園公告']],['date','截止日期','date',''],['minimum','公告最低平均成績（無則填0）','number',0,100],['status','申請進度','select','待確認',['待確認','有意申請','已申請','完成']],['link','公開公告網址（HTTPS）','url','',500],['note','其他資格、交件文件','textarea','',300]],
 templates:[['name','學系／課程範本名稱','text','',160],['year','入學年度（民國）','number',115,150,100],['rev','規則版本','text','',40],['link','校方規定網址（HTTPS）','url','',500],...cats.slice(0,5).map((c,i)=>['goal'+i,c+'門檻','number',0,300]),['note','公開說明（勿包含私人資料）','textarea','',300]],
 profile:[['name','姓名／暱稱（選填，報告用）','text','',100],['bio','個人簡介（選填）','textarea','',500],['date','預計畢業日期（自行設定）','date',''],['doubleGoal','雙主修目標學分（自行查證）','number',0,300],['doublePassed','雙主修已核准學分（手動填寫）','number',0,300]]
};
const localDay=()=>new Date().toLocaleDateString('sv-SE'),remaining=date=>date?Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(localDay()+'T00:00:00Z'))/86400000):null;
const sum=a=>a.reduce((s,v)=>s+v,0),fmt=v=>v===null?'—':v.toFixed(2);
const note=v=>'<div class="hubNote">'+esc(v)+'</div>';
const btn=(label,action)=>'<button type="button" data-hub-action="'+action+'">'+esc(label)+'</button>';
function metrics(entries){return '<div class="hubMetricGrid">'+entries.map(([v,n])=>'<div><small>'+esc(n)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'}
function toast(t){if($('hubStatus'))$('hubStatus').textContent=t}
function load(){try{const raw=storage.getItem('aeust-hub');state=raw?C.validate(JSON.parse(raw)):C.empty();readFailed=false}catch(_){state=C.empty();readFailed=true;toast('資料格式異常，已暫停儲存，請透過原帳號備份功能保留資料。')}}
function save(next){if(readFailed)throw Error('資料異常，暫停儲存');const valid=C.validate(next),raw=JSON.stringify(valid);if(parent!==window&&parent.GradCore&&parent.GraduationCloud){const current=parent.GradCore.snapshot(localStorage,parent.GraduationCloud.scope());parent.GradCore.validate({...current,'aeust-hub':raw})}storage.setItem('aeust-hub',raw);state=valid;toast('已儲存 · 登入時沿用原有 Firebase 同步');render()}
function download(data,name,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function id(){return typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)}
function line(k,r,sub,extra='',cls=''){return '<div class="hubItem '+cls+'"><div><b>'+esc(r.name)+'</b><small>'+esc(sub)+'</small>'+extra+'</div><div class="hubActions">'+(k==='tasks'?btn(r.done?'恢復待辦':'標為完成','toggle:'+r.id):'')+(k==='templates'?btn('匯出草稿','template:'+r.id):'')+btn('編輯','edit:'+k+':'+r.id)+btn('刪除','delete:'+k+':'+r.id)+'</div></div>'}
function list(items){return '<div class="hubList">'+(items.join('')||'<div class="hubEmpty">尚無紀錄</div>')+'</div>'}
function head(k,extra=''){return '<div class="hubHead"><h3>'+labels[k]+'</h3><div class="hubActions">'+extra+btn('＋ 新增','new:'+k)+'</div></div>'}
let scheduleMode=false,scheduleView='week',scheduleFilter='all',scheduleDay=1,showWeekend=true,showTeacher=true,showRoom=true,showSettings=false,showList=false,scheduleSelection=null;
const taipeiClock=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
function todayInfo(){const parts=Object.fromEntries(taipeiClock().map(p=>[p.type,p.value]));return {day:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(parts.weekday)+1,time:parts.hour+':'+parts.minute}}
function defaultScheduleTerm(){const now=new Date(),m=now.getMonth()+1,y=now.getFullYear()-1911-(m===1?1:0);return y+'-'+(m>=8||m===1?1:2)}
function scheduleLabel(value){return value.startsWith(C.planPrefix)?value.slice(C.planPrefix.length):value}
function selectedScheduleTerm(){return $('hubTermFilter')?.value??scheduleSelection??C.scheduleTerm(defaultScheduleTerm(),scheduleMode)}
function scheduleRows(){return state.schedule.filter(r=>r.term===selectedScheduleTerm())}
function choiceBtn(label,action,active){return '<button type="button" class="weekChoice" aria-pressed="'+active+'" data-hub-action="'+action+'">'+label+'</button>'}
function schedule(){
 const ctx=context(),today=todayInfo(),allTerms=[...new Set([C.scheduleTerm(defaultScheduleTerm(),scheduleMode),...state.schedule.filter(r=>r.term.startsWith(C.planPrefix)===scheduleMode).map(r=>r.term),...Array.from({length:8},(_,i)=>C.scheduleTerm((ctx.year+Math.floor(i/2))+'-'+(i%2+1),scheduleMode))])].sort().reverse();
 const chosen=preferredTerm??scheduleSelection??C.scheduleTerm(defaultScheduleTerm(),scheduleMode);preferredTerm=null;
 const filter=allTerms.includes(chosen)?chosen:allTerms[0];scheduleSelection=filter;
 const rows=state.schedule.filter(x=>x.term===filter),cl=C.conflicts(rows),shownDay=scheduleFilter==='today'?today.day:scheduleDay;
 const ord=Array.from({length:7},(_,i)=>i+1).filter(d=>scheduleFilter==='all'?(showWeekend||d<=5):d===shownDay);
 const m=scheduleLabel(filter).match(/^(\d{3})-?([12])$/),i=m?(Number(m[1])-ctx.year)*2+Number(m[2])-1:-1;
 const courses=scheduleMode?state.plans.filter(r=>r.term===i):ctx.rows.filter(r=>r.t===i&&[1,2,3,4].includes(r.s));
 const summary=C.scheduleCredits(rows,courses);
 const current=rows.filter(r=>r.day===today.day&&r.start<=today.time&&today.time<r.end),later=rows.filter(r=>r.day===today.day&&r.start>today.time).sort((a,b)=>a.start.localeCompare(b.start));
 const status=scheduleMode?'未來規劃 · 不計入正式畢業學分':current.length?'目前上課：'+current.map(r=>r.name).join('、'):later.length?'今日下一堂 '+later[0].start+' · '+later[0].name:rows.some(r=>r.day===today.day)?'今日課程已結束':'今天沒有排課';
 const visible=rows.filter(r=>ord.includes(r.day)).sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start));
 const gridRows=C.timetableRows(visible);
 // Consecutive slots of one course use a single block; overlapping courses stay individually editable.
 const cells=gridRows.map((p,j)=>'<tr><th scope="row"><b>'+esc(p.label)+'</b><small>'+p.start+'–'+p.end+'</small></th>'+ord.map(d=>{
  const rs=p.days[d-1],same=(q,r)=>q?.length===1&&q[0].id===r.id;
  if(rs.length===1&&same(gridRows[j-1]?.days[d-1],rs[0]))return '';
  let span=1;while(rs.length===1&&same(gridRows[j+span]?.days[d-1],rs[0]))span++;
  return '<td'+(span>1?' rowspan="'+span+'"':'')+'>'+ (rs.length?rs.map(r=>'<button type="button" class="weekCourse '+(cl.has(r.id)?'collision':'')+'" data-hub-action="edit:schedule:'+esc(r.id)+'"><b>'+esc(r.name)+'</b><small>'+esc(r.start+'–'+r.end)+'</small>'+(showRoom&&r.room?'<small>'+esc(r.room)+'</small>':'')+(showTeacher&&r.teacher?'<small>'+esc(r.teacher)+'</small>':'')+'</button>').join(''):'<button type="button" class="weekAdd" data-hub-action="slot:'+d+':'+j+'" aria-label="星期'+days[d-1]+' '+esc(p.label)+'新增課程">＋</button>')+'</td>';
 }).join('')+'</tr>').join('');
 const courseList=list(visible.map(r=>line('schedule',r,'週'+days[r.day-1]+' '+r.start+'–'+r.end+' · '+r.room+' · '+r.teacher,cl.has(r.id)?note('時段重疊'):'',cl.has(r.id)?'overdue':'')));
 return '<section class="scheduleWorkspace" aria-label="個人課表"><div class="scheduleTitle"><div><h3>我的課表</h3><div class="scheduleSummary"><span><b>'+summary.items.length+'</b> 門課</span><span><b>'+summary.credits+'</b> 學分</span><span>'+rows.length+' 個時段</span>'+(cl.size?'<span class="scheduleConflict">'+cl.size+' 個衝堂</span>':'')+'</div></div><div class="scheduleActions"><button type="button" data-hub-action="scheduleImport">匯入</button><button type="button" class="primary" data-hub-action="new:schedule">＋ 排課</button></div></div>'+
 '<div class="scheduleToolbar"><label class="termPicker"><span>學期</span><select id="hubTermFilter" aria-label="學期">'+allTerms.map(t=>'<option '+(t===filter?'selected':'')+' value="'+esc(t)+'">'+esc(scheduleLabel(t)||'未指定')+'</option>').join('')+'</select></label><div class="weekSwitch">'+choiceBtn('實際','scheduleMode:actual',!scheduleMode)+choiceBtn('規劃','scheduleMode:plan',scheduleMode)+'</div><div class="weekSwitch viewSwitch">'+choiceBtn('週課表','scheduleView:week',scheduleView==='week')+choiceBtn('每日','scheduleView:list',scheduleView==='list')+'</div><details id="weekSettings" class="weekOptions" '+(showSettings?'open':'')+'><summary>更多設定</summary><div class="weekOptionsPanel"><div class="weekSwitch">'+choiceBtn('全部','scheduleFilter:all',scheduleFilter==='all')+choiceBtn('今天','scheduleFilter:today',scheduleFilter==='today')+choiceBtn('指定星期','scheduleFilter:day',scheduleFilter==='day')+'</div>'+(scheduleFilter==='day'?'<label>星期<select id="weekDay" aria-label="指定星期">'+days.map((d,i)=>'<option value="'+(i+1)+'" '+(i+1===scheduleDay?'selected':'')+'>星期'+d+'</option>').join('')+'</select></label>':'')+'<div class="weekOptionChecks"><label><input type="checkbox" id="weekWeekend" '+(showWeekend?'checked':'')+'> 週末</label><label><input type="checkbox" id="weekRoom" '+(showRoom?'checked':'')+'> 教室</label><label><input type="checkbox" id="weekTeacher" '+(showTeacher?'checked':'')+'> 教師</label></div><div class="scheduleActions">'+btn('下載課表圖片','scheduleImage')+(scheduleMode?'':btn('匯出 ICS','scheduleIcs'))+'</div><details class="weekCreditDetails"><summary>學分明細</summary>'+ (summary.items.length?summary.items.map(r=>'<div class="weekCredit"><span>'+esc(r.name)+'</span><b>'+ (r.credits===null?'待比對':r.credits+' 學分')+'</b></div>').join(''):'<p>尚無排課</p>')+(summary.unknown?'<p>'+summary.unknown+' 門尚未唯一比對到課程紀錄，不計入學分。</p>':'')+'</details><small>節次為參考，請核對校方公告。</small></div></details></div>'+
 '<div class="scheduleNotice" role="status"><span class="scheduleDot"></span>'+esc(status)+(scheduleFilter!=='all'?'<button type="button" data-hub-action="scheduleFilter:all">顯示全部</button>':'')+'</div>'+
 (scheduleView==='week'?'<div class="hubTableWrap weekWrap"><table class="weekTable '+(ord.length===1?'single':'')+'"><thead><tr><th scope="col">節次</th>'+ord.map(d=>'<th scope="col" class="'+(d===today.day?'today':'')+'">週'+days[d-1]+'</th>').join('')+'</tr></thead><tbody>'+cells+'</tbody></table></div><small class="weekMobile">左右滑動課表，或切換每日。</small><details class="scheduleList" '+(showList?'open':'')+'><summary>課程明細與刪除 ('+visible.length+')</summary>'+courseList+'</details>':'<h4>每日課程</h4>'+courseList)+'</section>';
}
let importRun=0,importBusy=false,importPreview=null,preferredTerm=null;
function resetImport(){importRun++;importBusy=false;importPreview=null;const d=$('hubScheduleImport');if(d){$('hubImportText').value='';$('hubImportFile').value='';$('hubImportPreview').replaceChildren();$('hubImportMsg').textContent='';$('hubImportSave').disabled=true;$('hubImportAnalyze').disabled=false;$('hubImportOcr').disabled=false}}
function openScheduleImport(){resetImport();const chosen=scheduleLabel(selectedScheduleTerm());const now=new Date(),m=now.getMonth()+1,y=now.getFullYear()-1911-(m===1?1:0);$('hubImportTerm').value=chosen||y+'-'+(m>=8||m===1?1:2);$('hubImportPeriod').checked=true;$('hubScheduleImport').showModal()}
function previewSchedule(){try{
 const sourceTerms=C.scheduleSourceTerms($('hubImportText').value);if(sourceTerms.length===1&&$('hubImportTerm').value.trim().replace('-','')!==sourceTerms[0].replace('-',''))$('hubImportTerm').value=sourceTerms[0];
 const termLabel=$('hubImportTerm').value.trim(),ctx=context(),m=termLabel.match(/^(\d{3})-?([12])$/),i=m?(Number(m[1])-ctx.year)*2+Number(m[2])-1:-1;
 const courses=scheduleMode?state.plans.filter(r=>r.term===i).map(r=>({n:r.name,id:r.id})):ctx.rows.filter(r=>r.t===i&&[1,2,3,4].includes(r.s));
 const parsed=C.parseSchedule($('hubImportText').value,{term:termLabel,allowPeriod:$('hubImportPeriod').checked,courses});importPreview=parsed;
 const anyMatch=parsed.records.some(r=>r.matched);
 $('hubImportPreview').innerHTML=parsed.records.map(({record:r,matched,code},i)=>'<fieldset class="hubImportRow"><legend><label><input type="checkbox" class="hubImportPick" '+(!anyMatch||matched?'checked':'')+'> '+(matched?'已比對個人課程':'待核對')+(code?' · '+esc(code):'')+'</label></legend><div class="hubForm">'+defs.schedule.filter(f=>f[0]!=='term').map(f=>formField(f,r)).join('')+'</div></fieldset>').join('')+(parsed.warnings.length?'<details><summary>'+parsed.warnings.length+' 行未辨識（未匯入）</summary><ul>'+parsed.warnings.slice(0,100).map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul></details>':'');
 $('hubImportMsg').textContent='辨識 '+parsed.records.length+' 個時段，'+parsed.records.filter(x=>x.matched).length+' 個符合已匯入課程；'+parsed.warnings.length+' 行未辨識。未比對的課程仍可勾選。請核對所有欄位，再選擇儲存。';
 $('hubImportSave').disabled=!parsed.records.length;
 }catch(e){importPreview=null;$('hubImportPreview').replaceChildren();$('hubImportSave').disabled=true;$('hubImportMsg').textContent=e.message||'無法解析課表'}}
function invalidatePreview(){importPreview=null;$('hubImportPreview').replaceChildren();$('hubImportSave').disabled=true}
function applyScheduleImport(){if(!importPreview||importBusy)return;try{
 const termLabel=$('hubImportTerm').value.trim();
 const candidates=[...$('hubImportPreview').querySelectorAll('.hubImportRow')].filter(el=>el.querySelector('.hubImportPick').checked).map(el=>{const get=k=>el.querySelector('[name="'+k+'"]').value.trim();return {name:get('name'),term:C.scheduleTerm(termLabel,scheduleMode),day:Number(get('day')),start:get('start'),end:get('end'),room:get('room'),teacher:get('teacher')}});
 if(!candidates.length)throw Error('請先勾選要匯入的課程');
 const result=C.mergeSchedule(state.schedule,candidates,id);if(result.added){preferredTerm=C.scheduleTerm(termLabel,scheduleMode);save({...state,schedule:result.schedule})}
 $('hubScheduleImport').close();toast('匯入 '+result.added+' 個時段；略過 '+result.duplicates+' 筆重複。原有課表未刪除。');
 }catch(e){$('hubImportMsg').textContent=e.message||'匯入失敗'}}
function scheduleListColumn(canvas,g,col){
 const n=g.ys.length-1,rowH=96,width=col===3?1200:col===6?1100:col===5?340:col===2?300:190,c=document.createElement('canvas');c.width=width;c.height=n*rowH;
 const ctx=c.getContext('2d'),src=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
 for(let i=0;i<n;i++){
  const pad=Math.max(1,Math.round(canvas.width/800)),x=g.xs[col]+pad,y=g.ys[i]+pad,r=g.xs[col+1]-pad,b=g.ys[i+1]-pad;
  if(r<=x||b<=y)continue;
  const px=src.getImageData(x,y,r-x,b-y),w=px.width,h=px.height;let l=w,t=h,rr=-1,bb=-1;
  for(let j=0;j<h;j++)for(let k=0;k<w;k++){const a=(j*w+k)*4,gray=Math.min(px.data[a],px.data[a+1],px.data[a+2]);if(gray<145){l=Math.min(l,k);t=Math.min(t,j);rr=Math.max(rr,k);bb=Math.max(bb,j)}const v=Math.max(0,Math.min(255,Math.round((gray-20)*255/165)));px.data[a]=px.data[a+1]=px.data[a+2]=v;px.data[a+3]=255}
  if(rr<l||bb<t)continue;const tile=document.createElement('canvas');tile.width=w;tile.height=h;tile.getContext('2d').putImageData(px,0,0);
  const tw=rr-l+1,th=bb-t+1,scale=Math.min(5,(width-24)/tw,62/th),dw=tw*scale,dh=th*scale;
  ctx.drawImage(tile,l,t,tw,th,(width-dw)/2,i*rowH+(rowH-dh)/2,dw,dh);
 }
 return {canvas:c,rowH};
}
function scheduleOCRRows(data,count,rowH){
 const out=Array.from({length:count},()=>[]);for(const b of data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])for(const w of l.words||[]){if(!w.bbox)continue;const i=Math.floor((w.bbox.y0+w.bbox.y1)/2/rowH);if(i>=0&&i<count)out[i].push(w)}
 if(!out.some(a=>a.length)){const lines=String(data.text||'').trim().split(/\r?\n/).filter(x=>x.trim());return lines.length===count?lines:out.map(()=> '')}
 return out.map(a=>a.sort((a,b)=>a.bbox.x0-b.bbox.x0).map(w=>w.text).join(' '));
}
async function scheduleListOCR(canvas,g,worker,still){
 const n=g.ys.length-1,rows=Array.from({length:n},()=>Array(5).fill(''));
 // Only the actual course table: exclude portrait, student name, ID, and personal header.
 for(const [col,k,label,whitelist] of [[0,0,'學期','0123456789'],[2,1,'課號','0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'],[3,2,'課程名稱',''],[5,3,'授課教師',''],[6,4,'時間代碼與教室','']]){
  if(!still())return '';$('hubImportMsg').textContent='已辨識修課清單格線，正在讀取'+label+'…';
  const parts=scheduleListColumn(canvas,g,col);await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:whitelist,preserve_interword_spaces:'1'});
  const {data}=await worker.recognize(parts.canvas,{}, {blocks:true});if(!still())return '';
  const lines=scheduleOCRRows(data,n,parts.rowH);
  for(let i=0;i<n;i++){let v=String(lines[i]||'').normalize('NFKC').trim();if(k===0||k===1||k===3)v=v.replace(/\s+/g,'');else if(k===4)v=v.replace(/\s+/g,' ');else v=v.replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'');rows[i][k]=v.replace(/[\r\n\t]/g,' ')}
 }
 // Retry essential cells when an aligned column result is missing or malformed.
 for(let i=0;i<n;i++)for(const [col,k,whitelist,valid] of [[0,0,'0123456789',v=>/^\d{3}[12]$/.test(v)],[2,1,'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',v=>/^[A-Z0-9]{4,16}$/.test(v)],[3,2,'',v=>v.length>1],[5,3,'',v=>/[\u3400-\u9fff]/.test(v)]]){
  if(!still())return '';if(valid(rows[i][k]))continue;const part=scheduleListColumn(canvas,{xs:g.xs,ys:g.ys.slice(i,i+2)},col);
  await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:whitelist});const {data}=await worker.recognize(part.canvas);if(!still())return '';
  let v=String(data.text||'').normalize('NFKC').trim().replace(/[\r\n\t]/g,' ');if(k!==2)v=v.replace(/\s+/g,'');if(valid(v))rows[i][k]=v;
 }
 for(let i=0;i<n;i++){if(!still())return '';if(C.decodeScheduleCodes(rows[i][4]))continue;
  const part=scheduleListColumn(canvas,{xs:g.xs,ys:g.ys.slice(i,i+2)},6);await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:''});const {data}=await worker.recognize(part.canvas);if(!still())return '';
  const v=String(data.text||'').normalize('NFKC').trim().replace(/\s+/g,' ');if(C.decodeScheduleCodes(v)||!rows[i][4])rows[i][4]=v;
 }
 return ['學期\t課號\t課程名稱\t授課教師\t上課時間[教室]',...rows.map(r=>r.join('\t'))].join('\n');
}
async function scheduleImageCanvas(file){
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas'),scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas}finally{URL.revokeObjectURL(url)}
}

async function readScheduleImage(){if(importBusy)return;const file=$('hubImportFile').files[0];if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){$('hubImportMsg').textContent='請選擇 12 MB 以內的 PNG、JPG 或 WebP 圖片';return}
 const run=++importRun,still=()=>run===importRun&&$('hubScheduleImport').open;importBusy=true;invalidatePreview();$('hubImportAnalyze').disabled=true;$('hubImportOcr').disabled=true;let worker;
 try{$('hubImportMsg').textContent='正在下載 OCR 模型（圖片不會上傳）…';const T=await root.loadOcr();if(!still())return;
 worker=await T.createWorker(['chi_tra','eng'],1,{logger:m=>{if(still()&&m.status==='recognizing text')$('hubImportMsg').textContent='正在辨識課表 '+Math.round(m.progress*100)+'%'}});
 if(!still())return;const canvas=await scheduleImageCanvas(file);if(!still())return;
 const g=C.scheduleListGeometry(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 if(g){const raw=await scheduleListOCR(canvas,g,worker,still);if(!still())return;$('hubImportText').value=raw;$('hubImportPeriod').checked=true}
 else {await worker.setParameters({preserve_interword_spaces:'1',tessedit_char_whitelist:''});const {data}=await worker.recognize(canvas,{}, {blocks:true});if(!still())return;$('hubImportText').value=C.ocrScheduleGrid(data.blocks)||data.text||'';}
 previewSchedule();if(!importPreview?.records.length)$('hubImportMsg').textContent+=' 可直接修正辨識文字，或改貼學校課程列表。';
 }catch(e){if(still())$('hubImportMsg').textContent='圖片辨識失敗，請改用貼上文字或重新選取圖片。'}
 finally{if(worker)try{await worker.terminate()}catch{}if(still()){importBusy=false;$('hubImportAnalyze').disabled=false;$('hubImportOcr').disabled=false}}
}
function mountScheduleImport(){
 const d=$('hubScheduleImport');
 $('hubImportClose').onclick=()=>d.close();d.addEventListener('close',resetImport);
 $('hubImportAnalyze').onclick=previewSchedule;$('hubImportOcr').onclick=readScheduleImage;$('hubImportSave').onclick=applyScheduleImport;
 for(const k of ['hubImportText','hubImportTerm','hubImportPeriod'])$(k).addEventListener('input',invalidatePreview);
 $('hubImportFile').addEventListener('change',()=>{if(!importBusy)invalidatePreview()});
}

function plans(){
 const ctx=context(),res=C.planEstimate(ctx.rows,ctx.req,state.plans,ctx.custom,term),goal=sum(ctx.req),passed=ctx.rows.filter(r=>r.s===2).length;
 const warnings=[];if(res.blocked.length)warnings.push('先修未確認：'+res.blocked.map(r=>r.name).join('、'));if(res.duplicate.length)warnings.push('已存在／重複，未重複計入：'+res.duplicate.map(r=>r.name).join('、'));
 if(res.selected.some(r=>!ctx.custom&&r.cat===1&&(r.area<0||r.area>3)))warnings.push('部分核心通識未指定領域，請確認。');
 const focus=state.plans.filter(r=>r.term===term),profile=state.profile,minorPlans=res.selected.filter(r=>r.cat===6&&r.minorType!=='待確認').reduce((n,r)=>n+r.credits,0),minorPass=ctx.rows.filter(r=>r.k===6&&[1,2,4].includes(r.s)&&(r.im==='必修'||r.im==='選修'||r.im==null&&(r.code==='1IM1065'||r.n==='工業管理導論'))).reduce((n,r)=>n+r.u,0);
 return head('plans')+'<label>規劃學期 <select id="hubPlanTerm">'+terms.map((x,i)=>'<option value="'+i+'" '+(i===term?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+metrics([[res.credits,'新增預排學分'],[sum(res.after)+' / '+(goal||'—'),'主修含預排'],[goal?sum(res.missing):'—','預估尚缺'],[minorPass+minorPlans+' / '+ctx.minorGoal,'輔系含預排']])+note(goal?'本試算先納入原有已通過、在修及預排，再加上所選學期未重複且先修已確認的課程。學分不足不代表一定延畢；尚需核對指定必修、領域及畢業門檻。':'尚未設定主修目標，請先完成學分設定。')+warnings.map(note).join('')+'<h4>建議優先補足類別</h4>'+list(res.missing.map((v,i)=>v?'<div class="hubItem"><b>'+cats[i]+'</b><span>缺 '+v+' 學分</span></div>':'').filter(Boolean))+
 '<h4>本學期規劃</h4>'+list(focus.map(r=>line('plans',r,cats[r.cat]+' · '+r.credits+' 學分'+(r.prereq?' · 先修：'+r.prereq:''),r.prereq&&!r.prereqOk?note('先修未確認，不計入試算'):'',r.prereq&&!r.prereqOk?'overdue':'')))+metrics([[profile.doublePassed+' / '+(profile.doubleGoal||'—'),'雙主修已認列'],[profile.date?Math.max(0,remaining(profile.date)):'—','畢業倒數日（自行設定）']])+btn('設定雙主修與畢業日期','profile')+note('規劃不會自動加進正式修課清單、也不代為選課。雙主修為自行記錄，非校方認列。');
}
function tasks(){let rows=[...state.tasks].sort((a,b)=>Number(a.done)-Number(b.done)||(a.date||'9999').localeCompare(b.date||'9999'));let due=rows.filter(r=>!r.done&&r.date&&remaining(r.date)<=7);return head('tasks',btn('匯出行事曆 ICS','calendar'))+metrics([[rows.filter(r=>!r.done).length,'未完成'],[due.length,'七天內或逾期'],[rows.filter(r=>r.done).length,'已完成']])+note('提醒在本網站顯示；匯出 ICS 可自行匯入 Google Calendar 或手機行事曆，未設定背景推播。')+list(rows.map(r=>line('tasks',r,r.kind+' · '+(r.date||'未設定日期')+' · '+(r.done?'已完成':r.date&&remaining(r.date)<0?'已逾期':r.date&&remaining(r.date)<=7?'即將截止':'待辦')+(r.note?' · '+r.note:''),'',!r.done&&r.date&&remaining(r.date)<0?'overdue':'')))}
function portfolio(){return head('portfolio',btn('匯出學習歷程 CSV','portfolioCsv')+btn('列印／PDF 履歷','resume'))+metrics(['證照','競賽','專題','助教'].map(k=>[state.portfolio.filter(r=>r.kind===k).length,k]))+note('資料由本人輸入，不預設寫入任何個人成果；證明附件可繼續使用原有畢業門檻的認列紀錄與附件功能。')+list([...state.portfolio].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>line('portfolio',r,[r.kind,r.date,r.org,r.result,r.note].filter(Boolean).join(' · '))))}
function tracking(){return head('tracking')+note('用於追蹤程序，不會直接加計已認列學分。取得校方核准後，請更新正式課程紀錄。')+list(state.tracking.map(r=>line('tracking',r,r.kind+' · '+r.credits+' 學分 · '+r.status+' · '+r.note)))}
function opportunities(){const a=context().average;return head('opportunities')+'<div class="hubLinks"><a target="_blank" rel="noopener noreferrer" href="https://sa.aeust.edu.tw/">學務處獎助／活動公告 ↗</a><a target="_blank" rel="noopener noreferrer" href="https://acea.aeust.edu.tw/">教務公告 ↗</a><a target="_blank" rel="noopener noreferrer" href="https://sa.aeust.edu.tw/p/412-1006-2601.php">獎助學金申請詢問 ↗</a></div>'+note('由學生加入公開公告的條件與截止日期。只比較已匯入平均成績，其他資格須逐項核對，不代表符合資格或已申請。')+list(state.opportunities.map(r=>line('opportunities',r,r.kind+' · '+(r.date||'未填日期')+' · '+r.status+' · '+r.note,(r.minimum?note(a===null?'目前無平均資料':a>=r.minimum?'試算平均達公告門檻（仍需核對其他條件）':'試算平均未達輸入門檻'):'')+(r.link?'<a href="'+esc(r.link)+'" target="_blank" rel="noopener noreferrer">公告來源 ↗</a>':''))))}
function tools(){const ctx=context(),profile=state.profile;return '<div class="hubHead"><h3>報告、試算與設定</h3>'+btn('編輯個人設定','profile')+'</div>'+metrics([[fmt(ctx.average),'已匯入平均'],[ctx.credits,'已分析學分'],[profile.date?Math.max(0,remaining(profile.date)):'—','距預計畢業日']])+'<h4>目標成績試算</h4><div class="hubForm"><label>已取得成績（加權平均）<input type="number" id="hubCurrent" min="0" max="100" value="80"></label><label>已完成配分 %<input type="number" id="hubWeight" min="0" max="99" value="50"></label><label>目標科目成績<input type="number" id="hubTarget" min="0" max="100" value="85"></label><label>未完成部分所需平均<output id="hubRequired">—</output></label><label>歷年目標平均<input type="number" id="hubOverallTarget" min="0" max="100" value="85"></label><label>未來新增學分<input type="number" id="hubAdditional" min="1" max="300" value="20"></label><label>未來課程所需平均<output id="hubOverallRequired">—</output></label></div>'+btn('重新試算','calc')+'<h4>資料備份及報告</h4><div class="hubActions">'+btn('學期成果報告／PDF','report')+btn('匯出學生管理 JSON','backup')+btn('匯出學期分析 CSV','gradeCsv')+btn('匯入學生管理備份','restore')+btn(dark?'淺色模式':'學生管理深色模式','theme')+'</div><input id="hubRestore" type="file" accept=".json,application/json" hidden>'+note('備份包含個人資料，僅下載至裝置。完整帳號資料及歷史衝突版本仍由底部「資料與同步設定」處理。') }
function templates(){return head('templates')+note('這是公開課程範本草稿管理工具，僅儲存於目前帳號，不會直接修改公共網站、其他學生的資料或賦予任何管理員權限。正式公開前需校方規定及 GitHub 維護者審核。')+list(state.templates.map(r=>line('templates',r,r.year+' 年度 · '+r.rev+' · '+r.goals.join(' / ')+' 學分',r.link?'<a href="'+esc(r.link)+'" target="_blank" rel="noopener noreferrer">規則來源 ↗</a>':'')))+'<h4>問題回報與更新</h4><div class="hubLinks"><a href="https://github.com/rgwvb/personal-website/issues" target="_blank" rel="noopener noreferrer">GitHub 問題回報 ↗</a><a href="https://github.com/rgwvb/personal-website/commits/main/graduation/" target="_blank" rel="noopener noreferrer">版本紀錄 ↗</a><a href="https://portal.aeust.edu.tw/?QueryMode=P&amp;mode=Query&amp;pname=CosQuery&amp;sid=CosQuery" target="_blank" rel="noopener noreferrer">官方課程計畫表 ↗</a></div>'+note('回報請勿張貼成績單、學號、個資或登入資訊。未啟用全站分析追蹤或跨帳號管理後台。')}
const views={schedule,plans,tasks,portfolio,tracking,opportunities,tools,templates};
function render(){if(!$('hubBody'))return;if($('hubMoreNav'))$('hubMoreNav').value=['schedule','plans','tasks'].includes(tab)?'':tab;document.querySelectorAll('[data-hub-tab]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.hubTab===tab))});$('hubBody').innerHTML=views[tab]();$('hubOverview').textContent=state.tasks.filter(r=>!r.done).length+' 筆待辦 · '+state.portfolio.length+' 筆學習歷程';if(tab==='tools')calc()}
function openTab(next){if(!storage||!state||!$('hubBody')||!Object.prototype.hasOwnProperty.call(views,next))return false;if(tab!==next){tab=next;toast('');render()}return true}
function formField(f,r){const [k,l,type,def,opt,min]=f;const v=r[k]??def, name=' name="'+k+'"', required=k==='name'||k==='rev'?' required':'';
 if(type==='select')return '<label>'+esc(l)+'<select'+name+'>'+opt.map(a=>{const [x,t]=Array.isArray(a)?a:[a,a];return '<option value="'+esc(x)+'" '+(String(v)===String(x)?'selected':'')+'>'+esc(t)+'</option>'}).join('')+'</select></label>';
 if(type==='checkbox')return '<label class="wide"><span>'+esc(l)+'</span><input type="checkbox"'+name+(v?' checked':'')+'></label>';
 if(type==='textarea')return '<label class="wide">'+esc(l)+'<textarea'+name+' maxlength="'+opt+'">'+esc(v)+'</textarea></label>';
 return '<label>'+esc(l)+'<input'+name+' type="'+type+'" value="'+esc(v)+'"'+required+(type==='number'?' min="'+(min??0)+'" max="'+opt+'" step="1"':type==='text'||type==='url'?' maxlength="'+opt+'"':'')+'></label>';
}
function openForm(k,r){editing={k,id:r?.id??null,planned:k==='schedule'&&(r?.id?r.term.startsWith(C.planPrefix):scheduleMode)};let item=r??{};if(k==='schedule')item={...item,term:scheduleLabel(item.term??selectedScheduleTerm())};if(k==='templates'&&r)item={...r,...Object.fromEntries(r.goals.map((v,i)=>['goal'+i,v]))};$('hubDialogTitle').textContent=k==='profile'?'個人設定':(r?.id?'編輯':'新增')+labels[k];$('hubFields').innerHTML=defs[k].map(f=>formField(f,item)).join('');$('hubDialogMessage').textContent='';$('hubDialog').showModal()}
function submit(e){e.preventDefault();if(!editing)return;try{const {k,id:old,planned}=editing;const form=new FormData(e.target),item={};for(const [key,,type,def] of defs[k]){item[key]=type==='checkbox'?form.has(key):type==='number'||type==='select'&&typeof def==='number'?Number(form.get(key)):String(form.get(key)??'').trim()}if(k==='schedule'){if(!item.term)throw Error('請填寫學期');item.term=C.scheduleTerm(item.term,planned);preferredTerm=item.term}let next=structuredClone(state);if(k==='profile')next.profile=item;else{if(k==='templates'){item.goals=Array.from({length:5},(_,i)=>item['goal'+i]);for(let i=0;i<5;i++)delete item['goal'+i]}item.id=old??id();const idx=next[k].findIndex(r=>r.id===item.id);if(idx>=0)next[k][idx]=item;else next[k].push(item)}save(next);$('hubDialog').close()}catch(err){$('hubDialogMessage').textContent=err.message||'無法儲存，請核對欄位。'}}
function scoreText(v){return v===null?'請核對輸入':v>100?'需 '+v.toFixed(1)+' 分（超出 100）':v<=0?'目標已達試算門檻':v.toFixed(2)+' 分'}
function calc(){const val=id=>{const x=$(id);return x.value===''?NaN:+x.value};$('hubRequired').textContent=scoreText(C.requiredScore(val('hubCurrent'),val('hubWeight'),val('hubTarget')));const ctx=context();$('hubOverallRequired').textContent=scoreText(ctx.average===null?null:C.averageNeeded(ctx.average,ctx.credits,val('hubAdditional'),val('hubOverallTarget')))}
function csv(rows){return '\ufeff'+rows.map(row=>row.map(cell=>{let s=String(cell??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n')}
function calendar(){const safe=x=>String(x).replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(',','\\,').replaceAll(';','\\;');const entries=state.tasks.filter(r=>r.date&&!r.done);const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Student Hub//Tasks//ZH','CALSCALE:GREGORIAN'];for(const r of entries){lines.push('BEGIN:VEVENT','UID:'+r.id+'@graduation.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+r.date.replaceAll('-',''),'SUMMARY:'+safe(r.name),'DESCRIPTION:'+safe(r.note),'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+safe(r.name),'END:VALARM','END:VEVENT')}lines.push('END:VCALENDAR');download(lines.join('\r\n')+'\r\n','學生待辦.ics','text/calendar;charset=utf-8')}
function scheduleIcs(){const filter=$('hubTermFilter')?.value??'',rs=state.schedule.filter(r=>r.term===filter);const safe=x=>String(x).replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(',','\\,').replaceAll(';','\\;');const now=new Date(),base=new Date(now.getFullYear(),now.getMonth(),now.getDate());base.setDate(base.getDate()+((8-base.getDay())%7||7));const date=d=>d.toLocaleDateString('sv-SE').replaceAll('-','');const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Student Hub//Schedule//ZH','CALSCALE:GREGORIAN'];for(const r of rs){const d=new Date(base);d.setDate(d.getDate()+r.day-1);const value=t=>date(d)+'T'+t.replace(':','')+'00';lines.push('BEGIN:VEVENT','UID:'+r.id+'-'+date(d)+'@graduation.local','DTSTAMP:'+stamp,'DTSTART:'+value(r.start),'DTEND:'+value(r.end),'SUMMARY:'+safe(r.name),'LOCATION:'+safe(r.room),'DESCRIPTION:'+safe(r.teacher),'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:'+safe(r.name),'END:VALARM','END:VEVENT')}lines.push('END:VCALENDAR');download(lines.join('\r\n')+'\r\n','下週課表.ics','text/calendar;charset=utf-8')}
function scheduleImage(){const filter=$('hubTermFilter')?.value??'',rs=state.schedule.filter(r=>r.term===filter);let by=days.map((_,i)=>rs.filter(r=>r.day===i+1).sort((a,b)=>a.start.localeCompare(b.start)));let ca=document.createElement('canvas');ca.width=1200;ca.height=140+Math.max(1,...by.map(r=>r.length))*132;const c=ca.getContext('2d');c.fillStyle='#f1f5fa';c.fillRect(0,0,ca.width,ca.height);c.fillStyle='#183d62';c.font='bold 32px sans-serif';c.fillText('我的課表 '+filter,24,52);const w=164;by.forEach((list,i)=>{let x=24+i*w;c.fillStyle='#183d62';c.font='bold 20px sans-serif';c.fillText('週'+days[i],x+10,96);list.forEach((r,j)=>{let y=116+j*132;c.fillStyle='#dbe9fb';c.fillRect(x,y,w-10,118);c.fillStyle='#183d62';c.font='17px sans-serif';c.fillText(r.start+'–'+r.end,x+7,y+25,w-24);c.font='bold 19px sans-serif';c.fillText(r.name,x+7,y+52,w-24);c.font='15px sans-serif';c.fillText(r.room,x+7,y+78,w-24);c.fillText(r.teacher,x+7,y+100,w-24)})});ca.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='個人課表.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},'image/png')}
function printReport(resume){const ctx=context();const p=$('hubPrintReport');p.innerHTML='<h1>'+ (resume?'個人學習歷程':'學期學習成果報告')+'</h1><p>'+esc(state.profile.name)+'</p><p>'+esc(state.profile.bio)+'</p>'+(!resume?'<h2>成績試算</h2><p>加權平均 '+fmt(ctx.average)+' ／ GPA '+fmt(ctx.gpa)+' ／ 計入學分 '+ctx.credits+'</p><p>依已匯入資料試算，非校方正式成績。</p>':'')+'<h2>學習歷程</h2>'+state.portfolio.map(r=>'<article><b>'+esc(r.name)+'</b><p>'+esc([r.kind,r.date,r.org,r.result,r.note].filter(Boolean).join(' · '))+'</p></article>').join('');document.body.classList.add('hub-printing');window.print();document.body.classList.remove('hub-printing');p.innerHTML=''}
async function restore(file){try{if(!file||file.size>500000)throw Error('請選 500 KB 以下的備份');const b=JSON.parse(await file.text());if(b.type!=='AEUST-student-hub-v1')throw Error('備份格式不符');const v=C.validate(b.data);if(!confirm('匯入將取代學生管理資料，不會取代原有課程及畢業門檻。確定？'))return;download(JSON.stringify({type:'AEUST-student-hub-v1',data:state}),'學生管理-匯入前備份.json','application/json');save(v)}catch(e){toast(e.message||'匯入失敗')}}
function actions(event){const b=event.target.closest('[data-hub-action]');if(!b)return;const [action,k,r]=b.dataset.hubAction.split(':');try{
 if(action==='new')openForm(k,k==='plans'?{term}:k==='schedule'?{term:selectedScheduleTerm()}:null);
 else if(action==='scheduleMode'){scheduleMode=k==='plan';scheduleSelection=null;render()}
 else if(action==='scheduleView'){scheduleView=k;render()}
 else if(action==='scheduleFilter'){showSettings=!!$('weekSettings')?.open;scheduleFilter=k;render()}
 else if(action==='slot'){const today=todayInfo(),d=scheduleFilter==='today'?today.day:scheduleDay;const visible=scheduleRows().filter(x=>scheduleFilter==='all'?(showWeekend||x.day<=5):x.day===d);const p=C.timetableRows(visible)[Number(r)];if(p)openForm('schedule',{term:selectedScheduleTerm(),day:Number(k),start:p.start,end:p.end})}
 else if(action==='edit')openForm(k,state[k].find(x=>x.id===r));
 else if(action==='delete'){if(confirm('確定刪除這筆紀錄？')){const next=structuredClone(state);next[k]=next[k].filter(x=>x.id!==r);save(next)}}
 else if(action==='toggle'){const next=structuredClone(state);const item=next.tasks.find(x=>x.id===k);if(item){item.done=!item.done;save(next)}}
 else if(action==='profile')openForm('profile',state.profile);
 else if(action==='calc')calc();
 else if(action==='calendar')calendar();
 else if(action==='scheduleImport')openScheduleImport();
 else if(action==='scheduleImage')scheduleImage();
 else if(action==='scheduleIcs')scheduleIcs();
 else if(action==='portfolioCsv')download(csv([['分類','名稱','日期','單位','成果','說明'],...state.portfolio.map(r=>[r.kind,r.name,r.date,r.org,r.result,r.note])]),'學習歷程.csv','text/csv');
 else if(action==='gradeCsv'){const ctx=context();download(csv([['學期','加權平均','GPA','納入學分'],...ctx.termStats.map((r,i)=>[ctx.year+Math.floor(i/2)+'-'+(i%2+1),fmt(r.average),fmt(r.gpa),r.credits])]),'學期成績分析.csv','text/csv')}
 else if(action==='report'||action==='resume')printReport(action==='resume');
 else if(action==='backup')download(JSON.stringify({type:'AEUST-student-hub-v1',data:state},null,2),'學生管理備份.json','application/json');
 else if(action==='restore')$('hubRestore').click();
 else if(action==='theme'){dark=!dark;$('studentHub').classList.toggle('hubDark',dark);render()}
 else if(action==='template'){const t=state.templates.find(x=>x.id===k);if(t)download(JSON.stringify({type:'AEUST-public-template-draft',year:t.year,department:t.name,version:t.rev,source:t.link,goals:t.goals,note:t.note},null,2),'公開課程範本草稿.json','application/json')}
 }catch(err){toast(err.message||'操作失敗')}}
function mount(s,getContext){storage=s;context=getContext;load();$('studentHub').innerHTML= '<div class="hubNavigation"><div class="hubTabs" role="tablist" aria-label="學生管理功能">'+Object.entries(labels).slice(0,3).map(([k,l])=>'<button type="button" role="tab" aria-selected="false" data-hub-tab="'+k+'">'+l+'</button>').join('')+'</div><select id="hubMoreNav" aria-label="其他學生功能"><option value="">更多功能</option>'+Object.entries(labels).slice(3).map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join('')+'</select></div><span id="hubOverview" hidden></span><div id="hubStatus" role="status" aria-live="polite"></div><div id="hubBody"></div>';
 $('studentHub').addEventListener('click',e=>{const b=e.target.closest('[data-hub-tab]');if(b){tab=b.dataset.hubTab;toast('');render()}else actions(e)});
 $('studentHub').addEventListener('change',e=>{if(e.target.id==='hubMoreNav'&&Object.prototype.hasOwnProperty.call(views,e.target.value)){tab=e.target.value;toast('');render()}if(e.target.id==='hubPlanTerm'){term=+e.target.value;render()}if(e.target.id==='hubTermFilter'){scheduleSelection=e.target.value;render()}if(e.target.id==='weekDay'){scheduleDay=+e.target.value;render()}if(e.target.id==='weekWeekend'){showSettings=true;showWeekend=e.target.checked;render()}if(e.target.id==='weekRoom'){showSettings=true;showRoom=e.target.checked;render()}if(e.target.id==='weekTeacher'){showSettings=true;showTeacher=e.target.checked;render()}if(e.target.id==='hubRestore'){restore(e.target.files[0]);e.target.value=''}});
 $('studentHub').addEventListener('input',e=>{if(tab==='tools'&&e.target.type==='number')calc()});
 mountScheduleImport();$('hubForm').addEventListener('submit',submit);$('hubDialogCancel').onclick=()=>$('hubDialog').close();$('hubDialog').addEventListener('close',()=>{editing=null});if(readFailed)toast('學生管理資料異常，已暫停儲存；原資料未修改。');render()}
root.HubUI={mount,openTab,refresh(){if(storage){if($('hubScheduleImport')?.open)$('hubScheduleImport').close();load();render()}},updateContext(){if(storage&&(tab==='plans'||tab==='opportunities'||tab==='schedule'))render()},editing:()=>!!editing||!!$('hubScheduleImport')?.open};
})(window);
