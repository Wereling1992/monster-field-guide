# REVIEW — Crevice Monster Nights

---

## 第 4 輪審查（2027-01-02 09:07）：截圖輪＋blocker bug fix 補看 —— **PASS**（可出街；連帶第 3 輪【嚴重·待澄清】已由 PLAN 更新關閉）

- **審查對象**：第 3 輪 PASS 後新增改動——`src/main.ts` 1 行 blocker fix＋回歸測試、五張截圖重拍、README/STATUS 截圖記錄；Manager 審查單（2027-01-02 09:02）
- **結論：PASS**（0 嚴重、2 建議優化（非阻塞））；第 3 輪 3.6 澄清項**已關閉**（見 4.1）

### 4.1 連帶：第 3 輪【嚴重·待澄清】關閉 ✓

- `PLAN.md:496-497` 已於 08:47 更新（我第 3 輪報告後）：「**弱點 ×2 只適用於 partner 攻擊 Boss 嘅方向**…**Boss 反擊唔計弱點**，恆 flat `1d6+4`」＋「反擊恆 `1d6+4`（平均 ≈7.5/回合，**唔受弱點 ×2 影響**）」——即我問嘅一句答案係**讀法 (B)**。
- 現行實作（`state.ts:457` rollCounter 冇乘 weak、`boss.test:191` 鎖 flat 5-10、README:27 只寫 partner 方向）＝(B) ⇒ **實作正確，零返工，通關率 37.1% 拍板數字有效**。
- 請 Manager 確認呢次 PLAN 落筆係 Planner（佢嘅檔；STATUS:22 記「PLAN.md untouched by Coder」，mtime 08:47 同 Coder 09:00 批次分開，相符）。

### 4.2 【重點】main.ts blocker fix —— 語意正確，無新 race ✓

**Bug 追蹤**（對照 Manager 描述＋代碼）：修前 `openBattle()` 入面係 `setInteractive(true)`——所有戰鬥入口（`onLane:267` 野生、`finishStep:333` Boss、`onBattleContinue:426`）都經佢，busy=true 之後 `onAttack():370` `if (busy || !battle.isOpen) return` 吞晒每次 ATTACK → 真機軟鎖。修法＝`main.ts:352` 改 `setInteractive(false)`＋三行註釋。

**① 語意／busy 所有權轉移** ✓：
- 權責清晰：lane step 期間 busy 鎖輸入（`onLane:253`，喺 `await animatePick` **之前同步置位**——step 期間雙擊第二下被 `:251` 擋）；battle sheet 接手後 busy 交還，sheet 用自身 `setActionsDisabled`（`battle.ts:191-195`）管動畫窗。
- **戰鬥中雙擊／連打**：`onAttack:372` 每次出招 setInteractive(true)（main 忙）＋`playAttack:211` 第一句 `setActionsDisabled(true)`（DOM disabled）——**雙層閘**；動畫完 `:385`／`setActionsDisabled(false)`（battle.ts:247）同步放開。
- **勝負分支**：勝/負路徑**故意唔清 busy**（`:390` 註釋 result panel 接管）→ 結果面板期間 lane 仍被 busy＋phase 雙重擋；`onBattleContinue:415` 先清再分流 ✓。
- **有冇引入新 race**：逐路徑查——戰鬥中撳 lane → `onLane:251` `game.phase !== "explore"` 擋（phase 係 battle/boss）✓；`lanes.setBusy(true)`（:254）到 `finishStep:330` 先放，動畫鎖獨立於 busy ✓；event／level-up sheet 嘅 callback 冇 busy guard（`afterSheet`/`onLevelChoice` 直落）→ 冇同類死鎖 ✓；`openBattle` 喺 `finishStep`（:329 已先清）重入係冇害嘅冪等 ✓。**未發現新 race。**

**② 回歸測試** ✓ 足夠阻斷此 bug：`ui-smoke.test.ts:143-162` 全真流程——`?seed=0` 揀 Tide → 撳 lane 1 → 等 500ms 戰鬥 sheet → `#b-attack` 存在且 `disabled=false` → 撳落去 → 等 1000ms → `#b-hint` 出 `Struck for \d+`。修前 busy=true 吞招 → hint 永遠唔會更新 → **必 fail**，修後必過——精準打中 blocker。（建議見 4.4-1：未覆 Boss 入口同第二擊循環。）

**③ 對比第 3 輪只有呢 1 行＋新測試** ✓（方法＋局限見 4.3）：檔案級 scope 由 mtime 圈定；代碼級 battle/lane/event 流程逐路徑讀過，同描述嘅 fix 完全一致，冇見其他改動。

### 4.3 改動範圍核實（方法披露）

- **mtime 圈定**（`find -newermt "08:41"`＝我第 3 輪跑測試時刻）：src 域只有 **`src/main.ts`＋`tests/ui-smoke.test.ts`**；其餘係 README／STATUS／docs 4 圖／public og／dist 重建／PLAN（08:47，Planner）／REVIEW（我）——**`src/config.ts`、`index.html`、`package.json`、其餘 src/tests 全部冇再郁** ✓。
- **局限（老實講）**：main.ts 冇第 3 輪 byte snapshot 可對（vitest 無 transform cache、dist 已重建）——「只有 1 行」係 **mtime scope＋代碼通讀**得出，非 byte-diff；代碼審查未發現描述以外嘅改動，且 182 測試全綠兜底。
- 驗證（我獨立跑）：`tsc=0`、**182 passed**（11 檔，181+1）、build 綠；capture/d20 殘留仍 0；README `capture|collect` 仍 0。

