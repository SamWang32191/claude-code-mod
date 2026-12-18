# claude-code-mod

自製的 Claude Code **mod**，以及改寫給 Claude Code 用的 **skill plugin** 合集。

## Language

### 收錄的東西

**mod**：
調整 Claude 介面外觀或行為的 plugin。
_Avoid_: 主題（**主題** 是 mod 裡的內容，不是 mod）

**主題**：
`theme-switcher` 收錄的一套外觀：配色、背景和訊息樣式，用 `/look` 切換。「不套主題」是回到 app 原本的外觀，不算一個主題。
_Avoid_: 主題 mod、佈景、theme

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
紙本筆記（`paper-notebook`）**主題** 裡使用者自己的訊息，畫成略微傾斜的便利貼；裡面的文字屬於 **內文**。
_Avoid_: 使用者泡泡、user bubble

**紙片**：
雨窗（`rainy-window`）**主題** 裡使用者自己的訊息，畫成擺正的暖米色紙片；裡面的文字屬於 **內文**。跟紙本筆記的 **便利貼** 是不同的東西。
_Avoid_: 便條、便利貼、user bubble

**工具區塊**：
對話裡一次工具呼叫所佔的那一列。
_Avoid_: 工具列、tool row

### 雨窗的景物

**水珠**：
附在玻璃上的水，不管是停著還是正在滑落。
_Avoid_: 雨滴、水滴

**擦痕**：
**水珠** 滑過起霧的玻璃後留下的清楚痕跡，過一陣子會重新起霧。
_Avoid_: 水痕、軌跡

**吃掉**：
滑落的 **水珠** 碰到停著的 **水珠** 時把它併進自己：停著的那顆被吸過去、消失，滑落的那顆變大。
_Avoid_: 融合、匯合、合併

**雨絲**：
窗外正在落下的雨，不在玻璃上。
_Avoid_: 雨滴、雨線
