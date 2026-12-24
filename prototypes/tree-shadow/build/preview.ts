// 原型，用完就丟。把一個版本放進假的對話畫面，寫成 HTML 給 headless Chrome 截圖。
import { framed, pure } from './svg.ts'
const chat = `<div class=side><b>Claude Code</b><p>claude-code-mod</p><p>樹影原型</p><p>雨窗的水珠</p></div><main><div class=u><i></i>幫我看一下為什麼水珠轉向之後，擦痕會慢半拍才跟上？</div><div class=a><h3>原因</h3><p>擦痕是照上一格的位置畫的，水珠先轉了方向，擦痕要到下一格才讀得到新的角度，所以看起來慢半拍。</p><p>我把兩邊改成讀同一份資料，順便確認回霧的速度沒有變。這裡是一段比較長的內文，用來看葉影落在文字後面的時候，還讀不讀得清楚。</p><div class=t>Bash　bun run test</div><p>測試都通過了。<a>rain.ts:412</a> 是改動的地方。<span class=m>淡色的小字：3 個檔案，12 秒</span></p></div><div class=u style="transform:rotate(.5deg)"><i></i>好，那接著看手機。</div><div class=a><p>手機不播 shader，看到的是 SVG，所以這個問題在手機上不會出現。</p></div><div class=box>輸入訊息……</div></main>`
export const page = (scene: string, width = 1512) => `<!doctype html><meta charset=utf8><style>html,body{margin:0;height:100%;overflow:hidden}.bg{position:fixed;inset:0}.bg>svg{display:block}
body{font:16px/26px "PingFang TC",sans-serif;color:#2b2a24}.side{position:fixed;left:0;top:0;width:${width < 700 ? 0 : 280}px;overflow:hidden;padding:${width < 700 ? 0 : 20}px;box-sizing:border-box;font-size:14px}main{position:absolute;left:${width < 700 ? 0 : 320}px;right:0;top:40px}main>div{width:min(720px,88vw);margin:0 auto 22px;box-sizing:border-box}
.u{background:#fffdf8;padding:22px 20px 16px;position:relative;box-shadow:-4px 5px 12px #5a523a38;transform:rotate(-.6deg);width:fit-content!important;max-width:560px;margin-right:max(6vw,calc((100% - 720px)/2))!important}.u i{position:absolute;left:14px;top:-9px;width:58px;height:19px;background:#bcd09ccc;transform:rotate(-4deg)}
h3{margin:0;font-size:19px}a{color:#46651a}.m{color:#57534a;font-size:14px}.t{background:#f8f4eb;border:1px solid #e0d8c6;border-radius:4px;padding:2px 10px;font:14px/24px Menlo;color:#47443b}p{margin:8px 0}.box{background:#fcf9f2;border:1px solid #ddd4c1;border-radius:14px;padding:16px;color:#57534a}</style><div class=bg>${scene}</div>${chat}`
if (import.meta.main) {
  const out = process.argv[2]!
  for (const [name, make] of Object.entries({ pure, framed })) {
    const svg = make()
    console.log(name, svg.length)
    await Bun.write(`${out}/${name}.html`, page(svg))
    await Bun.write(`${out}/${name}-bg.html`, `<!doctype html><style>html,body{margin:0;height:100%}</style>${svg}`)
    await Bun.write(`${out}/${name}-m.html`, page(make(0.35), 400))
  }
}