### 4.4 截圖重拍核實 —— ✓ 全過

- **檔案／尺寸**（sips 實測）：docs 四張 **780×1688**（mobile／encounter／**event（新第 4 張）**／complete）＋`public/og-image.png` **1440×810** ✓；`md5 dist/og-image.png == public/og-image.png`（4e14b44d…）byte-identical ✓；`docs/screenshot-event.png` 係 untracked 新檔（原單 3 張→4 張，Manager 已批，5 畫面 4 圖覆蓋——合理）✓。
- **肉眼逐張核**（我親自開圖）：mobile＝三巷走廊＋partner HUD（STEP 4/30、JOURNAL 1/6）；encounter＝WILD ENCOUNTER、Kerb Golem、**ATTACK/FLEE 兩掣**、WEAK POINT ×2、HP 24/24；event＝RANDOM EVENT **Fog Bank**＋effect 行＋CONTINUE；complete＝**The Boss goes down**、4 of 6 recorded、LV5、STEPS 30/30、Begin a new run；og＝**桌面 BOSS ENCOUNTER·THE FINALE**、HP **90/90**、**只有 ATTACK**＋"No retreat from the finale"——全部 v0.2.0 真實 gameplay，**零 8×6 舊格仔** ✓（og 更順手實證咗 HP90＋Boss 無 Flee 兩個第 3 輪改動）。
- **README 一致性**：截圖表 **4 欄**（Field survey start／Specimen encounter／Random event／Run complete）＋alt 逐一描述畫面 ✓；行 34 影相說明行更新為「v0.2.0 build in real headless Chrome…`?seed=shot-0`／`shot-8`…desktop Boss battle is the open-graph image」，同實際圖內容相符 ✓；`grep -i "pending|reshoot|v0.1.2 build"` README → **0**（§4 架構樹 `docs/` 行嘅 "reshoot pending" 都清咗）✓。
- **STATUS 一致性**：`:19` bug fix 全記錄（root cause、修法、回歸測試、真機全 30 步零 console error）；`:20` 五張圖逐張記（檔案、尺寸、seed、內容）同我核嘅一致；`:22` 記 pending note removed；舊 `:51` v0.1.2 re-shot 係 **historical 節**（保留正確）✓。Manager grep 嘅舊字眼我獨立複核同結果。

### 4.5 建議優化（非阻塞）

1. **回歸測試可再補兩口**（下輪或出街後小補）：① Boss 入口第一擊（`finishStep`→`openBattle` 路徑——而家只測 `onLane` 野生入口；fix 喺 `openBattle` 一個點，理論上一線蓋三入口，但 Boss 入口一旦有人加 busy 邏輯就冇網）；② 第二擊循環（動畫後 busy 放開→再撳 → 出招）——即 4.2「雙層閘」嘅第二層只有代碼審查冇測試兜。
2. **測試靠固定 sleep**（500ms／1000ms 等動畫）——本機 3.15s 全綠，但慢 CI 有輕微 flaky 風險；長遠可改 wait-for-element 輪詢。非本輪問題（舊 ui-smoke 同風格），記錄在案。

### 4.6 禁區＋環境 —— ✓ 全守

零 git 操作；PLAN/STATUS 零寫入（PLAN 08:47 嘅更新係 Planner 落筆，我只讀）；唯一寫入本 REVIEW.md；無新產物落專案樹。

### 4.7 下一步

**PASS 已覆 Manager——可出街**（Manager 派 GitHub 發佈員；連帶 4.1 澄清項關閉、3.6 無遺留）。截圖重拍決定（Manager 已批 4 張）同 bug fix 一併入 Release notes 素材。

---

## 第 3 輪審查（2027-01-02 08:41）：隨機 Boss＋HP90＋文檔刷新 —— **PASS（代碼/測試/文檔/平衡全過）；1 項【嚴重·待澄清】出街前要一句拍板（Boss 反擊方向，唔係 Coder 錯）**

- **審查對象**：工作樹未 commit 40 項；Coder 兩單（隨機 Boss、HP90＋文檔）；Manager 審查單（2027-01-02 08:38）
- **依據**：PLAN.md §20.5B（Planner 已修：Boss 屬性每局隨機、HP 90-120 band）；Eric 2027-01-02 兩項拍板（隨機化、HP 100→90 揀 37.6% 方案）
- **結論：PASS**（0 嚴重（代碼）、0 建議——Manager 五個重點判全過）＋ **【嚴重·待澄清 1 項】**（見 3.6，PLAN 括號歧義，要 Planner/Eric 一句答，唔使 Coder 動手等答案先）

### 3.1 重點判 1：【嚴重 2】關閉確認 —— 隨機 Boss 實作同修正後 PLAN 一致 ✓

