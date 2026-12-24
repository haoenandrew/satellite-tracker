# 架構與檔案說明

開工前先讀根目錄的 `AGENTS.md`(規則與流程);這份是查詢用的細節:架構、依賴、每個檔案的職責、資料管線、已知的坑。
新增、刪除檔案或改變某個檔案的職責時,要同步改這裡。

## 整體資料流
外部資料(JPL、CelesTrak、Launch Library、NASA…)→ GitHub Actions 定時跑 `scripts/` 的 Python → `data/*.json` 與 `gpdata` 分支 → 瀏覽器讀取。底圖、天氣、Wikipedia、極光則由瀏覽器即時抓。

## 三個模式
1. **地球模式**:CesiumJS 1.114 + satellite.js 5.0.0(CDN),即時衛星位置、軌跡、過境預測、發射資訊。
2. **太陽系模式**:Three.js r158 + astronomy-engine,行星與 277 個深空任務,真實比例。
3. **月球 / 火星近距離**:第二個 Cesium viewer。
另有數據儀表板(`dashboard.js`)。

## 載入順序
1. `icons.js`、`ux.js`(`<head>`)→ `opening.js`、`nav.js`(`<body>` 開頭,先出現畫面)→ Cesium、satellite.js(CDN)→ `i18n.js` … `app.js` → `ui2.js`、`back.js`(見 `index.html` 底部)。`app.js` 的 `init()` 啟動全站,並呼叫各模組的 `initXxx()`。
2. 晚載(`perf.js` 的 `LATE`):快轉、火箭圖鑑、系外行星、航程導覽、任務旅程頁(`theatre.js`,舊名故事劇場)。地球出現後才載入;提前要用時先 `await lateLoad()`。
3. Three.js 與 astronomy-engine:第一次進太陽系模式(或背景預載)才下載。

## 每一格怎麼畫
- 地球:Cesium 自己的迴圈,`viewer.clock.onTick` → `update()`、`updateSelected()`。
- 太陽系:`solFrame()` → 事件重播 `evFrame`、快轉 `ffFrame` / `ffCamFrame` → `solSync()`(依 `SOL.t` 擺好所有天體)→ `solModelsFrame()` → `solRender()`。
- 航程導覽播放中:`solFrame()` 改走 `filmFrame()` → `voyDraw()`,由它決定 `SOL.t` 與鏡頭,再呼叫 `solSync()`、`solModelsFrame()`。

## 依賴(2026-12-23 用語法分析算出,共 46 檔、333 條檔對檔連結)
沒有 `import`,所以 graphify 的知識圖幾乎看不到跨檔呼叫;要找誰在用某個函式,請全文搜尋。

| 被用的檔 | 幾個檔在用 | 用得最多的 |
|---|---|---|
| `app.js` | 36 | phasec、phasee、beginner、observer、sky、tours |
| `icons.js` | 28 | 幾乎全部介面 |
| `solar.js` | 28 | ffwd、events、voyage、solar5、comets、planets_fx |
| `ux.js` | 21 | app、sky、observer、comets、meteors(多半是 `tx()`) |
| `dashboard.js` | 18 | `L()`、`fmt()` 被太陽系與航程導覽共用 |
| `film.js` | 12 | 多數 voyage_*、film_sets、solar、theatre |
| `voyage.js`、`catalog.js` | 11 | 航程導覽各檔;分類與國家代碼 |
| `beginner.js`、`comets.js`、`i18n.js`、`observer.js` | 10 | |
| `film_sets.js`、`voyage_launch.js`、`fun.js` | 8 | |
| `events.js` | 7 | ffwd、solar、film、comets、voyage |
| `exo.js`、`earthmodels.js`、`phasee.js`、`voyage_small.js` | 3 | |
| `rockets.js`、`sites.js`、`meteors.js`、`guide.js` | 2 | |
| `voyage_deep.js`、`voyage_moon.js`、`back.js`、`ui2.js` | 0 | 只用別人,沒人用它 |

