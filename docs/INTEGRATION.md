# 整合檢視與實作

## 檢視的來源

| 專案 | 檢視版本 | 內容與採用方式 |
| --- | --- | --- |
| Gordix-studio | `58846eef487481efafca06a256fd5c6f7db6e867` | 檢視 CNC.html、vc.html、Gcodetrans.html 與其匯入／路徑／輸出。抽離 vc.html 的 Delaunay/Voronoi 中軸線實作、CNC.html 的 SVG 曲線展開；共用新路徑與輸出管線。 |
| cubiio3_test | `37388ae347f7cbe05ea1d3c0b1b7a5624105d415` | 檢視多物件畫布、位置尺寸旋轉、文字本機字型、SVG 清理與影像匯入。採用中心座標的物件變換模型與 SVG 清理邏輯，重整為 CNC 物件及工序。沒有將裝置連線、韌體維護或雷射傳送混入 CNC。 |

開發原始碼保留可測試模組；scripts/build.mjs 將它們及 Three.js、Clipper、樣式與完整授權封裝為單一 index.html。背景引擎以 Blob Worker 啟動，不需模組下載、Node.js 或本機伺服器。使用者只需一個 HTML，沒有以 iframe 拼接兩套工具。

## 路徑調整

- 原槽加工掃描在刀徑補償後又縮短部分掃描線端點；新版直接以補償區域求交、保留掃描跨度，再以輪廓修邊。奇偶拓樸處理孔洞及島嶼。
- 往復掃描比較 X/Y 區段數；可替換為逐次內縮的等距清除。最近端點排序、封閉輪廓起點選擇、通過完整幾何裁切檢查的短距離連接可減少空跑。
- 原 V 雕刻流程會因設計寬區超過配置可達範圍而中止。新版保留中軸變深度細節，並以有效切削寬對寬區做多道清除；增加使用者可調 offset。最大 Z 受指定深度與刀具幾何共同限制。
- V 中軸路徑按原始輪廓重新取樣／檢查距離，避免只插值舊半徑造成越界。清除與細節共用分層管線。
- 只允許板材內的刀具掃掠，拒絕非數值、過深、空工作、放不下刀徑或過量刀路。
- 材質移除模擬直接使用 postprocessor 的 move 列表，平底刀與理想 V 刀有不同接觸高度。快速移動不移除材料。

## 參考產品

只參考公開文件中的工作流程與幾何原則，沒有複製 Kiri:Moto 或 VCarve 的程式碼。

