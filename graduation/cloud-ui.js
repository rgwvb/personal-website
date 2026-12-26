(()=>{
'use strict';
const $=id=>document.getElementById(id),C=GradCore,S=localStorage,welcome=$('welcome'),authRemember=$('authRemember'),linkButton=$('linkPassword'),linkDialog=$('passwordLinkDialog');
let backend=null,user=null,scope='',epoch=0,unwatch=null,conflict=null,busy=false,queued=false,ready=false,retryTimer=null,lastCloud=null,base=null,mode='login',authBusy=false,authReady=false,startupFailed=false,appLoaded=false,remember=false;
const status=s=>$('status').textContent=s,prefix=uid=>'aeust-firebase:'+uid+':',baseKey=()=>scope+'cloud-base',live=g=>g===epoch&&!!user;
const welcomeStatus=s=>{if(welcome)$('welcomeStatus').textContent=s};
const rememberUpdate='登入元件尚未更新，請重新整理後再啟用保持登入。';
function setRemember(value){remember=!!value;if(welcome)$('welcomeRemember').checked=remember;if(authRemember)authRemember.checked=remember}
function showWelcome(show){if(!welcome)return;welcome.hidden=!show;$('cloud').hidden=show;$('app').hidden=show}
const errorText=e=>({'auth/invalid-email':'電子郵件格式錯誤','auth/invalid-credential':'電子郵件或密碼不正確','auth/wrong-password':'密碼不正確','auth/email-already-in-use':'此電子郵件已註冊，請登入','auth/credential-already-in-use':'此登入方式已綁定其他帳號，未變更目前帳號','auth/provider-already-linked':'此帳號已設定這種登入方式','auth/requires-recent-login':'為了安全，請登出並重新登入後再設定','auth/operation-not-allowed':'Firebase 未允許此登入方式，請聯絡網站管理者','auth/weak-password':'密碼強度不足，至少六個字元','auth/popup-closed-by-user':'已關閉 Google 登入視窗','auth/popup-blocked':'瀏覽器封鎖登入視窗，請允許彈出視窗或使用電子郵件登入','auth/unauthorized-domain':'Firebase 尚未允許此網站網域（'+(location.hostname||'目前網域')+'）。請在 Firebase Authentication 的「設定 → 授權網域」加入該網域。','auth/account-exists-with-different-credential':'此電子郵件已使用另一種登入方式，請從原方式登入','auth/network-request-failed':'網路連線失敗','auth/too-many-requests':'嘗試次數過多，請稍後重試','auth/unsupported-persistence-type':'瀏覽器不支援所選的登入保存方式','auth/web-storage-unsupported':'瀏覽器限制儲存功能，無法保存登入狀態','permission-denied':'Firestore 權限不足，請確認已發布個人資料安全規則','unavailable':'目前離線或 Firebase 暫時無法連線'})[e?.code]||e?.message||'發生未知錯誤';
function ui(){const authUnavailable=!backend||!authReady||authBusy,rememberUnavailable=authUnavailable||backend?.supportsRemember!==true;$('login').hidden=!!user;$('login').disabled=authUnavailable;if(welcome){$('welcomeGoogle').disabled=authUnavailable;$('welcomeEmail').disabled=authUnavailable;$('welcomeRemember').disabled=rememberUnavailable}if(authRemember)authRemember.disabled=rememberUnavailable;if(linkButton){linkButton.hidden=!(user?.email&&user.emailVerified&&typeof backend?.linkPassword==='function'&&!user.providerData?.some(p=>p.providerId==='password'));linkButton.disabled=authBusy}$('account').hidden=!user;$('account').textContent=user?(user.displayName||user.email||'已登入帳號'):'';$('logout').hidden=!user;$('logout').disabled=busy||authBusy;$('sync').hidden=!user;$('sync').disabled=busy||!!conflict;$('accountTools').hidden=!user;$('copyGuest').disabled=busy||!ready||!!conflict;$('restoreFile').disabled=busy||!ready||!!conflict;$('accountBackup').disabled=!user;$('conflict').hidden=!conflict;$('cloudDownload').disabled=!conflict?.remote?.hash;$('useLocal').disabled=busy;$('useRemote').disabled=busy}
function reloadApp(keep=false){let hash=location.hash;try{if(keep)hash=$('app').contentWindow.location.hash||hash}catch{}if(!['#demo','#mine'].includes(hash))hash='';appLoaded=false;$('app').src='app.html?v=6&view='+Date.now()+hash}
$('app').addEventListener('load',()=>{appLoaded=true});
function refreshApp(){try{if(appLoaded&&$('app').contentWindow.GraduationBridge?.refresh())return}catch{}reloadApp(true)}
function mayRefresh(){try{return !appLoaded||$('app').contentWindow.GraduationBridge?.canRefresh()!==false}catch{return true}}
function setBase(h){base=h;try{if(h===null)S.removeItem(baseKey());else S.setItem(baseKey(),h)}catch{}}
function schedule(delay=1000){if(!user||conflict)return;clearTimeout(retryTimer);retryTimer=setTimeout(()=>syncNow(),delay)}
function changed(p){if(p===scope&&user){status('本機已儲存 · 等待雲端同步');schedule(1800)}}
window.GraduationCloud={scope:()=>scope,changed,install:async b=>{backend=b;authReady=false;startupFailed=false;ui();try{await b.start(authChanged)}catch(e){backend=null;authReady=false;startupFailed=true;const message='登入服務無法啟動：'+errorText(e)+' · 可使用訪客模式';status(message);welcomeStatus(message);ui()}}};
async function authChanged(next){authReady=true;const different=(user?.uid||null)!==(next?.uid||null);if(different&&linkDialog?.open)linkDialog.close();if(!next&&different)setRemember(false);welcomeStatus(!next&&backend?.supportsRemember!==true?rememberUpdate:'');if(!different&&next){user=next;showWelcome(false);ui();return}
 epoch++;clearTimeout(retryTimer);unwatch?.();unwatch=null;busy=false;queued=false;ready=false;conflict=null;lastCloud=null;user=next||null;scope=user?prefix(user.uid):'';base=user?S.getItem(baseKey()):null;
 if(different||!appLoaded)reloadApp(false);if(!user){if(different)showWelcome(true);status('訪客模式 · 資料僅保存在此瀏覽器');ui();return}
 showWelcome(false);$('authDialog').close();$('password').value='';status('登入成功 · 正在確認私人資料');ui();const g=epoch;
 unwatch=backend.watch(user.uid,h=>{if(live(g)&&h!==lastCloud)schedule(300)},e=>{if(live(g))status(errorText(e)+' · 本機資料保留')});await syncNow()}
async function syncNow(choice=null){
 if(!user||!backend||(!choice&&conflict))return;if(busy){queued=true;return}
 const g=epoch,uid=user.uid,p=scope;busy=true;ui();let retry=false;
 try{
 const localData=C.snapshot(S,p),lh=await C.hash(localData),remote=await backend.read(uid);if(!live(g))return;
 let action=C.decide(lh,remote.hash,base,Object.keys(localData).length===0);
 if(choice){if(!conflict||conflict.localHash!==lh||conflict.remote.hash!==remote.hash){conflict=null;queued=true;status('版本已再次變更，請重新確認');return}action=choice}
 lastCloud=remote.hash;
 if(action==='conflict'){conflict={localHash:lh,remote};ready=true;status('偵測到不同版本 · 未覆蓋任何資料');return}
 if(action==='pull'){
 if(!choice&&!mayRefresh()){status('雲端已有更新 · 請先完成正在編輯的表單或匯入預覽');retry=true;return}
 if(await C.hash(C.snapshot(S,p))!==lh){if(choice)conflict=null;queued=true;return}if(!live(g))return;
 C.apply(S,p,remote.data);setBase(remote.hash);refreshApp()
 }else if(action==='push'){
 if(await C.hash(C.snapshot(S,p))!==lh){if(choice)conflict=null;queued=true;return}if(!live(g))return;
 const h=await backend.write(uid,localData,remote.hash);if(!live(g))return;setBase(h);lastCloud=h
 }else setBase(remote.hash);
 conflict=null;ready=true;status(action==='idle'?'已登入 · 尚無雲端紀錄，可匯入訪客資料':'已同步 · '+new Date().toLocaleTimeString('zh-TW'));
 if(await C.hash(C.snapshot(S,p))!==lh&&action!=='pull')queued=true
 }catch(e){if(live(g)){if(e.code==='sync/conflict'){conflict=null;queued=true;status('雲端版本剛更新，重新檢查中')}else{status(errorText(e)+' · 本機資料仍保留');retry=true}}}
 finally{if(live(g)){busy=false;ui();if(queued){queued=false;schedule(500)}else if(retry)schedule(12000)}}
}
function backup(data=C.snapshot(S,scope),name='AEUST-Firebase-backup.json'){const url=URL.createObjectURL(new Blob([JSON.stringify({type:'AEUST-firebase-backup-v1',data})],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function copyGuest(){try{if(!user||busy||!ready||conflict)return;const data=C.snapshot(S,''),cur=C.snapshot(S,scope);if(!Object.keys(data).length)return status('此瀏覽器沒有可匯入的訪客紀錄');if(Object.keys(cur).length){if(!confirm('目前帳號已有資料。匯入訪客資料將覆蓋此帳號的本機紀錄；原訪客紀錄不會刪除。確定繼續？'))return;backup(cur,'AEUST-before-migration.json')}else if(!confirm('將此瀏覽器的訪客資料複製至目前登入帳號？原訪客紀錄不會刪除。'))return;C.apply(S,scope,data);reloadApp(true);await syncNow()}catch(e){status(errorText(e))}}
function authMode(next){mode=next;$('authTitle').textContent=next==='register'?'建立個人帳號':next==='reset'?'重設密碼':'歡迎回來';$('authDesc').textContent=next==='reset'?'輸入註冊時使用的電子郵件。':next==='register'?'建立帳號後即可儲存及同步畢業進度。':'登入後即可跨裝置同步畢業進度。';$('authSubmit').textContent=next==='reset'?'寄送重設連結':next==='register'?'建立帳號':'登入';$('switchRegister').textContent=next==='login'?'註冊新帳號':'返回登入';$('password').hidden=next==='reset';$('passwordLabel').hidden=next==='reset';$('password').required=next!=='reset';$('password').autocomplete=next==='register'?'new-password':'current-password';$('authError').textContent=authRemember&&backend?.supportsRemember!==true?rememberUpdate:'';$('password').value=''}
const googleSlow='Google 登入仍在進行，請確認登入視窗。若卡住，請關閉登入視窗並重新整理（APP 請關閉重開），再使用已設定的電子郵件密碼登入。';
async function authAction(action,output=$('authError'),success='',slowMessage=''){if(authBusy||!backend||!authReady)return;authBusy=true;ui();$('authSubmit').disabled=true;$('google').disabled=true;output.textContent='處理中…';const timer=slowMessage?setTimeout(()=>{if(authBusy)output.textContent=slowMessage},12000):null;try{await action();output.textContent=success}catch(e){output.textContent=errorText(e)}finally{if(timer!==null)clearTimeout(timer);authBusy=false;$('authSubmit').disabled=false;$('google').disabled=false;ui()}}
function openAuth(){authMode('login');$('authDialog').showModal()}
function continueGuest(){$('password').value='';$('authDialog').close();showWelcome(false)}
$('login').onclick=openAuth;$('authClose').onclick=()=>{$('password').value='';$('authDialog').close()};$('guest').onclick=continueGuest;
if(welcome){$('welcomeEmail').onclick=openAuth;$('welcomeGuest').onclick=continueGuest;$('welcomeGoogle').onclick=()=>authAction(()=>backend.google(remember),$('welcomeStatus'),'',googleSlow);$('welcomeRemember').onchange=e=>setRemember(e.target.checked)}
if(authRemember)authRemember.onchange=e=>setRemember(e.target.checked);
$('switchRegister').onclick=()=>authMode(mode==='login'?'register':'login');$('forgot').onclick=()=>authMode('reset');$('google').onclick=()=>authAction(()=>backend.google(remember),$('authError'),'',googleSlow);$('authForm').onsubmit=e=>{e.preventDefault();const mail=$('email').value.trim(),pwd=$('password').value,currentMode=mode,keep=remember;return authAction(()=>currentMode==='reset'?backend.reset(mail):currentMode==='register'?backend.register(mail,pwd,keep):backend.login(mail,pwd,keep),$('authError'),currentMode==='reset'?'若此電子郵件已註冊，請查收重設密碼郵件。':'')};
const iosHint=$('iosStandaloneHint');
if(iosHint&&typeof navigator!=='undefined'){const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;iosHint.hidden=!(ios&&(navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches))}
if(linkButton&&linkDialog){
 let linkUid=null,linkEmail=null;
 const clearLink=()=>{$('passwordLinkValue').value='';$('passwordLinkConfirm').value=''};
 linkButton.onclick=()=>{if(!user||authBusy)return;linkUid=user.uid;linkEmail=user.email;clearLink();$('passwordLinkEmail').textContent=linkEmail;$('passwordLinkError').textContent='';linkDialog.showModal()};
 $('passwordLinkClose').onclick=()=>linkDialog.close();linkDialog.addEventListener('close',clearLink);linkDialog.addEventListener('cancel',e=>{if(authBusy)e.preventDefault()});
 $('passwordLinkForm').onsubmit=async e=>{
  e.preventDefault();if(!user||authBusy||typeof backend?.linkPassword!=='function')return;
  if(user.uid!==linkUid||user.email!==linkEmail){clearLink();$('passwordLinkError').textContent='登入帳號資料已變更，請重新開啟設定並確認。';return}
  const uid=linkUid,email=linkEmail,password=$('passwordLinkValue').value;
  if(password.length<6){$('passwordLinkError').textContent='密碼至少需要六個字元。';return}
  if(password!==$('passwordLinkConfirm').value){$('passwordLinkError').textContent='兩次輸入的密碼不一致。';return}
  clearLink();authBusy=true;ui();$('passwordLinkSubmit').disabled=true;$('passwordLinkClose').disabled=true;$('passwordLinkError').textContent='處理中…';
  try{const linked=await backend.linkPassword(uid,email,password);if(user?.uid!==uid){status('帳號已變更，請確認先前帳號的登入方式。');return}user=linked;linkDialog.close();status('已為目前帳號設定電子郵件密碼，可使用相同帳號登入。')}
  catch(err){if(user?.uid===uid)$('passwordLinkError').textContent=errorText(err);else status('帳號已變更；設定結果：'+errorText(err))}
  finally{clearLink();authBusy=false;$('passwordLinkSubmit').disabled=false;$('passwordLinkClose').disabled=false;ui()}
 };
}
$('logout').onclick=async()=>{if(busy)return;try{if(!confirm('確定登出？尚未同步的修改會保留在這個瀏覽器的帳號備份。'))return;await backend.logout()}catch(e){status(errorText(e))}};
$('sync').onclick=()=>syncNow();$('copyGuest').onclick=copyGuest;$('download').onclick=()=>backup();$('accountBackup').onclick=()=>backup();$('cloudDownload').onclick=()=>{if(conflict?.remote.hash)backup(conflict.remote.data,'AEUST-cloud-version.json')};
$('useLocal').onclick=()=>{if(confirm('確定以本機版本覆蓋雲端？建議先下載雲端備份。'))syncNow('push')};$('useRemote').onclick=()=>{if(confirm('確定以雲端版本覆蓋本機？建議先下載本機備份。'))syncNow('pull')};
$('restoreFile').onchange=async e=>{try{if(!user||busy||!ready||conflict)return;const f=e.target.files[0];if(!f||f.size>3000000)throw Error('請選 3 MB 以下的完整同步備份');const b=JSON.parse(await f.text());if(b.type!=='AEUST-firebase-backup-v1')throw Error('原本的學分 JSON 備份請在下方原系統匯入');const data=C.validate(b.data);if(confirm('確定覆蓋本機並同步至目前帳號？')){backup();C.apply(S,scope,data);reloadApp(true);await syncNow()}}catch(err){status(errorText(err))}finally{e.target.value=''}};
window.addEventListener('online',()=>schedule(100));window.addEventListener('offline',()=>{if(user)status('目前離線 · 本機可繼續編輯')});window.addEventListener('storage',e=>{if(user&&e.key?.startsWith(scope)&&C.KEYS.includes(e.key.slice(scope.length)))schedule(1800)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user)schedule(100)});
showWelcome(true);reloadApp(false);ui();setTimeout(()=>{if(!authReady&&!startupFailed){const message='Firebase 登入服務尚未載入 · 可使用訪客模式';status(message);welcomeStatus(message)}},8000)
})();
