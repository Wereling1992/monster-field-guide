# PLAN：Crevice Monster Nights（隙縫怪獸夜觀）— v0.2.0 玩法大改（L2）

> **狀態：v0.2.0 玩法大改提案已就緒，等 Eric 拍板**（2027-01-01）｜**未獲批准前：零 push、零部署、零 APP-SUBMISSION issue**
> **現行版本**：`0.1.2`（8×6 地圖＋d6 bounce 移動，STATUS 詳列；126 tests）。**本 PLAN §一～§十九 係舊版（品牌 Nightpocket／路徑 monster-field-guide）歷史記錄**，仍保留作脈絡；**§二十起的 L2 新玩法以現行 `crevice-monster-nights`（v0.1.2 品牌／路径／base）為準**，舊版名稱僅在未受改動處（術語、世界觀、AI 邊界）继续引用。
> 撰寫：Planner 策劃師（2027-01-01）｜來源：Manager 總管規格卡
> 語言：**只做英文版**（Eric 硬指令）｜mobile-first｜5–10 分鐘一局
> 版本：`0.1.2 → 0.2.0`（Eric 持久規則：程式改動 bump version + tag）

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

---

## 二十、v0.2.0 玩法大改（L2）——三巷步進・起手怪・回合制・XP・Boss

> Eric 2027-01-01 拍板：混合移動・起手怪・隨機事件；**追加拍板：方案 B 回合制 + 30 步 Boss 戰 + XP/升級 + 取消收服機制（「唔需要 capture」）**。本節係 Planner 設計，交 Eric 終審後先开工。**硬邊界**：Pollinations AI 零數值權（只出圖／名／≤60 字描述，引擎 hard-code）；英文 UI；mobile-first；5–10 分鐘一局；126 tests 跟新玩法改寫。

### 20.1 作廢 vs 保留（唔准擅自改）

| 舊 L1 規則 | 狀態 | 說明 |
|---|---|---|
| 8×6＝48 格地圖 | **❌ 作廢** | 由「三巷步進」取代（20.2） |
| d6 移動＋bounce（撞牆反彈） | **❌ 作廢** | 改為「左／中／右」三揀一前進 |
| 「只有踩到草格先遇敵」 | **❌ 作廢** | 改為每步內容 roll（20.3） |
| 草／路／水三地形（20/14/14 分佈） | **🔄 改造保留** | 語意保留（Pavement／Fringe Grass／Standwater），改做每步落點地形标签，影響事件／遇敵池（20.2） |
| HP 36（野生怪血量） | **❌ 作廢（重定）** | Eric 2027-01-01：冇收服流程後，一場战斗打幾耐要重新定；改為 **`WILD_HP`**（新值由 Monte Carlo 定，建議 20–28，見 20.5） |
| 收服 DC 15（d20 + 已收服數 ≥ 15，失敗即逃走） | **❌ 作廢** | Eric「唔需要 capture」——成個收服機制取消（20.5B） |
| 2d6 起始→每次收服 +1d6→上限 4d6（收服骰成長） | **❌ 作廢** | 再冇收服，改成 **XP 等級成長**（20.5A）；起始同上限改用 `START_DICE_COUNT`／`MAX_DICE_COUNT` 或等級加攻，見 20.5A |
| 過關＝捉齊 3 隻 3 種不同屬性 | **❌ 作廢** | R1 收集已降級而家連收集都冇；唯一終局＝30 步後 **Boss 戰**（20.5C 改寫） |
| 6 隻怪「野生＋可收服」語意 | **❌ 作廢** | 6 隻剩「野生遭遇＋Boss」語意；唔再分「可收服」，全部係對手（紀錄卡改為**圖鑑展示**，見 20.5C） |
| 收服流程「怪物唔反擊、不可自由切換剋制屬性」 | **❌ 作廢（Eric 明確授權）** | Q1 拍板方案 B：野生怪**會反擊**；回合制 **Attack／Flee**（冇 Capture） |
| 屬性三角 Tide > Strata > Sporelume > Tide、弱點 ×2、無抵抗減半 | **✅ 保留** | 用於起手怪（拍檔）、野生怪**同 Boss** 嘅剋制計算；**Boss 屬性每局隨機**（20.5B） |
| 教育彩蛋／AI 邊界／Collect card／世界觀 | **✅ 全部保留** | AI 零數值權照舊；Collect card 由「收集」改「**圖鑑展示**」（20.5C） |

