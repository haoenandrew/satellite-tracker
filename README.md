# 離地 Off Earth

**此刻在太空的一切** — 全球衛星追蹤與太空探索網站

在瀏覽器裡看此刻飛過頭頂的衛星,跟著旅行者 1 號飛出太陽系,或坐進登月艙降落在寧靜海。
不用安裝、不用帳號,電腦和手機都能開,中英雙語。

### [▶ 打開網站](https://haoenandrew.github.io/satellite-tracker/)

![阿波羅 11 號登月艙降落在寧靜海](docs/images/moon-landing.webp)

| | |
|---|---|
| ![地球模式:即時雲層、晝夜與下一次發射](docs/images/earth.webp) | ![太陽系模式:土星](docs/images/solar.webp) |
| **地球模式** 衛星即時位置與發射資訊 | **太陽系模式** 真實比例、真實時間 |
| ![火箭圖鑑:各國火箭同比例並排](docs/images/rockets.webp) | ![系外行星:八顆最值得看的行星](docs/images/exoplanets.webp) |
| **火箭圖鑑** 74 款火箭同比例並排 | **系外行星** 用白話認識別的太陽旁的行星 |

> **In English** — A free, browser-based 3D explorer: live satellites around Earth, 277 deep-space missions in a true-scale solar system, 33 guided mission journeys from launch to landing, a to-scale rocket gallery and an exoplanet map. No install, no account. Switch the interface to English with the **EN** button. Plain HTML and JavaScript; all data comes from free public sources listed below.

## 可以做什麼

### 地球
- 看衛星的即時位置、軌跡與速度:太空站、導航、氣象、星鏈,到全部約 13,000 顆運作中的衛星
- 選一顆衛星跟著它飛;國際太空站、哈伯等重要衛星拉近就是真實大小的 3D 模型
- 設定你的位置,知道**今晚幾點、往哪個方向**看得到太空站與亮衛星
- 天象:月相、行星、日食月食、流星雨
- 即將發射的火箭與倒數、全球發射場、現在在太空的人和他們的任務
- 相撞預警、衛星比較、星鏈專區、台灣的衛星

### 太陽系
- 行星、衛星、37 顆彗星、68 顆小行星與矮行星與 **277 個深空任務**,距離、大小與時間都是真的
- 68 個探測器有 JPL 星曆,可以看它現在在哪、走過哪條路,也能重播飛掠、入軌、採樣等事件
- 自由飛行、太空探索史快轉、深太空網路(DSN)此刻正在和誰通訊
- 靠近月球與火星,看真實地表影像、著陸點與環繞的軌道器

### 任務旅程:33 趟
直接在太陽系裡播放:時間倒回發射那天,從真實的發射台升空、逐節分離,一路飛到任務結束或今天。隨時可以暫停、轉動視角、跳段,或停在任何一刻自己探索。

- **登月(11)**:阿波羅 8、10–17 號,阿提米絲 1、2 號
- **火星(8)**:火星探路者號、勇氣號、機會號、鳳凰號、好奇號、洞察號、毅力號、天問一號
- **小行星、彗星、土衛六(6)**:NEAR Shoemaker、羅塞塔號、隼鳥 2 號、OSIRIS-REx、DART、惠更斯號
- **深空(8)**:旅行者 1、2 號、卡西尼號、新視野號、朱諾號、帕克太陽探測器、韋伯太空望遠鏡、JUICE

另外還有火箭圖鑑、系外行星,以及整頁統計圖表的數據儀表板。

## 哪些是真的,哪些是推算

| 內容 | 依據 |
|---|---|
| 衛星位置 | CelesTrak 軌道資料,瀏覽器用 SGP4 計算 |
| 行星位置、日月食 | astronomy-engine 計算 |
| 探測器路徑、飛掠距離 | JPL Horizons 星曆 |
| 阿波羅的航跡、火箭上升路徑 | 依 NASA 公開的時刻與狀態**推算** |
| 自製 3D 模型、部分地面物件與小行星外形 | 依公開照片與尺寸製作的**近似或示意** |

推算與示意的部分會在畫面上標明。

## 操作

拖曳旋轉、滾輪縮放(手機用雙指),點衛星、天體或探測器就會飛過去看介紹。想有人帶著做一遍,按「更多」→「一分鐘導覽」。