- **PLAN:496 新文**（Planner 修）：「Boss 屬性每局隨機抽…唔再由起手元素決定、冇恆定剋制方向；弱點 ×2 照常按屬性三角計算」＋ R2 行加「屬性每局隨機（Eric 2027-01-02）」——第 1 輪【嚴重 2】嘅例子 vs 敘事矛盾**已由隨機化消解**（唔再有恆定方向，矛盾無從成立）。
- **實作**：`state.ts:213-215`——走廊生成後**多抽 1 個 seeded uniform** `bossElement = ELEMENTS[randInt(rng, 3)]`，存入 `GameState.bossElement`（介面:96 註釋「independent of the starter」）；`bossForElement()`（monsters.ts:129）＝該屬性最後一隻；`makeBoss():275` `weak = beats(partner.element, def.element)`——雙向按三角，partner 唔剋就 ×1。
- **三份測試鎖嘅係正確新語意** ✓：
  - `boss.test.ts`（15 條）：`:52` 每局隨機（同 seed 可重現）；`:67` drawn element＋wheel weakness；`:83` 三屬性各鎖 Boss；`:165-189` **3×3 全矩陣**——9 對逐一驗 `weak=beats`、`event.multiplier` 2/1、`damage=raw×mult`，數住 **3 weak／6 neutral**（Tide>Strata>Sporelume>Tide 三角精確）；`:91` HP band 內。
  - `starter.test.ts:78-88`：Boss 同起手**獨立**——同 seed 換起手 bossElement 不變；60 seeds 三屬性全覆蓋。
  - `montecarlo.test.ts:138-140`：bossRate>0.95、winRate 鎖 **0.30-0.45**（HP90 後新帶，其時 HP100 鎖 0.25-0.36 已同步改）；`:96` `BOSS_HP=90`。
- **starter picker 文案**：`main.ts:163`「The Boss is a random element each run — check the wheel when you meet it.」✓

### 3.2 重點判 2：獨立重跑 50k×2 vs Coder 聲稱 —— ✓ 全重現

我用專案外 temp 腳本（reviewer-a／reviewer-b 全新 prefix，第 1 輪同一支，自動讀現行 config）：

| 指標 | Coder 聲稱 | reviewer-a | reviewer-b | 判定 |
|---|---|---|---|---|
| mean min | 5.0468 | **5.0442** | **5.0461** | 目標 5.05±0.1 ✓ |
| P95 min | 5.6017 | 5.597 | 5.597 | ≤9.50 ✓ |
| 通關率 | 0.3707 | **0.3663** | **0.3714** | 鎖 0.30-0.45 ✓ |
| 到 Boss 率 | 0.9849 | 0.9847 | 0.9849 | ✓ |
| 平均步數/場/事件 | 29.69/4.90/4.42 | 29.69/4.88/4.43 | 29.69/4.90/4.43 | ✓ |
| 平均 Lv / XP | 5.80/52.4 | 5.78/52.2 | 5.79/52.4 | ✓ |
| guard hits | 0 | 0 | 0 | ✓ |

差異全部屬 seed prefix 變異範圍（±0.5pp 級），無一項出界。

### 3.3 重點判 3：README/STATUS 第 3 輪後無過時＋第 2 輪修復無回歸 —— ✓

