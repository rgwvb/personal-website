# Firebase 雲端同步：部署與測試
本頁使用 system-aeust Firebase Authentication 與 Cloud Firestore，保留原有本機學分管理及匯入功能。專案使用者已於控制台設定 Google、電子郵件登入及 GitHub Pages 網域，並建立 (default) Firestore。Firebase 公開 Web config 不包含管理員金鑰。
## 資料結構
- users/{uid}/graduationSync/head — schema、hash、count、updatedAt。
- users/{uid}/graduationSync/chunk-N — 快照內容分段及 hash。
- 交易檢查雲端 hash 後原子寫入，防止跨裝置覆蓋。每次只在使用者資料變更時寫入；快照上限約 2.6 MB，過大會保留本機並提示。
- Firebase session persistence；訪客與每個 UID 的本機快取分開。登入後手動匯入舊訪客資料，或在原有管理頁匯入 JSON/CSV/成績單。登入中的裝置斷線仍能本機編輯；服務恢復後同步。
## 驗證
執行 node cloud.test.cjs。真實 Google 登入及跨 UID 規則須用 Firebase Console 或兩個測試帳號驗證。使用正式版規則，拒絕未授權 UID；不要使用測試模式。
