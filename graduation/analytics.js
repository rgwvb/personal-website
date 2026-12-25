(function(root){
'use strict';
const numberGrade=v=>{
 if(typeof v!=='string')return null;
 const s=v.normalize('NFKC').trim();
 if(!/^\d+(?:\.\d+)?$/.test(s))return null;
 const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=100?n:null;
};
const points=n=>n>=80?4:n>=70?3:n>=60?2:n>=50?1:0;
const bucket=()=>({credits:0,weighted:0,pointSum:0,count:0,failed:0,failedCredits:0,missing:0,qualitative:0});
function summarize(rows){
 const all=bucket(),terms=Array.from({length:8},bucket);
 for(const r of rows){
  if(!r||!Number.isInteger(r.t)||r.t<0||r.t>7||!Number.isInteger(r.u)||r.u<=0||r.u>12||![2,3].includes(r.s))continue;
  const grade=numberGrade(r.grade);
  for(const b of [all,terms[r.t]]){
   if(grade===null){
    if(typeof r.grade==='string'&&/^(通過|及格|未通過|不及格)$/.test(r.grade.trim()))b.qualitative++;
    else b.missing++;
    continue;
   }
   b.credits+=r.u;b.weighted+=r.u*grade;b.pointSum+=r.u*points(grade);b.count++;
   if(grade<60){b.failed++;b.failedCredits+=r.u}
  }
 }
 const finish=b=>({...b,average:b.credits?b.weighted/b.credits:null,gpa:b.credits?b.pointSum/b.credits:null});
 return {all:finish(all),terms:terms.map(finish)};
}
const api={summarize,numberGrade,points};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GradAnalytics=api;
})(typeof window==='undefined'?globalThis:window);
