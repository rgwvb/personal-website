# VS Code 開發與網站同步

## 專案來源
- GitHub： https://github.com/rgwvb/personal-website
- 主分支： `main`
- 正式網站： https://rgwvb.github.io/personal-website/
- 畢業進度： https://rgwvb.github.io/personal-website/graduation/
- Firebase：既有 `system-aeust`，不另建專案、不更換資料庫。

## 1. 開發環境（Windows）
安裝 Git、Node.js 20 以上與 VS Code。使用 VS Code 的 GitHub 登入或 Git Credential Manager 登入自己的帳號（不把密碼或 Token 寫進原始碼）。

**推薦方式：**從 VS Code 的終端機在開發資料夾執行：
```powershell
git clone https://github.com/rgwvb/personal-website.git
cd personal-website
code .
```
若使用 ChatGPT 交付的 ZIP 完整原始碼，可先執行外層的 `Connect-GitHub.ps1`（不覆蓋原始碼），或直接另外 clone 最新版本。不要把 ZIP 直接上傳 GitHub。

## 2. 本機預覽
```powershell
npm run dev
```
開啟 http://localhost:8080/personal-website/graduation/ 。
網站為靜態 HTML/JS/CSS，不需 npm install，也不需 Firebase Hosting。首次登入本機預覽可能需要 Firebase Authentication 已授權 localhost；可先以訪客模式測試，不要在開發時使用真實學生紀錄。OCR、Firebase 等功能需要網路下載官方 SDK 或模型。

## 3. 測試
```powershell
npm test
```
此指令執行四套既有測試：成績、Firebase 同步、學生管理與課表 OCR、PWA。VS Code「終端機 → 執行工作」亦可選擇網站預覽或測試。

## 4. 修改後同步正式網站
每次開始修改前先確認乾淨工作目錄：
```powershell
git status
git pull --ff-only
```
修改、測試後，先在 VS Code 原始檔控制面板逐檔檢查差異並暫存。不要直接暫存未知個資或憑證。
```powershell
npm test
git diff --cached
git commit -m "Describe the change"
git push origin main
```
只在自己的 main 分支且確定要發布時執行上述 push。較大改動可另建分支及 Pull Request，合併 main 後會沿用目前 GitHub Pages 部署。**儲存檔案不等於發布**；GitHub Pages 需等待部署完成，並確認正式網站載入新版。若網站仍顯示舊版，可 Ctrl+F5，必要時檢查 PWA Service Worker 版本與資源快取。

## 5. VS Code AI 接手
請 AI 先讀取 `AGENTS.md`、`README_DEV.md`、`graduation/README-*.md`，再針對使用者要求修改現有網站，不要重建。改好後執行測試、確認手機版、不公開個人資料。使用者要求發布時才 push／合併並驗證正式網站。

## 6. 原有資料不移動
- 既有 Firebase 登入與 Firestore 資料留在原專案；學生使用原帳號登入即可存取原有資料。
- 本機 guest 資料在原瀏覽器與網址的 localStorage；若需遷移，請先使用網站自己的備份功能，或透過原網站的登入遷移功能，以私人方式處理。
- 不把個人成績、課表、學號、照片截圖、私人匯出或金鑰提交 GitHub。
- 公開 Firebase Web 設定可留在程式；真正的服務帳號金鑰、登入 Token 和密碼不可加入此專案。
