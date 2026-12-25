(function(root){
'use strict';
const KEYS=['aeust-general','aeust-settings','aeust-credits','aeust-creditsAudit','aeust-creditsminorTarget','hank113mine','hank113mineAudit','hank113mineminorTarget','aeust-hub'];
const MAX=2600000,CHUNK=150000,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function validate(data){
 if(!object(data)||Object.keys(data).some(k=>!KEYS.includes(k)))throw Error('同步資料格式不符');
 const ordered={};for(const k of KEYS){if(!own(data,k))continue;const raw=data[k];if(typeof raw!=='string')throw Error('欄位格式錯誤');let v=JSON.parse(raw);
 if(k==='aeust-hub'){const hub=typeof module!=='undefined'&&module.exports?require('./hub-core.js'):root.HubCore;if(!hub)throw Error('學生管理模組未載入');hub.validate(v)}
 else if(k==='aeust-general'){if(typeof v!=='boolean')throw Error('模式錯誤')}
 else if(k==='aeust-settings'){if(!object(v)||typeof v.dept!=='string'||v.dept.length>40||!int(v.year,100,150)||!Array.isArray(v.goals)||v.goals.length!==5||!v.goals.every(x=>int(x,0,300)))throw Error('學系設定錯誤')}
 else if(k.endsWith('minorTarget')){if(!int(v,20,100))throw Error('輔系目標錯誤')}
 else if(k.endsWith('Audit')){
 if(!object(v)||!Array.isArray(v.logs)||!Array.isArray(v.courses)||!v.logs.every(l=>object(l)&&int(l.k,0,5)&&int(l.s,0,3)&&typeof l.name==='string'&&typeof l.date==='string'&&Number.isFinite(l.h)&&l.h>=0&&(!l.file||typeof l.file==='string'&&/^data:(image\/(png|jpeg)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(l.file)))||!v.courses.every(c=>Array.isArray(c)&&typeof c[0]==='string'&&int(c[1],0,3)))throw Error('畢業門檻格式錯誤');
 if(v.social){const s=v.social;if(!object(s)||!['orientation','engagement','volunteer','course'].every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<=9999)||!int(s.course,0,100)||!['reflection','official'].every(k=>['yes','no'].includes(s[k]))||(s.date!=null&&typeof s.date!=='string'))throw Error('社會實踐格式錯誤')}
 }else if(!Array.isArray(v)||v.length>10000||!v.every(x=>object(x)&&typeof x.n==='string'&&x.n.length>0&&x.n.length<=200&&int(x.u,0,12)&&int(x.t,0,7)&&int(x.k,0,6)&&int(x.s,0,4)&&(x.g==null||int(x.g,0,11))&&(x.id==null||typeof x.id==='string'&&/^[A-Za-z0-9_-]+$/.test(x.id))&&['grade','actual','mid','code','im','dir'].every(p=>x[p]==null||typeof x[p]==='string')&&(x.im==null||['必修','選修','待確認'].includes(x.im))))throw Error('課程資料格式錯誤');
 ordered[k]=raw}
 if(new TextEncoder().encode(JSON.stringify(ordered)).length>MAX)throw Error('資料超過同步容量，請縮小附件並先備份');return ordered
}
const snapshot=(storage,prefix='')=>validate(Object.fromEntries(KEYS.map(k=>[k,storage.getItem(prefix+k)]).filter(([,v])=>v!==null)));
function apply(storage,prefix,data){const v=validate(data),before=snapshot(storage,prefix);try{for(const k of KEYS){if(own(v,k))storage.setItem(prefix+k,v[k]);else storage.removeItem(prefix+k)}}catch(e){for(const k of KEYS){if(own(before,k))storage.setItem(prefix+k,before[k]);else storage.removeItem(prefix+k)}throw e}}
async function hash(data){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(validate(data))));return [...new Uint8Array(b)].map(n=>n.toString(16).padStart(2,'0')).join('')}
async function encode(data){const s=JSON.stringify(validate(data)),chunks=[];let i=0;while(i<s.length){let end=Math.min(i+CHUNK,s.length);if(end<s.length&&/[\uD800-\uDBFF]/.test(s[end-1]))end--;chunks.push(s.slice(i,end));i=end}return{hash:await hash(data),chunks}}
async function decode(h,chunks){if(!h||h.schema!==1||!int(h.count,1,18)||chunks.length!==h.count||!chunks.every(x=>typeof x==='string')||!/^[a-f0-9]{64}$/.test(h.hash))throw Error('雲端資料格式不符');const data=validate(JSON.parse(chunks.join('')));if(await hash(data)!==h.hash)throw Error('雲端資料校驗失敗');return data}
function decide(local,remote,base,empty){if(local===remote)return 'equal';if(!remote)return base?'conflict':empty?'idle':'push';if(!base)return empty?'pull':'conflict';if(local===base)return 'pull';if(remote===base)return 'push';return 'conflict'}
const api={KEYS,validate,snapshot,apply,hash,encode,decode,decide};if(typeof module!=='undefined')module.exports=api;else root.GradCore=api;
})(typeof window==='undefined'?globalThis:window);
