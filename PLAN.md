# PLAN：隙縫怪獸夜觀圖鑑（Monster Field Guide）— L1 鎖定版

> **狀態：PLAN 已就緒，等 Eric 批准**（2027-01-01）｜**未獲批准前：零 push、零部署、零 APP-SUBMISSION issue**
> 撰寫：Planner 策劃師（2027-01-01）
> 來源：Manager 總管規格卡＋Brief 正本 `/Users/ericpoondsi/OpenBot/Shared/IdeaTeam/briefs/2027-01-01-pollinations-monster-field-guide.md`（165 行，必讀全文）
> repo 名：`monster-field-guide`（Eric 指定，唔帶 HK）｜專案路徑：`/Volumes/Data/Projects/monster-field-guide`
> 部署：GitHub Pages（public URL 過審用）｜版本：`0.1.0` 起（Eric 持久規則：程式改動 bump version + tag；純 README 唔使）
> 語言：**只做英文版**（Eric 硬指令 2027-01-01）。全部 UI、按鈕、地圖／地形名、屬性名、AI prompt 與生成輸出（怪名／≤60 字描述）、本地 hard-code 真知識彩蛋 JSON、README 一律英文；零中文介面。
> 野心：唔做陽春 Demo（Eric 硬指令）。喺唔打破 L1 鎖定規則引擎、5–10 分鐘節奏、AI 零數值權前提下，將視覺質感、微互動、動畫手感、原創世界觀、一鍵擲骰 tactile 節奏、bespoke SVG 剪影兜底、AI prompt 一致性、紀錄卡收藏感、mobile-first 觸控、單元測試同過審完成度拉到極致——目標係一眼覺得可上 Pollinations Games 精選。

---

## 一、目標一句話

一款 mobile-first 單頁擲骰收集 game：玩家夜遊城市隙縫（天橋底、渠口、水泥縫），用 **100% hard-code 規則引擎** 擲骰遇怪、戰鬥、收服「隙縫怪」；Pollinations AI **只生成怪物皮**（圖、怪名、一句 ≤60 字描述），**零數值權**。一局 5–10 分鐘，目標過 Pollinations `APP-SUBMISSION` 上 Games catalog。

---

## 二、Eric 已拍板（2027-01-01）

| # | 決定 |
|---|---|
| A1 | repo 名 `monster-field-guide`（唔帶 HK） |
| A2 | 專案路徑 `/Volumes/Data/Projects/monster-field-guide` |
| A3 | 部署 GitHub Pages（public URL 過審用） |
| A4 | 範圍照 Brief L1 鎖定規格原樣，唔擅自擴充 |
| A5 | **只做英文版**（全部 UI／輸出／JSON／README） |
| A6 | **出盡 100 倍力**：唔做陽春 Demo，質感／互動／測試／過審完成度都要極致 |
| A7 | 大任務：PLAN 先行 → Eric 批准 → 派 Coder 工程師；**絕不派 CCode** |

---

## 三、鎖定 L1 規則引擎（一字不改，AI 零權力）

### 3.1 數值表（照跟，唔准郁）

| 項目 | 鎖定值 |
|---|---|
| 地圖 | 8×6＝48 格；3 種地形（路／草／水）；**草格 20 格（42%）** |
| 移動 | d6；每踏入草格擲 d6，**遇敵判定 40%** |
| 怪物 | 6 隻（3 屬性 × 2 隻）；屬性三角 **潮漲 > 岩層 > 光孢 > 潮漲** |
| 相剋 | 弱點 **×2**；**無抵抗減半** |
| HP／收服 | 統一 **HP 36**、統一 **收服 DC 15**（不設 T1/T2/T3 權重、三級 HP、DC 表） |
| 戰鬥骰 | 起始 **2d6**；每次成功收服 **+1d6**；上限 **4d6** |
| 收服流程 | 怪物唔反擊；玩家**不可自由切換剋制屬性**（弱點期望維持 1/3） |
| HP 歸零後 | 擲 **d20 + 已收服隻數 ≥ 15** 先收服到；**失敗即逃走**（嚴禁無限重擲），之後可再遇同一隻 |
| 過關 | 捉齊 **3 隻且 3 種不同屬性** |

