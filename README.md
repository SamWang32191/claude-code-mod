# claude-code-mod

自製的 Claude Code mod，以及改寫給 Claude Code 用的 skill 合集。mod 放在 `mods/<名稱>/`，skill plugin 放在 `plugins/<名稱>/`，由 `.claude-plugin/marketplace.json` 統一列出，可以只安裝需要的那幾個。

## Mods

| 名稱 | 說明 |
| --- | --- |
| [`theme-switcher`](mods/theme-switcher) | 一個 mod 收錄四個[主題](#主題)：雨窗、紙本筆記、黑板、樹影，在對話中隨時換。輸入 `/look` 打開面板，按一下就換；也可以直接打 `/look 雨窗` 或 `/look rainy-window`，Claude 回覆途中也能用。選擇會記住：這個對話立刻換，之後新開的對話也沿用，其他已經開著的對話不變；還沒選過時是雨窗。想回到 app 原本的外觀，在面板選「不套主題」，或打 `/look 不套主題`、`/look none`，這個選擇也會記住。主題只在 Claude 桌面和手機 app 顯示。 |

### 主題

| 名稱 | 說明 |
| --- | --- |
| 雨窗（`rainy-window`） | 整個視窗是一面雨夜的玻璃窗，窗外模糊的城市燈光集中在下緣和右側，中間壓暗留給文字；玻璃起了霧、掛著水珠，其中幾顆沿著玻璃慢慢滑落。在桌面 app，水珠會折射後面的燈光，滑過的地方擦出一道清楚的痕跡，過一陣子再起霧，下緣的車燈也會緩緩移動；手機上是比較簡單的滑落動畫，開啟「減少動態」時是靜止的；桌面 app 開啟「減少動態」時只有一片深色。使用者訊息是檯燈照亮的暖米色紙片，Claude 的回覆墊著深藍灰底，強調色是街燈的琥珀橘，內文用黑體。只有暗色一套，不管 app 亮暗都是雨夜。 |
| 紙本筆記（`paper-notebook`） | 米黃紙張配色、點陣筆記本底紋、便利貼樣式的使用者訊息、明體（serif）內文與標題。只有亮色一套，不管 app 亮暗都是白天的筆記本。 |
| 黑板（`chalkboard`） | 小時候教室裡的墨綠黑板，有木框、粉筆槽（粉筆和板擦），板面留著板擦擦過的痕跡和粉筆灰，右上角直寫日期和值日生座號，用的是套用主題當下的日期。桌面版的黑板從側邊欄右邊開始，側邊欄底下是深色牆面。使用者訊息用粉筆框起來，強調色是彩色粉筆。只有暗色一套，不管 app 亮暗都是黑板。 |
| 樹影（`tree-shadow`） | 曬到太陽的米白牆，樹葉的影子從右上落下來，隨著微風慢慢晃，偶爾來一陣風。右側最深，文字後面會變淡。桌面 app 的葉影有遠近三層，越遠越模糊；手機上是同一棵樹，整體淡一點，開啟「減少動態」時是靜止的；桌面 app 開啟「減少動態」時只有一面素牆。使用者訊息是用淡綠紙膠帶貼在牆上的白卡片，微微傾斜；Claude 的回覆直接寫在牆上，沒有底色；手機上沒有白卡片。強調色是葉綠，內文用黑體。只有亮色一套，不管 app 亮暗都是白天。 |

#### 雨窗不見了

桌面 app 的 GPU process 當掉時，app 會停用當時畫面上的背景，整片雨窗消失，只剩配色。重開 app 或重選雨窗都不會恢復，要先換到黑板，等黑板出現，再換回來：

```
/look chalkboard
```

```
/look rainy-window
```

## Skill plugins

改寫自 Derick 給 Codex 用的 skill。要用 Codex 請直接安裝[原版](https://github.com/f00215a5/codex-skills)。

| 名稱 | 說明 |
| --- | --- |
| [`ui-ops-manual`](plugins/ui-ops-manual) | 產製系統 UI 操作說明書（DOCX）：真實截圖、紅框標註、隱碼、逐頁渲染檢查，最後由獨立的 subagent 審核。會一起裝上 `word-render`。 |
| [`word-render`](plugins/word-render) | 把 DOCX 渲染成 PDF 與逐頁 PNG：優先用 Microsoft Word，不能用時改走 LibreOffice。 |
| [`ui-diagrams`](plugins/ui-diagrams) | `ui-ops-manual` 的選配：說明書要畫流程圖等圖表時，檢查 draw.io 是否就緒並交給上游的 drawio-skill。 |

每個資料夾的 README 寫了需要的軟體、依據的原版 commit，以及跟原版的差異。

## 安裝

在 terminal 的 Claude Code 輸入：

```
/plugin install theme-switcher --marketplace SamWang32191/claude-code-mod
```

或在 shell 執行：

```bash
claude plugin install theme-switcher --marketplace SamWang32191/claude-code-mod
```

第一次會問 `Add marketplace?`，按 `y`，再選安裝範圍（user scope 會套用到之後的每個 session）。

在桌面 app（`/plugin` 無法使用）：點輸入框旁的 **+** → **Plugins** → **Add marketplace**，填 `SamWang32191/claude-code-mod`，再 **Add plugin**。

### 從 `paper-notebook`、`chalkboard`、`rainy-window` 改裝

`paper-notebook`、`chalkboard`、`rainy-window` 以前是三個獨立的 mod，現在都收進 `theme-switcher`，外觀不變。裝過的話，先移除舊的，再安裝 `theme-switcher`：一個對話只能有一個主題，兩邊同時啟用會互相蓋掉。

在 shell 執行（只移除裝過的；當初不是裝在 user scope 的，加上 `--scope project` 或 `--scope local`）：

```bash
claude plugin uninstall paper-notebook
claude plugin uninstall chalkboard
claude plugin uninstall rainy-window
claude plugin marketplace update claude-code-mod
claude plugin install theme-switcher --marketplace SamWang32191/claude-code-mod
```

在桌面 app：點輸入框旁的 **+** → **Plugins** → **Manage plugins**，移除 `paper-notebook`、`chalkboard`、`rainy-window` 這三個舊的 mod，再照上面的方式安裝 `theme-switcher`。

改裝後開新的對話，第一次會是雨窗，用 `/look` 換回原本的主題。

## 開發

需要 [Bun](https://bun.sh) 和 Claude Code；skill plugin 的測試還需要 Python 3。本機直接從資料夾載入，不需安裝：

```bash
claude --plugin-dir ./mods/theme-switcher
claude --plugin-dir ./plugins/word-render --plugin-dir ./plugins/ui-ops-manual
```

### 改配色

只有一個主題的 mod，配色寫在 `mods/<名稱>/palette.ts`；有多個主題的 mod（`theme-switcher`），每個主題一份，寫在 `mods/<名稱>/palettes/<主題>.ts`。改完執行：

```bash
bun run gen
```

它會把每份配色各算成一個 `colors.gen.ts`（不要手改）：前者在 `mods/<名稱>/hooks/`，後者在 `mods/<名稱>/hooks/themes/<主題>/`。mod 載入時直接用算好的顏色。桌面版會整套不畫的配色、打錯的顏色名稱、對比不到 4.5:1 的訊息顏色，都會在這一步被擋下來。

算顏色的 `make-colors.js` 只在 `tools/` 放一份，不會跟著 mod 出貨。Claude Code 改版時，從 plugin-authoring skill 的資料夾把新的 `make-colors.js`、`make-colors.d.ts` 複製到 `tools/`，再執行一次 `bun run gen`。

### 在 theme-switcher 加主題

1. 配色寫在 `mods/theme-switcher/palettes/<主題>.ts`，執行 `bun run gen`。
2. 名稱、背景、訊息樣式和場景寫在 `mods/theme-switcher/hooks/themes/<主題>/theme.ts`。
   場景是一張 SVG；要在桌面 app 再播一層 GPU shader 的話，照雨窗的 `play.ts` 把它包起來，交給 `scene.play`。shader 不播的時候只看得到底下那張 SVG。
   `scene.draw` 會收到 `surface`，手機和桌面可以給不同的 SVG：手機不播 shader，要給完整的畫面；桌面會先看到 SVG，等 shader 準備好才換上去，所以雨窗在桌面只墊一片深色，切進對話時才不會看到兩張畫面交接。代價是桌面開啟「減少動態」、或 shader 播不動時，就只有那片深色（見 [ADR 0001](docs/adr/0001-rainy-window-shader.md)）。
   shader 用 `shapes` 畫東西時，一批形狀實際蓋住的面積超過它宣告的 `cover`，app 就整批不畫，不報錯，`claude plugin validate` 也看不出來，通常在大視窗才會發生。照樹影在 `tests/shaders.test.ts` 加一個量面積的測試；它用 `tests/shader-cpu.ts` 在 CPU 上跑 shader，只認得樹影用到的寫法，用到別的會丟錯，要先補上。
   組起來要花時間的 SVG（像雨窗）寫在 `mods/theme-switcher/scenes/<主題>.ts`，`bun run gen` 會先組成 `hooks/themes/<主題>/scene.gen.ts`，mod 載入時直接用。
3. 在 `mods/theme-switcher/hooks/themes/index.ts` 登記。

切換的部分不用改，狀態列、切換和場景的測試會自動跑到新主題。

### 檢查

```bash
bun run test
```

一次跑完：`colors.gen.ts`、`scene.gen.ts` 有沒有過期、有改動的 mod 和 skill plugin 有沒有升版本號（跟從 `origin/main` 分岔出來的那個 commit 比）、marketplace、每個 mod 和每個 skill plugin 的 `claude plugin validate`（有 warning 也算失敗）、每個 mod 在 `tests/` 底下的測試（`claude plugin test`）、每個 skill 在 `tests/` 底下的 Python 測試。

要在每次 push 之前自動跑，啟用 repo 附的 pre-push hook（每個 clone 做一次）：

```bash
git config core.hooksPath .githooks
```

`ui-ops-manual` 的測試需要 Pillow 和 python-docx，第一次會從 PyPI 裝進 `.venv/`。`word-render` 有兩項測試會真的用 LibreOffice 渲染，本機沒有 LibreOffice 或 `pdftoppm` 時自動略過。

### 新增 mod

在 `mods/` 建立資料夾，加進 `.claude-plugin/marketplace.json` 的 `plugins` 和上面的表格。要配色就照[改配色](#改配色)寫好再 `bun run gen`；測試放在 `mods/<名稱>/tests/`。

### 新增 skill plugin

在 `plugins/` 建立資料夾，加進 `.claude-plugin/marketplace.json` 的 `plugins` 和上面的表格。測試放在 `plugins/<名稱>/skills/<skill>/tests/`，檔名用 `test_*.py` 或 `*.tests.py`，每個檔案都要能單獨執行。需要第三方套件的 skill 附一支 `scripts/bootstrap.py`，測試會用它建立的 venv 來跑。

改寫別人的 skill 時，在該資料夾的 README 寫明出處、依據的 commit、授權和差異。

## 授權

[MIT](LICENSE)，不含 `plugins/`。那裡的 skill 改寫自 Derick 的 [codex-skills](https://github.com/f00215a5/codex-skills) 與 [word-render](https://github.com/f00215a5/word-render)，原版沒有附授權條款。