### 20.2 混合移動：三巷步進制（主推）

**模型**：廢棄 8×6 棋盤，改做 **3 條並排窄巷（Left / Centre / Right lanes）**，每條深度 **D 步**（建議 D≈14，可調）。玩家每回合睇前面三條巷嘅下一步，揀其中一條行一步（tap 該巷）。每逢落點就「停」並切對應畫面（20.3）。

- **點解係三巷唔係純直線**：Eric 要「左／中／右」三方向——三巷就係呢個語意（揀一條巷向前），同時保留「唔同地方唔同風險」嘅策略感。
- **地形**：每一步落地有地形标籤——`Pavement`（安全，事件/無事）、`Fringe Grass`（高遇敵）、`Standwater`（中等，或有恢復事件）。三條巷每一步嘅地形由 RNG 抽（FRNG：fringe 42% 之類，可再校）。
- **玩家狀態**：`lane`（而家喺邊條）、`step`（已行幾步，上限 30）、`partnerHp`、`level`、`xp`、`defeatedIds[]`（遭遇紀錄，唔係收集）。
- **唔使用棋盤 UI**：UI 改成「三巷透視走廊」，每步突顯三條巷嘅下一步格，揀一条就前行；保留霓虹／藍曬世界觀。
- **終局（Eric 拍板 Q2）**：**限 30 步**；行完 30 步（或更早全封）即觸發 **Boss 戰**（20.5B）。30 步 × 17% ≈ **5 場怪**、× 15% ≈ **4–5 個事件**，係 XP／升級嘅**唯一來源池**（20.5A）。
- **節奏**：由 Coder 以 Monte Carlo 複核 5–10 min（30 步、怪率 17%、事件 15%、回合秒數照舊）；必要時調 `SECONDS_PER_MOVE`／事件演出長／`WILD_HP`，**唔好**郁 DC／骰結構（硬邊界）。

### 20.3 每步內容 roll（replace 8×6 遇上草先 check）

每一步落地，由 RNG 決定 **一種內容**（互斥）：

| 內容 | 建議基礎幾率 | 觸發後的畫面 |
|---|---|---|
| Monster encounter | 17–20%（可再校） | 入 battle sheet（照舊 `onBattleSettled` 流程） |
| Random event | 15% | 入 event sheet（20.6 事件池） |
| Empty（空白） | ~65% | 短路動畫（例如一陣風），返回三巷 |

- **唔會連續兩個 monster 直程疊**：加 **pity rule** 減壓——若上一步係 monster，下一步 monster 率 -15%（最低 15%），避免連場感到重複。
- **遇敵率唔可以照抄 40%**：舊版 40% 係「per fringe tile」而 grass 佔 42% → 實際 **每步有效怪率 ≈ 0.42×0.40 ≈ 17%**，先至做到 ~13.3 場／~80 步。新版每步都 check，若照用 40% 會變成 ~40%×步數 → 步數少咗一半但場數多 2.4 倍，**節奏一定爆**。故 **每步 monster 率應降到 ~17–20%**（配合事件 15%、空 65%），並用 Monte Carlo 複核。最終數字由 Coder 以 Monte Carlo 校驗，**唔好硬拍**。

### 20.4 開局：三選一起手怪（拍檔）

- 開局揀一隻起手怪做**拍檔**（Tide／Strata／Sporelume 各一，共 3 揀 1）。
- **拍檔＝佢嘅本體**：HP、攻擊、等級全部跟拍檔走（唔再有「已收服」概念）。拍檔 HP 歸零＝嗰場輸（見 20.5B）。
- 三條已收束路線見 **20.5**；**正選方案 B**（Eric Q1），改動最小者爲 A'（後備記錄）。