### 3.2 節奏（Reviewer Monte Carlo 50k–60k 次）

平均 **5.05 min**／P50 4.68／P75 6.42／P90 8.28／**P95 9.50**；平均 ~13.3 場、~41.6 回合、~80 次移動骰（約 148 次點擊／局）。
→ UI 必用「**一鍵擲骰＋短動畫**」，零多餘確認彈窗。
→ **微調旋鈕**：慢過 10 分鐘調 HP 36→34；快過 5 分鐘調 36→38；**唔好郁 DC／遇敵率**。

### 3.3 世界觀與皮（原創，零撞車）

- **定位**：沿用「都市隙縫／夜觀」差異位，但**明確拎走**與 `WILDMARK`／`Field Notes`／`Wilds`／`Glow Trap`／`ASH` 重疊嘅「採集盒＋考察筆記＋鉛筆淡彩」三件套。
- **改用**：都市夜觀／**霓虹反光**／**藍曬（cyanotype）標記**風格＋原創用語（**都市紀錄卡**、**座標標籤**）。
- **禁**「精靈球／圖鑑／Pokédex／採集盒／考察筆記」撞車組合（字眼＋視覺）。
- **版權**：玩法屬公共 genre 可以借；皮完全自己一套——唔准似 Pokémon 或 Monster Journey（審核會睇）。
- **屬性名（英文，建議）**：`Tide`（潮漲）／`Strata`（岩層）／`Sporelume`（光孢）。三角：Tide → Strata → Sporelume → Tide。**唔好直用中文音譯做 UI 字**。
- **地形名（英文）**：`Pavement`（路）／`Fringe Grass`（草）／`Standwater`（水）。

### 3.4 教育彩蛋（被動，零拖節奏）

- 真知識 **100% hard-code**（本地 JSON，**每怪 1 句英文**）。
- **僅於收服後喺紀錄卡被動顯示一行**。
- **嚴禁**彈窗問答／獨立專題頁。
- AI 描述 **≤60 字**、**禁數字／日期／地名**，只作引言（零幻覺兜底）。

---

## 四、AI 邊界（硬規則：AI 只出皮，零數值權）

- AI 輸出**只限**：① 圖 URL／圖 ② 怪名 ③ ≤60 字描述。
- 所有數值（HP／DC／傷害／遇敵率／骰面）係**程式常數**，唔經任何 AI 輸出。
- **schema 校驗**：描述長度 ≤60 字；黑名單 pattern（阿拉伯數字 `0-9`、日期 pattern `\d{1,4}[-/\.]\d{1,2}`、地名 pattern）→ 校驗失敗**自動 fallback** 剪影＋hard-code 描述，**唔會污染遊戲狀態**。
- 怪名：若 AI 回傳空／重複／含禁用字 → fallback hard-code 名。

---

## 五、Pollinations 整合（必讀踩坑）

### 5.1 Auth：`<polli-connect>` OAuth PKCE

- 官方 drop-in：`<script defer src="https://cdn.jsdelivr.net/npm/@pollinations/ui@0.1.0-alpha.20/dist/connect.js"></script>` + `<polli-connect ...></polli-connect>`（per page 只用一個）。
- 登入後 `element.apiKey` 係用戶 `sk_`；**只存 `sessionStorage`／記憶體**（官方預設 `storage:"sessionStorage"`，key `polli:<appKey>:token`）。
- **絕唔入 `localStorage`／URL／log／repo**；**絕唔叫用戶貼 `sk_`**；**絕唔嵌 server shared key**。
- `app-key`（`pk_`）**選填**：冇都有 hostname 署名，照常 connect；如設 `pk_` 必以**頁面 URL（唔含 query／fragment）** register 做 Redirect URI，否則 `redirect_uri_mismatch`。
- `budget`（預設 5，最多 10）、`expiry`（天，預設 7）、`models="image,text"`、`permissions="usage"`。
- **建議**：先唔設 `app-key`（Q4），唔阻過審；之後補＋重新部署。