- **新文案**：README §2 item7 改「drawn at random from the three (seeded…)…your strike deals ×2 when your partner's element beats the Boss's, and ×1 otherwise…**90 HP**」；§4 pacing 段改 5.05/5.60/**37%**／14.6 rounds／「only 1 in 3 partners holds the ×2 weak point」；STATUS v0.2.0 節全面刷新（bossElement RNG draw、HP90 調參記錄、181 tests、新 probe 表）。
- **舊字眼獨立複核**：`grep -iE "starter overpower|overpowers the|80%|79\.9|5\.0311|bossForStarter|BOSS_HP 100"` README＋STATUS→ **0 命中**（`monsters.ts:24/31`、`state.ts:68` 嘅 "overpowers" 係 `beats()` 三角通用詞彙，非起手綁定殘留；STATUS:34「up from 29.5% at Boss HP 100」係**故意歷史對比**，正確）；`bossForStarter` 全庫 **0 命中**（已改名 bossForElement）。
- **第 2 輪 PASS 項回歸檢查**：README `capture|collect` 仍 0 ✓；auth allow-list（9 名 toEqual）原樣 ✓；死碼 sweep（capture/d20/is-captured）仍 0 ✓；STATUS v0.2.0 大節在（已刷新非刪）✓；「specimen」判定不變 ✓。

### 3.4 重點判 4：fastSim parity（RNG draw order）—— ✓

- **draw order 逐位對齊**：engine `state.ts:213-215`＝走廊 `generateTrail(rng)` → **1 draw 抽 bossElement**；fastSim `fastSim.ts:96-98` 同位置同 `randInt(rng, ELEMENTS.length)`，再用獨立 `:policy` RNG 揀起手（engine 嘅起手係外部參數，parity 測試用固定 starter 對）。
- **套件 parity 測試**（`montecarlo.test.ts:176-211`）：60 seeds 對真 engine 逐項對 outcome/endReason/steps/battles/rounds/events/flees/xp/level/defeated/clicks——**outcome 對齊即等於 boss 屬性逐局對齊**（Boss 輸贏直接決定 won/lost/endReason），我親跑 181 全綠，parity 有效。

### 3.5 重點判 5：其餘第 2 輪 PASS 項冇回歸 —— ✓

tsc=0、**181 passed**（11 檔，179→181＝boss.test +2）、build 綠（CSS 53.74 不變、JS 87.57）、版本 0.2.0、engine 零 AI/fetch/storage import、dist 零 sk_——全綠（見 3.3 逐項）。

### 3.6 【嚴重·待澄清】Boss 反擊方向：PLAN 20.5B 括號有兩讀法——出街前要 Planner/Eric 一句答（唔係 Coder 錯，暫唔使改碼）

- **位置**：PLAN.md 20.5B 屬性行——「弱點 ×2 照常按屬性三角計算（**partner 打 Boss 同 Boss 打 partner 都按三角結果**）」vs 同節 Boss 數值行「**反擊 1d6+4（平均 ≈7.5/回合）**」。
- **讀法 (A)（字面）**：「Boss 打 partner 都按三角結果」＝Boss 反擊都乘弱點——Boss 屬性剋拍檔時反擊 1d6+4 **×2**（10-20/回合）。按呢讀法，**現行實作漏咗**。
- **讀法 (B)（同節數值行＋現行實作）**：反擊恆 flat 1d6+4；括號只係講「weak flag 雙向按三角計」（partner 唔剋就 ×1，唔再好似舊版恆定一方）。
- **現行實作＝(B)**：`state.ts:457` `counter = rollCounter(BOSS_COUNTER_BONUS, rng)`——**冇乘 weak flag**（`battle.ts:76` rollCounter 就係 1d6+bonus）；`boss.test.ts:191-204` 更**明文鎖死 flat**（boss 剋 partner 時 counter 斷言 5-10＝1d6+4 全帶）；README:27 寫「your strike deals ×2 … and ×1 otherwise. The Boss … counters for 1d6+4」（只講 partner 方向）；STATUS:17 同。
- **兩邊都有文本支持**：(B) 有同節「平均 ≈7.5/回合」＋Eric 係**按 (B) 實作嘅 probe 數字**拍板 HP90（37.1%）；(A) 有括號字面。**呢個正係我第 1 輪【嚴重 2】指出嘅「finale 剋你風險感」**——Planner 修 PLAN 加呢個括號好可能就係回應嗰條，但 Coder 實作維持 flat。
- **若 (A) 成立嘅後果**：boss 剋 partner 嘅 3/9 對反擊 ×2 → 通關率 37.1% 再跌（估 -5~-10pp）→ HP90 拍板數字失真 → 要改 `state.ts` 反擊一處＋`boss.test:191` 等測試＋README/STATUS 文案＋**我重跑 50k**＋可能 HP 重調再呈 Eric。
- **處理**：**唔經 Coder 猜**——請 Manager 問 Planner/Eric 一句：「Boss 反擊 1d6+4 喺 Boss 屬性剋拍檔時有冇 ×2？」答 (B)（冇）→ 本輪即全面可出街；答 (A)（有）→ Coder 改碼我第 4 輪重審。

### 3.7 禁區＋環境 —— ✓ 全守

零 git 操作（只 tsc/test/build/grep/diff 唯讀）；PLAN/STATUS 零寫入；唯一寫入本 REVIEW.md；獨立 MC 腳本喺系統 temp（專案樹零污染）；零真 key。

### 3.8 下一步

1. 本輪 PASS（＋3.6 澄清項）覆 Manager。
2. Manager 問 3.6 一句 → (B)：兩樣齊可交 GitHub 發佈員（連埋截圖重拍決定）；(A)：Coder 改碼→我第 4 輪。

---

## 第 2 輪審查（2027-01-02 04:18）：第 1 輪 FAIL 修復複審 —— **PASS（修復項）；整體出街仍 blocked on【嚴重 2】Boss 方向拍板**

- **審查對象**：Coder 修復交貨（messageId d0833912），工作樹未 commit；第 1 輪【嚴重 1】＋連帶 STATUS＋建議 2/3＋額外建議 4 sweep
- **結論：修復項 PASS**（0 嚴重、0 建議——第 1 輪全部要修項已閉環）；**但 v0.2.0 整體仍未可出街**：【嚴重 2】Boss 元素方向（PLAN.md:496 自相矛盾）未拍板，拍板前維持 hold

### 2.1 第 1 輪問題逐項複核

| 第 1 輪問題 | 核實 | 判定 |
|---|---|---|
| 【嚴重 1】README 未按 20.9 改寫 | `grep -i "capture\|collect"` README.md → **0 命中**；§1 玩法段改三巷 30 步文案；§2 全新 8 步（starter partner／三巷 terrain／17%+15%+pity／Attack-Flee 回合制／XP 升級／5 事件／30 步 Boss 無 Flee／field journal）；**Starter partner＋Events 兩段新增 ✓**；§3 Quick start 測試清單更新＋`?seed` 說明；§4 Architecture 目錄改「trail, events, dice, battle, state」＋locked rules 全新值（26/24/100、17/15%、1d6+4、XP 曲線）＋50k pacing 段（5.03／5.57／98.5%／80%／SECONDS_PER_MOVE 1.48→7.15）；§5/§6 不變 | ✓ 閉環 |
| 【嚴重 1 連帶】STATUS 停 v0.1.2 | 頭部 Version **0.2.0**＋Phase 記 round 1 FAIL 已修；新增「v0.2.0」大節：What changed（engine/config/data/UI/Boss 無 Flee/Boss 方向矛盾備註/tuning/hygiene/metadata）、Tests 全清單、Verification evidence（tsc/test/build/50k 表/parity）、Not open（Boss 方向待拍板、截圖 pending、無 tag）；舊 v0.1.2 保留為 historical | ✓ 閉環 |
| 【建議 2】auth 守衛半失效 | `tests/auth.test.ts:269-287` 改 **explicit allow-list**：`imported` 排序後 `toEqual` 9 個 AI/transport 常數——**default-deny**，任何新 rule knob 入 generate.ts 即紅（我核 `src/art/generate.ts:14-23` 實 import 恰好呢 9 個名，斷言相符）；prompt deny-list 擴至 `WILD_HP\|PARTNER_HP\|BOSS_HP\|XP_\|ATTACK_PER_LEVEL\|HP_PER_LEVEL\|STEP_MONSTER_RATE\|MONSTER_RATE\|EVENT_RATE\|HEAL_SPRING\|GLIMMER_FIND` ＋現值 `\b24\b\|\b26\b\|\b30\b` | ✓ 閉環（比要求做得好：deny-list→allow-list 真 default-deny） |
| 【建議 3】過時註釋 | `src/data/monsters.ts:4` 已刪 "for a captured specimen"（現為 "for a specimen" 主題詞）；`src/data/facts.ts:7` 改 "once the partner has defeated it" | ✓ 閉環 |
| 【建議 4】死碼 sweep（原判可留） | Coder 主動清埋：`grep "capture\|d20Html\|die--d20\|is-captured\|stamp--\|art-escape" src/` → **全零命中**（audio "capture" sfx、d20Html＋animateDice d20 branch、.is-captured/.stamp*/.is-escaped/.die--d20/art-escape keyframes 全清）；CSS 55.31→53.74 kB | ✓ 超額完成 |

