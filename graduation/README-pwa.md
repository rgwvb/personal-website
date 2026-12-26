# 畢業進度管理系統 PWA
正式網址：https://rgwvb.github.io/personal-website/graduation/
- Android：Chrome → 安裝 APP（如有瀏覽器安裝提示）或選單 → 安裝應用程式/加入主畫面。
- iOS：Safari → 分享 → 加入主畫面。
- iOS 主畫面 APP 若 Google 登入卡住，可先在 Safari 登入原帳號並設定同帳號電子郵件密碼，再於 APP 使用該登入方式；詳見 README-firebase.md。不要清除網站資料或另行註冊來遷移原資料。
- Windows / macOS：支援安裝的 Chrome/Edge/Safari 瀏覽器選單可安裝成獨立視窗。
- 首次請連網開啟，讓 service worker 完成公開網頁檔案快取。
- 離線可重新載入訪客介面並編輯本機資料；登入、即時雲端同步及首次下載 OCR 依賴網路。登入的帳號資料仍使用 Firebase 的 UID 專屬儲存；PWA 的獨立瀏覽器儲存可能需要重新登入。舊訪客資料可先從原瀏覽器備份或在已登入狀態遷移，再在 PWA 登入同帳號。
- service worker 限定此 graduation 子路徑，快取公開程式與公開 SDK，拒絕攔截 Firebase Auth/Firestore API；不快取私人資料、權杖、任意網址或其他網站頁面。
- node pwa.test.cjs：離線快取路徑、API 排除與快取隔離的模擬測試。
