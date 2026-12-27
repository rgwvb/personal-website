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

{
 // Synthetic portal rows, not a student's actual timetable.
 const a=H.parseSchedule('學期\t課號\t課程名稱\t授課教師\t上課時間[教室]\n1161\tTEST001\t測試課程\t測試教師\t405,406 [X101 教室]\n1161\tTEST002\t測試晚課\t測試教師\t309,310 [X102 教室]\n1162\tTEST003\t其他學期\t測試教師\t102 [X103 教室]',{term:'116-1',allowPeriod:true,courses:[{id:'TEST001',n:'已匯入名稱'}]});
 assert.equal(a.records.length,2);assert.equal(a.records[0].record.name,'已匯入名稱');assert.equal(a.records[0].record.day,4);assert.equal(a.records[0].record.start,'13:10');assert.equal(a.records[0].record.end,'15:00');assert.equal(a.records[1].record.end,'18:20');assert.equal(a.warnings.length,1);
 assert.deepEqual(H.scheduleSourceTerms('學期\t課程名稱\n1161\t測試\n1161\t測試'),['116-1']);
 assert.equal(H.decodeScheduleCodes('404,405 [X101 教室]').length,2); // lunch gap not merged
 assert.equal(H.decodeScheduleCodes('309,311 [X102 教室]'),null);assert.equal(H.decodeScheduleCodes('205,foo [X101 教室]'),null);
 assert.equal(H.decodeScheduleCodes('101,102[A01教室],305[A02教室]').length,2);
 const w=640,h=300,p=new Uint8ClampedArray(w*h*4).fill(215),xs=[20,64,108,168,365,410,466,620],ys=[100,132,164,196,228,260];
 function fill(x0,x1,y0,y1,c){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)p.set(c,(y*w+x)*4)}
 fill(xs[0],xs.at(-1),ys[0],ys[1],[125,78,145,255]);for(const y of ys)fill(xs[0],xs.at(-1)+1,y,y+1,[255,255,255,255]);for(const x of xs)fill(x,x+1,ys[0],ys.at(-1)+1,[255,255,255,255]);
 assert.deepEqual(H.scheduleListGeometry(p,w,h),{xs,ys:ys.slice(1)});
 console.log('PASS: seven-column course list, semester detection, code-to-period, classroom, multi-day, lunch break, tenth period, invalid code protection, synthetic geometry');
}

{
 // Regression: OCR sees decimal dots, ideographic dots, spaces and mixed separators as commas.
 const slots=['405.406[X201教室]','107。108[X202教室]','305,306.307[X203教室]','502·503·504[X204教室]','402,403,404[X205教室]','206.207.208[X206教室]','302 303 304[X207教室]','609.610[X208教室]'];
 const source='學期\t課號\t課程名稱\t授課教師\t上課時間[教室]\n'+slots.map((slot,i)=>['1161','TEST10'+i,'測試課程'+i,'測試教師',slot].join('\t')).join('\n');
 const parsed=H.parseSchedule(source,{term:'116-1',allowPeriod:true});
 assert.equal(parsed.records.length,8);assert.equal(parsed.warnings.length,0);
 assert.equal(parsed.records[0].record.room,'X201');assert.equal(parsed.records[7].record.end,'18:20');
 const loose='1161 TEST001 測試 ARM 課程 測試師 405.406[X101教室]\n1161 專必 TEST002 另一個課程 3 測試師 309.310[X102教室]';
 const looseParsed=H.parseSchedule(loose,{term:'116-1',allowPeriod:true});
 assert.equal(looseParsed.records.length,2);assert.equal(looseParsed.records[0].record.name,'測試 ARM 課程');assert.equal(looseParsed.records[1].record.name,'另一個課程');assert.equal(looseParsed.records[1].record.teacher,'測試師');
 assert.deepEqual(H.scheduleSourceTerms(loose),['116-1']);assert.equal(H.decodeScheduleCodes('405.40[X101教室]'),null);
 assert.equal(H.decodeScheduleCodes('405.406[A.101教室]')[0].room,'A.101');
 console.log('PASS: all 8 synthetic OCR rows with mixed period punctuation, loose text, correct room, no guessing invalid codes');
}