### 2.2 「specimen」字樣判定（我 grep 唔放过嘅位）

README 仍餘 7 處 "specimen"（行 7/30/68/72/82/98/110）——**判可留**：① PLAN 20.9 原文只要求移除「capture／collect 字樣」，specimen 係字面合規；② 佢係 field-survey 主題詞，同 code 語彙一致（`skin.ts` per-specimen、`art/` per-specimen 命名本來就係咁）；③ 行 7/30 兩處係**舊截圖 caption**，而圖已喺行 34 誠實註明 "taken from the v0.1.2 build … pending approval"。**零問題。**

### 2.3 親跑驗證（我第 2 輪獨立執行）

```text
npx tsc --noEmit                 → TSC=0
npm test                         → 11 files / 179 passed（2.61s）
npm run build                    → 綠（JS 87.48 kB／gzip 26.47 kB；CSS 53.74 kB／gzip 11.86 kB）
grep capture/d20/is-captured…    → src/ 全零命中
README capture|collect           → 0 命中
50k Monte Carlo ×2（reviewer-a/b）→ 與第 1 輪逐位相同：mean 5.0307/5.0322、P95 5.565、boss 0.9852/0.9854、win 0.7993/0.7998、29.70 步、4.88-4.90 場、4.43 事件、Lv5.78/5.80、guard 0
                                → 證明本輪修復零觸 engine/config（只掂 docs/tests/UI 掃），平衡數字分毫不動
git status                       → 全 uncommitted；REVIEW.md 係我嘅、PLAN.md 係 Planner 嘅，Coder 交貨清單列嘅 10 檔同我 diff 相符；零 commit/push/tag
```

### 2.4 遺留（非本輪問題，維持第 1 輪判定）

1. **【嚴重 2】Boss 元素方向**：未郁，Coder 維持 `ELEMENT_BEATS`（跟 PLAN 496 例子），三份測試仍鎖死 partner 恆 ×2——**等 Eric/Planner 拍板**；反轉即 `bossForStarter` 一處＋boss/starter/montecarlo 三測試＋我重跑 50k。拍板前 v0.2.0 唔出街。
2. **docs 三張截圖＋og-image 仍係 v0.1.2 舊 UI**：README 行 34 已誠實加註 pending——要唔要重拍仍待 Manager 問 Eric（20.9 冇明文）。
3. 其餘第 1 輪建議 5-8（PARTNER_HP 26、贏回血 8、「三巷提前封」未定義、journal 只記擊倒、skin.test 未動）判定不變，不重複。

### 2.5 下一步

1. 本輪修復 PASS 已覆 Manager（任務經 Manager 派發）。
2. 【嚴重 2】拍板結果到 → 若反轉：Coder 改碼＋我第 3 輪重審（code/tests/MC）；若維持：直接可交 GitHub 發佈員（連埋截圖決定）。
3. 兩樣齊 → PASS 出街。

---

## 第 1 輪審查（2027-01-02）：v0.2.0 玩法大改（PLAN §20）—— **FAIL**

- **審查對象**：工作樹未 commit 改動（HEAD `940d7ee` v0.1.2；M 17／D 5／?? 11＋Planner 嘅 PLAN.md M）；版本 `0.1.2 → 0.2.0`
- **依據**：PLAN.md §20（行 398-573，20.1-20.10，Eric 終審＋兩項追加拍板）；Manager 審查單（2027-01-02）
- **結論：FAIL**（嚴重 2、建議優化 8）

> 代碼、測試、Monte Carlo 三塊本身全綠（見 1.4-1.5），FAIL 來自：**① PLAN 20.9 明文要求嘅 README 改寫完全改寫完全冇做**；**② Boss 元素方向需求自相矛盾，出街前必須澄清**（呢項唔係 Coder 錯，係 PLAN 內部矛盾，要 Eric/Planner 拍板）。

### 1.1 嚴重

**【嚴重 1】README.md 完全冇更新——PLAN §20.9 明文漏項（Coder 要修）**

