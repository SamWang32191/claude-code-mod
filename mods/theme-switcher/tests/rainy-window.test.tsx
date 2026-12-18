import { type Engine, expect, test } from 'claude-code/testing'

import { backdropOf, engineOn, mountBackdrop, start } from './engine.js'
import { outlinesOf, overlaps, type Part, partsOf, type Size } from './geometry.js'

const SCENE = 'rainy-window-night'

const PHONE: Size = { width: 390, height: 844 }
const DESKTOP: Size = { width: 1440, height: 900 }

const label = ({ width, height }: Size) => `${width}x${height}`

/** 場景的原始碼；不合規定的話 mount 會拒絕或找不到 Svg。 */
const drawOn = async ($: Engine, surface: 'desktop' | 'mobile') => (await backdropOf($, SCENE, surface))?.source as string | undefined

/** 場景裡每個套了 CSS 動畫的元件，連同它的動畫名稱。 */
function movingParts(source: string): (Part & { animation: string })[] {
  const css = styleOf(source)
  const animations = new Map([...css.matchAll(/\.([\w-]+)\s*\{[^}]*animation:\s*([\w-]+)/g)].map(m => [m[1]!, m[2]!]))

  return partsOf(source).flatMap(part =>
    (part.attributes.class ?? '').split(' ').flatMap(name => {
      const animation = animations.get(name)
      return animation === undefined ? [] : [{ ...part, animation }]
    }),
  )
}

function styleOf(source: string): string {
  return [...source.matchAll(/<style>([^]*?)<\/style>/g)].map(m => m[1]).join('\n')
}

test('手機畫得出雨窗', async $ => {
  expect(partsOf((await drawOn($, 'mobile'))!).length).toBeGreaterThan(100)
})

// 桌面上 shader 準備好之前會先看到這一張：放完整的雨窗，切進對話時就會看到兩張畫面交接。
test('桌面墊在 shader 底下的只有一片深色：沒有燈、沒有水珠、不會動', async $ => {
  const source = (await drawOn($, 'desktop'))!
  const shapes = [...source.matchAll(/<(?!\/|svg\b)([\w-]+)([^>]*)>/g)].map(m => ({ tag: m[1], attributes: m[2]! }))

  expect(shapes.map(({ tag }) => tag)).toEqual(['rect'])
  expect(shapes[0]!.attributes).toContain('width="100%" height="100%"')
  // 跟玻璃中間一樣暗，shader 接手時不會閃一下亮的。
  const [r, g, b] = [1, 3, 5].map(i => parseInt(shapes[0]!.attributes.match(/fill="(#[0-9a-f]{6})"/)![1]!.slice(i, i + 2), 16))
  expect(Math.max(r!, g!, b!)).toBeLessThan(64)
})

test('不管什麼時候畫、session 開始了沒，都是同一張場景', async ($, on) => {
  const { clock } = engineOn(on, new Date(2026, 0, 1, 3))

  const first = await drawOn($, 'mobile')
  expect(first).toBeDefined()

  // 凌晨、正午、傍晚，不同季節、不同年。
  for (const when of [new Date(2026, 3, 9, 12), new Date(2026, 7, 21, 18, 30), new Date(2031, 11, 31, 23, 59)]) {
    await clock.set(when.getTime())
    await start($)

    expect(await drawOn($, 'mobile'), when.toISOString()).toBe(first)
  }
})

test('場景有動畫：有元件會一直往下滑', async $ => {
  const source = (await drawOn($, 'mobile'))!
  const css = styleOf(source)
  const sliding = movingParts(source).filter(({ animation }) => {
    const frames = css.match(new RegExp(`@keyframes ${animation}\\s*\\{((?:[^{}]*\\{[^}]*\\})*)`))?.[1] ?? ''
    const heights = [...frames.matchAll(/translateY\((-?[\d.]+)px\)/g)].map(m => Number(m[1]))

    // 一路往下，中途不往回爬；滑完再從頭來。
    return (
      heights.length > 1 &&
      heights.at(-1)! > heights[0]! &&
      heights.every((y, i) => i === 0 || y >= heights[i - 1]!) &&
      new RegExp(`animation:\\s*${animation}\\b[^;}]*\\binfinite\\b`).test(css)
    )
  })

  expect(sliding.length).toBeGreaterThan(0)
})

// 水珠的折射和擦痕是 shader 畫的；app 不播 shader 時顯示它包著的那張 Svg。
test('桌面和手機拿到的都是一層 shader，包著各自的底圖', async $ => {
  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await mountBackdrop($, SCENE, surface)
    const shader = await ui.find({ type: 'Shader' })
    const still = await ui.find({ type: 'Svg' })
    await ui.unmount()

    expect(shader, surface).toBeDefined()
    expect(still?.props.source, surface).toBe(await drawOn($, surface))
  }
})

// 同一個找法在沒有 shader 的主題上找不到東西，上面找到的才算數。
test('黑板沒有 shader，只有一張 Svg', async $ => {
  const ui = await mountBackdrop($, 'chalkboard-classroom', 'desktop')
  const shader = await ui.find({ type: 'Shader' })
  const still = await ui.find({ type: 'Svg' })
  await ui.unmount()

  expect(still).toBeDefined()
  expect(shader).toBeUndefined()
})

