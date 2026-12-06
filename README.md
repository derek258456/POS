# 🍢 短期小食部 POS 點餐、會員儲值與 KDS 出餐管理系統

專為市集、校慶、嘉年華或短期小食部設計的免費網頁版 POS 系統。
採用 **React + Tailwind CSS（前端） + Google Apps Script（後端 API） + Google Sheets（資料庫）**，免伺服器費用、免安裝 App，手機與 iPad 開啟瀏覽器即可同時多人操作。

---

## 📁 專案目錄結構

```text
POS/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml     # GitHub Pages 自動建置與部署 Action
├── gas/
│   └── Code.gs                  # Google Apps Script 完整後端 API 與 setupDatabase() 一鍵初始化
├── public/
│   └── favicon.svg              # 網頁圖示
├── src/
│   ├── components/
│   │   ├── Navbar.jsx           # 頂部導覽列（三角色切換、連線狀態、自動/手動同步、試算表快捷鍵）
│   │   ├── PosView.jsx          # 點餐收銀台（會員搜尋、快捷儲值、觸控餐單、購物車結帳）
│   │   ├── KitchenView.jsx      # 廚房出餐區 KDS（每 4 秒輪詢、提示音、計時變色、樂觀出餐）
│   │   ├── AdminView.jsx        # 結算與管理後台（營收儀表板、作廢退款、餐單管理、系統設定）
│   │   ├── TopupModal.jsx       # 快捷開戶與現場儲值彈窗（+$50 / +$100 / +$200）
│   │   ├── OrderSuccessModal.jsx# 下單成功特大取餐編號顯示彈窗
│   │   ├── ConfirmModal.jsx     # 高風險操作確認彈窗（作廢退款 / 重置資料）
│   │   └── Toast.jsx            # 全域提示通知
│   ├── services/
│   │   ├── api.js               # 統一 API 客戶端（支援 .env / localStorage / Demo Mode / text/plain POST）
│   │   └── demoStore.js         # localStorage 本機演示資料庫（完整模擬所有交易邏輯）
│   ├── utils/
│   │   ├── format.js            # 港幣 HK$ 格式化、iPad Safari 相容日期解析與等待計時
│   │   └── sound.js             # Web Audio API 廚房新訂單提示音引擎
│   ├── App.jsx                  # 根組件（URL ?role= 同步、全域狀態、自動同步與 KDS 輪詢）
│   ├── main.jsx                 # React 入口
│   └── index.css                # Tailwind CSS 樣式與觸控優化
├── .env.example                 # 環境變數範例檔
├── index.html
├── package.json
├── vite.config.js               # 已配置 base: './'，相容 GitHub Pages 與 Vercel
├── tailwind.config.js
└── postcss.config.js
```

---

## ✨ 核心功能與防呆設計

- **全繁體中文介面與港幣（`HK$`）單位**
- **防 CORS Preflight 傳輸**：前端所有 `POST` 請求皆採用 `Content-Type: text/plain;charset=utf-8` 傳送 JSON 字串，後端由 `JSON.parse(e.postData.contents)` 解析。
- **多機併發排他鎖定（ScriptLock）**：後端所有涉及扣款、儲值、扣庫存與作廢退款的寫入操作皆受 `LockService.getScriptLock()`（最多等待 10 秒）保護，並於解鎖前執行 `SpreadsheetApp.flush()`。
- **單一網址三角色切換**：支援頂部導覽列切換或直接指定 URL 參數：
  - 收銀台：`?role=pos`
  - 廚房出餐區：`?role=kitchen`
  - 管理後台：`?role=admin`
- **內建本機演示模式（Demo Mode）**：無需先設定 GAS 即可直接在瀏覽器測試完整點餐、儲值、KDS 出餐、作廢退款與對帳報表流程。

---

## 🚀 快速開始：本機執行前端