- **位置**：`README.md`（git status 零改動，內容仍係 v0.1.2 舊玩法）
- **證據**：`README.md:11`（"roll … across an 8 × 6 block … make your single capture roll. File three specimens"）、`:24-27`（2d6→4d6 dice pool growth、d20 capture DC 15、三屬性過關、"after capture"）、`:65`（engine 目錄寫 "map, dice, encounter, battle, capture, win"）、`:78`（鎖定值描述 "8 × 6 = 48 tiles … HP 36; capture DC 15"）——全部係已作廢嘅 L1 規則。
- **重現**：`git diff --stat README.md`（空）→ 開 README 對照 PLAN 20.9（行 556）。
- **PLAN 要求**（逐字）：玩法說明改「pick Left/Centre/Right to advance; stop at encounters/events」；新增 "Starter partner"、"Events" 兩段；**移除所有 capture／collect 字樣**，改寫為「defeat wild creatures for XP, level up, face the Boss after 30 steps」；限制同 Quick start 微調。
- **修改方向**：照 20.9 五點全文改寫 README.md；順手一併（同屬「圖文一致」）：`package.json` description 仍係 "dice-driven"（20.9 冇明文，一句改）；`docs/` 三張截圖＋`public/og-image.png` 仍係舊 capture UI（20.9 冇明文要求重拍——**要唔要重拍你同 Manager 決定**，但 README 改完後圖文會不一致，建議一併處理）。
- **連帶**：見【建議 1】—— STATUS.md 亦停喺 v0.1.2，今輪一併補 v0.2.0 節（三檔交接規則）。

**【嚴重 2】Boss 元素方向：PLAN §20.5B 自相矛盾——出街前必須 Eric/Planner 澄清（唔係 Coder 錯，暫唔使改碼）**

- **位置**：`PLAN.md:496` vs `src/data/monsters.ts` `bossForStarter()`（`src/engine/state.ts:261-272` 調用）；測試已鎖死現行方向：`tests/boss.test.ts:52,147`、`tests/starter.test.ts:78`、`tests/montecarlo.test.ts:204`。
- **矛盾**：PLAN 496 同一句入面——
  - 例子：「若起手 Tide，Boss 就係 **Strata（剋起手）**」→ 代碼照做（`ELEMENT_BEATS["tide"]="strata"`，boss 就係 Strata）；
  - 敘事：「風險感＋敘事：**『finale 剋你一下先』**」「正選建議**相剋**」→ 按 20.1 鎖定三角 **Tide > Strata**，Strata **唔剋** Tide——兩者不可同真。若意圖成立，Tide 起手嘅 Boss 應為 **Sporelume**（`ELEMENT_WEAK_TO["tide"]`）。
- **現行代碼實際效果**：`bossForStarter` 恆返「起手剋嗰隻」→ `weak: beats(partner, boss)` **恆為 true** → 拍檔打 Boss **永遠 ×2**（boss.test:52 鎖死 "weak point live"）；Boss 反擊係 flat 1d6+4（`attack()` 對 counter 從來唔乘弱點）。即係「finale 剋你」嘅風險感**完全冇實現**。
- **點解阻塞出街**：方向係 Boss 戰手感嘅總開關——反轉（partner 冇 ×2）後 Boss TTK 約翻倍（~5-6 回合 → ~10-12 回合），partner 多食 ~40-60 傷，**通關率 0.799 會大幅下跌**，成個 50k 平衡要重跑、上面三份測試都要改。出街後先發現方向錯＝大改。
- **處理**：**唔經 Coder 猜**——請 Manager 攜本條問 Eric/Planner：(a) 維持現行（例子作準，partner 恆 ×2，0.799 可接受）；(b) 反轉（`ELEMENT_WEAK_TO`，敘事作準）→ Coder 改一處＋三份測試＋我重跑 MC。拍板前 v0.2.0 唔好出街。

### 1.2 建議優化（非阻塞）

1. **STATUS.md 冇 v0.2.0 節（交接檔失效）**：`grep "0.2.0" STATUS.md` = 0 命中，全文停喺 v0.1.2，仲描述「8×6 map／capture DC 15／HP 36」舊架構；50k 交貨數據只存在於聊天。違反「交接靠 PLAN/STATUS/REVIEW 三檔」規則——補一節 v0.2.0（含 50k 數字、旋鈕改動、本 REVIEW 摘要指引）。
2. **auth 守衛 deny-list 半失效（要更新）**：`tests/auth.test.ts:272` 斷言 generate config import 唔含 `MONSTER_HP|CAPTURE_DC|ENCOUNTER_CHANCE|DICE_|…`——呢啲**全部係已死／已改名常數**；新旋鈕 `WILD_HP`、`PARTNER_HP`、`BOSS_HP`、`XP_*`、`STEP_MONSTER_RATE`、`EVENT_RATE` **一个都冇被擋**（`WEAKNESS|NEUTRAL|DICE_` 仲 partial match 到舊名）。`:286` prompt 斷言同理（`\b36\b|\b15\b` 已非現值）。守衛未 void 但已形同虛設——deny-list 補新常數名，或改 allow-list（只准 AI/transport 常數）。
3. **過時註釋（要清）**：`src/data/monsters.ts:4`（"for a captured specimen"——本輪改動檔，行 4 就喺 diff 範圍入面，冇理由漏）；`src/data/facts.ts:7`（"after capture"）。各改一句，零風險。
4. **死代碼／死樣式（可留，建議下輪 sweep 一併清）**：① `src/ui/audio.ts:13,97` `"capture"` Sfx——grep 全 src 零觸發；② `src/ui/dice.ts:51-73` `d20Html` ＋ `animateDice` 嘅 `"d20"` branch——capture d20 遺骸，零 caller（新戰鬥只有 d6）；③ `src/styles/app.css:1559,1607,1612` `.is-captured`／`.stamp--captured`（同族 `.stamp--escaped` 一併）——零 TS 引用，成個 stamp 機制隨 capture 退場。三者零運行影響、唔阻測試，**判定可留**；但既然係本轮作廢機制嘅殘骸，建議列入下輪衞生 sweep。
5. **平衡取捨記錄（唔使返工）**：`PARTNER_HP=26`（PLAN 20.5 建議帶 40-48）、`PARTNER_HEAL_AFTER_WIN=8`（PLAN 20.5「每場後回 10-15（靠事件／升級回）」——實作變成「自動贏回血 8」＋事件 heal spring 10，機制同數值都偏離建議）。兩者均屬 20.7 授權嘅 MC 旋鈕範圍（PARTNER_HP 係旋鈕④）、MC 全綠——**記錄不返工**；若【嚴重 2】反轉方向，呢兩項要一併重調。
6. **「三巷提前封」未實現**：PLAN 20.2/20.5B 觸發條件寫「行完 30 步（**或更早全封**）」，代碼冇封巷機制——但 PLAN 全文**冇定義封巷規則**（幾時封、點封），屬未定義功能而非漏項。Planner 要嘛補規則另開單，要嘛劃掉括號。
7. **journal 只記擊倒（詮釋記錄）**：PLAN 20.5C 寫 `defeatedIds[]` 記「**遇過**／打贏過咩怪」，實作只記擊倒（flee 嘅怪唔入 journal，UI 文案 "Defeated creatures only"）——同 20.5C 另一句「冇攞到嘅怪就唔出現張卡」一致，**判合理**；「遇過」字面算 loose 措辭，記錄在案。
8. **skin.test 冇動（記錄）**：PLAN 20.8 預測「skin.test 小改（拍檔頭像／Boss 造型）」——實作冇 skin 範圍改變（battle 用 HP block＋element chip 顯示拍檔，`is-boss` class 變體），冇嘢要測，唔動係啱。連帶：package.json description、docs 截圖見【嚴重 1】。