### 20.5 對戰系統（Eric 已拍板 Q1＝方案 B 回合制，2027-01-01）

> **正選：方案 B（Active Partner 回合制）**——Eric 明確授權廢除 L1「怪物唔反擊」。下方 A'／C 保留作後備記錄。**新範圍：XP／升級（20.5A）＋ Boss 戰（20.5B）＋ 收集條件共存（20.5C）**。

**方案 A — Passive Partner（後備記錄，未採納；內文 L1 數值已被 20.1 作廢，只作歷史）**
- 拍檔**唔出場打**，只提供「被動」：開局多 **+1d6**（即 2d6→3d6 起步）＋ lock 一個「已知弱點提示」（例如拍檔會指出面前野生的属性）＋視覺同行。
- 野生戰 **完全照旧**：2d6→4d6、弱點 ×2、HP 36、怪物唔反擊、DC 15、失敗逃走。（**註**：呢啲 L1 數值已按 Eric 追加拍板作廢——見 20.1；本方案只作未採用記錄。）
- 平衡影響：起始 dice +1 會**明顯加速**收服（期望傷害由 7 → 10.5/回合）。若要唔影響 5–10 min，就**唔可以**加 dice；**方案 A'（最終建議）**：拍檔 = **弱點雷達（提示）＋不算戰力**，dice 完全照旧。這樣 locked 值 100% 不動、節奏影響接近 0。
- 改動規模：**低**（config 加 partner element；battle 加一個提示字段；UI 加拍檔頭像）。
- 風險：低（核心迴圈完全唔變）。

**方案 B — Active Partner 回合制 ✅ 正選（Eric 2027-01-01 拍板；已按追加拍板簡化為 Attack／Flee——野生戰；**Boss 例外只有 Attack**，Eric 2027-01-02）**
- 拍檔有自己的 **HP（`PARTNER_HP`，建議 40–48，見下）**，每回合玩家可以揀：**Attack（拍檔出招）／Flee（逃走）**。野生怪**會反擊**（每回合打拍檔）。
- **再冇 Capture 呢個掣**（Eric 追加拍板「唔需要 capture」）；**冇收服機制**。
- **勝負**：野生怪 HP 歸零＝**打贏**（攞 XP 走人）；拍檔 HP 歸零＝**嗰場輸**（任何 hydrophilic 減益／碰壁分支）；Flee＝安全脫離但少攞 XP。
- **HP／節奏重校**：冇收服回合後，每場回合數下降——`WILD_HP`（原 36）由 Monte Carlo 定，**建議降到 20–28**；拍檔 HP 建議 40–48、每場後回 10–15（靠事件／升級回）；反擊建議 **1d6+地形**（平均 ≈4.5/回合）。**必須重新 Monte Carlo 先平手到 5–10 分**。

**方案 C — Hybrid「Partner Strike」（中間，未採納）**
- 拍檔代打（計算傷害照舊 2d6 制），**但拍檔有自己 hp**（建議 18–22），野生怪唔反擊（保留 L1）；當拍檔 hp 歸零，當下嗰場**直接失敗**（不能收服、唔扣收集），之後回滿再出發。
- 拍檔 hp 可靠**事件**（補血）回復（呢個正好同 §20.6 事件池連埋）。
- 平衡：拍檔 hp 中等令玩家有「保住拍檔」動機，但唔引入敵方反擊、唔改核心規則。改動規模 **中**；Monte Carlo 重跑。
- 建議次序：**先 A'（拍住先上線）→ 揀啱再上 C → B 最高風險最後**。~~（Eric 已選 B，呢個次序只作歷史參考）~~
- **Player 方向修正（Q1）**：Eric 要 B 嘅體感，但唔郁 locked values 先係硬邊界 —— 故 B 嘅 HP／傷害由 **partner 專屬旋鈕**（`PARTNER_HP`、`MONSTER_COUNTER_DAMAGE`）控制，**弱點 ×2／骰結構一概唔郁**。（HP 36／DC 15 已按 Eric 追加拍板作廢，見 20.1。）

#### 20.5A XP 與升級系統（新範圍，Eric Q2；已按追加拍板去除收服）

