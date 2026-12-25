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

{
 const opts={term:'115-2',courses:[{id:'1EE001',n:'測試甲'},{id:'1EE002',n:'測試乙'}]};
 let r=H.parseSchedule('課號\t課程名稱\t星期\t開始時間\t結束時間\t教室\t授課教師\n1EE001\t測試甲\t星期一\t8:10\t09:00\tA101\t測試老師\n1EE001\t測試甲\t星期一\t08:10\t09:00\tA101\t測試老師\n1EE002\t測試乙\t星期八\t08:10\t09:00\t\t',opts);
 assert.equal(r.records.length,1);assert.equal(r.records[0].matched,true);assert.equal(r.records[0].record.start,'08:10');assert.equal(r.warnings.length,1);
 r=H.parseSchedule('課程名稱,課程時間,教室,授課教師\n"測試甲",星期二 第2-3節,A101,測試老師', {...opts,allowPeriod:true});
 assert.equal(r.records.length,1);assert.equal(r.records[0].record.end,'11:00');assert.equal(r.records[0].record.day,2);
 assert.equal(H.parseSchedule('課程名稱,課程時間\n測試甲,星期二 第2-3節',opts).records.length,0);
 r=H.parseSchedule('時間\t星期一\t星期二\t星期三\n8:10-9:00\t測試甲 / A101 / 測試老師\t\t測試乙\n9:10-10:00\t\t測試丙\t\n10:10-11:00\t錯欄',opts);
 assert.equal(r.records.length,3);assert.equal(r.records[2].record.day,2);assert.equal(r.warnings.length,1);assert.equal(r.records[2].matched,false);
 const merged=H.mergeSchedule([{...r.records[0].record,id:'old'}],r.records.map(x=>x.record),()=>Math.random().toString(36).slice(2));assert.equal(merged.added,2);assert.equal(merged.duplicates,1);assert.equal(merged.schedule[0].id,'old');
 r=H.parseSchedule('星期一 08:10-09:00 測試甲／A101／測試老師\n測試乙 星期二 13:10-14:00\n星期四 25:00-26:00 錯誤',opts);
 assert.equal(r.records.length,2);assert.equal(r.warnings.length,1);
 const w=(text,x,y)=>({text,bbox:{x0:x-15,x1:x+15,y0:y-5,y1:y+5}});
 const ocr=H.ocrScheduleGrid([{paragraphs:[{lines:[{words:[w('星期一',150,10),w('星期二',250,10),w('星期三',350,10)]},{words:[w('08:10-09:00',30,60),w('測試甲',150,60),w('測試乙',350,60)]},{words:[w('09:10-10:00',30,110),w('測試丙',250,110)]}]}]}]);
 assert.equal(H.parseSchedule(ocr,opts).records.length,3);assert.equal(H.ocrScheduleGrid([]),'');
 assert.throws(()=>H.mergeSchedule([],[{...r.records[0].record,end:'01:00'}],()=> 'id'));
 console.log('PASS: schedule TSV, CSV, explicit period opt-in, grid, OCR geometry, invalid rows, matching, duplicates and non-destructive merge');
}