### 1.3 PLAN §20 對拍表（Manager 重點判 1）

| 節 | 核實 | 結論 |
|---|---|---|
| 20.1 作廢表 | capture／encounter／map／win.ts＋ui/map.ts 全 D；`WILD_HP=24`（建議帶 20-28）；d20／DC 15／收服骰（dice 固定 2d6、`START_DICE_COUNT=2` 無成長）零殘留（死代碼除外，見建議4）；3屬性過關→journal | ✓ |
| 20.2 三巷 30 步 | `trail.ts` 3×30、terrain rates 28/42/30、`MAX_STEPS=30`、pity/fog/echo flag、`lanePreviews` | ✓（「提前封」見建議6） |
| 20.3 每步 roll 17/15/65＋pity | terrain-weighted 0.1700／0.1496 對 headline（測試鎖 6 位小數）；pity −15% floor 15%、fog −10% floor 5% | ✓ |
| 20.4 三選一拍檔 | `STARTERS` 三元素各一、拍檔＝本體（HP/level 跟走）、starter.test 8 條 | ✓ |
| 20.5A XP | +1 命中／+8 擊倒／+2 Flee（限野生）、Boss 零 XP、`floor(xp/10)+1` Lv9、每級 +2ATK 或 +4HP、8 個常數逐粒對（config.ts:40-47） | ✓ |
| 20.5B Boss | HP 100（90-120 帶）、反擊 1d6+4（`BOSS_COUNTER_BONUS=4`）、無 Flee（engine throw「The Boss cannot be fled」＋`ui/battle.ts:135-142` ternary 唔渲染 Flee 掣＋hint "No retreat from the finale"）、輸＝partner-ko「Bumped the wall」／"The crevice kept its secret tonight."（**非 game over**，有 Begin a new run） | ✓（元素方向＝嚴重2） |
| 20.5C 唯一終局 | 30 步後 `enterBossIfDue`；HUD 拍檔 HP/XP/Lv＋STEP/XP/JOURNAL N/6＋Field journal 掣、冇「已收服 counter」冇三屬性過關提示；end overlay 顯示 Lv＋遭遇紀錄 | ✓ |
| 20.6 首發 5 事件 | Heal Spring +10／Adrenaline ×2／Fog −10%／Echo 三巷揭示／Glimmer +2 XP，效果逐項對、weights 全入 config、100% hard-code 零 AI | ✓ |
| 20.8 測試檔 | engine.test 重寫（27 條：三巷/roll/pity/回合制/反擊/KO）；`capture.test.ts` **v0.1.2 本來就冇呢個檔**（PLAN 該行記錄有誤，engine.test 舊 34 條已含 capture 分支、重寫已清）；montecarlo 重寫 14 條；新 xp 12／boss 13／events 14／starter 8／ui-smoke 7；auth/schema/generate 不變；179 passed 對數：95 新＋84 舊 | ✓ |
| 20.9 版本／README | `package.json` 0.2.0＋index.html footer `v0.2.0`＋meta description 已改三巷文案；vite base 不變；**README ✗＝嚴重1** | ✗ |
| 20.10 R2 終審 | Manager 轉達 Eric 終審批准＋兩項追加拍板 | ✓ |

### 1.4 Monte Carlo 真實性（Manager 重點判 2）—— ✓ 全重現

**我獨立跑 50k×2（全新 seed prefix `reviewer-a`／`reviewer-b`，喺專案外 temp 腳本經 vite-node 跑 fastSim）**：

| 指標 | CCode 聲稱 | 我 reviewer-a | 我 reviewer-b | 判定 |
|---|---|---|---|---|
| mean min | 5.0311 | **5.0307** | **5.0322** | 目標 5.05±0.1 ✓ |
| P95 min | 5.569 | 5.565 | 5.565 | ≤9.50 ✓ |
| 到 Boss 率 | 0.985 | 0.9852 | 0.9854 | ✓ |
| 通關率 | 0.799 | 0.7993 | 0.7998 | ✓ |
| 平均步數 | 29.69 | 29.70 | 29.71 | ✓ |
| 平均場數 | 4.90 | 4.88 | 4.90 | ✓ |
| 平均事件 | 4.42 | 4.43 | 4.43 | ✓ |
| 平均 Lv | 5.8 | 5.78 | 5.80 | ✓ |
| guard hits | 0 | 0 | 0 | ✓ |

