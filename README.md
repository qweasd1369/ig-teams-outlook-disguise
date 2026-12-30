# IG to Teams / Outlook Disguise 💼

> 把 Instagram 網頁版聊天室（Direct）一鍵偽裝成 **Microsoft Teams** 或 **Microsoft Outlook** 深色介面，支援自由切換雙介面、自動隱藏 IG 便利貼、人名與頭像偽裝、圖片自動模糊等完整辦公室保護功能。

---

## ✨ 主要功能

- **雙職場介面一秒切換（Teams ⇄ Outlook）**
  - **Microsoft Teams 模式**：深紫左側導覽欄（活動 / 聊天 / 團隊 / 行事曆 / 通話 / OneDrive）、左側新版 Teams 2.0 風格清單（`未讀取 / 頻道 / 聊天` 篩選膠囊、`Copilot`、可摺疊 `快速檢視` 含 `提及 / 草稿`、`聊天` 資料夾與精簡 34px 頭像＋綠點狀態）、對話標題列（含 `聊天｜已共用｜備註｜重點回顧` 索引標籤與通話工具列）、紫色己方氣泡＋深灰對方氣泡。
  - **Microsoft Outlook 模式**：Microsoft 365 深海藍頂部列＋9 點應用程式啟動器、炭黑左側郵件導覽欄、`收件匣`＋`焦點 / 其他` 分頁風格、將聊天泡泡轉為深藍左框線郵件回覆卡片。
- **分頁標題與圖示同步偽裝**
  - 自動將瀏覽器分頁標題與 Favicon 換成 `Chat | Microsoft Teams` 或 `Mail - Outlook`，並即時同步未讀紅/藍點數字。
- **自動隱藏 IG 便利貼（Notes）與多餘搜尋框**
  - 移除聊天清單上方一整排顯眼的便利貼泡泡與空白搜尋欄；需要搜尋聯絡人時，點擊標題列上的 `🔍` 即可像原生 Teams 一樣展開篩選框。
- **自動偵測名單＋互動式人名替換**
  - 點開右上角擴充圖示，自動抓出目前聊天室中的所有對話對象，直接逐一填入你想偽裝的同事名字（即時生效），也支援一鍵自動填入建議職場同事名。
  - 連聊天室內的「你回覆了 XXX / XXX 已回覆你」提示與原生 `title` 懸停提示字都會一併替換，完全不露餡。
- **4 種頭像偽裝模式**
  - **縮寫彩色頭像（預設）**：依照偽裝名稱自動生成 Teams / Microsoft 365 風格圓形縮寫頭像。
  - **灰色預設人像**：極簡灰色剪影頭像。
  - **低飽和原圖**：壓低色彩與亮度，滑鼠移入才恢復清晰。
  - **不偽裝頭像**。
- **畫面保護**
  - 聊天室內的圖片、影片、Reels 預設高斯模糊，滑鼠移上去才顯示清晰內容。
  - 自動隱藏 IG 限時動態彩色外圈。
- **純前端、零資料上傳**
  - 所有設定與自訂名單都只儲存在你本機瀏覽器的 `chrome.storage.local`，不會傳送任何資料到外部伺服器。

---

## 🚀 詳細安裝教學（Chrome / Edge 通用）

### 步驟 1：下載專案
點擊本頁面右上角綠色的 **`<> Code`** → **`Download ZIP`**，將壓縮檔解壓縮到電腦上一個**不會被隨手刪掉的資料夾**（例如 `D:\extensions\ig-teams-outlook-disguise`）。

> 也可以用 Git 下載：
> ```bash
> git clone https://github.com/qweasd1369/ig-teams-outlook-disguise.git
> ```

### 步驟 2：開啟瀏覽器擴充功能管理頁
- **Google Chrome**：在網址列輸入 `chrome://extensions/` 並按 Enter。
- **Microsoft Edge**：在網址列輸入 `edge://extensions/` 並按 Enter。

### 步驟 3：啟用「開發人員模式」
- Chrome：開啟頁面**右上角**的 **「開發人員模式」** 開關。
- Edge：開啟頁面**左側欄**的 **「開發人員模式」** 開關。

