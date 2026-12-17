import { type Engine, expect, test } from 'claude-code/testing'

import { ATTEMPTS, engineOn, isStored, look, start } from './engine.js'

// 黑板每天都不一樣（日期、星期、值日生），所以不挑幾個日子看，而是把閏年的 366 天全畫一遍：
// 黑板上的字只跟月、日、星期有關，這 366 天已經是它會遇到的每一個月日，
// 所以下面的性質對「每一天」都成立，不只是對測到的那幾天。

const SCENE = 'chalkboard-classroom'

const BACKDROP = {
  plugin: 'theme-switcher',
  component: 'Backdrop',
  props: { scene: SCENE, plugin: 'theme-switcher', glass: { blur: 0, opacity: 0 } },
} as const

/** 1 到 31 的國字，逐一寫出來當答案，不拿 mod 自己的換算來對。 */
const CHINESE = [
  '', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '二十一', '二十二', '二十三', '二十四', '二十五', '二十六', '二十七', '二十八', '二十九', '三十', '三十一',
]

/** 2024-01-01 是星期一；從這天往後數，不靠 Date#getDay。 */
const WEEKDAYS = '一二三四五六日'

const FULL_WIDTH = '０１２３４５６７８９'

const fullWidth = (n: number) => [...String(n)].map(d => FULL_WIDTH[Number(d)]).join('')

type Line = { x: number; y: number; spacing: number; text: string }

/** 黑板上直寫的每一行字，和它的位置。 */
function linesOf(source: string): Line[] {
  return [...source.matchAll(/<text x="(-?\d+)" y="(\d+)" writing-mode="tb" letter-spacing="(\d+)"[^>]*>([^<]*)<\/text>/g)].map(
    ([, x, y, spacing, text]) => ({ x: Number(x), y: Number(y), spacing: Number(spacing), text: text! }),
  )
}

/** 一行直寫的字往下佔到哪裡：每個字一個字高（26）加字距。 */
const bottomOf = (line: Line) => line.y + [...line.text].length * (26 + line.spacing)

/** 桌面版側邊欄底下那面牆的顏色：從視窗左緣、寬 320 點、整個高度的那塊。 */
const wallOf = (source: string) => source.match(/<rect x="0" y="0" width="320" height="100%" fill="(#[0-9a-f]{6})"\/>/)?.[1]

/** WCAG 2 的相對亮度：越小越暗。 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

async function drawOn($: Engine, surface: 'desktop' | 'mobile') {
  const ui = await $.ui.mount({ ...BACKDROP, surface })
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return svg?.props.source as string | undefined
}

test('一年 366 天的每一天，黑板都畫得出來，日期、星期、值日生都對，字不會疊在一起', async ($, on) => {
  const { clock } = engineOn(on, new Date(2024, 0, 1, 12))
  await look($, '黑板')

  for (let offset = 0; offset < 366; offset += 1) {
    const date = new Date(2024, 0, 1 + offset, 12)
    const [month, day] = [date.getMonth() + 1, date.getDate()]
    const label = `${date.getFullYear()}-${month}-${day}`

    await clock.set(date.getTime())
    await start($)

    // 引擎檢查過、收下了這張 SVG（不合規定的話 mount 會拒絕或找不到 Svg）。
    const source = await drawOn($, 'desktop')
    expect(source, label).toBeDefined()

    const lines = linesOf(source!)
    const at = (x: number, y: number) => lines.find(line => line.x === x && line.y === y)
    const dateLine = at(-64, 70)
    const weekdayLine = at(-108, 70)
    const dutyLine = at(-64, 330)
    const seatLine = at(-108, 330)
    const partnerLine = lines.find(line => line.x === -108 && line.y > 330)

    expect(dateLine?.text, label).toBe(`${CHINESE[month]}月${CHINESE[day]}日`)
    expect(weekdayLine?.text, label).toBe(`星期${WEEKDAYS[offset % 7]}`)
    expect(dutyLine?.text, label).toBe('值日生')

    // 值日生：座號跟日期一樣的同學，和差 20 號的那位；座號都在 1 到 40 號之間。
    const partner = day > 20 ? day - 20 : day + 20
    expect(partner >= 1 && partner <= 40 && Math.abs(partner - day) === 20, label).toBe(true)
    expect(seatLine?.text, label).toBe(`${fullWidth(day)}號`)
    expect(partnerLine?.text, label).toBe(`${fullWidth(partner)}號`)

    // 直寫的字不會疊到下面那一行：最長的日期（十二月二十三日，7 個字）也在「值日生」之上。
    expect(bottomOf(dateLine!), label).toBeLessThanOrEqual(dutyLine!.y)
    expect(bottomOf(weekdayLine!), label).toBeLessThanOrEqual(seatLine!.y)
    expect(bottomOf(seatLine!), label).toBeLessThanOrEqual(partnerLine!.y)
  }
})

test('桌面版的黑板從側邊欄右邊開始、左邊是牆；手機版整面都是黑板', async ($, on) => {
  engineOn(on)
  await look($, '黑板')

  const desktop = await drawOn($, 'desktop')
  const mobile = await drawOn($, 'mobile')

  // 牆用位置認，不綁色碼：牆的顏色是設計決定，改色不該讓這條測試變紅。
  const wall = wallOf(desktop!)
  expect(wall).toBeDefined()
  expect(desktop).toContain('<rect x="320" y="0" width="100%" height="100%" fill="url(#board)"/>')
  expect(mobile).not.toContain(`fill="${wall}"`)
  expect(mobile).toContain('<rect x="0" y="0" width="100%" height="100%" fill="url(#board)"/>')
})

test('側邊欄底下的牆比黑板上任何一處都暗', async $ => {
  const source = (await drawOn($, 'desktop'))!
  const wall = wallOf(source)
  const boardStops = [...(source.match(/<radialGradient id="board"[^>]*>([\s\S]*?)<\/radialGradient>/)?.[1] ?? '').matchAll(/stop-color="(#[0-9a-f]{6})"/g)].map(
    ([, color]) => color!,
  )

  expect(wall).toBeDefined()
  expect(boardStops.length).toBeGreaterThan(0)
  for (const color of boardStops) {
    expect({ wall, color, isDarker: luminance(wall!) < luminance(color) }).toEqual({ wall, color, isDarker: true })
  }
})

test('還沒拿到時間前，黑板照畫，只是沒有日期和值日生', async $ => {
  const source = await drawOn($, 'desktop')

  expect(source).toBeDefined()
  expect(source).not.toContain('<text')
})

/** 黑板上寫的日期，例如「十二月四日」；沒寫就是 undefined。 */
const dateOf = (source: string | undefined) => linesOf(source!).find(({ text }) => text.endsWith('日'))?.text