- **fast-sim parity**：套件內 `montecarlo.test.ts:176-202` 用 60 條 seed 對真 engine 逐項對（outcome/steps/battles/rounds/events/flees/xp/level/defeated/clicks＋RNG draw order）——我親跑 npm test 綠，parity 有效。
- **timing 旋鈕合理性**：`grep SECONDS_* src/` → **零引用**（只 config 定義＋tests 讀）——即係純 pacing model 常數，**連動畫秒數都唔郁、遊戲步數更冇郁**。舊值 1.48×80 步先至湊到 5 分鐘；新 30 步 ×1.48 只得 ~2.2 分鐘永遠到唔到目標，調到 7.15（每步＝讀三巷預覽＋揀＋落位嘅人手時間）係**必要且 PLAN 20.2／20.7 明文授權**（"必要時調 SECONDS_PER_MOVE／事件演出長"）。新增 `SECONDS_PER_EVENT=5.0` 同屬授權。**判定：合理**。
- 鎖定值核實：`STEP_MONSTER_RATE/EVENT_RATE/PITY/MONSTER_RATE_BY_TERRAIN/WILD_HP/MAX_STEPS/骰結構` 全部未郁（config.ts 逐行核）✓。

### 1.5 親跑驗證（我獨立執行）

```text
npx tsc --noEmit                    → TSC=0
npm test                            → 11 files / 179 passed（2.80s）
npm run build                       → 綠（dist/index.html、assets 55.31kB css＋87.66kB js）
版本                                → package.json 0.2.0＝index.html footer v0.2.0
engine 邊界                          → import 只 config/data/rng/同層；grep fetch|localStorage|sk_|pollinations|ai/|art/|skin → 零
dist/ grep sk_                      → 零
50k Monte Carlo ×2（獨立 prefix）    → 見 1.4 全表
git status --porcelain              → 33 行：M17＋D5＋??11，全屬預期範圍（PLAN.md M 係 Planner 嘅）
```

### 1.6 Manager 五個重點判 —— 總結

1. **PLAN §20 對拍**：10 節逐項過（1.3 表）——**1 項漏項**（README，嚴重1）＋**1 項需求矛盾**（Boss 方向，嚴重2）＋建議6（提前封屬未定義）；其餘全對。
2. **MC 真實性**：50k×2 獨立重現全部數字、parity 測試綠、timing 旋鈕零遊戲影響且有 PLAN 授權 → **合理**。
3. **capture 死殘留 5 項**：① audio `"capture"` → **可留**（死代碼零觸發，建議 sweep 清）；② css `.is-captured/.stamp--captured` → **可留**（死樣式零引用，`.stamp--escaped` 一併死，建議 sweep 清）；③ monsters.ts:4／facts.ts:7 註釋 → **要清**（monsters.ts 係本輪改動檔，冇理由漏）；④ auth `CAPTURE_DC` 斷言 → **要更新**（deny-list 全係死常數名、新旋鈕零覆蓋＝半失效，見建議2）；⑤ facts.json → **保留正確且已接線**（`record.ts:49` getFact → journal 卡 "Habitat note" 被動一行；新圖鑑 `defeatedIds` 只顯示擊倒過嘅怪）。
4. **ai 邊界／auth 守衛**：✓ 全綠（engine 零 AI/fetch/storage import、auth.test 23 條不變全過、dist 零 sk_）。
5. **通關率 0.799**：**可接受，唔使為佢單獨調參**——測試帶鎖 0.65-0.92 內、80% 通關／20% 碰壁對 5-10 分鐘休閒局有張力又唔辣（P95 5.57 遠低於天花板）。**真正嘅張力開關係【嚴重 2】嘅 Boss 方向**：若反轉，win rate 必大跌，嗰時先用 20.7 旋鈕（`BOSS_HP`／`PARTNER_HP`）收返。

### 1.7 禁區＋環境變動 —— ✓ 全守

| 項 | 結論 | 證據 |
|---|---|---|
| 零 git 操作 | ✓ | 全程冇 commit/push/tag/checkout；只跑 tsc/test/build/grep/diff（唯讀） |
| PLAN／STATUS 只讀 | ✓ | 兩檔零寫入；`PLAN.md` 嘅 M 係 Planner 原有改動（Manager 已知會），我冇掂 |
| 唯一寫入 | ✓ | 本 `REVIEW.md`（新建） |
| 專案外產物 | 披露 | 獨立 MC 腳本 `…/T/opencode/mc50k.ts`（vite-node 執行）——喺系統 temp，專案樹零污染 |
| 零真 key | ✓ | engine/dist grep sk_ 零命中 |

### 1.8 下一步

1. **FAIL 退回 Coder**（經我直發）：修【嚴重 1】README 按 20.9 改寫＋補 STATUS v0.2.0 節＋順手建議 2/3（同輪 docs/pass 性質）。
2. **【嚴重 2】唔經 Coder**：Manager 攜 1.1 嚴重2 問 Eric/Planner 拍板方向；拍板前唔出街；若反轉→CCode 改一處＋三份測試→我重跑 MC。
3. ①修完＋②拍板後 → 我複審（第 2 輪）→ PASS 先交 GitHub 發佈員。