## 檔案地圖(載入順序見 `index.html` 底部 `<script>`)
| 檔案 | 職責 |
|---|---|
| `app.js` | 地球模式核心:太空站艙段與停靠中的太空船併入本體(`dockSync()` 設 `s.dock`,艙段清單 `DOCK_MOD`、太空船名稱 `DOCK_SHIP`,新艙段升空要補);載入 TLE/OMM、`select()`、軌跡(`trailMode` faded/full)、資訊卡 `row()`、分享連結 |
| `i18n.js` | `I18N.zh/en` 字典與 `t()`、`tx(zh,en)`;各模組再 `Object.assign(I18N.zh,{...})` 追加字串 |
| `catalog.js` / `sites.js` | 衛星分類、發射場資料 |
| `observer.js` | 觀測者位置 `obs`、`computePasses`、過境列表 `bindPassRows` |
| `phasec.js` | 發射頁:倒數、直播嵌入、發射後即時軌道查詢(CelesTrak)、各火箭上升示意動畫(`ASC_PROFILES`,倒數歸零自動 1× 播放);「太空人」分頁與資訊卡 `showAstro`(照片、這次任務、搭哪艘船、經歷;`infoCtx.kind='astro'`) |
| `dashboard.js` | 儀表板圖表;手機(≤760px)一次只顯示一個分類(`DB.tab`,`dashTab()`,網址 `dash=<分類 id>`),桌機整頁捲動 |
| `satmission.js` | 衛星任務資料卡(含同系列衛星 Wikipedia 提示) |
| `phasee.js` | 相撞預警(SOCRATES)、衛星比較(`PE.cmp`)、星鏈專區、台灣專區 |
| `beginner.js` | 新手友善:名詞 tooltip、日常類比、白話風險(`riskLabel`)、快速情境 `PRESETS`、過境天空弧線圖 |
| `fun.js` | 🎲 隨機傳奇衛星+冷知識(`LEGENDS`)、窗外視角(`WIN`)、太空明信片 `postcard()`、ISS 直播 |
| `tours.js` | 太空故事劇場 `TOURS`(4 條導覽)、太空觀測護照 `BADGES`(localStorage `passport`) |
| `phased.js` / `body.js` / `earthmodels.js` / `models.js` | 月球火星近距離、3D 模型 |
| `solar.js` / `solar5.js` | 太陽系模式、DSN 畫面 |
| `perf.js` / `sw.js` | 效能自適應、`perfHiDpi`(高 DPI 清晰度);`lateLoad()` 晚載 `LATE` 清單(ffwd/rockets/exo,**不在 `index.html`**,用到其函式前先 `await lateLoad()`);`sw.js` 本機快取帶 `?v=` 的程式、CDN 固定版本與 `assets/`(本機要加 `?sw=1` 才啟用) |
| `scripts/models/` / `assets/models/gen/` | 自製 3D 模型(43 個探測器、70 種地球衛星 / 火箭殘骸):`kit.py` 幾何工具、`parts.py` 常見零件、`probes_a/b.py`、`sats_a/b.py` 每艘一個函式(公尺;探測器 +Y 朝 target,地球衛星 +Y 天頂、+X 飛行方向);`python scripts/models/build_models.py` 產生 GLB 並登錄到 `data/models.json`(`tags`)、`data/earth_models.json`(`norad` 或名稱規則 `match`),這些項目有 `gen:true`,前端自動讀朝向與尺寸說明。**重跑 `scripts/solar/fetch_*models.py` 後要再跑一次**;改完把 js 內 `models.json?m=` 加 1。檢查外形:本機開 `scripts/models/preview.html?m=名稱,名稱`。外形依公開照片與尺寸,細節為近似,介面有標示;新增時不要做通用外形 |
| `scripts/assets/` | `shrink_textures.py` 星球貼圖 → WebP(4K + 手機用 2K)、`shrink_glb.py` 重壓模型內嵌貼圖;新增貼圖或 NASA 模型後要跑 |
| `ux.js` / `ux.css` / `style.css` / `theme-pro.css` | 版面、手機版、新手引導;`ux.js` 的初始化函式依序呼叫 `presetsInit → funInit → toursInit` |
| `comets.js` / `data/comets.json` | 太陽系模式彗星(JPL SBDB 軌道要素、圓錐曲線求解、彗尾、從地球仰望、搜尋);`scripts/solar/fetch_comets.py` 每週更新 |
| `asteroids.js` / `data/asteroids.json` | 小行星(精選 55 顆 + 未來十年近距離接近榜):併入 `comets.js` 的 `COM.list`(`ast:true`,沿用軌道線/清單/仰望),此檔負責小行星資訊卡、接近榜與 3D 外形(`data/shapes/<編號>.bin` 經緯度半徑格 + `index.json`,由 `scripts/solar/build_shapes.py` 從 OBJ 產生;Bennu 的真實形狀資料已備(NASA SVS 5069)但依使用者要求停用(`AST_SH.real=true` 可重新啟用),其餘有直徑者由 `astProc` 依編號產生固定的示意形狀並標明非真實;選取後按「飛近看它的真實外形」);`scripts/solar/fetch_asteroids.py` 每日更新(JPL SBDB + CAD) |
| `planets_fx.js` | 太陽系星球質感:12 顆主要天然衛星(只在鏡頭靠近母行星時出現,圓軌道近似)、Fresnel 大氣光暈、土星環與本體互相投影(shader);低效能 `SOL.fxLow` 自動關光暈與投影 |
| `rockets.js` / `rockets-svg.js` / `rockets.css` / `data/rockets.json` | 各國火箭圖鑑 `#rockets=1`(74 款同比例 SVG 並排、篩選、分節構造、授權照片、明信片);資料由 `scripts/build_rockets.py` 產生(手動維護規格,照片抓 Wikimedia 並檢查授權)。一打開由大排到小;現役火箭的發射次數由 `data/rocket_counts.json` 覆寫(`rkCounts`,每天由 `prefetch.py rocketcounts` 從 Launch Library 更新,構型對照表 `ROCKET_CFG`),退役的用整理好的數字 |
| `events.js` / `data/mission_events.json` | 任務事件列表與重播(跟著探測器、事件前減速停格);資料由 `scripts/solar/build_events.py`(Horizons 偵測行星最近點;「進入軌道」以最近點速度<脫離速度判定,>150 倍半徑不列)+ `events_manual.json`(手動精選,可帶 `src` 來源)經 `merge_events.py` 合併;`build_event_ephem.py` 抓事件前後各 1.5 天高密度星曆(`data/event_ephem/`);`verify_events.py` 稽核資料(不連網)。距離一律標「距中心」與「離表面」。**小天體(彗星、小行星)事件**:`build_event_rel.py` 抓探測器相對天體的 2 分鐘星曆,寫進 `data/event_ephem/<標籤>.json` 的 `rel` 與 `near.json`(真正的最近時刻);前端放在 `p.evRel`(不可叫 `p.rel`,那是航程導覽的欄位),天體依此擺到真實位置(`evRelNow`) |
| `exo.js` / `exo.css` / `data/exo.json` | 系外行星 `#exo=1`(`EX.tab`:`home` 精選行星 `EX_PICK`(故事要有出處)、`pl` 行星介紹 = 白話說明 `exRows` + GLSL 示意外觀與地球同比例 + 斜看軌道 `exOrbit`、`how` 凌日動畫 `exHow`、`sky` 星空 3D 與 `time` 發現年表在「進階」;介紹文字用白話,專業數據收在摺疊裡;`est` 欄 = 1 半徑推算、2 質量推算、4 質量下限、8 繞兩顆恆星);資料由 `scripts/exo/fetch_exo.py` 從 NASA Exoplanet Archive 預抓(每週,併入 ephem.yml);頁面須標示致謝與「示意渲染」聲明 |
| `film.js` / `film_sets.js` | 航程導覽的播放引擎與零件:播放列、字幕、章節、合成音樂與音效(`film.js`);道具、粒子 `fPuff`、火焰 `fPlume`、太空人 `fAstro`、國旗、`fRock`、`fBag`、`fCapsule`、發射台 `fPadTower`(`film_sets.js`)。舊的「另外搭場景」影片、旅程劇場 `journey.js`、著陸示意 `landing.js` 與發射序幕已於 v513 刪除(需要時看 git 歷史 v508) |
| `voyage.js` / `voyage_launch.js` / `data/voyage/` / `scripts/solar/build_voyage_ephem.py` | **航程導覽(33 支;旅行者 1、2 號與新視野號使用者已認可,其餘 30 支 2026-12-23 完成,並依使用者第一輪回饋修正過,待再看;動手前先讀 `docs/voyage-guide.md`:驗收條件、分鏡、字幕寫法、段落種類、檢查清單)**:任務動畫直接在太陽系模式裡播,不開獨立畫面。播放時收起上排按鈕、左右面板與時間列(使用者要求),只留天體標籤、字幕、小播放列(日期與時間流速);載入中太陽系照常運作。整段是一個連續鏡頭:使用者眼前的畫面 → 時間倒轉 → 俯衝到真實發射台 → 發射逐節分離 → 停泊軌道 → 離開地球 → 拉遠/飛掠 … → 金唱片特寫(NASA 模型上的那片)→ 現在,結尾停在太陽系模式自己的取景(`voyNative`)後自動交還,沒有結束畫面。`voyFilm(標籤, 名稱, 道具, 行程)`,行程每段 `k`:`lv` 發射段(`LVS.dive/pad/body/chase/coast/free`)、`out`、`cruise`、`fly`(可以是衛星)、`hop`、`look`、`leave`、`rec`、`now`(`date` = 停在任務結束時刻)。自己的軌跡與衛星軌道線**只在拉遠時畫**(近景會抖,使用者要求)。飛掠位置 = 網站行星位置 + JPL 相對位置。**出圖直接畫到螢幕(`voyDraw`),不經過 film.js 的後製緩衝與畫質階梯**,畫質必須和太陽系模式完全相同(使用者要求;用 `lvCompare(幕,進度)` 放大並排比對);因此這裡用的 shader 結尾要有 `linearToOutputTexel`,沒有後製光暈。**一格之內只讀一次時間(`ms` 由 `voyDraw` 傳給 `voyPose`),時間一律取整數毫秒**(地球每毫秒走 30 公尺,差 1 毫秒就會抖)。`voyage_launch.js`:火箭設定 `LV_CFG`(titan3e、atlas551);`lvBuild` 由 JPL 最早的星曆反推入射雙曲線 → 停泊軌道 → 接回發射台(畫面標「推算」);時序 `LV_T` 取自 NASA Press Kit 77-136;地面 = Esri World Imagery 8 層(`lvTiles`)貼在同一顆地球上;天空、地平線大氣光、火焰、分離都在 `lvUpdate`;火箭音效 `lvSnd*`(即時合成,依引擎出力、鏡頭位置、空氣密度混音,`lvSndCheck()` 離線量測);離開時 `lvClear` 還原地球。`voyQuit` = 停在這裡(選別的天體也會呼叫)。檢查:先跑 `scripts/dev/go.js`,再用 `audit.js` 的 `audit(標籤)`(鏡頭在星球裡、主角不見、兩艘、被字幕擋住)、`auditText`(字幕數字與數據條)、`auditTouch`(著地字幕太早),`lv.js` 的 `sheet(標籤)` 看每一幕連同字幕;其餘 `lvStart()`、`lvPathCheck()`、`lvSeam('start'|'end')`、`lvShake()`(結尾抖動)、`lvShakeAll()`(全程找突跳),以及 `voy()`、`vat()`、`voySmooth()` |
| `voyage_rockets.js` / `voyage_deep.js` / `voyage_land.js` / `voyage_mars.js` / `voyage_small.js` / `voyage_moon.js` | 航程導覽的其他部分:火箭清單 `lvGen`(13 款)、深空五支、著陸引擎(`VOY.land`、`LDV` 載具、`LDS` 鏡頭、真實地面 `data/ground.json`)、火星八支、小天體與返回艙(`VOY_X`、`smCam`、`data/shapes/*.mesh`)+惠更斯號、登月(`apPlan` 產生行程、`apStack` 太空船組合、農神 5 號與 SLS)。資料產生:`scripts/solar/build_voyage2.py`、`scripts/journey/build_apollo.py`、`build_artemis.py`、`build_ground.py`、`build_titan.py`、`scripts/solar/pack_shapes.py` |
| `scripts/models/film_models.py` / `scripts/dev/` | 重播用道具 `assets/models/gen/f_*.glb`(不登錄到資料 JSON);`scripts/dev/` 是不需要 rAF 的檢查工具:`await import('/scripts/dev/boot.js')` 後用 `stills(鍵,{at,cols,rows})` 看分鏡表、`still(i,u)` 單格、`trk(i,u)` 軌跡視角、`play.js` 的 `playAll()` 跑完全部、`perf.js` 的 `filmPerf()` 量每幕時間 |
| `scripts/dev/ui.js` / `scripts/dev/lint.js` | 介面回歸檢查:`Object.assign(window, await import('/scripts/dev/ui.js'))` 後 `await sweep()` 走過每個畫面,回報超出畫面、按鈕被蓋住、手機觸控小於 44px、對比不足、沒有名稱的按鈕、錯誤(手機 / 768 平板 / 英文 / 淺色主題各跑一次);`tap(選擇器)` 會先確認真的點得到;視窗被蓋住時先 `fakeRaf()`。`(await import('/scripts/dev/lint.js')).lint()` = 瀏覽器裡跑 ESLint + 缺翻譯 / 圖示檢查 |
| `ffwd.js` | 「從發射到現在」任務時間軸快轉(有星曆的 68 個任務的資訊卡):用 `SOL.t` 直接驅動時間從發射日快轉到現在(運作中)或任務結束,鏡頭依離地球距離自動取景(近地以地球為中心、其餘以太陽為中心,使用者操作後 5 秒不自動取景),HUD 顯示離地球 / 離太陽 / 光時 / 相對太陽速度(皆由 `solProbeAt` 即時算),事件經過時顯示說明;終章運作中任務回即時(LIVE)並說明訊號單程時間。快轉節奏為示意 |
| `ui2.css` / `ui2.js` | 介面 v4(最後載入、只覆寫):地球模式左欄標題區(`.head/.hbtns/.quick` 以 `display:contents` 拆開,用 `order` 排成 標題→搜尋→模式磚→工具列→分頁)、太陽系任務清單(篩選收進漏斗鈕,`ui2.js` 輪詢包裝)、太陽系探測器 / 地球衛星資訊卡、所有動畫下方控制板(`.ev-bar`)的質感樣式;`#solar`/`#bodyView` 不論主題固定深色變數。`ui2.js` 另以 MutationObserver 替有 `onclick` 的非按鈕元素補鍵盤操作(`data-uikb`:Tab、Enter/空白、上下鍵) |
| `theatre.js` | 故事劇場(晚載,`theatreGo()` = `lateLoad()` 後 `thOpen()`):全頁選片,集中登月(`TH_MOON`)、著陸(`TH_LAND`)、深空(`TH_DEEP`)與互動故事(`TOURS`);播完或離開會回到劇場(`thWatch`),關掉劇場回到原畫面。入口三個:左欄橫幅 `#uxTour`、面板收起時 `#thPill`(皆在 `tours.js`)、太陽系工具列 `#solThBtn`。海報只用公有領域照片。新增動畫任務時記得加進清單 |
| `tonight.js` | 首頁卡「今晚看什麼」與收起面板時的提示 `#tnPill`:掃描 `stations`+`visual` 兩組,只取「天黑+被太陽照到+最高 ≥20°」的可見段;`renderObserver()` 會呼叫 `tonightRefresh()`,每 30 分鐘重算;沒有亮度資料,不寫星等 |
| `sky.js` | 「天象」分頁(`data-pane=sky`):月相、今晚行星、三晚觀星條件、日食月食(8 年)與地球上的可見範圍圖 `skyMap()`、一年天象行事曆;全部由 astronomy-engine 在瀏覽器算(`skyLib()`,與太陽系模式共用),分段執行;位置改變由 `renderObserver()` 觸發 |
| `meteors.js` / `data/fireballs.json` | 「天象」分頁的流星雨行事曆(`MET_LIST`:IMO 工作清單,極大時刻由太陽黃經換算,每年適用)與 NASA CNEOS 火球;`metLineHtml()` 供今晚看什麼卡片使用;火球由 `scripts/solar/fetch_fireballs.py` 每日更新 |
| `opening.js` / `opening.css` / `assets/opening/` | 開場。放在 `<body>` 最前面,不等 3D 就先顯示標題與同角度靜態圖。`opAim()` 讓鏡頭沿晝夜交界持續往前飛(速度 `OP_V`),`opPlace()` 換左下角地名,開場期間不畫衛星點(`updateFarVisibility`)。`opSpot()` 用太陽位置從 `OP_SPOTS` 挑「天快亮或剛天黑、看得到城市燈光」的地區;`opPose()`(擺鏡頭)、`opStage()`(載入完成)由 `app.js` 的 `init()` 呼叫,`opRise()` 拉起到地球全景,`opHome()` = 全景鏡頭(當地是黑夜時往有陽光的一側偏;經度取到 10 度,不透露位置)。`OP.mode`:`full` 第一次來(`localStorage.opened`)或 `#intro=1`、`quick` 來過的人(介面立刻可用,只有靜態圖墊底)、`none` 分享連結與重新整理。點左上角網站名稱可重看。後半 `ops*` 是太陽系的開場(土星 → 全景,每次造訪一次,任何操作就跳過),只有 `solOpen({ intro: true })` 會播;播完桌機的任務清單收起(`list-min`)。旅行者 1 號距離用 JPL 位置與速度外推(`opVoyager`)。改了開場鏡頭要重拍靜態圖,兩者角度要一致 |
| `nav.js` / `nav.css` | 全站導覽(電腦上方一條 `#nav`、手機底部 `#navTabs`)、「更多」選單 `#navMore`、首頁兩張小卡 `#home`、資訊卡版型。`navMode()` 每 150 毫秒看各模組開關,寫到 `body[data-mode]`(opening / film / view / earth / solar / theatre / rockets / exo / body / data),`nav.css` 依它排版;`navGo()` 切換畫面、`navDo()` 是選單動作。`--nh` / `--th` = 上方導覽 / 手機分頁的高度,整頁畫面要用它們讓出位置。資訊卡 = `.ic-lead`(一個大數字)+ `.ic-three`(三個次要數字,`infoThree()`)+ 按鈕 + `cardFold()` 收起的各段;太陽系用 `solLead()`、`solFold()`(solar.js)。`nav.css` 最後載入,會蓋過前面各檔對同一批元素的樣式。舊按鈕(`#homeBtn #solarBtn #dashBtn #shareBtn #themeBtn #langBtn #uxPass`)只是藏起來,仍由程式觸發,不要刪 |
| `earthfx.js` | 地球模式的質感:`globe.material` 畫海面反光、即時雲層與雲影(海陸分布 `assets/planets/earth_sea.webp`,`build_sea_mask.py`)。桌機、網路夠快時開場後自動開雲(`localStorage clouds` 記住使用者的選擇);進首頁 8 秒後連續三段低於 20 格才全關,記 7 天(`efxLow`)。著色器原始碼不能出現 slope 或 normal+EC 字樣,否則 Cesium 會要求地形法向量而整個不套用 |
| 背景星空 | 地球:`assets/sky/*.webp`(Cesium SkyBox);太陽系:`planets_fx.js` 的 `fxSky()`(`milkyway_2k.webp` + `data/stars.json`)。由 `scripts/solar/build_sky.py`、`build_stars.py` 產生。`fxZones()` 畫柯伊伯帶與日球層頂(示意)。星空的 `renderOrder` 固定 −100、不透明批次,任何天空或地面都要比它大,否則會被銀河蓋掉 |
| 標記點與軌跡線 | 地球:`satDot()`(核心 + 光暈)、`satTrailMat()`(漸亮的尾巴)在 `app.js`,改衛星點的大小或顏色一律用 `satDot()`。太陽系:`fxDot()`(行星圓點、探測器菱形、彗星光點)、`fxFade()`(軌道線在天體後方最亮)在 `planets_fx.js`。建立 Cesium Viewer 時 `skyBox: false` 會連太陽、月亮一起拿掉,`app.js` 有自己加回來 |
| `guide.js` | 互動導覽(`localStorage.onboarded`);第一次來時只在下方出現一行提示 `guideHint()`,按了才開始:`GUIDE_STEPS` 逐步打亮目標,使用者真的按下去才前進;改動被指到的按鈕 id 時要同步改這裡。重看:面板「?」 |
| `back.js` | 返回鍵關閉最上層:輪詢 `LAYERS`(由下到上的開啟狀態)同步瀏覽紀錄 `history.state.lay`,popstate 時關最上層;新增全螢幕頁面要在 `LAYERS` 加一筆,任何 `replaceState` 都要傳 `history.state` |
| `icons.js` | 內嵌 SVG 圖示 `ic('name')` |

