import { type Engine, expect, mock, test } from 'claude-code/testing'

const SCENE = 'rainy-window-night'

const BACKDROP = {
  plugin: 'rainy-window',
  component: 'Backdrop',
  props: { scene: SCENE, plugin: 'rainy-window', glass: { blur: 0, opacity: 0 } },
} as const

/** 引擎收下的場景原始碼；不合規定的話 mount 會拒絕或找不到 Svg。 */
async function drawOn($: Engine, surface: 'desktop' | 'mobile') {
  const ui = await $.ui.mount({ ...BACKDROP, surface })
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return svg?.props.source as string | undefined
}

/** 標記裡的一個元件：自己的屬性，和包著它的每一層的屬性（由外到內）。 */
type Part = { attributes: Record<string, string>; around: Record<string, string>[] }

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

function partsOf(source: string): Part[] {
  const parts: Part[] = []
  const open: Record<string, string>[] = []

  for (const [, closing, , rest, selfClosing] of source.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (closing) {
      open.pop()
      continue
    }

    const attributes = Object.fromEntries([...rest!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1]!, m[2]!]))
    parts.push({ attributes, around: [...open] })
    if (!selfClosing) open.push(attributes)
  }

  return parts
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

    // 位置由最靠近的 <svg x y> 決定，落在視窗裡。
    const place = around.findLast(layer => layer.x !== undefined && layer.y !== undefined)
    for (const at of [place?.x, place?.y]) {
      expect(at, animation).toMatch(/^[\d.]+%$/)
      expect(parseFloat(at!), animation).toBeGreaterThanOrEqual(0)
      expect(parseFloat(at!), animation).toBeLessThanOrEqual(100)
    }
  }

  // <style> 裡除了動畫什麼都不設，所以拿掉動畫後只剩標記說了算。
  const rules = styleOf(source).replace(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
  for (const [, declarations] of rules.matchAll(/\{([^}]*)\}/g)) {
    expect(declarations).toMatch(/^\s*animation:[^;]*;?\s*$/)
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