### 5.2 生成端點與模型

| 用途 | 端點 | 模型 | 已核實（2027-01-01） |
|---|---|---|---|
| 圖（_connect 後） | `https://gen.pollinations.ai/image/{prompt}?model=<id>` | `tongyi-mai/z-image-turbo`（或 `black-forest-labs/flux.1-schnell`） | 兩者 **`paid_only: false`** ✅ |
| 文字（怪名／描述） | `POST https://gen.pollinations.ai/v1/chat/completions`（OpenAI 相容） | `openai/gpt-5.4-nano` | **`paid_only: false`** ✅ |

- 提交前**逐個** `GET https://gen.pollinations.ai/v1/models/<id>` 再核實 `paid_only:false`（截圖存檔），唔可以寫死舊 catalog。
- **Gen image 一定要 key**：`gen.pollinations.ai/image/{prompt}` 無 key 只出已 cache 嘅 URL。

### 5.3 關鍵踩坑（2027-01-01 實測，必寫入程式）

1. **匿名 `image.pollinations.ai` 永遠 `x-model-used: sana`**（靜默忽略 `model=flux` 等）、等比縮入 **768×768**、**強制浮水印**（`nologo=true` 無效）、限頻 **1 張／45 秒 per IP**（HTTP **402 FREE_LIMIT**）。
2. → **生成一律打 `gen.pollinations.ai`**（需 `sk_`）；**嚴禁開局串行 pre-fetch**。
3. **未 connect**：先以**硬編碼 SVG 剪影＋預設樣本**開玩（零生成請求）。
4. connect 後：**按需要**背景生圖＋**`localStorage` 圖片快取**（只快取圖，**唔存 `sk_`**）；讀 **`Retry-After`** 退避。
5. **唔好將 JSON error 當圖片存**（response content-type 檢查；error JSON 一律唔入快取）。
6. 生成中設 **60 秒上限**，出友善錯誤；`402` 唔自動重試，顯示 `Retry-After` 冷卻。

### 5.4 過審 6 條（`review-prompt.txt` 逐條對齊）

1. **Reachable**：app URL 加載到。
2. **Purpose**：清楚做咩。
3. **Pollinations use**：live app 或 code 真打 Pollinations（唔靠描述）。
4. **Credit**：README 有標準 `badge-made-with.svg` badge **連去 `https://pollinations.ai/`**，肉眼可見（唔可以喺 code block／comment 內）；app 內都要有 badge／link。
5. **Sign-in**：`<polli-connect>` 跑 OAuth consent flow（唔需要有 `app-key`）；**唔可以**叫用戶貼 `sk_`。如嵌 `pk_`，其 `redirectUris` 要包含同 scheme＋host 嘅 app URL。
6. **Models**：預設模型存在且 `paid_only:false`。
- 另需 **16:9 截圖 ≥1280×720**。

---

## 六、技術 stack

| 組件 | 揀咩 | 點解 |
|---|---|---|
| 前端 | **Vite + vanilla TypeScript**（純靜態、零後端） | 同現有項目慣例（`hk-breathing-city`）；易過審、易部署 |
| 規則引擎 | 純 TS 模組＋`seedrandom`（可重現 RNG） | 全部常數 hard-code；AI 零權力 |
| 狀態 | 單一 `GameState`＋不可變更新 | 易測試、易回放 |
| 動畫 | CSS keyframes＋Web Animations API（`prefers-reduced-motion` 尊重） | tactile 手感，零重型相依 |
| 測試 | **Vitest**（jsdom） | 單元＋schema＋Monte Carlo regression |
| 部署 | GitHub Pages（`actions/deploy-pages`，`base: "/monster-field-guide/"`） | A3；public URL 過審用 |

---

## 七、目錄結構