## 資料管線(GitHub Actions,`.github/workflows/`)
- `prefetch.yml`:每小時抓即將發射(Launch Library 2)與太空人;每日 05:47 UTC 抓火箭發射次數;每日抓發射場與統計 → 寫入 `data/*.json`。
- `prefetch-gp.yml`:每 3 小時抓 CelesTrak GP,發佈到 **`gpdata` 分支**(前端從那裡讀,避免被 CelesTrak 限流)。
- `ephem.yml`:每日軌道狀態、每週完整星曆(含系外行星 `exo.json`)。
- `sweep.yml`:推送程式後用真的瀏覽器走過全站(桌機 / 平板 / 手機 / 英文 / 淺色)並播完 33 支動畫,有問題亮紅燈,截圖在該次執行的 Artifacts;規則在 `scripts/dev/ui.js`,執行檔 `scripts/dev/ci_sweep.py`(本機可用 `--chrome`)。新增畫面時記得加進 `sweep()`。
- `check.yml`:每次推送的不連網檢查(JS 語法、資料 JSON、任務事件稽核)。
- `scripts/prefetch.py`、`scripts/solar/*`、`scripts/missions/*` 為資料產生腳本(任務資料由 `build_missions.py` 等產生 `data/missions.json`,277 筆)。
- 排程提交的 commit 訊息是 `chore: ...`,拉取時常有衝突 → 用 `git pull --rebase --autostash`。