test('日期是換上黑板那一刻的：對話中途才換過去也是，之後沒再換就不動', async ($, on) => {
  const { clock } = engineOn(on)
  await start($)

  await clock.set(new Date(2026, 11, 5, 0, 1).getTime())
  await look($, '黑板')
  expect(dateOf(await drawOn($, 'desktop'))).toBe('十二月五日')

  await clock.set(new Date(2026, 11, 6, 12).getTime())
  expect(dateOf(await drawOn($, 'desktop'))).toBe('十二月五日')

  await look($, '雨窗')
  await clock.set(new Date(2026, 11, 7, 12).getTime())
  await look($, '黑板')
  expect(dateOf(await drawOn($, 'desktop'))).toBe('十二月七日')
})

test('重新套用黑板時，已經掛在畫面上的黑板跟著換日期', async ($, on) => {
  const { clock } = engineOn(on)
  await look($, '黑板')
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })

  await clock.set(new Date(2026, 11, 5, 12).getTime())
  await look($, '黑板')

  expect(dateOf((await ui.find({ type: 'Svg' }))?.props.source as string)).toBe('十二月五日')
  await ui.unmount()
})

// 主題一送出去，app 隨時會來要場景，不會等 mod 收到結果。
test('主題還在送的時候就畫，黑板已經是這一次的日期', async ($, on) => {
  const drawnWhileSetting: (string | undefined)[] = []
  const { clock, world } = engineOn(on)
  world.whileSetting = async () => {
    drawnWhileSetting.push(dateOf(await drawOn($, 'desktop')))
  }

  await look($, '黑板')
  await clock.set(new Date(2026, 11, 5, 12).getTime())
  await look($, '黑板')

  expect(drawnWhileSetting).toEqual(['十二月四日', '十二月五日'])
})

test('重新套用黑板卻沒設上時，畫面上還是原本那塊黑板，日期不變', async ($, on) => {
  const engine = engineOn(on)
  await look($, '黑板')
  await engine.clock.set(new Date(2026, 11, 5, 12).getTime())

  for (const attempt of ATTEMPTS.filter(attempt => !isStored(attempt))) {
    engine.plan(attempt)
    await look($, '黑板')

    expect(dateOf(await drawOn($, 'desktop')), attempt.join('→')).toBe('十二月四日')
  }
})

// 重新載入後 mod 自己的變數都不在了，只剩 $.state，所以直接從那裡給。
test('mod 重新載入後、還沒重新套用前，黑板上的日期還在', async ($, on) => {
  on('state.get', () => ({ value: { value: new Date(2026, 11, 4, 12).getTime(), version: 1 } }))

  expect(dateOf(await drawOn($, 'desktop'))).toBe('十二月四日')
})

test('套用的時間記不下來時，主題照樣套用，session.start 照樣往下走，黑板只是沒有日期', async ($, on) => {
  const engine = engineOn(on)
  engine.store.set('choice', 'chalkboard')
  on('state.set', () => ({ deny: '寫不了' }))
  await start($)

  expect(engine.sets.map(({ backdrop }) => backdrop)).toEqual([expect.objectContaining({ scene: SCENE })])
  expect(engine.status).toEqual([undefined])
  expect(engine.continued()).toBe(1)
  const source = await drawOn($, 'desktop')
  expect(source).toBeDefined()
  expect(dateOf(source)).toBeUndefined()
})