```
monster-field-guide/
├── PLAN.md                       # 本檔
├── README.md                     # 六節大綱（全部英文，section 17）
├── LICENSE                       # MIT
├── .gitignore                    # dist/、node_modules/、.DS_Store
├── index.html                    # <polli-connect> + badge + app shell
├── package.json
├── tsconfig.json
├── vite.config.ts                # base: "/monster-field-guide/"
├── public/
│   ├── favicon.svg
│   └── og-image.png              # 16:9 截圖用（≥1280×720）
├── src/
│   ├── main.ts                   # 進入點：組裝 UI、初始 load
│   ├── config.ts                 # 全部 L1 常數（HP/DC/骰/遇敵率/URL/seed 基數）
│   ├── rng.ts                    # seedable RNG（可重現）
│   ├── engine/
│   │   ├── map.ts                # 8×6 生成、地形、20 草格
│   │   ├── dice.ts               # d6/d20/2d6..4d6
│   │   ├── encounter.ts          # 草格 40% 遇敵
│   │   ├── battle.ts             # 傷害、弱點 ×2、HP 36
│   │   ├── capture.ts            # d20+隻數≥15、失敗逃走
│   │   └── win.ts                # 3 隻 3 屬性
│   ├── data/
│   │   ├── monsters.ts           # 6 隻 hard-code 中繼資料（屬性、剪影 id、hard-code 名備援）
│   │   └── facts.json            # 每怪 1 句英文真知識（hard-code）
│   ├── art/
│   │   ├── silhouettes.ts        # bespoke SVG 剪影（6 隻，inline data URI）
│   │   └── generate.ts           # gen.pollinations.ai prompt＋退避＋content-type 守衛
│   ├── ai/
│   │   ├── prompt.ts             # 一致性 prompt 模板（圖／名／描述）
│   │   ├── schema.ts             # 輸出 schema 校驗（≤60 字、黑名單 pattern）
│   │   └── fallback.ts           # 剪影＋hard-code 描述
│   ├── auth/
│   │   └── connect.ts            # <polli-connect> 掛載、apiKey 讀取（sessionStorage）
│   ├── ui/
│   │   ├── map.ts                # 48 格 render、d6 移動、觸控
│   │   ├── dice.ts               # 一鍵擲骰＋短動畫
│   │   ├── battle.ts             # 戰鬥面板
│   │   ├── record.ts             # 都市紀錄卡（教育句被動一行）
│   │   ├── badge.ts              # Made with pollinations.ai badge
│   │   └── hud.ts                # HP、已收服、骰數、連線狀態
│   └── styles/
│       ├── tokens.css            # 霓虹／藍曬 palette、座標標籤字
│       └── app.css               # mobile-first 佈局、動畫
└── tests/
    ├── engine.test.ts            # 規則引擎（傷害／DC／逃走／過關）
    ├── schema.test.ts            # AI 輸出 schema 校驗＋fallback
    ├── montecarlo.test.ts        # 節奏 regression（平均 5.05／P95 9.50）
    └── auth.test.ts              # sk_ 儲存位置 grep 級守衛（唔入 localStorage/URL）
```

---

## 八、資料層與遊戲流程

```mermaid
flowchart LR
    A[進入頁面] --> B[開新局: 48 格地圖<br/>20 草格]
    B --> C[一鍵掷 d6 移動]
    C --> D{踏入草格?}
    D -->|否| C
    D -->|是| E[掷 d6 遇敵 40%]
    E -->|無| C
    E -->|有| F[登場: 剪影/AI 圖<br/>AI 名+描述]
    F --> G[戰鬥: 2d6 起<br/>弱點 x2]
    G --> H{HP 36 歸零?}
    H -->|未| G
    H -->|是| I[收服: d20+已收服隻數 >= 15]
    I -->|成功| J[+1 隻, 骰 +1d6 上限 4d6]
    I -->|失敗| K[逃走, 唔重擲<br/>之後可再遇]
    J --> L{3 隻 3 屬性?}
    K --> C
    L -->|未| C
    L -->|是| M[過關 -> 重開]
```

