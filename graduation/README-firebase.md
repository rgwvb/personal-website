# Firebase 雲端同步：部署與測試
本頁使用 system-aeust Firebase Authentication 與 Cloud Firestore，保留原有本機學分管理及匯入功能。專案使用者已於控制台設定 Google、電子郵件登入及 GitHub Pages 網域，並建立 (default) Firestore。Firebase 公開 Web config 不包含管理員金鑰。
## 登入入口
入口提供 Google 登入、電子郵件登入／註冊及訪客模式；登入服務暫時不可用時仍可使用訪客模式。登入時可自行勾選「保持登入」，關閉瀏覽器後仍可沿用登入狀態；共用電腦請勿勾選。此狀態會同步到同一網站的其他分頁，可能切換其他分頁的帳號。仍可手動登出；清除瀏覽器資料或帳號憑證失效時可能需要重新登入。已有登入工作階段會直接進入系統，登出後回到入口。訪客每次重新載入會先看到入口，原本儲存在此瀏覽器的資料不受影響。
## iPhone 安裝版登入
若主畫面 APP 的 Google 登入卡住，可先在 Safari 用原 Google 帳號登入，在「資料與同步設定」選擇「設定同帳號電子郵件密碼」，為已驗證的目前帳號設定新的網站密碼，再回 APP 用相同電子郵件與新密碼登入。不要輸入 Google 密碼，也不要另行註冊；Firebase 會將登入方式綁定同一 UID，原有雲端資料不需搬移。已設定密碼的帳號直接登入即可；設定前會重新檢查登入方式，但若其他裝置同時設定密碼，此操作可能更改既有密碼。若設定失敗，畫面會顯示錯誤，不自動合併帳號。Safari 與 APP 的本機儲存分開，登入狀態不會自動共用；訪客資料需先備份或由原處登入後自行匯入同步。實際功能須於真實 iPhone 和測試帳號驗證。
## 資料結構
- users/{uid}/graduationSync/head — schema、hash、count、updatedAt。
- users/{uid}/graduationSync/chunk-N — 快照內容分段及 hash。
- 交易檢查雲端 hash 後原子寫入，防止跨裝置覆蓋。每次只在使用者資料變更時寫入；快照上限約 2.6 MB，過大會保留本機並提示。
- 未勾選「保持登入」時使用 Firebase session persistence，勾選時使用 local persistence；訪客與每個 UID 的本機快取分開。登入後手動匯入舊訪客資料，或在原有管理頁匯入 JSON/CSV/成績單。登入中的裝置斷線仍能本機編輯；服務恢復後同步。
## 登入網域
本機預覽建議使用 `http://localhost:8080/personal-website/graduation/`。`localhost` 和 `127.0.0.1` 是不同的網域；若顯示網域未獲授權，請由專案管理者在 Firebase Console 的 Authentication → 設定 → 授權網域加入錯誤訊息顯示的網域，不要填入通訊協定、通訊埠或路徑。不同網域或通訊埠的瀏覽器本機資料互不共用。
## 驗證
執行 node cloud.test.cjs。真實 Google 登入及跨 UID 規則須用 Firebase Console 或兩個測試帳號驗證。使用正式版規則，拒絕未授權 UID；不要使用測試模式。