**來源**（只有野生戰畀 XP；事件／Boss 唔畀——Boss 戰亦冇 Flee 呢個選項）：
| 事件 | 建議 XP | 說明 |
|---|---|---|
| 每回合 Attack 命中 | +1 | 鼓勵進攻，唔鼓励拖場 |
| 擊倒野生怪（HP 歸零） | +8 | 主收入 |
| Flee 成功 | +2 | **只限野生戰**（Boss 戰冇得 Flee，見 20.5B）；比舊「+1」高——保障避戰玩家都搵到成長（不然硬拼先有 XP 會扭曲行為） |

**等級**：`level = floor(xp / 10) + 1`（上限 9）。以 30 步 × 17% ≈ **5 場**估算（每場約 4–6 命中＋1 次擊倒 ≈ +12～14 XP）：全勝 ≈ +60～70 XP → **Lv3–4**；一半 Flee ≈ +40～50 → **Lv2–3**；大部分逃走 ≈ +10～20 → **Lv1–2**。（場數少，值域刻意令 Boss 戰仍然有挑戰。）

**每級成長點選一時加**：
1. **+2 攻擊**（fixed damage，逐層加碼）
2. **+4 拍檔 HP**

**建議讓玩家二選一**（Attack / HP），每次升Lv揀一次；以 5 級計 Boss 前約揀到 3 次 → 有 build 取捨但唔會爆標。唔好加被動回血／複修類被動——保留「撳二選一」嘅簡潔度。

**可調常數**（全部入 `config.ts`）：`XP_PER_HIT=1`、`XP_ON_DEFEAT=8`、`XP_ON_FLEE=2`、`XP_PER_LEVEL=10`、`MAX_LEVEL=9`、`LEVEL_CHOICES=["attack","hp"]`、`ATTACK_PER_LEVEL=2`、`HP_PER_LEVEL=4`。（**冇** `XP_ON_CAPTURE`——已作廢。）

#### 20.5B Boss 戰（新範圍，Eric Q2；已按追加拍板去除收服；Eric 2027-01-02：**冇得 Flee**）

- **觸發**：行完 **30 步**（或三巷提前封）。**唯一終局**（20.5C）。
- **誰打**：拍檔自己應戰。**撳掣得 Attack**（Eric 2027-01-02：Boss 戰**冇得 Flee**，亦冇 Capture；硬打到底）。
- **Boss 屬性（Eric 2027-01-02 拍板）：每局隨機抽 Tide／Strata／Sporelume 其一**——唔再「由起手元素決定」、**冇恆定剋制方向**。**弱點 ×2 只適用於 partner 攻擊 Boss 嘅方向**（按 Boss 屬性同拍檔屬性嘅三角結果）；**Boss 反擊唔計弱點**，恆 flat `1d6+4`（見下行）。
- **Boss 數值（建議，由 Monte Carlo 最終定）**：**HP 90–120**（约 4–5× 新 `WILD_HP`）、**反擊恆 `1d6+4`**（平均 ≈7.5/回合，**唔受弱點 ×2 影響**——×2 只計 partner 打 Boss）、**每命中扣 2–4**；**唔使 CAPTURE_DC**（冇 capture 機制，直接移除）。
- **無 Flee（Eric 2027-01-02 拍板）**：Boss 戰**只有 Attack 一掣**，硬打到底；原本「Flee＝提早結算」同「上限 3 次 Flee」**作廢**。
- **勝負結局**：贏＝通关畫面（顯示最終 Lv 同遭遇紀錄）；輸（拍檔 HP 歸零）＝**「碰壁」分支**（英文文案如 "The crevice kept its secret tonight."），非 game over。

#### 20.5C 終局改寫（收集已取消；Eric 追加拍板）

