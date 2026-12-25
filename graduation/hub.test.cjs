const assert=require('node:assert/strict'),H=require('./hub-core'),C=require('./cloud-core');global.crypto=require('crypto').webcrypto;
(async()=>{
 const data=H.empty(); assert.deepEqual(H.validate(data),data);
 data.schedule=[{id:'a',name:'A',term:'115-2',day:1,start:'08:00',end:'09:00',room:'',teacher:''},{id:'b',name:'B',term:'115-2',day:1,start:'08:30',end:'09:30',room:'',teacher:''},{id:'c',name:'C',term:'115-2',day:1,start:'09:30',end:'10:00',room:'',teacher:''}];
 assert.deepEqual([...H.conflicts(data.schedule)],['a','b']);
 data.schedule[2].term='116-1';assert.deepEqual([...H.conflicts(data.schedule)],['a','b']);
 data.tasks=[{id:'t',name:'作業',date:'2027-01-01',kind:'作業',done:false,note:'測試'}];
 data.plans=[{id:'p',name:'C',term:2,credits:3,cat:3,prereq:'',prereqOk:false,note:'',minorType:'待確認',area:-1},{id:'q',name:'D',term:2,credits:3,cat:3,prereq:'A',prereqOk:false,note:'',minorType:'待確認',area:-1},{id:'r',name:'A',term:2,credits:3,cat:3,prereq:'',prereqOk:false,note:'',minorType:'待確認',area:-1}];
 assert.deepEqual(H.validate(data),data);
 const plan=H.planEstimate([{n:'A',t:0,u:3,k:3,s:2}], [12,8,8,58,42],data.plans,true,2);assert.equal(plan.credits,3);assert.equal(plan.after[3],6);assert.equal(plan.blocked.length,1);assert.equal(plan.duplicate.length,1);
 assert.equal(H.requiredScore(80,50,85),90);assert.equal(H.requiredScore(80,100,85),null);assert.equal(H.averageNeeded(80,10,10,85),90);
 let raw={'aeust-hub':JSON.stringify(data),'aeust-general':'true'};const encoded=await C.encode(raw);assert.deepEqual(await C.decode({schema:1,count:encoded.chunks.length,hash:encoded.hash},encoded.chunks),{'aeust-general':'true','aeust-hub':JSON.stringify(data)});
 const m=new Map(),s={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};C.apply(s,'uid-a:',raw);assert.deepEqual(C.snapshot(s,'uid-b:'),{});assert.equal(C.snapshot(s,'uid-a:')['aeust-hub'],raw['aeust-hub']);
 const invalid=structuredClone(data);invalid.tasks[0].date='2027-02-30';assert.throws(()=>H.validate(invalid));invalid.tasks[0].date='2027-01-01';invalid.schedule[0].end='06:00';assert.throws(()=>H.validate(invalid));assert.throws(()=>C.validate({'aeust-hub':'{}'}));
 invalid.schedule[0].end='09:00';invalid.opportunities=[{id:'x',name:'X',date:'',kind:'競賽',minimum:0,status:'待確認',link:'javascript:alert(1)',note:''}];assert.throws(()=>H.validate(invalid));
 console.log('PASS: schedule overlap, planning prerequisites and duplicates, projection math, dates, URLs, hub cloud checksum, UID isolation');
})().catch(e=>{console.error(e);process.exit(1)})