確認電腦已安裝 [Node.js](https://nodejs.org/)（建議 v18 或以上）：

```bash
# 1. （選用）複製環境變數範例檔以預先設定預設連線與同步參數
cp .env.example .env.local

# 2. 安裝相依套件並啟動開發伺服器
npm install
npm run dev
```

開啟瀏覽器前往終端機顯示的網址（預設 `http://localhost:5173`）。若尚未填入 `VITE_GAS_API_URL`，系統預設啟動 **🟡 本機演示模式**，可直接體驗所有功能。

---

## 📊 後端部署：Google Sheets + Google Apps Script

1. 開啟 [Google 試算表](https://sheets.google.com/) 建立一份空白試算表（例如命名為「小食部 POS 資料庫」）。
2. 點擊上方選單 **「擴充功能 > Apps Script」**。
3. 刪除編輯器預設程式碼，將本專案 `gas/Code.gs` 內的全部程式碼複製貼上並按 `Ctrl + S` 儲存。
4. 在頂部函式選單選擇 **`setupDatabase`**，點擊 **「執行」**（首次執行需點選「審查權限 > 進階 > 前往專案（不安全）> 允許」）。
   - 執行完成後，試算表會自動建立以下四個分頁與標題列，並寫入範例餐單與測試會員：
     1. `會員資料`
     2. `餐單庫存`
     3. `訂單紀錄`
     4. `儲值與扣款流水帳`
5. 點擊 Apps Script 右上角 **「部署 > 新增部署作業」**：
   - 選取類型：**網頁應用程式（Web app）**
   - 執行身分：**我（Me）**
   - 誰可以存取：**所有人（Anyone）**
6. 點擊「部署」並複製產生的網址（結尾為 `/exec`）。
7. 開啟前端網頁，進入 **「結算與後台 > 系統與 GAS 設定」**：
   - 貼上 GAS Web App 網址
   - 點擊 **「測試連線」**（成功後會自動填入 Google 試算表網址）
   - 關閉 **「本機演示模式」** 開關並點擊 **「儲存設定並套用」**
   - 頂部狀態列轉為 **🟢 已連接 Google Sheets** 即完成！

---

## 🌐 免費前端部署（GitHub Pages 自動部署 / Vercel）

### 方案 A：GitHub Pages（已內建 GitHub Actions 自動部署）

本專案已提供 [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml)，每次推送程式碼至 `main` 分支（或手動觸發）皆會自動建置並部署至 GitHub Pages。

#### 步驟 1：推送專案至 GitHub
將本專案（請一併保留 `package-lock.json` 與 `.github/workflows/deploy-pages.yml`，勿上傳 `.env.local`）推送至 GitHub Repository 的 `main` 分支。

#### 步驟 2：開啟 GitHub Pages（設定來源為 GitHub Actions）
1. 進入 GitHub Repository 頁面，點擊 **「Settings > Pages」**。
2. 在 **Build and deployment > Source** 下拉選單選擇 **「GitHub Actions」**。

#### 步驟 3：設定非敏感環境變數（選填）
本專案出於資安考量，**在 GitHub Actions 建置時已強制將 `VITE_GAS_API_URL` 與 `VITE_GOOGLE_SHEET_URL` 留空**，避免網址被打包進公開前端 JS 檔讓他人從瀏覽器檢視。

您只需視需要於 **「Settings > Secrets and variables > Actions > Variables」** 調整以下一般設定（未設定時自動採用預設值）：

| 變數名稱 | 設定位置 | 說明 | 預設值 |
| :--- | :--- | :--- | :--- |
| `VITE_GAS_API_URL` | **刻意留空（不設定）** | 不編譯進前端；改由工作人員裝置於前端設定頁輸入 | `（空）` |
| `VITE_GOOGLE_SHEET_URL` | **刻意留空（不設定）** | 不編譯進前端；裝置連線 GAS 後會自動取得 | `（空）` |
| `VITE_DEMO_MODE` | **Variables** | 未輸入 GAS 網址前的預設模式 | `true` |
| `VITE_AUTO_SYNC` | **Variables** | 是否預設開啟自動重新同步 | `true` |
| `VITE_AUTO_SYNC_INTERVAL_SEC` | **Variables** | POS / 後台自動同步秒數（範圍 `5~120`） | `10` |

> **🔒 現場連線方式**：部署完成後，開啟網站預設會進入安全的「🟡 本機演示模式」；工作人員只需在**現場收銀／廚房／管理平板**上進入 **「結算與後台 > 系統與 GAS 設定」** 貼上 GAS `/exec` 網址並點擊「儲存並切換至 Google Sheets 即時模式」，網址只會儲存在該台裝置的瀏覽器 `localStorage` 中，不會外洩至公開網站原始碼。

#### 步驟 4：觸發部署並取得網址
1. 推送任一 commit 至 `main` 分支，或前往 **「Actions > Deploy to GitHub Pages」** 點擊 **「Run workflow」** 手動觸發。
2. 等待 `build` 與 `deploy` 兩個工作完成（約 1 分鐘），頁面上即會顯示正式網址（例如 `https://<你的帳號>.github.io/<專案名稱>/`）。
3. 現場可依不同工作站開啟對應角色網址：
   - 收銀台：`https://<你的帳號>.github.io/<專案名稱>/?role=pos`
   - 廚房出餐區：`https://<你的帳號>.github.io/<專案名稱>/?role=kitchen`
   - 管理後台：`https://<你的帳號>.github.io/<專案名稱>/?role=admin`

---

### 方案 B：Vercel（快速匯入部署）
1. 將專案推送到 GitHub Repository。
2. 登入 [Vercel](https://vercel.com/) 並匯入該 Repository（Framework Preset 自動偵測為 `Vite`）。
3. 如有需要，可於 Vercel 專案 **Settings > Environment Variables** 填入 `.env.example` 內的 `VITE_*` 變數。
4. 點擊 **Deploy** 即可取得免費 HTTPS 網址，現場 iPad 開啟即可使用。
