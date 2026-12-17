# claude-code-mod

自製的 Claude Code **mod**，以及改寫給 Claude Code 用的 **skill plugin** 合集。

## Language

### 收錄的東西

**mod**：
調整 Claude 介面外觀或行為的 plugin。
_Avoid_: 主題（主題只是 mod 的一種）

**skill plugin**：
教 Claude 做一件工作的 plugin，不碰介面；目前收錄的都改寫自 **原版**。
_Avoid_: skill mod、Claude 專用副本

**原版**：
**skill plugin** 所依據的、別人寫給 Codex 用的 skill。
_Avoid_: 上游、Codex 版

### 對話的樣式部位

**內文**：
對話裡訊息的文字，同時包含使用者的訊息和 Claude 的回覆。
_Avoid_: 回覆文字、正文

**便利貼**：
paper-notebook 主題裡使用者自己的訊息，畫成略微傾斜的便利貼；裡面的文字屬於 **內文**。
_Avoid_: 使用者泡泡、user bubble

**紙片**：
rainy-window 主題裡使用者自己的訊息，畫成擺正的暖米色紙片；裡面的文字屬於 **內文**。跟 paper-notebook 的 **便利貼** 是不同的東西。
_Avoid_: 便條、便利貼、user bubble

**工具區塊**：
對話裡一次工具呼叫所佔的那一列。
_Avoid_: 工具列、tool row