- [Kiri:Moto CAM operations](https://docs.grid.space/kiri-moto/CAM/ops/)：工序、清除與輪廓的拆分。
- [Vectric V-Carve Toolpath](https://docs.vectric.com/docs/V12.5/VCarvePro/ENU/Help/form/VCarve%20Toolpath%20Creator/)：變深度 V 雕刻、限制深度與同一把 V 刀的寬區清除。
- [Vectric Tool Database](https://docs.vectric.com/docs/V12.5/VCarveDesktop/ENU/Help/form/Tool%20Database/index.html)：分層深度與 V 刀 clearance stepover 的概念。

## 模組

| 檔案 | 職責 |
| --- | --- |
| src/workspace.html | 單頁介面樣板，四步驟配置 |
| src/config.js / src/project.js | 刀具庫、GORDIX 固定參數、.gx 及舊專案遷移 |
| src/transforms.js | 移動、旋轉、對邊錨定縮放與 Shift 比例／角度約束 |
| src/i18n.js | 中英日介面、提示、錯誤與使用說明 |
| scripts/build.mjs / src/worker-client.js | 零依賴單檔封裝與內嵌 Blob Worker |
| src/app.js | 專案、物件操作、存取、復原、背景工作、匯出控制 |
| src/importers.js | 安全 SVG、多圖匯入、文字／點陣輪廓、世界座標 |
| src/svg-path.js | 原專案 SVG 路徑曲線展開 |
| src/planner.js | 補償、區域清除、中軸整合、分層、排序、安全移動與 G-code |
| src/vcarve.js | 原專案 Voronoi 中軸引擎 |
| src/worker.js | 避免路徑規劃與模擬阻塞畫布；變更設計會取消舊工作 |
| src/material.js / src/simulation.js | 刀具解析包絡、向量水位截面；數值高度場僅用作測試參考 |
| src/tabs.js | 原版 GORDIX 橋位規劃與避角規則 |
| src/preview.js | 板材表面、底面、側面與刀路的 Three.js 顯示 |

## 尚未宣稱支援

不宣稱與商業 VCarve 或 Kiri:Moto 等效，也未進行實機切削驗證。仍可擴充：獨立平底刀清除＋V 刀精修、進刀斜坡、餘料加工、非尖錐刀具及控制器專用 postprocessor。現階段槽加工是幾何等距清除，並非恆負載策略。

## 2.2 版調整

- 單檔、空白新專案、主題按鈕、圓球刀、中央原點；專案升級為 version 4，舊座標會換算。
- 原 CNC.html 的 planTabsForPath / buildTabbedPath 抽離至 tabs.js；沿用 2／3／4 個規則、±1 mm 轉角視窗、35° 判定、搜尋避角及過短警告，橋寬額外補償刀徑。
- SVG 修正固定 0.1 單位最小尺寸造成的小圖縮水，按實際擬合比例決定匯入容差；類別樣式會安全內聯，展開本機 use/symbol。以 getScreenCTM 的相對矩陣統一巢狀 SVG 視窗座標。
- 預覽改為刀具掃掠輪廓的布林截面與獨立垂直切壁。球刀使用球面高度函數，V 刀使用錐面高度函數；曲面增加局部細分，未加工板材保持 Z0。模型與路徑分開控制。

## 2.3 版調整

- 對照原 CNC.html 的 SVG width 單位換算、scaleVectorPaths 及 processVectorIntoParts：以整圖外框縮放至原尺寸，再將每條子路徑獨立置於板材中心附近，保留相對位置與圖層。無尺寸資訊回退為寬 100 mm，不再套用 80 mm／板材自動縮放。
- 純圖示展開設計面板；新物件預設外框切割，等比例縮放預設開啟並隨 .gx 保存。
- 槽加工按連通區分組，使用補償區域的可視圖搜尋安全連接線，串接粗加工、島嶼修邊及外框修邊；同一槽區在槽內以 F250 接續換層，完成整個槽區或移往不同連通區時才抬刀。
- G-code 使用逐軸 modal 比較，保留必要的下刀 F250／切削進給切換；測試解碼精簡輸出並與每一個規劃移動比對。

## 2.4 版調整

- groups.js 以同一歸一化框儲存群組及成員的原始輪廓；取消群組時按當下的位移、尺寸及角度展開，保留各成員工序。多選的等比變換保留單物件旋轉，非等比變換烘入輪廓以支援旋轉物件的共同縮放。
- .gx 版本 5 儲存 members、selection 與加工建議；舊 2/3/4 專案可升級。群組在 Worker 中作為一個包含全部輪廓的區域，以原奇偶拓樸保留孔洞。
- tracing.js 自行實作 marching squares 灰階次像素等值線、連通歧義處理、角點保留與限制偏移的三次曲線平滑。參考 Peter Selinger 的 [Potrace 論文](https://potrace.sourceforge.net/potrace.pdf) 之角點與平滑取捨，未採用其 GPL 程式碼或宣稱為 Potrace 的相同實作。SVG 向量輪廓不經點陣化。
- 圖片解碼後暫存在匯入視窗，閾值／平滑只更新預覽，確認才一次加入物件表；取消不產生歷史變更。圖片及文字預設群組，採 V 雕刻建議；SVG 依包含深度判斷內／外框，開放線條選沿線雕刻。
- tool-files.js 按工序序列切割刀具連續區段，產生獨立 NC 與無壓縮 ZIP；單檔 G-code 後處理器拒絕混合刀具。分檔均先安全定位 XY，避免上檔結束位置影響下檔的第一次下刀。
- tests/workflows.html 用 ?qa=1 的空白專案驗證真實匯入／取消／群組／工序／分刀清單流程，不讀寫使用者草稿。

## 2.5 版調整

- 群組成員新增 customConfig 繼承旗標、展開狀態及 memberSelection；成員選取使用世界輪廓的顯示框，設定寫回成員而非父群組。刪除成員後重建父群組的歸一化框，同時維持其餘輪廓世界座標。
- groups.js 的 machiningItems 產生群組與獨立成員工序：區域加工保留內孔遮罩，獨立外輪廓的子樹不再混入群組共同槽區。沿用外／內框補償時，內孔的有效顯示方向會對調。
- 重現舊 joinClearing 對 128 點外圓＋128 點內孔約 5.7 秒，512 點圓環明顯卡住；根因為反覆建立全頂點可視圖及多邊形裁切。
- pocket-routing.js 建立區域邊界鄰接圖、少量可見橋接，起終點接至可見邊界，再以最小堆搜尋；依刀具中心連通區建立與重用，所有橋接仍經補償區域裁切驗證。
- 本機測試中，512 點外圓＋512 點內孔的刀路約 0.15 秒、預覽約 0.15 秒；1024 點各約 0.30 秒與 0.51 秒。這些是指定圓環案例的開發測試數值，不代表任意圖形的耗時保證。
- Worker 可回報 preview 階段，介面顯示刀路與預覽計算的不同階段。新增成員沿用／獨立／刪除／存檔、孔洞避讓與密集曲線性能回歸測試。

## 2.6 版調整

- selection.js 以世界輪廓及矩形交集作框選，包括線段穿越、反向拖曳、旋轉物件與孔洞；空白拖曳及一次性框選工具共用流程，選取只更新選取狀態，不修改輪廓或加工。
- path-display.js 將 plan.moves 分成紅色 rapid 及綠色 cutting 兩組 LineSegments，置於同一可隱藏群組。G0 純 Z 的輸出及估時採 F250，XY 採 F3000；後處理器跟蹤共用 modal F，確保恢復 G1 下刀／切削進給。
- 圖片匯入以 importWidth/importHeight 分別套用整圖尺寸；預設等比，也可獨立修改寬高。尺寸調整沿用已擷取的輪廓，無需重新描圖。
- 精度拉霸範圍0.1–20、步距0.1 mm；專案讀取時對齊舊值。新增框選幾何、圖片非等比尺寸、G0/G1 modal進給、估時與紅綠路徑資料分離測試。

## 2.7 版調整

- arcs.js 對刀徑補償後的定深 XY 刀路擬合圓弧，檢查單一旋向、徑向偏差 ≤0.01 mm、尖角與半圓限制；一般曲線同時檢查弦偏差 ≤0.01 mm。足夠採樣且徑向誤差 ≤0.00015 mm 的真圓重建不受原多邊形弦長限制。Z／feed／op／G0 切換皆中斷。非等比縮放的圓以實際橢圓輪廓處理。
- plan.moves 可含 arc={center,clockwise,sweep}，估時用實際弧長。預覽、向量水線與高度取樣皆透過 linearMoves 以 ≤0.005 mm 弦誤差取樣同一圓弧；G-code I/J 依四位小數起點計算，避免圓心半徑不一致。
- 圓孔辨識在偏移前進行，需封閉近真圓、直徑與刀徑差 ≤0.2001 mm，且無包圍其他保留輪廓。僅 inner/pocket/vcarve，保護 outer 成品。
- pocket 各圈直接由同一 work 邊界計算，消除多次 offset 的微邊累積；各圈的包含關係作前置依賴，依最近輪廓與線段投影入口排序，維持 Conventional。區域路由繼續採可見連線及稀疏邊界圖 Dijkstra；不是全圖形全域最短保證。
- path-tolerance.js 用分段 RDP 與空間索引邊界交集驗證刀路簡化，保護尖角、孔洞與安全轉換。V 非定深路徑沿用原採樣及深度檢查，不任意拉直。
- material.js 將等深掃掠重建為連通中心線，分批 ClipperOffset，避免每小線段反覆建立端點圓及布林聯集；非等深曲面仍用分段膠囊。
- 每個工具段結尾的安全回原點包含在 plan.moves 與估時中；輸出檔頭 G21/G90，結尾獨立 Z／XY 快移，不附加 G17/G94/G91.1 或 M 指令。
- 新增圓弧獨立解碼、橋位分層、鑽孔例外、精度輸出差異、Conventional／島嶼保護與逐刀回原點測試。效能數據見 README，重現入口 scripts/benchmark-paths.mjs。

## 2.8 版快速預覽

- preview-model.js 僅讀取 operations 的 final-depth strokes/config，無需 plan.moves；以受限顯示誤差簡化輪廓，保留 Z 跳變與尖角。每道輪廓仍在，分層進退刀不重算。
- materialFromCuts 共用向量水線輸出。快速加工帶用 Square join/cap 或變寬四邊形，V／ball 的側向截面仍按角度／球半徑計算，因此保留 stepover scallops。端點方形近似不代表實際圓形刀具掃掠。
- previewRegion 由原始加工區域建立遮罩，保護內孔及外加工成品；鑽孔例外保留實際刀徑，不裁回原始容差孔徑。遮罩同時作用於布林截面和高度查詢。快速帶空間索引採 sqrt(2) 半徑包圍方形端點。
- 快速模型附帶淡咖啡色 passLines，僅顯示定深 pocket/V 清除道次，通孔無底面時不顯示。它們置於模型群組內，與紅綠 G-code 路徑獨立。
- Worker 預設 fast，actual 保留既有實際刀具包絡模擬；可傳回既有 plan 只重建模型。模式存於偏好，不寫入加工專案或 G-code。
- 新增無 moves 的預覽測試、V／球刀步距稜脊高度、平刀平底道次線、方端／圓端差異、島嶼／成品／橋高／鑽孔保護及不修改刀路測試；嵌入 Worker 與操作流程涵蓋兩模式重用。

## 2.9 版即時預覽、分檔與圓弧控制

- app.js 的加工參數 dirty({autoPreview:true}) 保留 result view，立即失效 plan/export，180 ms debounce 後以最新 state 呼叫 Worker。worker termination + job ID 防止過期結果覆蓋；自動重建使用 preserveCamera，文字 G-code 僅於 export 呼叫。首次點 Preview 可啟動運算；若使用者已切回設計，自動結果不搶回3D。
- 排序 V0 / engrave1 / pocket2 / inner3 / outer4；splitOperations 決定每工序或工具段結尾的回原點 moves。toolPrograms 僅合併連續同 toolKey，split 時每 op 一檔，保留逐檔安全入口與 footer。旗標以 schema5 的相容選項持久化，不提升專案版本。
- useArcs 預設 false：直接 bounded simplifyMoves，無 G2/G3。true：fit/simplify/merge，旋向與 Z/feed/op 分界保留。圓弧合併用 WeakMap 保留原始驗證樣本，避免多次合併累加誤差。完整圓改由三等分點擬合；真圓選原有頂點作入口，避免長弦投影點破壞大圓擬合。
- I/J 按兩位小數起點計算，在鄰近 0.01 mm 圓心格點中選擇最大偏差最小、兩端半徑差 ≤0.0005 mm 的解。非真圓合併同時考慮徑向誤差與弦高，外加 0.0071 mm 端點取整預留，總誤差 <0.1 mm。採樣足夠且徑向誤差近零的真圓重建不受原始取樣長弦限制；大幅偏離的32邊形不可因此誤轉為圓。
- 新測試涵蓋家具尺度整圓單一指令、G1 精度與檔案縮減、兩位小數、部分圓弧取整後半徑校驗、原始樣本誤差、同刀合併／逐工序安全回程、gx旗標及連續輸入／失敗恢復／預覽與匯出同步。
