import { type Engine, expect, mock, test } from 'claude-code/testing'

import { outlinesOf, overlaps, type Part, partsOf, type Size } from './geometry.js'

const SCENE = 'rainy-window-night'

const BACKDROP = {
  plugin: 'rainy-window',
  component: 'Backdrop',
  props: { scene: SCENE, plugin: 'rainy-window', glass: { blur: 0, opacity: 0 } },
} as const

const PHONE: Size = { width: 390, height: 844 }
const DESKTOP: Size = { width: 1440, height: 900 }

const label = ({ width, height }: Size) => `${width}x${height}`

/** 引擎收下的場景；不合規定的話 mount 會拒絕或找不到 Svg。 */
async function sceneOn($: Engine, surface: 'desktop' | 'mobile') {
  const ui = await $.ui.mount({ ...BACKDROP, surface })
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return svg?.props
}

/** 場景的原始碼。 */
async function drawOn($: Engine, surface: 'desktop' | 'mobile') {
  return (await sceneOn($, surface))?.source as string | undefined
}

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

test('桌面和手機都畫得出雨窗，而且是同一張', async $ => {
  const desktop = await drawOn($, 'desktop')

  expect(desktop).toBeDefined()
  expect(await drawOn($, 'mobile')).toBe(desktop)
})

test('不管什麼時候畫、session 開始了沒，都是同一張場景', async ($, on) => {
  const clock = mock.clock(on, { now: new Date(2026, 0, 1, 3).getTime() })
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme-1' } }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  const first = await drawOn($, 'desktop')
  expect(first).toBeDefined()

  // 凌晨、正午、傍晚，不同季節、不同年。
  for (const when of [new Date(2026, 3, 9, 12), new Date(2026, 7, 21, 18, 30), new Date(2031, 11, 31, 23, 59)]) {
    await clock.set(when.getTime())
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

    expect(await drawOn($, 'desktop'), when.toISOString()).toBe(first)
  }
})

test('場景有動畫：有元件會一直往下滑', async $ => {
  const source = (await drawOn($, 'desktop'))!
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

// 沒有這個標示，desktop 會把場景當成一張圖，裡面的 CSS 動畫不保證會播。
test('桌面把場景放進能播動畫的框', async $ => {
  expect((await sceneOn($, 'desktop'))?.isInteractive).toBe(true)
})

// 開啟「減少動態」時，desktop 拿掉動畫、照標記直接畫，所以標記本身要是完整的靜止畫面。
test('會動的元件拿掉動畫後都有靜止狀態：停在畫面裡，而且看得見', async $ => {
  const source = (await drawOn($, 'desktop'))!
  const moving = movingParts(source)
  expect(moving.length).toBeGreaterThan(0)

  for (const { animation, attributes, around } of moving) {
    // 透明度寫在元件自己身上，外層也沒有把它藏起來。
    expect(Number(attributes.opacity), animation).toBeGreaterThan(0)
    for (const layer of around) {
      expect(Number(layer.opacity ?? 1), animation).toBeGreaterThan(0)
    }
  }

  // 每一層的 x、y、transform 都算進去後，水珠和水痕整個都在視窗裡。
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

// 水珠的位置跟著視窗縮放、大小不變，所以窄窗最擠；中間和更寬的大小也各看幾個。
// 細霧和斷在水痕裡的小水珠是裝飾，不算。
test('靜止時大顆的水珠和水痕互不重疊', async $ => {
  const source = (await drawOn($, 'desktop'))!
  const sizes: Size[] = [
    PHONE,
    DESKTOP,
    { width: 360, height: 667 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
    { width: 1024, height: 700 },
    { width: 3440, height: 1440 },
  ]

  for (const size of sizes) {
    const outlines = outlinesOf(source, size)
    const isTrail = ({ layers }: (typeof outlines)[number]) => layers.at(-1)!.fill === 'url(#trail)'
    expect(outlines.filter(isTrail).length, label(size)).toBeGreaterThan(0)
    expect(outlines.filter(o => !isTrail(o)).length, label(size)).toBeGreaterThan(1)

    // 一顆滑過的水珠和它自己的水痕本來就連在一起，不比。
    const collisions = outlines.flatMap((a, i) =>
      outlines
        .slice(i + 1)
        .filter(b => a.place !== b.place && overlaps(a, b))
        .map(b => `(${a.place.x}, ${a.place.y}) 和 (${b.place.x}, ${b.place.y})`),
    )
    expect(collisions, label(size)).toEqual([])
  }
})

// desktop 靜止顯示場景時會把標記重寫一遍，超過 131,072 字元就整張不畫；
// 短標籤多的場景重寫後可能變成約兩倍長，所以原始碼留在 55,000 以內。
test('場景的原始碼不超過 55,000 字元', async $ => {
  expect((await drawOn($, 'desktop'))!.length).toBeLessThanOrEqual(55_000)
})

test('別的 scene 交給底下的人畫', async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop', props: { ...BACKDROP.props, scene: 'lagoon' } })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})
