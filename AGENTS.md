# AGENTS.md — 每次動手前先讀這份

給所有接手的 AI(Claude、Antigravity、Gemini…)與開發者。這裡是**規則與流程**;細節在下面「去哪裡查」列的文件。
專案:全球衛星追蹤系統,純靜態網站(HTML + 原生 JavaScript,無框架、無 npm、無建置),GitHub Pages 線上版 <https://haoenandrew.github.io/satellite-tracker/>。
使用者是台灣學生,**一律用繁體中文溝通**,說白話。

## 1. 絕對不能違反
1. **使用者說「推送」才能 `git push`**(任何分支都一樣)。推上 `main` 就是上線。一次「推送」只包含當時的改動。
2. **不刪、不覆蓋不是自己做的東西。** 開工先看 `git status`;有不認得的未提交改動,先問使用者。
3. **使用者說「先不要動作」「先給我看計畫」時,只看不改。**
4. **不引入付費或需要金鑰的服務**;不加框架、不加建置步驟。
5. **不把個資、金鑰寫進程式或 commit。** 對外請求不帶使用者的姓名、信箱。觀測位置不能進網址。
6. **不編造數據。** 推算、近似、示意的內容,畫面上要標明;數字要有來源。
7. **沒驗證過的不能說「完成」。** 回報時分清楚:實際看過的、只算過的、沒測的。

## 2. 使用者已經決定的事(不要再提、不要改回去)
- 任務動畫直接在**太陽系模式裡**播放,不做獨立影片。動畫前必讀 `docs/voyage-guide.md`。
- 分離**不出聲**;火箭升空一定要有引擎聲;字幕與音樂都要淡入淡出。
- 播放畫質要和太陽系模式完全相同;鏡頭靠近時不畫探測器自己的軌跡。
- 不做:仰望模式對位找星星、動畫分享連結、太空人中文名、舊的旅程劇場 / 著陸示意 / 發射序幕。
- 小行星 Bennu 的真實外形在一般模式停用(`AST_SH.real = false`)。
- 不做「通用外形」的 3D 模型;每個模型都要像那一艘。
- 高級感升級分四階段(2026-12-24):方向是「畫面當主角、介面退後」;第一階段(開場)已做,其餘要等使用者看過再說。不加霓虹漸層、漂浮光點這類特效。
- 開場的三個數字:在太空的人、在太空的衛星與探測器(不含火箭殘骸與碎片)、旅行者 1 號距離。

## 3. 架構一分鐘版
- 資料:GitHub Actions 定時跑 `scripts/` → `data/*.json` 與 `gpdata` 分支 → 網頁讀取。
- **地球模式** = Cesium,時間在 `viewer.clock`;**太陽系模式** = Three.js,時間在 `SOL.t`(毫秒)。兩個時鐘是分開的,進出太陽系時換算。
- 航程導覽(33 支)= 自動操控太陽系模式:`film.js`(播放列、字幕、聲音)+ `voyage.js`(時間與鏡頭)+ `voyage_*.js`(引擎與劇本)。
- 所有 `.js` 是一般 `<script>`,**共用同一個全域空間,沒有 `import`**:載入順序有意義,名稱全站不能重複。
- 快轉、火箭圖鑑、系外行星、航程導覽、故事劇場是**晚載**的,用它們的函式前先 `await lateLoad()`。

## 4. 改之前:先查會影響誰
用全文搜尋找出所有使用的地方(知識圖 `graphify-out/` 看不到跨檔呼叫,不能只靠它)。

| 要改 | 牽動 | 改完至少檢查 |
|---|---|---|
| `app.js`、`icons.js`、`ux.js`、`i18n.js`、共用 CSS | 幾乎全站 | 五種畫面全部 |
| `opening.js`、首頁載入流程 | 第一眼與載入速度 | 五種畫面全部;首次、回訪、分享連結三種進法;量載入時間,不能比原本慢 |
| `solar.js`、`events.js`、`comets.js`、`planets_fx.js` | 太陽系、事件重播、快轉、動畫 | `desktop mobile` + `films1 films2 films3` |
| `film*.js`、`voyage*.js` | 33 支動畫 | `films1 films2 films3`,並實際看過畫面 |
| `dashboard.js` 的 `L()`、`fmt()` | 太陽系與動畫也在用 | 同上 |
| `rockets*.js`、`exo.js` | 各自的頁面 | `desktop mobile` |
| `data/` 的格式 | 讀它的程式**和**產生它的腳本 | 兩邊一起改 |

