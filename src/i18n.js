export const messages={
 helpBody:['1. 在左上角設定板材長、寬、厚度。\n2. 加入多張圖片／SVG、文字，或圓形、方形、多邊形。點選物件後拖曳移動；拖曳方塊縮放、圓點旋轉。Shift 可保持比例或以 15° 旋轉。\n3. 依序選擇工序、刀具、加工參數。刀具庫預設包含 3 mm 與 6 mm 平銑刀、6 mm 90° V 刀，也可自行新增。\n4. 產生路徑與 3D 預覽，確認後匯出 G-code。修改設計後須重新產生。\n專案儲存為 .gx，包含物件、參數與刀具庫；主題與語言會在瀏覽器中記住。\n切削預設 F1200、每層深度 3 mm。安全高度固定 2 mm、下刀固定 F250，不輸出轉速指令。\n3D 為取樣材質移除模擬；尚未實機驗證，首次加工前請檢查固定方式並空跑。',
 '1. Set stock length, width and thickness in the upper left.\n2. Add images / SVG, text, circles, rectangles or polygons. Drag objects to move, squares to resize and the circle to rotate. Shift preserves aspect ratio or snaps rotation to 15°.\n3. Choose an operation, tool and parameters. The library includes 3 mm and 6 mm flat end mills and a 6 mm 90° V-bit. You can add your own tools.\n4. Generate toolpaths and the 3D preview, review, then export G-code. Regenerate after changing the design.\nSave .gx projects with objects, parameters and tools. Theme and language are remembered in the browser.\nDefaults: cut feed F1200, pass depth 3 mm. Clearance is fixed at 2 mm, plunge at F250; no spindle speed commands are emitted.\nThe 3D result is a sampled stock-removal simulation. Machine cutting has not been validated; check workholding and dry-run first.',
 '1. 左上で材料の長さ・幅・厚さを設定します。\n2. 複数の画像 / SVG、文字、円・四角形・多角形を追加します。ドラッグで移動、四角でサイズ変更、丸で回転します。Shift で比率固定、または 15° 刻みの回転になります。\n3. 工程、工具、パラメーターの順に設定します。3 mm と 6 mm のフラットエンドミル、6 mm 90° V ビットが登録済みで、工具も追加できます。\n4. 工具経路と 3D を生成し、確認後に G-code を書き出します。変更後は再生成してください。\n.gx にオブジェクト・設定・工具を保存します。テーマと言語はブラウザーに記憶されます。\n初期値：切削送り F1200、1 層の深さ 3 mm。安全高さは 2 mm、下降送りは F250 に固定し、回転数指令は出力しません。\n3D はサンプリングによる材料除去の近似です。実機未検証のため、固定方法を確認して空運転してください。'],
 title:['GORDIX Studio2 · CNC 工作室','GORDIX Studio2 · CNC Studio','GORDIX Studio2 · CNC スタジオ'],
 tagline:['單一畫布，從設計到加工。','One canvas, from design to machining.','ひとつのキャンバスで、設計から加工まで。'],
 newProject:['新專案','New project','新規プロジェクト'],toolLibrary:['刀具庫','Tool library','工具ライブラリ'],openProject:['開啟專案','Open project','開く'],saveProject:['儲存專案','Save project','保存'],export:['匯出 G-code','Export G-code','G-code 書き出し'],
 theme:['主題','Theme','テーマ'],light:['明亮','Light','ライト'],dark:['深色','Dark','ダーク'],language:['語言','Language','言語'],
 stock:['加工板材','Stock material','加工材料'],design:['加入設計','Add designs','デザインを追加'],machining:['設定加工參數','Machining setup','加工設定'],generateStep:['產生路徑跟預覽','Toolpaths & preview','工具経路とプレビュー'],
 stockX:['長 X','Length X','長さ X'],stockY:['寬 Y','Width Y','幅 Y'],stockZ:['厚 Z','Thickness Z','厚さ Z'],
 upload:['上傳圖片 / SVG','Upload images / SVG','画像 / SVG を追加'],multiUpload:['支援多檔、拖放匯入','Multiple files or drag and drop','複数ファイル・ドラッグ＆ドロップ対応'],threshold:['圖片黑白閾值','Image threshold','画像のしきい値'],
 importHint:['圖片轉為黑色區域輪廓；SVG 保留向量。','Images trace dark regions; SVG stays vector.','画像は暗い領域を輪郭化、SVG はベクターを保持。'],
 text:['文字','Text','文字'],textPlaceholder:['輸入你的設計','Enter your text','文字を入力'],font:['字型','Font','フォント'],sans:['黑體 / Sans','Sans serif','ゴシック体'],serif:['明體 / Serif','Serif','明朝体'],mono:['等寬字','Monospace','等幅'],addText:['加入文字','Add text','文字を追加'],
 rect:['方形','Rectangle','四角形'],circle:['圓形','Circle','円'],polygon:['多邊形','Polygon','多角形'],sides:['多邊形邊數','Polygon sides','多角形の辺の数'],objects:['物件與工序','Objects & operations','オブジェクトと工程'],
 duplicate:['複製','Duplicate','複製'],delete:['刪除','Delete','削除'],skip:['略過','Skip','スキップ'],enabled:['加工','Include','加工'],toggleEnabled:['切換是否加工','Include or skip machining','加工対象を切り替え'],noObjects:['加入設計以開始加工。','Add a design to get started.','デザインを追加して開始します。'],
 objectSettings:['位置與尺寸','Position & size','位置とサイズ'],name:['名稱','Name','名前'],centerX:['中心 X','Center X','中心 X'],centerY:['中心 Y','Center Y','中心 Y'],width:['寬度','Width','幅'],height:['高度','Height','高さ'],rotation:['旋轉角度 °','Rotation °','回転角度 °'],
 demo:['載入寬區 V 雕刻範例','Load wide V-carve example','幅広 V 彫刻のサンプル'],help:['使用說明','User guide','使い方'],
 designView:['設計預覽','Design preview','デザインプレビュー'],resultView:['3D 加工結果','3D machined result','3D 加工結果'],view:['檢視','View','表示'],undo:['復原','Undo','元に戻す'],redo:['重做','Redo','やり直す'],fit:['適合視窗','Fit view','全体表示'],
 canvas:['板材設計預覽','Stock design preview','材料のデザインプレビュー'],canvasHint:['拖曳移動 · 方塊縮放 · 圓點旋轉 · Shift 等比例 / 15°','Drag to move · squares resize · circle rotates · Shift: aspect / 15°','ドラッグで移動・四角で拡縮・丸で回転・Shift：比率固定 / 15°'],
 paths:['顯示刀路','Show toolpaths','工具経路を表示'],orbitHint:['拖曳旋轉 · 滾輪縮放 · 右鍵平移','Drag to orbit · scroll to zoom · right drag to pan','ドラッグで回転・ホイールで拡縮・右ドラッグで移動'],origin:['原點：左下角 · Z0：板材表面 · mm','Origin: lower-left · Z0: stock top · mm','原点：左下・Z0：材料上面・mm'],
 cutDistance:['切削距離','Cutting distance','切削距離'],rapidDistance:['空跑距離','Travel distance','早送り距離'],estimatedTime:['預估加工時間','Estimated time','推定加工時間'],mesh:['3D 模擬網格','Simulation grid','シミュレーション格子'],
 operation:['工序','Operation','工程'],tool:['刀具','Tool','工具'],parameters:['參數','Parameters','パラメーター'],outer:['外框切割','Outside profile','外側輪郭切削'],inner:['內框切割','Inside profile','内側輪郭切削'],pocket:['槽加工','Pocket','ポケット加工'],vcarve:['V 雕刻（含寬區清除）','V-carve with area clearing','V 彫刻（広域除去付き）'],engrave:['沿線雕刻','Trace engraving','線彫り'],
 manageTools:['管理刀具','Manage tools','工具を管理'],flat:['平銑刀','Flat end mill','フラットエンドミル'],v:['V 刀','V-bit','V ビット'],flat3:['3 mm 平銑刀','3 mm flat end mill','3 mm フラットエンドミル'],flat6:['6 mm 平銑刀','6 mm flat end mill','6 mm フラットエンドミル'],v690:['6 mm 90° V 刀','6 mm 90° V-bit','6 mm 90° V ビット'],
 toolSummary:['直徑 {d} mm{angle}','Diameter {d} mm{angle}','直径 {d} mm{angle}'],angleSummary:[' · 夾角 {a}°',' · angle {a}°','・角度 {a}°'],diameter:['刀具直徑 mm','Tool diameter mm','工具径 mm'],angle:['V 刀夾角 °','V-bit angle °','V ビット角度 °'],
 depth:['最大深度 mm','Maximum depth mm','最大深さ mm'],stepdown:['每層深度 mm','Pass depth mm','1 層の深さ mm'],feed:['切削進給 mm/min','Cut feed mm/min','切削送り mm/min'],tolerance:['路徑精度 mm','Path tolerance mm','経路精度 mm'],strategy:['清除策略','Clearing strategy','除去方法'],raster:['自動方向往復掃描','Automatic raster direction','自動方向の往復走査'],offset:['等距 Offset 輪廓','Concentric offsets','等間隔オフセット'],stepover:['道次 Offset / Stepover %','Pass offset / Stepover %','パス間隔 / ステップオーバー %'],
 vHint:['有效切削寬 {width} mm，深度上限 {depth} mm。寬區自動多道清除。','Effective width {width} mm; depth limit {depth} mm. Wide regions use multiple passes.','有効切削幅 {width} mm、深さ上限 {depth} mm。広い領域は複数パスで除去。'],
 vStepHint:['每道 offset {step} mm。降低百分比可改善 V 刀清底刀紋。','Pass spacing {step} mm. Lower percentages reduce V-bit floor scallops.','パス間隔 {step} mm。割合を下げると V ビットの底面の削り跡が小さくなります。'],stepHint:['相鄰刀路間距占刀徑的百分比。數值越小，道次越密。','Spacing as a percentage of cutter diameter. Smaller values add passes.','工具径に対するパス間隔の割合。小さいほどパスが密になります。'],
 generate:['產生路徑與 3D 預覽','Generate toolpaths & 3D','工具経路と 3D を生成'],regenerate:['重新產生路徑與 3D 預覽','Regenerate toolpaths & 3D','工具経路と 3D を再生成'],generating:['正在計算加工路徑…','Calculating toolpaths…','工具経路を計算中…'],generateHint:['修改設計後請重新產生，檢查結果後匯出 G-code。','Regenerate after changes, review the result, then export G-code.','変更後は再生成し、結果を確認して G-code を書き出します。'],
 createNew:['建立新專案','Create a new project','新規プロジェクトを作成'],newHint:['目前畫布將被清空。請先儲存需要保留的專案。','The current canvas will be cleared. Save your project first if needed.','現在のキャンバスを消去します。必要な場合は先に保存してください。'],cancel:['取消','Cancel','キャンセル'],confirmNew:['建立新專案','Create project','新規作成'],close:['關閉','Close','閉じる'],
 toolLibraryHint:['刀具庫會保存在此瀏覽器，並隨 .gx 專案一起儲存。','Tools are saved in this browser and included in .gx projects.','工具はこのブラウザーに保存され、.gx プロジェクトにも含まれます。'],toolType:['刀具類型','Tool type','工具の種類'],addTool:['新增刀具','Add tool','工具を追加'],saveTool:['儲存刀具','Save tool','工具を保存'],edit:['編輯','Edit','編集'],toolNamePlaceholder:['例如：4 mm 平銑刀','e.g. 4 mm flat end mill','例：4 mm フラットエンドミル'],
 ready:['準備就緒','Ready','準備完了'],changed:['設計已變更，請重新產生路徑。','Design changed. Regenerate toolpaths.','デザインが変更されました。工具経路を再生成してください。'],restored:['已還原上次的專案。','Previous project restored.','前回のプロジェクトを復元しました。'],demoLoaded:['範例已載入：保留島嶼槽加工、寬區 V 雕刻與外框。','Example loaded: island pocket, wide V-carve and profile.','サンプルを読み込みました：島付きポケット、幅広 V 彫刻、外側輪郭。'],
 demoPocket:['槽加工 · 保留中央島','Pocket · retained island','ポケット・中央の島を保持'],demoV:['寬區 V 雕刻 · 90 mm','Wide V-carve · 90 mm','幅広 V 彫刻・90 mm'],demoOuter:['外框切割','Outside profile','外側輪郭切削'],textName:['文字 · {text}','Text · {text}','文字・{text}'],copyName:['{name} 副本','{name} copy','{name} のコピー'],unnamed:['未命名物件','Untitled object','名前なし'],
 importing:['正在匯入 {name}…','Importing {name}…','{name} を読み込み中…'],imported:['已匯入 {count} 個物件{errors}','Imported {count} objects{errors}','{count} 個のオブジェクトを追加しました{errors}'],textBusy:['文字輪廓轉換中…','Tracing text…','文字を輪郭に変換中…'],planning:['規劃刀路與模擬材質移除中…','Planning toolpaths and simulating stock removal…','工具経路と材料除去を計算中…'],
 complete:['路徑完成：{ops} 工序 / {points} 路徑點。','Ready: {ops} operations / {points} path points.','完了：{ops} 工程 / {points} 経路点。'],timeHint:['時間為理想進給估算，未包含加減速與換刀。','Time excludes acceleration, deceleration and tool changes.','時間は加減速と工具交換を含まない概算です。'],exported:['已匯出 G-code；單位 mm，左下原點，板材表面 Z0。','G-code exported: mm, lower-left origin, Z0 at stock top.','G-code を書き出しました：mm、左下原点、材料上面 Z0。'],opened:['專案已開啟。','Project opened.','プロジェクトを開きました。'],created:['新專案已建立。','New project created.','新規プロジェクトを作成しました。'],toolSaved:['刀具已儲存。','Tool saved.','工具を保存しました。'],toolDeleted:['刀具已刪除。','Tool deleted.','工具を削除しました。'],
 invalidTool:['請輸入有效刀具名稱、直徑（0.1–100 mm）及 V 刀角度（10–170°）。','Enter a tool name, diameter (0.1–100 mm) and V angle (10–170°).','工具名、直径（0.1–100 mm）、V 角度（10–170°）を入力してください。'],toolInUse:['此刀具正在使用，請先為物件選擇其他刀具。','This tool is in use. Assign another tool to its objects first.','使用中の工具です。先に各オブジェクトの工具を変更してください。'],lastTool:['至少保留一把平銑刀與一把 V 刀。','Keep at least one flat end mill and one V-bit.','フラットエンドミルと V ビットを各 1 本以上残してください。'],
 toolLimit:['刀具庫最多 100 把刀具。','The library supports up to 100 tools.','工具は最大 100 本までです。'],invalidSides:['多邊形邊數需為 3–32 的整數。','Polygon sides must be an integer from 3 to 32.','多角形の辺の数は 3〜32 の整数にしてください。'],invalidDimensions:['請輸入有效尺寸（0–2000 mm）。','Enter valid dimensions (0–2000 mm).','有効な寸法（0〜2000 mm）を入力してください。'],invalidProject:['專案格式無效。','Invalid project file.','プロジェクト形式が無効です。'],invalidStock:['板材長、寬、厚度需介於 0 與 2000 mm。','Stock dimensions must be between 0 and 2000 mm.','材料の長さ・幅・厚さは 0〜2000 mm の範囲にしてください。'],projectLarge:['專案超過 20 MiB。','Project exceeds 20 MiB.','プロジェクトが 20 MiB を超えています。'],
 storageError:['自動儲存空間不足，請使用「儲存專案」下載。','Storage is full. Download with Save project.','保存容量が不足しています。「保存」でダウンロードしてください。'],previewError:['3D 預覽無法啟動：{error}','Cannot start 3D preview: {error}','3D プレビューを開始できません：{error}'],workerError:['路徑引擎無法啟動：{error}。請使用支援背景運算的新版瀏覽器。','Path engine failed: {error}. Use an up-to-date browser with Web Worker support.','経路エンジンを開始できません：{error}。Web Worker 対応の新しいブラウザーを使用してください。']
};
let language='zh';
export function setLanguage(value){language=['zh','en','ja'].includes(value)?value:'zh';}
export function t(key,args={}){const row=messages[key];const value=row?.[{zh:0,en:1,ja:2}[language]]??key;return value.replace(/\{(\w+)\}/g,(_,k)=>args[k]??'');}
export function translateDOM(root=document){root.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n);});root.querySelectorAll('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));root.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));document.documentElement.lang={zh:'zh-Hant',en:'en',ja:'ja'}[language];document.title=t('title');}
const errors={
 '請先加入要加工的物件。':['Add an object to machine first.','加工するオブジェクトを追加してください。'],
 '圖形座標無效。':['Invalid geometry coordinates.','図形の座標が無効です。'],
 '未知加工方式。':['Unknown operation.','不明な加工方法です。'],'未知槽加工策略。':['Unknown clearing strategy.','不明な除去方法です。'],
 '槽加工掃描線過多，請增加刀徑或步距。':['Too many scanlines. Increase cutter diameter or spacing.','走査線が多すぎます。工具径または間隔を増やしてください。'],
 '等距刀路過多，請增加步距。':['Too many offset passes. Increase spacing.','オフセットパスが多すぎます。間隔を増やしてください。'],
 '路徑超過 50 萬點，請降低匯入精度或增加步距。':['More than 500,000 path points. Reduce precision or increase spacing.','経路が 50 万点を超えました。精度を下げるか間隔を増やしてください。'],
 '分層次數過多，請增加每層深度。':['Too many depth passes. Increase pass depth.','深さ方向のパスが多すぎます。1 層の深さを増やしてください。'],
 '檔案沒有可用輪廓。':['No usable contours in the file.','ファイルに使用できる輪郭がありません。'],
 'SVG 格式無效。':['Invalid SVG file.','SVG 形式が無効です。'],'無法讀取 SVG 座標。':['Cannot read SVG coordinates.','SVG 座標を読み取れません。'],
 'SVG 含有文字或參照物件，請先在原繪圖軟體轉為路徑。':['Convert SVG text and references to paths before importing.','SVG の文字と参照をパスに変換してから読み込んでください。'],
 'SVG 裁切遮罩需先展開為路徑。':['Expand SVG clipping masks to paths first.','SVG のクリッピングマスクを先にパスへ展開してください。'],
 '圖片輪廓無法閉合。':['Image contours could not be closed.','画像の輪郭を閉じられません。'],
 '圖片輪廓過於複雜，請降低解析度或移除雜點。':['Image contours are too complex. Reduce resolution or remove noise.','画像の輪郭が複雑すぎます。解像度を下げるかノイズを除去してください。'],
 '圖片超過 25 MiB。':['Image exceeds 25 MiB.','画像が 25 MiB を超えています。'],
 '請上傳 PNG、JPG、BMP、WebP 或 SVG。':['Upload PNG, JPG, BMP, WebP or SVG.','PNG、JPG、BMP、WebP、SVG を追加してください。'],
 '請先輸入文字。':['Enter some text first.','文字を入力してください。'],
 '每個文字物件最多 120 字。':['Each text object supports up to 120 characters.','文字オブジェクトは 120 文字までです。'],
 '文字過長，請分成多個物件。':['Text is too long. Split it into multiple objects.','文字が長すぎます。複数のオブジェクトに分けてください。'],
 '3D 模擬計算量過大，請減少道次或降低精度。':['Simulation is too large. Reduce passes or precision.','シミュレーション量が多すぎます。パス数または精度を下げてください。'],
 '3D 函式庫未載入。':['3D library is not loaded.','3D ライブラリが読み込まれていません。']
};
export function localizeError(message){
 if(messages[message])return t(message);if(message===messages.invalidStock[0])return t('invalidStock');if(language==='zh')return message;
 if(errors[message])return errors[message][language==='en'?0:1];
 let m=message.match(/^加工參數 (\w+) 必須介於 ([\d.]+) 與 ([\d.]+)。$/);if(m)return language==='en'?`${t(m[1])} must be between ${m[2]} and ${m[3]}.`:`${t(m[1])} は ${m[2]}〜${m[3]} にしてください。`;
 const patterns=[
  [/^(.*?) 沒有可加工的路徑。請檢查封閉輪廓與刀徑。$/,n=>`${n}: no machinable paths. Check closed contours and cutter diameter.`,n=>`${n}：加工可能な経路がありません。閉じた輪郭と工具径を確認してください。`],
  [/^(.*?) 的刀具掃掠範圍超出板材，請調整位置或板材尺寸。$/,n=>`${n}: cutter sweep extends outside the stock. Adjust placement or stock dimensions.`,n=>`${n}：工具の切削範囲が材料外です。位置または材料寸法を調整してください。`],
  [/^(.*?)：開放路徑未用於區域加工，請改用沿線雕刻。$/,n=>`${n}: open paths were skipped; use trace engraving.`,n=>`${n}：開いた経路は除外されました。線彫りを使用してください。`],
  [/^(.*?)：V 刀深度已限制在刀徑與角度可達範圍。$/,n=>`${n}: V-bit depth was capped by its diameter and angle.`,n=>`${n}：V ビットの深さを工具径と角度の範囲に制限しました。`]
 ];for(const [re,en,ja] of patterns){m=message.match(re);if(m)return (language==='en'?en:ja)(m[1]);}return message;
}
