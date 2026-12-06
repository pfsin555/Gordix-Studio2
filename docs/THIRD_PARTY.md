# 來源與授權

- **Gordix-studio** — Copyright (c) 2026 GORDIX || cubiio. 原儲存庫標示 MIT，保留原始聲明於 `Gordix-studio-LICENSE.txt`。`src/vcarve.js` 與 `src/svg-path.js` 分別抽離自 `vc.html` 及 `CNC.html`；`src/tabs.js` 的橋位規劃與插點亦抽離自 `CNC.html`。
- **cubiio3_test** — Copyright (c) 2026 pfsin555. MIT，保留完整聲明於 `cubiio3_test-LICENSE.txt`。`src/importers.js` 的 SVG 清理邏輯由原畫布調整，物件的中心座標／旋轉模型沿用其設計。
- **Three.js 0.128.0 / OrbitControls** — MIT，Copyright 2010–2021 Three.js Authors；見 `three-LICENSE.txt`。固定版本下載自 cdnjs / jsDelivr，隨專案附帶，沒有執行時 CDN 請求。
- **clipper-lib 6.4.2**（JS port reports 6.4.2.2）— Boost Software License 1.0；Angus Johnson 2010–2017、Timo。見 `clipper-LICENSE.txt`。內含 JSBN 子集，原檔頭保留 Tom Wu 2005 聲明，完整授權見 `jsbn-LICENSE.txt`。

`vendor/clipper.js` 為瀏覽器使用；相同內容的 `vendor/clipper.cjs` 僅供 Node 測試載入。

- 原 Gordix-studio 的 `table_conf.html` 與共用語系頁籤收錄於 `src/table-config/`；保留量測／校正與 cfg 功能，更新桌面與角座示意。其附帶的 Tailwind CSS 瀏覽器套件亦原樣收錄，用於設定頁的既有樣式，隨輸出內嵌，沒有 CDN 請求。Tailwind CSS 為 MIT 授權。
