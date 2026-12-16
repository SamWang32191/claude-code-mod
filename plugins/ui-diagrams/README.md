# ui-diagrams

[`ui-ops-manual`](../ui-ops-manual) 要畫流程圖、架構圖等圖表時，檢查 draw.io 是否就緒，缺少時先徵求同意再安裝，然後交給上游的 [drawio-skill](https://github.com/Agents365-ai/drawio-skill) 產圖。它自己不畫圖。

```bash
claude plugin install ui-diagrams --marketplace SamWang32191/claude-code-mod
```

## 出處

改寫自 [f00215a5/codex-skills](https://github.com/f00215a5/codex-skills) 的 `plugins/ui-diagrams`，commit `95106ab`，原作者 Derick。原版是給 Codex 用的，要用 Codex 請直接安裝原版。

原版沒有附授權條款，根目錄的 MIT 授權不涵蓋這個資料夾。

與原版的差異：

- **尋找 drawio-skill**：先看 `~/.claude/skills/drawio-skill`，其他 agent 裝過的副本也算就緒。
- **安裝位置**：clone 到 `~/src/drawio-skill`，再連結到 `~/.claude/skills/drawio-skill`。

看原版之後改了什麼（在原版的 clone 裡執行）：

```bash
git diff 95106ab..origin/main -- plugins/ui-diagrams
```

搬進需要的部分後，更新上面的 commit 與 `plugin.json` 的 `version`。
