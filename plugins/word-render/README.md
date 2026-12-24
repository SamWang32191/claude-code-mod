# word-render

把 DOCX 渲染成 PDF 與逐頁 PNG，讓 Claude 看得到實際版面。優先用 Microsoft Word，不能用時改走本機的 LibreOffice。

```bash
claude plugin install word-render --marketplace SamWang32191/claude-code-mod
```

呼叫 `/word-render:word-render`，或直接請 Claude 渲染某份 DOCX。

需要 Python 3.9 以上，以及下列其中一組：Microsoft Word（Windows 或 macOS），或 LibreOffice。兩者都要有 `pdftoppm`（poppler）才能轉出 PNG。

## 出處

改寫自 [f00215a5/word-render](https://github.com/f00215a5/word-render) 的 `e26a5b8`，原作者 derick.chang。這個 commit 在原版的 `agent/secure-word-render-workspace` 分支，還沒合併，比原版的 `main` 新；原版的 codex-skills 用的也是它。原版是給 Codex 用的，要用 Codex 請直接安裝原版。

原版沒有附授權條款，根目錄的 MIT 授權不涵蓋這個資料夾。

與原版的差異：

- **備援渲染**：直接呼叫 `soffice --headless` 與 `pdftoppm`，不需要 Codex 的 Documents plugin。可用 `--soffice` 或 `SOFFICE_PATH` 指定 LibreOffice。
- **`--check-only`**：多了 `LibreOfficePath` 與 `FallbackAvailable`，說明備援是否真的可用。
- **macOS 工作目錄**：改成 `~/.claude/tmp/word-render`。
- **macOS 暫存檔**：Word 要開的 DOCX 副本和匯出的 PDF 直接放在工作目錄裡，以 `codex-word-job-<uuid>` 命名，不再每次開一個 job 子目錄。Word for Mac 對每個沒開過的子目錄都會重新要求授權，已授權資料夾裡的新檔案則不會。代價是 Word 看到的檔名不是原檔名。Word 有時在 word-render 不再等待之後才寫完 PDF，這種留下來的 `codex-word-job-*` 檔滿一天後，會在之後的渲染開始時刪掉。
- **輸出資料夾**：渲染開始時，以及 Word 失敗之後，都會先清掉輸出資料夾裡的 `page-<數字>.png` 和 `render-evidence.json`，其他檔案不動；清不掉就直接失敗。頁數也只算 `page-<數字>.png`。原版不清，又把所有 `page-*.png` 都算成頁面，所以會算進上次渲染或 Word 寫到一半留下的頁面，渲染失敗時也會留下上次的證據。
- **SKILL.md**：改成 Claude Code 的路徑與權限說明。

`render_with_word.ps1` 與它的測試跟原版逐字相同，`codex-word-job-` 這類內部名稱因此保留。

看原版之後有哪些新 commit（在原版的 clone 裡執行，沒有輸出就是沒有新的）：

```bash
git fetch origin
git log --oneline --remotes=origin --not e26a5b8
```

有的話，用 `git diff e26a5b8 <新的 commit>` 看內容。

搬進需要的部分後，更新上面的 commit 與 `plugin.json` 的 `version`。
