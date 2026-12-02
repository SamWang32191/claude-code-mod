# claude-code-mod

自製的 Claude Code mod 合集。每個 mod 放在 `mods/<名稱>/`，由 `.claude-plugin/marketplace.json` 統一列出，可以只安裝需要的那幾個。

## Mods

| 名稱 | 說明 |
| --- | --- |
| [`paper-notebook`](mods/paper-notebook) | 紙本筆記風主題：米黃紙張配色、點陣筆記本底紋、便利貼樣式的使用者訊息、明體（serif）內文與標題。亮色與暗色模式各有一套。主題只在 Claude 桌面 app 顯示。 |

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

> 這是 private repo：安裝的人需要有這個 repo 的讀取權限，且本機已設定好 github.com 的 git 憑證（SSH key，或 `gh auth login` 後再 `gh auth setup-git`）。安裝過程不會詢問帳密。

## 開發

本機直接從資料夾載入，不需安裝：

```bash
claude --plugin-dir ./mods/paper-notebook
```

檢查 marketplace 與 mod：

```bash
claude plugin validate .
claude plugin validate ./mods/paper-notebook
```

新增 mod 時，在 `mods/` 建立資料夾，並把它加進 `.claude-plugin/marketplace.json` 的 `plugins`。