## 資料來源與已知坑
- 太陽系模式的地球軸向是 `tilt.rotation.x = −23.44°`(2026-12-23 修正,之前正負號相反、季節顛倒);旅行者號模型的天線開口是 +Y。
- **CelesTrak**:同一檔案短時間重複下載會被限流 → 用 `fetchCached`,並加 `withTimeout`(15 秒)。
- 新發射衛星:SATCAT JSON `GROUP=last-30-days`(有 LAUNCH_DATE / OBJECT_ID)→ 以 `gp.php?INTDES=YYYY-NNN&FORMAT=json` 取 OMM → `ommToTle` 轉 TLE。**NORAD > 99999 沒有 TLE**,轉換時用 Alpha-5 編號(101527 → A1527);分享連結用 `satKey`/`a5num` 處理。satellite.js 5.0.0 沒有 `json2satrec`。
- 發射後軌道配對用 `trackMinDist`(地面軌跡與發射台的最小距離,net−5…+25 分鐘)。
- 搜尋還沒載入的衛星:`SAT_ALIAS`(catalog.js,中文俗名)+ gpdata 的 `names.json`(prefetch.py `do_names`)。
- SATCAT 的 OWNER 是衛星主人,不是發射國;各國發射次數用 `launchNations()`(發射場 → 國家)。代碼表 `OWNERS`/`LSITES` 已依 CelesTrak 官方頁核對。
- 觀測位置不能進網址:仰望模式不寫 `c`,飛到使用者位置的鏡頭座標取整數度。
- 貼圖 `*_4k.webp` 一定要有同名 `*_2k.webp`(手機用);任務中文名的統一寫法在 `merge_missions.py` 的 `NAME_ZH`。任務資料的人工更正寫在 `scripts/missions/patch_missions.py`,重新產生 `missions.json` 後要再跑一次。
- `LEGENDS`(fun.js)的 NORAD 已對 SATCAT 驗證,已再入大氣的(Swift、Starlink-1007)已移除;新增前請先查是否仍在軌。
- 影像清晰度:Cesium 設 `useBrowserRecommendedResolution=false` + `resolutionScale`;Three.js pixel ratio ≤ 2,效能不足自動降級。
- ISS 直播:`data/iss_live.json` 由 `prefetch.py isslive` 每小時查 Sen 與 NASA 頻道正在播的影片(編號會變,不能寫死);`fun.js` 的 `issLivePlay()` 收到播放器錯誤就換下一個。
- 鏡頭跟著衛星時每秒移動 7.7 公里,任何跟衛星綁在一起的東西都要每一格更新,否則拉近會亂抖:選取的由 `updateOrbit()`、鏡頭 3,000 公里內的由 `updateNear()` 處理。
- 還原點:tag `v514-before-opening` = v514(2026-12-23,整站檢查全數通過),高級感升級第一階段之前;tag `v517-before-simplify` = v517(2026-12-24),第二階段(介面做減法)之前;tag `v526-before-polish` = 第三階段(質感)之前;tag `v541-before-dots` = 標記點與軌跡線重做之前;tag `v550-before-exo` = 系外行星重做之前;tag `v553-before-name` = 改名「離地」與開場持續飛行之前。
- 退回舊版:用 git 歷史找該版本的 commit(訊息裡有 vNNN);很早期的還原點有 tag `v-before-review`、`v-before-review2`。舊的旅程劇場、著陸示意與發射序幕在 v508。
- 線上看到舊版:Ctrl+F5;程式檔靠 `?v=NNN` 換新,`sw.js` 也依它判斷。