**內部型別（建議）**

| 型別 | 欄位 |
|---|---|
| `Tile` | `x`、`y`、`terrain: "pavement" \| "fringe" \| "water"`、`visited` |
| `Monster` | `id`、`name`、`element`（tide/strata/sporelume）、`hp`、`art`（SVG/URL）、`fact` |
| `GameState` | `map`、`player`、`encounter?`、`captured: Monster[]`、`dicePool`、`turn`、`phase` |

**AI 生成流程（按需，唔 pre-fetch）**

```mermaid
sequenceDiagram
    participant U as 玩家
    participant A as App
    participant P as <polli-connect>
    participant G as gen.pollinations.ai
    U->>A: 進入頁面
    A->>A: 開局（零生成請求）
    Note over A: 未 connect → 顯示 SVG 剪影<br/>完全唔打生成 API
    U->>P: 撳 Connect（選用）
    P-->>A: element.apiKey = sk_（sessionStorage）
    U->>A: 收服到 1 隻
    A->>A: 慳住先（非必要唔生圖）
    Note over A: 背景才生圖；一怪一張<br/>localStorage 只快取圖
    A->>G: GET /image/{prompt}?model=tongyi-mai/z-image-turbo
    G-->>A: image（或 402/5xx）
    A->>A: content-type 守衛<br/>JSON error 唔入快取
    A->>A: 402 → Retry-After 退避<br/>5xx/timeout → 重試一次
    A-->>U: 紀錄卡顯示圖＋被動教育句
```

---

## 九、AI Prompt 一致性與 Fallback

**圖 prompt 固定骨架（只換怪 key 詞，保住風格一致）**：

```
A bespoke original creature portrait for a night urban field guide,
subject: {monster name} — {element} type, urban crevice habitat,
wet concrete, neon reflections, cyanotype blue-and-white field-mark aesthetic,
high detail, moody rim light, centered square composition,
no text, no watermark, no logo.
```

**名＋描述（`openai/gpt-5.4-nano`，JSON mode 建議）**：

```
You name and describe one original creature for a night urban field guide.
Return JSON only: {"name": "<2-3 words, no numbers>", "blurb": "<=60 chars, no digits, no dates, no place names>"}.
Element: {element}. Habitat: urban crevice at night.
```

- `schema.ts`：`name` 非空、無 `0-9`、無日期 pattern、無地名黑名單、無「Pokédex／采集盒」等禁用詞；`blurb` `trim().length <= 60`、無 `0-9`、無日期 pattern。
- 校驗失敗 → `fallback.ts` 用 hard-code 名＋hard-code 描述，**唔重試燒額度**。

---

## 十、UI／UX（100 倍力重點）

- **mobile-first**：390px 闊完整可玩；thumb-zone 大按鈕（最小 44×44pt）； Landscape 提示＋支援。
- **一鍵擲骰**：單一主按钮，短動畫（≤250ms），**零確認彈窗**。
- **tactile 手感**：按鈕 press scale、骰面翻轉、傷害數字 tick、HP 條收窄、收服成功 cyanotype 印记蓋章。
- **世界觀**：座標標籤（`22.3193° N, 114.1694° E` 風格，**唔好用真實地名**？— 座標係虛構格式，見 Q3）、霓虹反光、藍曬標記、都市紀錄卡。
- **紀錄卡收藏感**：剪影→生成圖 upgrade、教育句被動一行、已收服圖鑑。
- **連線狀態**：未 connect 顯示「Play offline with field silhouettes · Connect for AI skins」。
- **accessibility**：`prefers-reduced-motion` ↓ 動畫；對比度合 WCAG AA；焦點可見。

---

## 十一、GitHub Pages 部署