{
 const fs=require('node:fs'),vm=require('node:vm'),html=fs.readFileSync('app.html','utf8');
 const overview=html.slice(html.indexOf('<div class=grid><div class="card hero"'),html.indexOf('<section class="card" id="gradeAnalytics"'));
 assert(overview.indexOf('id=hero')>=0&&overview.indexOf('id=hero')<overview.indexOf('id=shortcuts')&&overview.indexOf('id=shortcuts')<overview.indexOf('id=road')&&overview.indexOf('id=road')<overview.indexOf('id=bars'),'overview must show the credit summary and shortcuts before graduation conditions');
 const start=html.indexOf('function page(i){'),end=html.indexOf('function addMinor()',start);
 assert(start>=0&&end>start,'dashboard navigation must be available');
 const buttons=[0,2,5,3,8,0,2,5,3,8].map(id=>({dataset:{navPage:String(id)},classList:{active:false,toggle(name,value){if(name==='active')this.active=value}},attributes:{},setAttribute(name,value){this.attributes[name]=value}}));
 const fields={dock:{children:buttons.slice(5)},importBox:{open:false},settings:{open:false}};
 const dataset=new Proxy({},{set(target,key,value){target[key]=String(value);return true}});
 const context={document:{body:{dataset},querySelectorAll:()=>buttons},$:id=>fields[id],window:{scrollTo(){}}};vm.createContext(context);vm.runInContext(html.slice(start,end),context);
 context.page(5);assert.equal(dataset.page,'5');assert(buttons.filter(b=>b.dataset.navPage==='5').every(b=>b.classList.active));assert(buttons.filter(b=>b.dataset.navPage!=='5').every(b=>!b.classList.active));
 context.page(1);assert(buttons.filter(b=>b.dataset.navPage==='8').every(b=>b.classList.active));
 context.page(3);assert.equal(fields.importBox.open,true);context.page(9);assert.equal(fields.settings.open,true);
 let opened='',errors=0;context.window.HubUI={openTab:name=>{opened=name;return true}};context.alert=()=>errors++;
 context.openHubShortcut('tasks');assert.equal(opened,'tasks');assert.equal(dataset.page,'5');
 context.window.HubUI={};context.openHubShortcut('schedule');assert.equal(errors,1);assert.equal(dataset.page,'5');
 context.window.HubUI={openTab:()=>false};context.openHubShortcut('unknown');assert.equal(errors,2);
 console.log('PASS: dashboard navigation highlights primary and secondary sections and opens forms');
}

{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync('hub-ui.js','utf8');
 const start=source.indexOf('function openTab('),end=source.indexOf('\nfunction formField(',start);
 assert(start>=0&&end>start,'student shortcut navigation must be available');
 let renders=0;const context={views:{schedule(){},tasks(){}},storage:{},state:{},tab:'schedule',$:()=>({}),toast(){},render(){renders++}};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 assert.equal(context.openTab('tasks'),true);assert.equal(context.tab,'tasks');assert.equal(renders,1);
 assert.equal(context.openTab('tasks'),true);assert.equal(renders,1,'reopening the current tab must preserve its contents');
 assert.equal(context.openTab('__proto__'),false);context.storage=null;assert.equal(context.openTab('schedule'),false);assert.equal(renders,1);
 console.log('PASS: student shortcuts open valid tabs without discarding the active view');
}

// Regression: actual OCR column and retry paths must retain spaces between period codes.
(async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync('hub-ui.js','utf8');
 const start=source.indexOf('async function scheduleListOCR('),end=source.indexOf('async function scheduleImageCanvas(',start);
 assert(start>=0&&end>start);
 const ctx={C:H,$:()=>({}),scheduleListColumn:()=>({canvas:{},rowH:96}),scheduleOCRRows:data=>data.rows};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 const rows=[['1161','1161'],['TEST001','TEST002'],['測試甲','測試乙'],['測試師','測試師'],['302 303 304 [X201教室]','無法辨識']];
 let n=0;
 const worker={setParameters:async()=>{},recognize:async()=>({data:n<5?{rows:rows[n++]}:{text:'609 610 [205.206教室]'}})};
 const raw=await ctx.scheduleListOCR({}, {xs:[],ys:[0,96,192]},worker,()=>true);
 const parsed=H.parseSchedule(raw,{term:'116-1',allowPeriod:true});
 assert.equal(parsed.warnings.length,0);assert.equal(parsed.records.length,2);
 assert.equal(parsed.records[0].record.end,'12:00');assert.equal(parsed.records[1].record.end,'18:20');
 assert.equal(parsed.records[1].record.room,'205.206');
 assert.equal(H.decodeScheduleCodes('405.406[205.206教室]')[0].room,'205.206');
 assert.equal(H.decodeScheduleCodes('405406[X201教室]'),null);
 console.log('PASS: OCR column and retry preserve spaced period codes and numeric room punctuation');
})().catch(e=>{console.error(e);process.exit(1)});

