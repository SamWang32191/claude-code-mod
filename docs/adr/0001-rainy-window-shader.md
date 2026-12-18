# 雨窗的水珠用 GPU shader 畫，SVG 留作靜止畫面

雨窗原本只有一張 SVG，靠 CSS 動畫讓幾顆水珠滑落（[#11](https://github.com/SamWang32191/claude-code-mod/issues/11) 把 shader 列為不做）。實際看過之後，水珠像圖示：不會折射後面的燈光，滑過別的水珠也不會把它吃掉。這兩件事 CSS 做不到，所以桌面 app 改在 SVG 上面播一層 shader（`rain.ts`），由它畫城市、**水珠**和**擦痕**。

## Considered Options

- **維持 CSS 動畫，只改步調和水痕**：手機也看得到，改動小，但做不出折射，水珠合併也只能照固定腳本演。丟棄用的原型確認了 shader 的畫面明顯比較好，才放棄這條路。

## Consequences

- **城市有兩份**。開啟「減少動態」時 app 只顯示 shader 底下的 SVG，所以 SVG 裡要有水珠；水珠要折射的卻是沒有水珠的城市，所以 shader 得自己再畫一次。shader 檔只能 import `claude-code/shader`，兩邊沒辦法共用資料，燈的位置各寫一份，由 `tests/shaders.test.ts` 比對。
- **手機、「減少動態」和 shader 播不動的電腦看不到折射和擦痕**，看到的是 SVG：同一個構圖，手機上沿用 CSS 動畫。
- **shader 要維持「任何 GPU 都能跑」、30 fps**，由同一個測試檔守著。超過時先減水珠數量，再降霧的細節，最後才動折射。
- 水珠只折射自己正後方那一小塊景色。原型試過讓每顆水珠映出整座城市，幾十盞燈擠在十幾個像素裡，變成一堆碎亮點。
