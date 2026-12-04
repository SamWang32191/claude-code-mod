# claude-code-mod

自製的 Claude Code mod 合集。每個 mod 放在 `mods/<名稱>/`，由 `.claude-plugin/marketplace.json` 統一列出，可以只安裝需要的那幾個。

## Mods

| 名稱 | 說明 |
| --- | --- |
| [`paper-notebook`](mods/paper-notebook) | 紙本筆記風主題：米黃紙張配色、點陣筆記本底紋、便利貼樣式的使用者訊息、明體（serif）內文與標題。亮色與暗色模式各有一套。主題只在 Claude 桌面 app 顯示。 |
| [`chalkboard`](mods/chalkboard) | 黑板風主題：小時候教室裡的墨綠黑板，有木框、粉筆槽（粉筆和板擦），板面留著板擦擦過的痕跡和粉筆灰，右上角直寫當天日期和值日生座號。桌面版的黑板從側邊欄右邊開始，側邊欄底下是深色牆面。使用者訊息用粉筆框起來，強調色是彩色粉筆。只有暗色一套，不管 app 亮暗都是黑板。主題只在 Claude 桌面 app 顯示。 |

## 安裝

在 terminal 的 Claude Code 輸入：

```
/plugin install paper-notebook --marketplace SamWang32191/claude-code-mod
```

或在 shell 執行：

```bash
claude plugin install paper-notebook --marketplace SamWang32191/claude-code-mod
```

第一次會問 `Add marketplace?`，按 `y`，再選安裝範圍（user scope 會套用到之後的每個 session）。

在桌面 app（`/plugin` 無法使用）：點輸入框旁的 **+** → **Plugins** → **Add marketplace**，填 `SamWang32191/claude-code-mod`，再 **Add plugin**。

## 開發

需要 [Bun](https://bun.sh) 和 Claude Code。本機直接從資料夾載入，不需安裝：

```bash
claude --plugin-dir ./mods/paper-notebook
```

### 改配色

配色寫在 `mods/<名稱>/palette.ts`，改完執行：

```bash
bun run gen
```

它會算出 `mods/<名稱>/hooks/colors.gen.ts`（不要手改），mod 載入時直接用算好的顏色。桌面版會整套不畫的配色、打錯的顏色名稱、對比不到 4.5:1 的訊息顏色，都會在這一步被擋下來。

算顏色的 `make-colors.js` 只在 `tools/` 放一份，不會跟著 mod 出貨。Claude Code 改版時，從 plugin-authoring skill 的資料夾把新的 `make-colors.js`、`make-colors.d.ts` 複製到 `tools/`，再執行一次 `bun run gen`。

### 檢查

```bash
bun run test
```

一次跑完：`colors.gen.ts` 有沒有過期、marketplace 和每個 mod 的 `claude plugin validate`（有 warning 也算失敗）、每個 mod 在 `tests/` 底下的測試（`claude plugin test`）。

### 新增 mod

在 `mods/` 建立資料夾，加進 `.claude-plugin/marketplace.json` 的 `plugins` 和上面的表格。要配色就寫 `palette.ts` 再 `bun run gen`；測試放在 `mods/<名稱>/tests/`。