- `vite.config.ts`：`base: "/monster-field-guide/"`（repo 名做 base，唔係 `/`，否則 asset 404）。
- `.github/workflows/deploy.yml`：`actions/deploy-pages`（見 `hk-breathing-city` 慣例：checkout → setup-node → `npm ci` → `npm test` → `npm run build` → configure-pages → upload-pages-artifact → deploy-pages）。
- 部署由 **GitHub 發佈員** 或 Coder 喺 Eric 批准後執行（**未批准零部署**）。
- public URL：`https://<owner>.github.io/monster-field-guide/`。

---

## 十二、測試策略

- **`engine.test.ts`**：d6 移動、草格 40%、傷害（弱點 ×2、無抵抗減半）、HP 36、2d6→4d6、DC 15、d20+隻數≥15、失敗逃走無重擲路徑、3 隻 3 屬性過關。
- **`schema.test.ts`**：描述 ≤60 字、數字／日期／地名黑名單、禁用詞、空值、fallback 觸發。
- **`montecarlo.test.ts`**：≥50k 次模擬 → 平均 ~5.05 min、P95 ≤ 9.50；鎖死「唔郁 DC／遇敵率」，只驗 HP 旋鈕（34/36/38）。
- **`auth.test.ts`（grep 級守衛）**：`sk_` 只見於 sessionStorage／記憶體；無 `localStorage` 寫 `sk_`、無 URL 帶 `sk_`、無「貼 sk_」輸入框。
- **真機**：iPhone Safari ＋ desktop Chrome 各開一局；斷網開局照玩。

---

## 十三、過審件清單

| 項目 | 要求 | 我們點準備 |
|---|---|---|
| App Name | 必填 | Eric 由候選清單揀（見第十八節） |
| Description | 必填，20–200 字 | 一段英文：hard-code dice engine + Pollinations 只出皮 |
| App URL | 同 repo 二選一 | GitHub Pages public URL（先部署） |
| GitHub repo | 二選一 | `Wereling1992/monster-field-guide`（public） |
| Screenshot | **必填**，16:9 建議 | **≥1280×720** 真實畫面截圖 |
| Category | 必填 | `games` |
| Platform | 必填 | `web` |
| Language | 必填 | `en` |
| Quest | 非 quest 留空 | **留空** |
| Badge | 必加 | README badge ＋ app 頁面肉眼可見 badge |
| 類型標籤 | `APP-SUBMISSION` | 開 issue 時加 label |

---

## 十四、OUT 清單（明確唔做，唔准加返）

- 三級 HP／三級收服 DC／T1-T3 權重表
- 怪物反擊回合／自由切換剋制屬性
- 無限重擲收服骰（失敗即逃走）
- 彈窗問答／獨立教育專題頁
- 多人／帳號雲存檔／原生 app
- 開局串行 pre-fetch 生成圖
- AI 管任何數值（HP／傷害／DC／掉落）

---

## 十五、風險與兜底

1. **402 FREE_LIMIT**：未 connect 用 SVG 剪影＋預設樣本；connect 後按需生圖＋快取；`Retry-After` 退避。
2. **斷網／離線**：規則引擎全 hard-code，離線照玩；AI 圖全部有 fallback。
3. **AI 描述幻覺**：prompt 禁數字／日期／地名＋≤60 字；真知識只由本地 JSON 出。
4. **節奏超標**：只郁 HP 旋鈕（36↔34／38），唔郁 DC／遇敵率；實測 5–10 分鐘先算過。
5. **版權撞車**：提交前逐項核對禁用組合清單＋同 Pokémon／Monster Journey／SnapMonster 目視 diff。
6. **`gen.pollinations.ai` 要 key**（401）：唔可以當免費路徑；文獻成文後可能再變，落地前再核。
7. **模型 catalog 會變**：以 runtime `/v1/models/<id>` 做最終核對。

---

## 十六、Phase 0 先行核實（已完成，2027-01-01）