- **唯一終局＝30 步後 Boss 戰**；輸贏即結局（見 20.5B）。**R1 嘅收集條件 (i)/(ii) 已 moot**（冇收集，呢條問題自動消失）。
- **6 隻怪點算**：由「可收服」改為**圖鑑展示（field guide / journal）**——`defeatedIds[]` 記「遇過／打贏過咩怪」，**唔係 collect**。遇到 6 隻全打贏＝完美紀錄（小說式 ending flavor text 一句）。
- **UI 改動**：移除「已收服 N 隻」counter 同「3 隻 3 屬性」過關提示；改显示 **拍檔 HP／XP／Lv**（.primary）＋ **journal 連結**（.secondary）。
- **保留**：Collect card 嘅卡面視覺（教育句被動一行）**以 journal 形式顯示**——冇攞到嘅怪就唔出現張卡（更似 field guide），玩家若想睇返打贏嘅嘢，揭至 journal 睇。
- **結論**：收集 UI 由「收集咭疊」改成「**圖鑑／日誌**」，零收集壓力，純故事／紀錄。

### 20.6 隨機事件池（Eric Q4：先做 4–5 種核心）

觸發率：每步 15%（可再校）；同一节点只出「怪」或「事件」其一。事件**必須 100% hard-code、純文字冇 AI**（AI 零數值權照舊）。

**v0.2.0 首發 5 種**：

| 事件 | 效果（hard-code） | 類型 |
|---|---|---|
| **Heal Spring** | 拍檔回血 +10 | 補血（Eric 例） |
| **Adrenaline Surge** | 下一回合傷害 ×2 | 增益 |
| **Fog Bank** | 下一步遇怪率 -10%（最低 5%） | 防御增益 |
| **Echo Chamber** | 睇到三條巷下一步嘅內容類型（怪/事件/空） | 資訊 |
| **Glimmer Find** | 立即 +2 XP | 進度增益 |

**下一版（v0.2.x）後加**：Scent Trail（+30% 遇怪）、Crevice Snare（skip 一步）、Streetlamp Safe（記錄點）、Strange Spoor（指定下場屬性）。

- 事件池**可以抽返之前出過**（可重複）；可加**權重**（壞:好 = 2:3）令體感正向。
- **事件的數值**全部放 `src/config.ts`，同 HP/DC/XP 一齊鎖；唔好_refs AI。

### 20.7 平衡方法論（唔好估）

1. Coder 改版後**先唔好真機**，先以 **Monte Carlo（seedrandom 模擬 ≥50k runs）** 用差取值 run：`WILD_HP`、`PARTNER_HP`、`MONSTER_COUNTER_DAMAGE`、`BOSS_HP`、`BOSS_DAMAGE`、`XP_PER_LEVEL`、`ATTACK_PER_LEVEL`、`HP_PER_LEVEL`、`MONSTER_RATE_STEP`、`EVENT_RATE`。
2. 鎖定回归：`TARGET_MEAN_MINUTES≈5.05`、`TARGET_P95≤9.50`（沿 v0.1.2 STATUS 常數）。**若 P95 超標**，優先調 `EVENT_RATE`／`SECONDS_PER_MOVE`，再退而求其次 `WILD_HP`；**唔好**調 Boss 條件／骰結構／弱點倍數（Eric 硬邊界）。
3. 可用的旋鈕優先序：① `EVENT_RATE` ② `MONSTER_RATE_STEP`（±3%）③ `WILD_HP`（原 36→建議 20–28）④ `PARTNER_HP`（令 Boss 戰有張力）。**DC／弱點倍數／骰數結構**已作廢或唔郁；**XP 成長曲線／Boss 數值**（新設計核心）要 Eric 先過目初稿。
4. 每次調參跑 `tests/montecarlo.test.ts`（fast-sim parity 也要保：fast sim 同 real engine 一致）。

### 20.8 測試策略（126 tests 跟住改寫）

