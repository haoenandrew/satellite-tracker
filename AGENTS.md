# 專案交接:全球衛星追蹤系統(Satellite Tracker)

給接手的 AI 代理(Antigravity / Gemini / 其他)與開發者。使用者是台灣學生,**溝通一律用繁體中文**;網站介面為繁中 / English 雙語。

- 線上版:<https://haoenandrew.github.io/satellite-tracker/>(GitHub Pages,repo `haoenandrew/satellite-tracker`,分支 `main`)
- 純靜態網站:HTML + 原生 JavaScript(**無建置步驟、無 npm、無框架**)。部署 = `git push`,約 1 分鐘後生效(看到舊版請 Ctrl+F5)。
- 只用**免費**資料來源,不要引入需要付費 / 金鑰的服務。
- 功能說明見 `README.md`;早期規劃見 `PLAN.md`、`PLAN-SOLAR.md`。

## 三個模式
1. **地球模式**:CesiumJS 1.114 + satellite.js 5.0.0(CDN),即時衛星位置、軌跡、過境預測、發射資訊。
2. **太陽系模式**:Three.js r158 + astronomy-engine,行星與 277 個深空任務,真實比例。
3. **月球 / 火星近距離**:第二個 Cesium viewer。
另有數據儀表板(`dashboard.js`)。

