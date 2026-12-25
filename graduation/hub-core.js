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
const api={empty,validate,conflicts,planEstimate,requiredScore,averageNeeded,kinds};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HubCore=api;
})(typeof window==='undefined'?globalThis:window);
