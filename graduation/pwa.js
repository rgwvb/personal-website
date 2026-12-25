(()=> {
'use strict';
const $=id=>document.getElementById(id);
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let promptEvent=null;
const button=$('installApp'),dialog=$('pwaDialog'),guide=$('pwaGuide'),promptButton=$('pwaPrompt');
function refresh(){button.hidden=standalone();promptButton.hidden=!promptEvent;}
function showInstructions(){
 refresh();
 if(standalone())guide.textContent='此系統目前已在 APP 模式開啟。';
 else if(promptEvent)guide.textContent='安裝至手機或電腦主畫面，像一般 APP 一樣獨立開啟。原有學分及帳號同步功能不變。';
 else if(/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  guide.textContent='請使用 Safari 開啟本網站，點擊分享按鈕，選擇「加入主畫面」，再點選新增。';
 else guide.textContent='請使用 Chrome 或 Edge 開啟本網站，從瀏覽器選單選擇「安裝應用程式」或「加入主畫面」。若尚未顯示安裝選項，請稍後重新整理。';
 if(!dialog.open)dialog.showModal();
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;refresh();if(dialog.open)showInstructions()});
window.addEventListener('appinstalled',()=>{promptEvent=null;refresh();if(dialog.open)dialog.close()});
window.matchMedia('(display-mode: standalone)').addEventListener?.('change',refresh);
button.onclick=showInstructions;
$('pwaClose').onclick=$('pwaDone').onclick=()=>dialog.close();
promptButton.onclick=async()=>{if(!promptEvent)return;const p=promptEvent;promptEvent=null;refresh();try{await p.prompt();const result=await p.userChoice;if(result.outcome==='accepted'){dialog.close()}else showInstructions()}catch{showInstructions()}};
refresh();
// Only the public application shell is cached. Authentication, Firestore and personal
// records are never handled by the service worker.
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(err=>console.warn('PWA service worker failed',err)));
})();