**容易撞在一起的地方**
- 全域名稱:新名稱先搜尋有沒有人用。照各檔現有字首取名(`sol`/`SOL` 太陽系、`ev`/`EV` 事件、`ff`/`FF` 快轉、`voy`/`VOY` 航程、`lv` 發射、`ld` 著陸、`ap` 登月、`rk`/`RK` 火箭圖鑑、`ex`/`EX` 系外行星、`fx`/`FX` 星球質感、`th`/`TH` 劇場…)。`sm` 有兩個檔在用(`satmission.js`、`voyage_small.js`),`sky` 也是(`observer.js`、`sky.js`)。
- 探測器物件 `p`(`SOL.probes[]`)很多檔會加欄位。`rel`、`pre`、`moons`、`extra`、`rows`、`ev`、`end` 屬於航程導覽;`dense`、`evRel` 屬於事件重播。**2026-12-23 就是把事件資料也取名 `p.rel`,讓大多數動畫打不開。** 加欄位前先搜尋,並加上自己的字首。
- `SOL.t`、`SOL.playing`、`SOL.speed`、`SOL.cinema` 有多個檔會改寫;事件重播、快轉、動畫一次只能有一個在跑,開始前要停掉其他的(`evStop`、`ffStop`、`filmStop`)。

## 5. 寫程式的規則
- 沿用現有寫法與工具函式,只改需要改的;**不搬動、不重新命名、不重新排版無關的程式**。
- 介面文字中英都要給:`tx(中, 英)`、`L(中, 英)` 或 `I18N` 鍵。英文撇號用 ’,避免弄壞單引號字串。
- 圖示用 `ic('名稱')`,不用 emoji;播放鈕用 `icPlay()`。
- 字級至少 12px、內文 13px;手機(≤760px)可點的東西至少 44×44。
- `*_4k.webp` 一定要有同名的 `*_2k.webp`。
- **新增 `.js`**:加進 `index.html` 或 `perf.js` 的 `LATE`,再加進 `scripts/dev/lint.js` 的清單與 `docs/architecture.md`。
- **新增全螢幕頁面**:`back.js` 的 `LAYERS`(返回鍵)與 `scripts/dev/ui.js` 的 `sweep()`(自動檢查)各加一筆。
- **改按鈕 id**:檢查 `guide.js`(新手導覽會指到它)。
- 刪功能時,連同呼叫端、CSS、資料、檢查工具、文件一起清乾淨。
- 產生的資料不要手改,去改產生它的腳本,否則下次排程會蓋掉。

## 6. 改完一定要做
1. 動過任何 `.js` / `.css`:`python scripts/dev/bump.py`(把 `index.html` 的 `?v=` 全部加 1、更新這份的版本號,並檢查全域名稱有沒有重複)。
2. 自動檢查:`python scripts/dev/ci_sweep.py --chrome desktop mobile light`;另有 `tablet`、`english`、`films1`、`films2`、`films3`,依第 4 節的表挑選(需要 `pip install playwright` 與電腦上的 Chrome)。動過任務事件資料再跑 `python scripts/solar/verify_events.py`。
3. **自己看過畫面**:桌機和手機寬度(375×812)都要。「沒有錯誤訊息」不等於「畫面合理」。
4. 文件同步:職責或架構變了改 `docs/architecture.md`;功能或操作變了改 `docs/user-guide.md`;規則或使用者的決定變了改這份。
5. `git add` 指定檔案(不要 `git add .`)→ commit。**停在這裡**,告訴使用者改了什麼、沒測到什麼、線上是哪一版、怎麼在本機看(雙擊 `start-local.bat` → <http://localhost:8123/>,不能直接開檔案)。
6. 使用者說「推送」後:`git pull --rebase --autostash` → `git push` → 確認線上版本號與 GitHub 的 `sweep`、`check` 結果,並回報。排程會自動產生 `chore:` 開頭的 commit,所以推之前一定要先拉。

## 7. 檔案放哪裡
- 最外層只放網站程式、`README.md`、`AGENTS.md`。說明文件放 `docs/`。
- 評估報告、工作紀錄放 `舊報告/`(只留在本機,內容多已過時,**不要當成現況**)。
- 錄影不放專案裡;暫存檔放系統暫存資料夾。
- 不要 commit:`.claude/`、`舊報告/`、影片、`*.docx`、`satellite-postcard-*.png`、`graphify-out/`、`sweep-out/`、`__pycache__`(已寫進 `.gitignore`)。

## 8. 去哪裡查
| 想知道 | 看 |
|---|---|
| 每個檔案的職責、依賴、資料管線、資料來源的坑 | `docs/architecture.md`(先搜尋檔名,不必整份讀) |
| 做或改任務動畫 | `docs/voyage-guide.md`(**必讀**) |
| 網站有哪些功能、怎麼操作 | `README.md`、`docs/user-guide.md` |
| 早期規劃(歷史) | `docs/PLAN.md`、`docs/PLAN-SOLAR.md` |

## 9. 目前狀態
程式版本:v517(本機;線上版以網站為準)。

還沒驗證的:
- 手機實機沒測過,只用瀏覽器模擬。
- 火箭發射次數的每日更新(05:47 UTC)還沒看過一次完整的排程執行。
- 發射倒數歸零時自動播放上升動畫,要等真實發射才能確認。