| 檔案 | 改動 |
|---|---|
| `tests/engine.test.ts` | **删** 8×6 map / bounce / **收服（capture）分支**；加三巷步進、每步 content roll、pity、起手怪三選一、回合制（野生 Attack／Flee；Boss 只有 Attack）、反擊、拍檔 HP 歸零失敗 |
| `tests/capture.test.ts` | **成個檔案撤走**（收服機制已作廢） |
| `tests/montecarlo.test.ts` | 由「平均 80 moves / 13.3 場」改成「30 步、17% 怪率、15% 事件、XP 成長、Boss 戰」新模型；fast-sim 同步改；TARGET 常數＋Boss 勝率 lock |
| `tests/schema.test.ts` | 基本唔變（AI 輸出規範冇改） |
| `tests/generate.test.ts` | 唔變 |
| `tests/skin.test.ts` | 小改（拍檔頭像／Boss 造型） |
| `tests/auth.test.ts` | 唔變（守衛範圍保留：sk_ 唔入 localStorage 等） |
| 新增 `tests/events.test.ts` | 首發 5 種事件派發、權重、可重現性（seed） |
| 新增 `tests/starter.test.ts` | 三選一急行分支 |
| 新增 `tests/xp.test.ts` | XP 獲取（命中／擊倒／Flee）、等級、二選一升階、升級曲線 |
| 新增 `tests/boss.test.ts` | 30 步觸發、Boss **屬性每局隨機**（三角都 cover）、Boss 數值、**無 Flee**（只有 Attack）、結局分贏／輸 |

**硬要求**：所有 numeric Assertion 要嘛 lock config 常數，要嘛 lock Monte Carlo 結果；唔好留下「预期不等於實際」嘅模糊 Test。

### 20.9 版本／README／交付

- **版本**：`0.1.2 → 0.2.0`（玩法大改＝+minor）；tag `v0.2.0`；`package.json` version＋`vite.config base`（已 `/crevice-monster-nights/`）唔使再改。
- **README（英文）要更新段落**：玩法說明由「roll d6 move on an 8×6 grid」改為「pick Left/Centre/Right to advance; stop at encounters/events」；新增「Starter partner」「Events」兩段；**移除所有 capture／collect 字樣**，改寫為「defeat wild creatures for XP, level up, face the Boss after 30 steps」；限制同 Quick start 微調。
- **App Name**：Eric 揀（§十八 候選仍然適用；維持 Crevice Monster Nights 亦可）；路徑／repo 已係 `crevice-monster-nights`。
- **交付**：Coder 按本 PLAN §20 實作（大任務）；Reviewer 對拍新 ENGINE 同 126→新一套測試；GitHub 發佈員 push tag v0.2.0。

### 20.10 Eric 拍板紀錄（2027-01-01／01-02）＋剩餘待決

| # | Eric 答案 | 跟進 |
|---|---|---|
| Q1 | **方案 B 回合制**（明確授權廢除「怪物唔反擊」）；**追加拍板：取消收服機制**（「唔需要 capture」） | ✅ 已寫入 20.5；野生戰兩掣 **Attack／Flee**，**Boss 戰只有 Attack（Eric 2027-01-02：冇得 Flee）**；capture 測試全撤 |
| Q2 | **30 步限期 + Boss 戰；XP/升級系統**（新增範圍） | ✅ 20.5A/B/C；**終局＝唯一 Boss 戰**（收集已取消，20.5C 改寫） |
| Q3 | **每步怪率 17%** | ✅ 已寫入 20.3；Monte Carlo 複核 |
| Q4 | **事件池先做 4–5 種核心** | ✅ 首發 5 種（Heal Spring／Adrenaline Surge／Fog Bank／Echo Chamber／Glimmer Find），其餘留 v0.2.x |
| Q5 | 開局玩家三屬性揀一起手怪 | ✅ 照建議作實（20.4） |
| Q6 | App Name 維持 **Crevice Monster Nights** | ✅ |
| R1 | ~~收集條件同 Boss 共存 (i)/(ii)~~ | **moot**（收集已取消）——20.5C 改為純終局改寫 |
| R2 | **Boss 數值／XP 曲線初稿** | 待 Eric 終審：Boss HP 90–120、反擊 1d6+4、**屬性每局隨機（Eric 2027-01-02）**、**無 Flee**；XP＝命中+1／擊倒+8／Flee+2（限野生戰）、每級二選一（+2 attack／+4 HP）、上限 Lv9 |

**審批門**：R2（Boss 數值／XP 曲線初稿）未拍板前，§20 唔开工（零 commit／零改代码）。
