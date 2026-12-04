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

本機直接從資料夾載入，不需安裝：

```bash
claude --plugin-dir ./mods/paper-notebook
```

檢查 marketplace 與 mod：

```bash
claude plugin validate .
claude plugin validate ./mods/paper-notebook
claude plugin validate ./mods/chalkboard
```

新增 mod 時，在 `mods/` 建立資料夾，並把它加進 `.claude-plugin/marketplace.json` 的 `plugins`。