## 本機執行
雙擊 `start-local.bat`(等同 `python -m http.server 8123`,開 http://localhost:8123/)。**不能用 file:// 開**(Cesium web worker 會被擋)。沒有 node。

## 檔案地圖(載入順序見 `index.html` 底部 `<script>`)
| 檔案 | 職責 |
|---|---|
| `app.js` | 地球模式核心:載入 TLE/OMM、`select()`、軌跡(`trailMode` faded/full)、資訊卡 `row()`、分享連結 |
| `i18n.js` | `I18N.zh/en` 字典與 `t()`、`tx(zh,en)`;各模組再 `Object.assign(I18N.zh,{...})` 追加字串 |
| `catalog.js` / `sites.js` | 衛星分類、發射場資料 |
| `observer.js` | 觀測者位置 `obs`、`computePasses`、過境列表 `bindPassRows` |
| `phasec.js` | 發射頁:倒數、直播嵌入、發射後即時軌道查詢(CelesTrak)、各火箭上升示意動畫(`ASC_PROFILES`,倒數歸零自動 1× 播放) |
| `dashboard.js` | 儀表板圖表;手機(≤760px)一次只顯示一個分類(`DB.tab`,`dashTab()`,網址 `dash=<分類 id>`),桌機整頁捲動 |
| `satmission.js` | 衛星任務資料卡(含同系列衛星 Wikipedia 提示) |
| `phasee.js` | 相撞預警(SOCRATES)、衛星比較(`PE.cmp`)、星鏈專區、台灣專區 |
| `beginner.js` | 新手友善:名詞 tooltip、日常類比、白話風險(`riskLabel`)、快速情境 `PRESETS`、過境天空弧線圖 |
| `fun.js` | 🎲 隨機傳奇衛星+冷知識(`LEGENDS`)、窗外視角(`WIN`)、太空明信片 `postcard()`、ISS 直播 |
| `tours.js` | 太空故事劇場 `TOURS`(4 條導覽)、太空觀測護照 `BADGES`(localStorage `passport`) |
| `phased.js` / `body.js` / `earthmodels.js` / `models.js` | 月球火星近距離、3D 模型 |
| `solar.js` / `solar5.js` | 太陽系模式、DSN 畫面 |
| `perf.js` / `sw.js` | 效能自適應、`perfHiDpi`(高 DPI 清晰度);`lateLoad()` 晚載 `LATE` 清單(journey/landing/ffwd/rockets/exo,**不在 `index.html`**,用到其函式前先 `await lateLoad()`);`sw.js` 本機快取帶 `?v=` 的程式、CDN 固定版本與 `assets/`(本機要加 `?sw=1` 才啟用) |
| `scripts/models/` / `assets/models/gen/` | 自製 3D 模型(43 個探測器、70 種地球衛星 / 火箭殘骸):`kit.py` 幾何工具、`parts.py` 常見零件、`probes_a/b.py`、`sats_a/b.py` 每艘一個函式(公尺;探測器 +Y 朝 target,地球衛星 +Y 天頂、+X 飛行方向);`python scripts/models/build_models.py` 產生 GLB 並登錄到 `data/models.json`(`tags`)、`data/earth_models.json`(`norad` 或名稱規則 `match`),這些項目有 `gen:true`,前端自動讀朝向與尺寸說明。**重跑 `scripts/solar/fetch_*models.py` 後要再跑一次**;改完把 js 內 `models.json?m=` 加 1。檢查外形:本機開 `scripts/models/preview.html?m=名稱,名稱`。外形依公開照片與尺寸,細節為近似,介面有標示;新增時不要做通用外形 |
| `scripts/assets/` | `shrink_textures.py` 星球貼圖 → WebP(4K + 手機用 2K)、`shrink_glb.py` 重壓模型內嵌貼圖;新增貼圖或 NASA 模型後要跑 |
| `ux.js` / `ux.css` / `style.css` / `theme-pro.css` | 版面、手機版、新手引導;`ux.js` 的初始化函式依序呼叫 `presetsInit → funInit → toursInit` |
| `comets.js` / `data/comets.json` | 太陽系模式彗星(JPL SBDB 軌道要素、圓錐曲線求解、彗尾、從地球仰望、搜尋);`scripts/solar/fetch_comets.py` 每週更新 |
| `asteroids.js` / `data/asteroids.json` | 小行星(精選 55 顆 + 未來十年近距離接近榜):併入 `comets.js` 的 `COM.list`(`ast:true`,沿用軌道線/清單/仰望),此檔負責小行星資訊卡、接近榜與 3D 外形(`data/shapes/<編號>.bin` 經緯度半徑格 + `index.json`,由 `scripts/solar/build_shapes.py` 從 OBJ 產生;Bennu 的真實形狀資料已備(NASA SVS 5069)但依使用者要求停用(`AST_SH.real=true` 可重新啟用),其餘有直徑者由 `astProc` 依編號產生固定的示意形狀並標明非真實;選取後按「飛近看它的真實外形」);`scripts/solar/fetch_asteroids.py` 每日更新(JPL SBDB + CAD) |
| `planets_fx.js` | 太陽系星球質感:12 顆主要天然衛星(只在鏡頭靠近母行星時出現,圓軌道近似)、Fresnel 大氣光暈、土星環與本體互相投影(shader);低效能 `SOL.fxLow` 自動關光暈與投影 |
| `rockets.js` / `rockets-svg.js` / `rockets.css` / `data/rockets.json` | 各國火箭圖鑑 `#rockets=1`(70 款同比例 SVG 並排、篩選、分節構造、授權照片、明信片);資料由 `scripts/build_rockets.py` 產生(手動維護規格,照片抓 Wikimedia 並檢查授權) |
| `events.js` / `data/mission_events.json` | 任務事件列表與重播(跟著探測器、事件前減速停格);資料由 `scripts/solar/build_events.py`(Horizons 偵測行星最近點;「進入軌道」以最近點速度<脫離速度判定,>150 倍半徑不列)+ `events_manual.json`(手動精選,可帶 `src` 來源)經 `merge_events.py` 合併;`build_event_ephem.py` 抓事件前後各 1.5 天高密度星曆(`data/event_ephem/`);`verify_events.py` 稽核資料(不連網)。距離一律標「距中心」與「離表面」 |
| `exo.js` / `exo.css` / `data/exo.json` | 系外行星 `#exo=1`(星空 3D、恆星系統 = 俯視軌道+估算宜居帶+GLSL 物理示意行星外觀與地球/木星同比例、發現年表);資料由 `scripts/exo/fetch_exo.py` 從 NASA Exoplanet Archive 預抓(每週,併入 ephem.yml);頁面須標示致謝與「示意渲染」聲明 |
| `journey.js` / `data/journey/lunar.json` / `scripts/journey/build_trajectories.py` | 太空旅程劇場(太陽系模式,選到阿波羅 8/10/11/12/13/14/15/16/17、阿提米絲 1/2 時資訊卡的「從發射台到濺落」):第 0 幕發射升空(Saturn V / SLS 示意模型、分離事件)→ 入軌 → TLI → 月球飛掠 / 環月 / 登月艙降落起飛 / DRO → 再入濺落。借用 `SOL.r` 渲染(`solRender()` 開頭攔截 `JRN.on`,`solFrame` 呼叫 `jrnFrame`),自己的 scene/相機,單位 km、地心旋轉座標系(+x 朝月)。軌跡 = 平面 CR3BP 數值積分(自由返回:月球近點 111 km、再入 50 km;DRO),再依 NASA 公開事件時刻(`JRN_CFG`)拉伸時間;**不是實際星曆,畫面有標示**。阿提米絲 2 號為計畫時程。新增任務在 `JRN_CFG` 加一筆(阿波羅 10/12/14/15/16 以 `mk()` 產生,MET 取自維基百科任務頁,10/14/16 的 TLI 為約略值)。同檔另有 **一般任務發射序幕** `jrnProStart(m, after)`:依國家 / 年代挑代表性火箭(`jrnProSpec`)與發射場(`JRN_SITES`),畫面標明非實際火箭,演完呼叫 after |
| `landing.js` | 行星著陸示意動畫(太陽系模式,11 個有著陸事件的任務資訊卡「著陸過程」):5 套模板——天空起重機(好奇號/毅力號)、氣囊(探路者/勇氣/機會)、動力反推(鳳凰/洞察/天問一號)、傘降(惠更斯→土衛六)、微重力接觸(NEAR→愛神星、菲萊→67P)。同 journey.js 作法(`solRender()` 攔截 `LND.on`、`solFrame` 呼叫 `lndFrame`)。高度/速度為公開關鍵節點的約略值並內插,外形與動作為示意,畫面有標示;新增任務在 `LND_CFG` 加一筆 |
| `film.js` / `film_map.js` / `film_sets.js` | 播放引擎與零件:播放列、字幕、章節、合成音樂與音效(`film.js`),粒子 `fPuff`、火焰 `fPlume`、太空人 `fAstro`、國旗、`fRock`、`fBag`、`fCapsule`(`film_sets.js`)。舊的「另外搭場景」影片已全部由 `voyage_*.js` 取代並刪除(需要時看 git 歷史) |
| `voyage.js` / `voyage_launch.js` / `data/voyage/` / `scripts/solar/build_voyage_ephem.py` | **航程導覽(33 支;旅行者 1、2 號與新視野號使用者已認可,其餘 30 支 2026-12-23 完成,並依使用者第一輪回饋修正過,待再看;動手前先讀 `docs/voyage-guide.md`:驗收條件、分鏡、字幕寫法、段落種類、檢查清單)**:任務動畫直接在太陽系模式裡播,不開獨立畫面。播放時收起上排按鈕、左右面板與時間列(使用者要求),只留天體標籤、字幕、小播放列(日期與時間流速);載入中太陽系照常運作。整段是一個連續鏡頭:使用者眼前的畫面 → 時間倒轉 → 俯衝到真實發射台 → 發射逐節分離 → 停泊軌道 → 離開地球 → 拉遠/飛掠 … → 金唱片特寫(NASA 模型上的那片)→ 現在,結尾停在太陽系模式自己的取景(`voyNative`)後自動交還,沒有結束畫面。`voyFilm(標籤, 名稱, 道具, 行程)`,行程每段 `k`:`lv` 發射段(`LVS.dive/pad/body/chase/coast/free`)、`out`、`cruise`、`fly`(可以是衛星)、`hop`、`look`、`leave`、`rec`、`now`(`date` = 停在任務結束時刻)。自己的軌跡與衛星軌道線**只在拉遠時畫**(近景會抖,使用者要求)。飛掠位置 = 網站行星位置 + JPL 相對位置。**出圖直接畫到螢幕(`voyDraw`),不經過 film.js 的後製緩衝與畫質階梯**,畫質必須和太陽系模式完全相同(使用者要求;用 `lvCompare(幕,進度)` 放大並排比對);因此這裡用的 shader 結尾要有 `linearToOutputTexel`,沒有後製光暈。**一格之內只讀一次時間(`ms` 由 `voyDraw` 傳給 `voyPose`),時間一律取整數毫秒**(地球每毫秒走 30 公尺,差 1 毫秒就會抖)。`voyage_launch.js`:火箭設定 `LV_CFG`(titan3e、atlas551);`lvBuild` 由 JPL 最早的星曆反推入射雙曲線 → 停泊軌道 → 接回發射台(畫面標「推算」);時序 `LV_T` 取自 NASA Press Kit 77-136;地面 = Esri World Imagery 8 層(`lvTiles`)貼在同一顆地球上;天空、地平線大氣光、火焰、分離都在 `lvUpdate`;火箭音效 `lvSnd*`(即時合成,依引擎出力、鏡頭位置、空氣密度混音,`lvSndCheck()` 離線量測);離開時 `lvClear` 還原地球。`voyQuit` = 停在這裡(選別的天體也會呼叫)。檢查:先跑 `scripts/dev/go.js`,再用 `audit.js` 的 `audit(標籤)`(鏡頭在星球裡、主角不見、兩艘、被字幕擋住)、`auditText`(字幕數字與數據條)、`auditTouch`(著地字幕太早),`lv.js` 的 `sheet(標籤)` 看每一幕連同字幕;其餘 `lvStart()`、`lvPathCheck()`、`lvSeam('start'|'end')`、`lvShake()`(結尾抖動)、`lvShakeAll()`(全程找突跳),以及 `voy()`、`vat()`、`voySmooth()` |
| `voyage_rockets.js` / `voyage_deep.js` / `voyage_land.js` / `voyage_mars.js` / `voyage_small.js` / `voyage_moon.js` | 航程導覽的其他部分:火箭清單 `lvGen`(13 款)、深空五支、著陸引擎(`VOY.land`、`LDV` 載具、`LDS` 鏡頭、真實地面 `data/ground.json`)、火星八支、小天體與返回艙(`VOY_X`、`smCam`、`data/shapes/*.mesh`)+惠更斯號、登月(`apPlan` 產生行程、`apStack` 太空船組合、農神 5 號與 SLS)。資料產生:`scripts/solar/build_voyage2.py`、`scripts/journey/build_apollo.py`、`build_artemis.py`、`build_ground.py`、`build_titan.py`、`scripts/solar/pack_shapes.py` |
| `scripts/models/film_models.py` / `scripts/dev/` | 重播用道具 `assets/models/gen/f_*.glb`(不登錄到資料 JSON);`scripts/dev/` 是不需要 rAF 的檢查工具:`await import('/scripts/dev/boot.js')` 後用 `stills(鍵,{at,cols,rows})` 看分鏡表、`still(i,u)` 單格、`trk(i,u)` 軌跡視角、`play.js` 的 `playAll()` 跑完全部、`perf.js` 的 `filmPerf()` 量每幕時間 |
| `scripts/dev/ui.js` / `scripts/dev/lint.js` | 介面回歸檢查:`Object.assign(window, await import('/scripts/dev/ui.js'))` 後 `await sweep()` 走過每個畫面,回報超出畫面、按鈕被蓋住、手機觸控小於 44px、對比不足、沒有名稱的按鈕、錯誤(手機 / 768 平板 / 英文 / 淺色主題各跑一次);`tap(選擇器)` 會先確認真的點得到;視窗被蓋住時先 `fakeRaf()`。`(await import('/scripts/dev/lint.js')).lint()` = 瀏覽器裡跑 ESLint + 缺翻譯 / 圖示檢查 |
| `ffwd.js` | 「從發射到現在」任務時間軸快轉(有星曆的 65 個任務的資訊卡):可選發射序幕(`jrnProStart`)→ 用 `SOL.t` 直接驅動時間從發射日快轉到現在(運作中)或任務結束,鏡頭依離地球距離自動取景(近地以地球為中心、其餘以太陽為中心,使用者操作後 5 秒不自動取景),HUD 顯示離地球 / 離太陽 / 光時 / 相對太陽速度(皆由 `solProbeAt` 即時算),事件經過時顯示說明;終章運作中任務回即時(LIVE)並說明訊號單程時間。快轉節奏與發射序幕為示意 |
| `ui2.css` / `ui2.js` | 介面 v4(最後載入、只覆寫):地球模式左欄標題區(`.head/.hbtns/.quick` 以 `display:contents` 拆開,用 `order` 排成 標題→搜尋→模式磚→工具列→分頁)、太陽系任務清單(篩選收進漏斗鈕,`ui2.js` 輪詢包裝)、太陽系探測器 / 地球衛星資訊卡、所有動畫下方控制板(`.ev-bar` / `.jrn-bar`)的質感樣式;`#solar`/`#bodyView` 不論主題固定深色變數。`ui2.js` 另以 MutationObserver 替有 `onclick` 的非按鈕元素補鍵盤操作(`data-uikb`:Tab、Enter/空白、上下鍵) |
| `theatre.js` | 故事劇場(晚載,`theatreGo()` = `lateLoad()` 後 `thOpen()`):全頁選片,集中登月(`TH_MOON`)、著陸(`TH_LAND`)、深空(`TH_DEEP`)與互動故事(`TOURS`);播完或離開會回到劇場(`thWatch`),關掉劇場回到原畫面。入口三個:左欄橫幅 `#uxTour`、面板收起時 `#thPill`(皆在 `tours.js`)、太陽系工具列 `#solThBtn`。海報只用公有領域照片。新增動畫任務時記得加進清單 |
| `tonight.js` | 首頁卡「今晚看什麼」與收起面板時的提示 `#tnPill`:掃描 `stations`+`visual` 兩組,只取「天黑+被太陽照到+最高 ≥20°」的可見段;`renderObserver()` 會呼叫 `tonightRefresh()`,每 30 分鐘重算;沒有亮度資料,不寫星等 |
| `sky.js` | 「天象」分頁(`data-pane=sky`):月相、今晚行星、三晚觀星條件、日食月食(8 年)與地球上的可見範圍圖 `skyMap()`、一年天象行事曆;全部由 astronomy-engine 在瀏覽器算(`skyLib()`,與太陽系模式共用),分段執行;位置改變由 `renderObserver()` 觸發 |
| `meteors.js` / `data/fireballs.json` | 「天象」分頁的流星雨行事曆(`MET_LIST`:IMO 工作清單,極大時刻由太陽黃經換算,每年適用)與 NASA CNEOS 火球;`metLineHtml()` 供今晚看什麼卡片使用;火球由 `scripts/solar/fetch_fireballs.py` 每日更新 |
| `guide.js` | 第一次進站的互動導覽(`localStorage.onboarded`):`GUIDE_STEPS` 逐步打亮目標,使用者真的按下去才前進;改動被指到的按鈕 id 時要同步改這裡。重看:面板「?」 |
| `back.js` | 返回鍵關閉最上層:輪詢 `LAYERS`(由下到上的開啟狀態)同步瀏覽紀錄 `history.state.lay`,popstate 時關最上層;新增全螢幕頁面要在 `LAYERS` 加一筆,任何 `replaceState` 都要傳 `history.state` |
| `icons.js` | 內嵌 SVG 圖示 `ic('name')` |

腳本以 `?v=NNN` 快取破壞;**改動任何 js/css 後把 `index.html` 全部 `?v=` 一起加 1**(目前 508)。

## 資料管線(GitHub Actions,`.github/workflows/`)
- `prefetch.yml`:每小時抓即將發射(Launch Library 2)與太空人;每日抓發射場與統計 → 寫入 `data/*.json`。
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
- 貼圖 `*_4k.webp` 一定要有同名 `*_2k.webp`(手機用);任務中文名的統一寫法在 `merge_missions.py` 的 `NAME_ZH`。
- `LEGENDS`(fun.js)的 NORAD 已對 SATCAT 驗證,已再入大氣的(Swift、Starlink-1007)已移除;新增前請先查是否仍在軌。
- 影像清晰度:Cesium 設 `useBrowserRecommendedResolution=false` + `resolutionScale`;Three.js pixel ratio ≤ 2,效能不足自動降級。

## 撰寫慣例與陷阱
- **圖示一律用 `ic('名稱')`(icons.js),不要用 emoji**;播放鈕用 `icPlay(el, paused)`。字級下限 12px、內文 13px 以上;手機(≤760px)可點的東西至少 44×44。
- i18n 字串用單引號時,**英文裡的撇號(`type's`)會造成 SyntaxError**,改寫措辭或用雙引號/跳脫。
- 新 UI 字串同時給 zh/en;用 `tx(zh,en)` 或 I18N 鍵。
- 手機版斷點 760px(`@media (max-width:760px)`):左側面板是底部抽屜、資訊卡自動收合。
- 不要把使用者個資、金鑰寫進程式或 commit。
- 未追蹤、**不要 commit**:`.claude/`、`*.mp4` 錄影、`*.docx`、評估報告 `.md`、`satellite-postcard-*.png`、`__pycache__`。

## 目前狀態(2026-12-09)
最新 commit:`cbf7ee5`(Review round 2 phase 3b)。「網站優化與趣味化建議報告.md」的四個階段已全部完成:
1. Phase 1 修正(單行時間列、工具列位置、英文標題間距、折疊「更多」等)
2. Phase 2 新手友善(淡出軌跡預設、快速情境、名詞提示、白話風險、過境天空圖)
3. Phase 3a 趣味(隨機探索、窗外視角、太空明信片、ISS 直播)
4. Phase 3b 故事劇場與護照

**回滾點**(git tag):`v-before-review2`(本輪之前)、`v-before-review`(更早)。

## 尚未驗證 / 待辦
- 手機實機未測(僅用瀏覽器模擬);導覽卡與護照在 ≤760px 的版面只寫了 CSS 沒看過。
- 發射動畫自動播放(倒數歸零)要等真實發射才能實測。
- ISS 直播是 NASA 頻道串流,不保證是 ISS 畫面。明信片沒有 QR code。
- 次要:狀態列與收合鈕偶爾重疊;太陽系模式在 1280×800 有少數面板重疊。
- 導覽測試提醒:連續/重疊執行導覽腳本會互相干擾(太陽系 DOM 被關掉),測試請一次一條、重新整理後再測。

## 驗證流程建議
改完後本機起 server → 重新整理 → 看 console 有無錯誤 → 實際操作該功能(地球 / 太陽系 / 手機寬度 375×812)→ `git add` 指定檔案 → commit → `git pull --rebase --autostash` → `git push`。