// 手機開啟「減少動態」時拿掉動畫、照標記直接畫，所以標記本身要是完整的靜止畫面。
test('會動的元件拿掉動畫後都有靜止狀態：停在畫面裡，而且看得見', async $ => {
  const source = (await drawOn($, 'mobile'))!
  const moving = movingParts(source)
  expect(moving.length).toBeGreaterThan(0)

  for (const { animation, attributes, around } of moving) {
    // 透明度寫在元件自己身上，外層也沒有把它藏起來。
    expect(Number(attributes.opacity), animation).toBeGreaterThan(0)
    for (const layer of around) {
      expect(Number(layer.opacity ?? 1), animation).toBeGreaterThan(0)
    }
  }

  // 每一層的 x、y、transform 都算進去後，水珠和擦痕整個都在視窗裡。
  for (const size of [PHONE, DESKTOP]) {
    const outlines = outlinesOf(source, size)

    for (const { animation, attributes } of moving) {
      const drawn = outlines.filter(({ layers }) => layers.some(layer => layer.class === attributes.class))
      expect(drawn.length, animation).toBeGreaterThan(0)

      for (const { bounds } of drawn) {
        const where = `${animation} 在 ${label(size)}`
        expect(Math.min(bounds.left, bounds.top), where).toBeGreaterThanOrEqual(0)
        expect(bounds.right, where).toBeLessThanOrEqual(size.width)
        expect(bounds.bottom, where).toBeLessThanOrEqual(size.height)
      }
    }
  }

  // <style> 裡除了動畫什麼都不設，所以拿掉動畫後只剩標記說了算。
  const rules = styleOf(source).replace(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
  for (const [, declarations] of rules.matchAll(/\{([^}]*)\}/g)) {
    expect(declarations).toMatch(/^\s*animation:[^;]*;?\s*$/)
  }
})

// 水珠的位置跟著視窗縮放、大小不變，所以窄窗最擠。場景保證的範圍是「不比 360×667 小，或不比 667×360 小」：
// 位置是百分比，視窗變寬、變高時兩顆之間只會更遠，所以這兩個角落不重疊，整個範圍就都不重疊。
// 這裡除了兩個角落和幾個常見的大小，再從範圍裡固定種子抽一批，守著這個推論。
// 範圍外不保證：360×640、320×568 這些更矮的手機上，(91%, 70%) 那條長擦痕會碰到 (89%, 19%) 的水珠。
// 細霧和斷在擦痕裡的小水珠是裝飾，不算。
test('不比 360×667 或 667×360 小的視窗裡，靜止時大顆的水珠和擦痕互不重疊', async $ => {
  const source = (await drawOn($, 'mobile'))!
  let state = 20261218
  const random = () => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state / 2 ** 31
  }
  const sizes: Size[] = [
    PHONE,
    DESKTOP,
    { width: 360, height: 667 },
    { width: 667, height: 360 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
    { width: 1024, height: 700 },
    { width: 3440, height: 1440 },
    // 貼著範圍邊緣的：只有一邊比角落大。
    ...[0, 1, 2, 3, 4, 5].flatMap(() => [
      { width: 360, height: Math.round(667 + random() * 1500) },
      { width: Math.round(360 + random() * 1500), height: 667 },
      { width: 667, height: Math.round(360 + random() * 300) },
      { width: Math.round(667 + random() * 3000), height: 360 },
    ]),
    // 範圍裡面的：直的和橫的各半。
    ...Array.from({ length: 24 }, (_, i) =>
      i % 2 === 0
        ? { width: Math.round(360 + random() * 1000), height: Math.round(667 + random() * 1000) }
        : { width: Math.round(667 + random() * 3000), height: Math.round(360 + random() * 1200) },
    ),
  ]

  for (const size of sizes) {
    const outlines = outlinesOf(source, size)
    const isTrail = ({ layers }: (typeof outlines)[number]) => layers.at(-1)!.fill === 'url(#trail)'
    expect(outlines.filter(isTrail).length, label(size)).toBeGreaterThan(0)
    expect(outlines.filter(o => !isTrail(o)).length, label(size)).toBeGreaterThan(1)

    // 一顆滑過的水珠和它自己的擦痕本來就連在一起，不比。
    const collisions = outlines.flatMap((a, i) =>
      outlines
        .slice(i + 1)
        .filter(b => a.place !== b.place && overlaps(a, b))
        .map(b => `(${a.place.x}, ${a.place.y}) 和 (${b.place.x}, ${b.place.y})`),
    )
    expect(collisions, label(size)).toEqual([])
  }
})

test('紙片和 Claude 的回覆都擺正，不傾斜', async ($, on) => {
  const { sets } = engineOn(on)
  await start($)

  for (const part of ['UserMessage', 'AssistantMessage'] as const) {
    const rules = [sets[0]?.style?.[part]].flat()

    expect(rules.length, part).toBeGreaterThan(0)
    for (const rule of rules) {
      expect(rule, part).toBeDefined()
      expect(rule?.rotate ?? 0, part).toBe(0)
    }
  }
})
