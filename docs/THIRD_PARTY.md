# 來源與授權

- **Gordix-studio** — Copyright (c) 2026 GORDIX || cubiio. 原儲存庫標示 MIT，保留原始聲明於 `Gordix-studio-LICENSE.txt`。`src/vcarve.js` 與 `src/svg-path.js` 分別抽離自 `vc.html` 及 `CNC.html`；`src/tabs.js` 的橋位規劃與插點亦抽離自 `CNC.html`。
- **cubiio3_test** — Copyright (c) 2026 pfsin555. MIT，保留完整聲明於 `cubiio3_test-LICENSE.txt`。`src/importers.js` 的 SVG 清理邏輯由原畫布調整，物件的中心座標／旋轉模型沿用其設計。
- **Three.js 0.128.0 / OrbitControls** — MIT，Copyright 2010–2021 Three.js Authors；見 `three-LICENSE.txt`。固定版本下載自 cdnjs / jsDelivr，隨專案附帶，沒有執行時 CDN 請求。
- **clipper-lib 6.4.2**（JS port reports 6.4.2.2）— Boost Software License 1.0；Angus Johnson 2010–2017、Timo。見 `clipper-LICENSE.txt`。內含 JSBN 子集，原檔頭保留 Tom Wu 2005 聲明，完整授權見 `jsbn-LICENSE.txt`。

`vendor/clipper.js` 為瀏覽器使用；相同內容的 `vendor/clipper.cjs` 僅供 Node 測試載入。

- 原 Gordix-studio 的 table_conf.html 與 params.html 收錄於 src/table-config/ 和 src/params-guide/，保留量測、校正、cfg 與參數指南功能。原本的樣式引擎與未使用的 3D 載入已移除，改用本機精簡樣式及語言下拉選單。
