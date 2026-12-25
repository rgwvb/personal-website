# 畢業進度管理 Flutter 原生客戶端
此目錄為 Flutter 原始碼起始版本，與既有 GitHub Pages 網站並行。不是 APK；不會替換現有網站。
## 功能
原生 Material 3 登入／註冊／忘記密碼／Google 登入、主修與輔系學分總覽、課程搜尋、課程狀態修改、雲端更新監聽。未設定 Firebase 時可開啟明確標示的唯讀示範。完整課程新增、成績單 CSV/OCR、附件、門檻編輯、列印、歷史本機資料遷移保留於既有網頁；App 內有外部瀏覽器入口，不將登入放在 WebView。
## 設定
1. 安裝 Flutter stable、Android Studio（iOS 需 macOS / Xcode）。在此資料夾執行：
   ```sh
   flutter create --platforms=android,ios --org com.rgwvb --project-name graduation_flutter .
   flutter pub get
   dart pub global activate flutterfire_cli
   firebase login
   flutterfire configure --project=system-aeust --platforms=android,ios
   ```
   不使用 --overwrite。核對原始碼未被模板替換。生成的 lib/firebase_options.dart 必須是這個既有 Firebase 專案的原生 App 設定；不要填入 Web App ID。Android 和 iOS 識別碼預定 com.rgwvb.graduation_flutter（依生成專案核對）。
2. Firebase Console → Project Settings → Android App 加入實際 debug/release keystore SHA-1 與 SHA-256（Android Studio Gradle signingReport），重新下載 google-services.json／重新執行 flutterfire configure。iOS 設定 GoogleService-Info.plist 和 REVERSED_CLIENT_ID URL scheme。兩平台須使用同一 system-aeust 專案，確認 Google 及 Email/Password provider 已開啟。
3. Android 主 Manifest 新增 android.permission.INTERNET（release 必須）；Android/iOS 設定 App 顯示名稱「畢業進度管理」與正式簽章。
4. flutter analyze、flutter test、flutter run。確認原生註冊、Google 及 email 登入、忘記密碼、多帳號隔離、跨裝置讀寫及版本衝突；使用專用測試帳號，不使用真實成績。
5. flutter build apk --release；iOS 以 Xcode 設定簽章後 flutter build ipa。
## 資料協定
沿用 users/{uid}/graduationSync/head 及 chunk-N，schema=1，排序相同的八個 localStorage key，SHA-256 及 UTF-16 分段。讀取從伺服器並校驗 head/chunk/hash；寫入 transaction 比對原版本，若變更則拒絕，不以舊資料覆蓋。僅修改選定課程狀態，其他欄位保留原始 JSON；沒有資料時不建立或覆蓋雲端紀錄。不修改既有 Firestore Rules 或資料庫；需要原有 UID 隔離 Rules 正常生效。
## 檢驗狀態
已有以原網頁 JS 產出測試資料及 SHA-256 的跨語言 fixture、Dart 單元測試；當前工作環境沒有 Flutter/Dart/Android SDK，尚不能執行 Dart 分析、測試或編譯，因此這是待驗證的原始碼初版。原生 Firebase 設定尚未取得，不宣稱登入／雲端同步已實機驗證。