每個功能怎麼用、快捷鍵、可以自己組合的網址參數與常見問題,見 **[使用手冊](docs/user-guide.md)**。

## 在自己的電腦上執行

需要 Python 3(只是用來開本機伺服器)。

```bash
git clone https://github.com/haoenandrew/satellite-tracker.git
cd satellite-tracker
python -m http.server 8123
```

再打開 <http://localhost:8123/>。Windows 也可以直接雙擊 `start-local.bat`。不能直接開 `index.html`,3D 地球會被瀏覽器擋住。

## 怎麼做的

- **前端**:HTML 與原生 JavaScript,沒有框架、沒有建置步驟。地球用 [CesiumJS](https://cesium.com/platform/cesiumjs/),太陽系用 [Three.js](https://threejs.org/),衛星軌道用 [satellite.js](https://github.com/shashwatak/satellite-js)。
- **資料**:GitHub Actions 定時執行 Python 腳本更新 `data/`,網站本身沒有後端。
- **檢查**:每次更新程式,會用真的瀏覽器走過全站(桌機、平板、手機、英文、淺色)並播完 33 趟旅程。

| 想看 | 文件 |
|---|---|
| 每個功能怎麼用 | [docs/user-guide.md](docs/user-guide.md) |
| 架構與每個檔案的職責 | [docs/architecture.md](docs/architecture.md) |
| 任務旅程的製作規則 | [docs/voyage-guide.md](docs/voyage-guide.md) |
| 277 個任務的查證紀錄 | [docs/missions-report.md](docs/missions-report.md) |
| 修改前必讀的規則(人與 AI 都適用) | [AGENTS.md](AGENTS.md) |

## 資料來源

| 資料 | 來源 |
|---|---|
| 衛星軌道、目錄、相撞預警 | [CelesTrak](https://celestrak.org/) |
| 深空任務與衛星目錄 | [GCAT, Jonathan McDowell](https://planet4589.org/space/gcat/)(CC BY 4.0) |
| 探測器、彗星、小行星 | [JPL Horizons 與 Small-Body Database](https://ssd.jpl.nasa.gov/) |
| 發射、太空人、火箭紀錄 | [Launch Library 2](https://thespacedevs.com/llapi) |
| 行星位置與日月食 | [astronomy-engine](https://github.com/cosinekitty/astronomy)(MIT) |
| 系外行星 | [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) |
| 火球 | [NASA CNEOS](https://cneos.jpl.nasa.gov/fireballs/) |
| 深太空網路 | [NASA DSN Now](https://eyes.nasa.gov/dsn/) |
| 極光與地磁 | [NOAA SWPC](https://www.swpc.noaa.gov/) |
| 天氣 | [Open-Meteo](https://open-meteo.com/) |
| 地球影像 | Esri World Imagery(Esri、Maxar、Earthstar Geographics)、NASA GIBS、Natural Earth、OpenStreetMap |
| 即時雲層 | [clouds.matteason.co.uk](https://clouds.matteason.co.uk/) |
| 月球、火星、水星影像 | [NASA Trek](https://trek.nasa.gov/) |
| 金星、木星、土星、天王星、海王星貼圖 | [Solar System Scope](https://www.solarsystemscope.com/textures/)(CC BY 4.0) |
| 太陽貼圖 | [threex.planets](https://github.com/jeromeetienne/threex.planets)(James Hastings-Trew) |
| 冥王星 | NASA / JHUAPL / SwRI / USGS |
| 官方 3D 模型 | [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) |
| 任務介紹與照片 | Wikipedia、Wikimedia Commons(授權標在畫面上) |

## 已知限制

- 相撞預警只用公開軌道資料估算,誤差很大,僅供參考。
- 環繞行星的軌道器以二體軌道推算,每天更新;探測器與衛星的姿態是典型姿態,不是即時資料。
- 近看月球、火星的模式沒有地形起伏。
- 手機版以瀏覽器模擬測試為主,還沒有在各種實機上測過。
- 全部運作中的衛星一起顯示時較吃效能。

---

個人非商業專案,與 NASA、ESA、SpaceX 等單位無關。第三方資料與素材依各自的授權使用。