### 步驟 4：載入擴充功能
1. 點擊左上角的 **「載入未封裝項目」**（Load unpacked）。
2. 選擇剛剛解壓縮好的專案資料夾（裡面要有 `manifest.json` 檔案的那一層）。
3. 載入成功後，建議點擊瀏覽器右上角的拼圖圖示，將 **IG to Teams / Outlook Disguise** 釘選（Pin）到工具列，方便隨時調整設定。

### 步驟 5：打開 IG 聊天室開始使用
前往 [Instagram 聊天室（https://www.instagram.com/direct/inbox/）](https://www.instagram.com/direct/inbox/) 並重新整理，即可看到完整的 Teams / Outlook 深色介面！

---

## 🛠️ 功能設定與人名替換教學

1. 在 IG 聊天室頁面點擊瀏覽器右上角的擴充功能圖示。
2. **切換主題**：最上方點擊 **Teams** 或 **Outlook** 按鈕即可即時變換介面。
3. **自訂對象偽裝名稱**：
   - 打開選單後會自動偵測目前清單中出現的對話對象（若剛捲動清單，可按 **`🔄 重新偵測名單`** 補抓）。
   - 直接在每位對象右側輸入想顯示的職場名稱（例如 `王經理 (專案)`、`Alex Chen (PM)`），打完字即自動套用，頭像縮寫也會跟著更新。
   - 懶得一個個想可以直接按 **`✨ 自動填入建議名`**。
   - 可選擇未填寫對象要 **「自動給建議同事名（不露餡）」** 或 **「保留原名（只改我有填的）」**。

---

## ⌨️ 快捷鍵一覽（老闆鍵）

| 快捷鍵 | 功能 |
| :--- | :--- |
| `Alt + Shift + S` | 一秒切換 **Microsoft Teams ⇄ Outlook** 介面 |
| `Alt + Shift + T` | 一秒開啟 / 關閉整體偽裝（還原成原本 IG） |
| `Alt + Shift + N` | 一秒切換人名與頭像偽裝（忘記對方是誰時偷瞄用） |
| `Alt + Shift + B` | 一秒開關聊天室圖片 / 影片自動模糊 |

---

## 📁 專案結構

```text
├── manifest.json   # Chrome / Edge Extension Manifest V3 設定檔
├── content.css     # Teams / Outlook 深色主題樣式、Fluent UI 標題列、隱藏便利貼與模糊規則
├── content.js      # DOM 偵測引擎、雙主題外殼切換、人名/頭像非破壞性遮罩與快捷鍵
├── popup.html      # 擴充功能設定選單介面
├── popup.js        # 即時名單偵測與自訂人名對照邏輯
└── icons/          # 擴充功能圖示（16 / 48 / 128px）
```

---

## ❓ 常見問題（FAQ）

- **Q：安裝後沒有變身怎麼辦？**
  - 預設僅在 `https://www.instagram.com/direct/` 聊天室路徑啟用。請確認網址為 `/direct/` 並按 `F5` 重新整理；或在擴充選單中取消勾選「僅在聊天室啟用」。
- **Q：更新擴充功能程式碼後沒反應？**
  - 到 `chrome://extensions/` 對本擴充功能點一下 **重新載入（↻）**，再重新整理 IG 分頁即可。
- **Q：Instagram 改版後某個區塊沒套到樣式怎麼辦？**
  - 歡迎開 Issue 或發 Pull Request 回報對應的 DOM 結構一起維護！

---

## ⚠️ 免責聲明與商標聲明

- **研究與教學用途**：本專案為非營利之個人開源作品，僅供前端 CSS / DOM 操作與瀏覽器擴充功能（Manifest V3）開發技術研究與學術交流參考。所有程式碼與 SVG 圖示皆為獨立編寫，未包含任何官方素材或 SDK，且完全在瀏覽器本機端運行，不蒐集、不儲存亦不上傳任何使用者資料。
- **商標聲明**：Microsoft、Microsoft Teams、Outlook、Copilot、OneDrive 為 Microsoft Corporation 之註冊商標；Instagram 與 Meta 為 Meta Platforms, Inc. 之註冊商標。本專案與上述公司均無任何官方關聯、贊助或背書關係。若權利人認為本專案有任何不妥之處，請透過 Issue 聯繫，作者將立即配合調整或下架。
- **使用風險自負**：**上班或上課期間若因使用本工具被主管、同事或老師發現，請自行負責哈哈哈 😂！**

---

## 📄 License

[MIT License](./LICENSE)