{
 const r=(id,name,day,start,end,term='116-1')=>({id,name,day,start,end,room:'X101',teacher:'測試教師',term});
 const a=r('a','測試甲',1,'08:10','10:00'),b=r('b','測試甲',3,'18:30','19:15'),c=r('c','測試乙',7,'06:20','07:10');
 const future=r('d','測試甲',1,'08:10','10:00',H.scheduleTerm('116-1',true));
 const grid=H.timetableRows([a,b,c]);assert.equal(grid.length,17);
 assert.equal(grid[0].label,'自訂時間');assert.equal(grid[0].days[6][0].id,'c');
 assert.equal(grid.filter(x=>x.days[0].some(y=>y.id==='a')).length,2);
 assert.equal(grid.find(x=>x.label==='第 11 節').days[2][0].id,'b');
 assert.equal(H.timetableRows([]).length,16);assert.equal(H.timetableRows([]).find(x=>x.label.includes('16')).start,'12:10');
 assert.deepEqual(H.scheduleCredits([a,b,c],[{n:'測試甲',u:3}]),{items:[{name:'測試甲',credits:3},{name:'測試乙',credits:null}],credits:3,unknown:1});
 assert.equal(H.scheduleCredits([a],[{n:'測試甲',u:3},{n:'測試甲',u:2}]).unknown,1);
 const v=H.empty();v.schedule=[a,future];assert.deepEqual(H.validate(v),v);assert.equal(H.conflicts(v.schedule).size,0);
 const fs=require('node:fs'),vm=require('node:vm'),src=fs.readFileSync('hub-ui.js','utf8'),begin=src.indexOf('let scheduleMode='),end=src.indexOf('let importRun=',begin);
 const esc=v=>String(v).replace(/[<>&"]/g,'_');
 const ctx={C:H,Intl,Date,days:['一','二','三','四','五','六','日'],context:()=>({year:116,rows:[{n:'測試甲',u:3,t:0,s:2}]}),state:{schedule:[a,b,c,future],plans:[]},$:()=>null,esc,preferredTerm:'116-1',head:()=>'',btn:()=>'',metrics:entries=>JSON.stringify(entries),list:items=>items.join(''),line:(_k,r)=>r.name,note:()=>''};
 vm.createContext(ctx);vm.runInContext(src.slice(begin,end)+'\nthis.renderSchedule=schedule;',ctx);
 const html=ctx.renderSchedule();assert.match(html,/weekTable/);assert.match(html,/3 學分/);assert.match(html,/rowspan="2"/);assert.equal((html.match(/data-hub-action="edit:schedule:a"/g)||[]).length,1);assert.match(html,/更多設定/);assert.match(html,/課程明細與刪除/);assert.match(html,/data-hub-action="slot:1:/);assert.match(html,/data-hub-action="edit:schedule:a"/);
 const planned=vm.runInContext("scheduleMode=true;scheduleSelection='規劃/116-1';schedule()",ctx);assert.match(planned,/edit:schedule:d/);assert.doesNotMatch(planned,/edit:schedule:a/);
 const daily=vm.runInContext("scheduleView='list';scheduleFilter='day';scheduleDay=1;schedule()",ctx);assert.doesNotMatch(daily,/weekTable/);assert.match(daily,/每日課程/);
 const shell=fs.readFileSync('index.html','utf8');assert(shell.indexOf('<iframe id="app"')<shell.indexOf('<section id="cloud"'));
 console.log('PASS: weekly grid, custom hours, credit de-duplication, private plan isolation, daily view and bottom sync toolbar');
}