| # | 核實項 | 結果 | 結論 |
|---|---|---|---|
| V1 | `/v1/models` 三個默認模型 | `tongyi-mai/z-image-turbo`、`black-forest-labs/flux.1-schnell`、`openai/gpt-5.4-nano` 全部 **`paid_only: false`**（HTTP 200） | ✅ 免付費合規 |
| V2 | `<polli-connect>` 官方 bundle | `@pollinations/ui@0.1.0-alpha.20` `dist/connect.js` 存在；`storage:"sessionStorage"`、token key `polli:<appKey>:token`、`app-key` 選填 | 照抄官方 snippet |
| V3 | `gen.pollinations.ai` 文檔 | `image.pollinations.ai`＝Free Classic（sana、768×768、45 秒/IP）；`gen.pollinations.ai/image/{prompt}` 需 key | 生成一律打 gen；嚴禁 pre-fetch |
| V4 | 匿名 image endpoint 行為 | `x-model-used: sana` 固定、浮水印燒死、402 FREE_LIMIT | prompt 預方形構圖；402 退避 |
| V5 | `review-prompt.txt` 6 條 | Reachable／Purpose／Pollinations use／Credit／Sign-in／Models | 見 §5.4、§13 |
| V6 | repo 名衝突 | GitHub 存在 2 個同名 `monster-field-guide` repo（他人），我哋用 `Wereling1992/monster-field-guide`，**無冲突** | 直接可用 |

---

## 十七、README 六節大綱（全部英文）

1. 一句定位＋badge（`badge-made-with.svg` → `https://pollinations.ai/`）
2. 玩法說明（擲骰圈＋過關條件＋截圖）
3. Quick start（純靜態，clone ＋ 開頁即玩）
4. 技術架構（hard-code 規則引擎＋Pollinations 邊界：AI 只管皮）
5. `<polli-connect>` OAuth／`sk_` 安全說明
6. License／致謝／Pollen 說明

---

## 十八、待 Eric 揀：App 英文名候選（3–5 個，完全原創、零撞詞）

> 已核對 GitHub 名稱碰撞（`in:name` total ≈ 0 優先）同禁用清單（Pokédex／Field Notes／Monster Journey／Collection Case／WILDMARK／Wilds／Glow Trap／ASH 全部避开）。全部英文、零中文、呼應「都市隙縫夜觀／霓虹反光／藍曬標記」世界觀。

| # | 候選名 | 語感／點解 | GitHub `in:name` 碰撞 |
|---|---|---|---|
| 1 | **Siltbound** | 「淤泥＿隙縫」＋ bound（ bounds／boundless），夜觀都市邊緣感；短、記得到 | 0 ✅ |
| 2 | **Glimmerdraught** | glimmer（霓虹微光）＋ draught（穿堂風／水道），隙縫氣流＋水光 | 0 ✅ |
| 3 | **Nightpocket** | 夜觀＋口袋縫（crevice 嘅雙關），collection 感強但唔撞「collection case」 | 0 ✅ |
| 4 | **Dampmark** | 潮濕痕記＝藍曬印記（cyanotype mark）嘅白話呼應；「mark」避開 WILDMARK | 0 ✅ |
| 5 | **Gloamline** | gloam（暮色）＋ line（座標線／縫線），夜觀＋座標標籤語感 | 1（他人細 project）⚠️ |

**建議**：順位 1→3；Eric 揀一個，ClientConfig（repo 名已定 `monster-field-guide`，app 名只影響 UI 標題／README／提交單 App Name）。

---

## 十九、分工與流程

- **Coder 工程師**：按本 PLAN 實作（大任務，絕不派 CCode）。
- **Reviewer 審查員**：寫 `REVIEW.md`，對拍 L1 數值表、測試、過審件；FAIL 指回本 PLAN。
- **GitHub 發佈員**：commit／push／Release（程式改動 bump version＋tag）。
- **Docker 發佈員**：本案純靜態，**不適用**；若日後需上 Docker Hub，由 Docker 發佈員負責，唔交由 Coder 推送。
- **Manager 總管**：列重點＋app 名候選呈 Eric 批准，再派 Coder。

**審批門**：本 PLAN 獲 Eric 批准前 → 零 git push、零部署、零 `APP-SUBMISSION` issue。
