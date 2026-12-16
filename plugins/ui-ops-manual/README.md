# ui-ops-manual

產製系統 UI 操作說明書（DOCX）：真實截圖、紅框標註、隱碼、逐頁渲染檢查，最後由獨立的 subagent 審核。

```bash
claude plugin install ui-ops-manual --marketplace SamWang32191/claude-code-mod
```

會一起裝上 [`word-render`](../word-render)。要在說明書裡畫流程圖等圖表時，另外安裝 [`ui-diagrams`](../ui-diagrams)。

呼叫 `/ui-ops-manual:ui-guide`，或直接請 Claude 寫某個畫面的操作說明書。

需要 Python 3，以及能把截圖直接存成檔案的瀏覽器自動化工具（例如 Playwright MCP、Chrome DevTools MCP）。第一次使用會建立 `~/.claude/venvs/ui-ops-manual`，從 PyPI 安裝 Pillow 與 python-docx。

## 出處

改寫自 [f00215a5/codex-skills](https://github.com/f00215a5/codex-skills) 的 `plugins/ui-ops-manual`，commit `9e6b1de`（0.6.0），原作者 Derick。原版是給 Codex 用的，要用 Codex 請直接安裝原版。

原版沒有附授權條款，根目錄的 MIT 授權不涵蓋這個資料夾。

取證、隱碼、標註與驗收規則跟原版相同。差異集中在 `SKILL.md` 的「Claude Code 執行環境」：

- **Python**：用 `scripts/bootstrap.py` 建立專用 venv，取代 Codex 內附的 runtime。
- **DOCX 製作**：用目前 session 的 `docx` 技能；沒有時改用 venv 內的 python-docx。
- **截圖取證**：原始截圖必須由工具直接存成檔案；只把影像回傳到對話的截圖工具只用於導覽與目視核對。
- **獨立審核**：由 `ui-ops-manual:delivery-reviewer` subagent 在全新 context 進行，review 紀錄會註明審核者是 subagent。指定人工審核時維持 `independent review pending`。
- **提問與呼叫**：用 `AskUserQuestion` 提問，用 Skill 工具載入其他技能。

另外，`references/safe-word-render-policy.md` 的 Word 工作根目錄改成 `~/.claude/tmp/word-render`，也不再寫「每次渲染建立並清除一個 job 子目錄」，因為 word-render 在 macOS 上不開子目錄。

`scripts/` 除了 `bootstrap.py` 都跟原版逐字相同。

看原版之後改了什麼（在原版的 clone 裡執行）：

```bash
git diff 9e6b1de..origin/main -- plugins/ui-ops-manual
```

搬進需要的部分後，更新上面的 commit 與 `plugin.json` 的 `version`。
