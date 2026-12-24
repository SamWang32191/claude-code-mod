import { type Engine, expect, test } from 'claude-code/testing'

import { backdropOf, engineOn, look, mountBackdrop } from './engine.js'
import type { Size } from './geometry.js'
import { movingParts, styleOf } from './motion.js'

const SCENE = 'tree-shadow-wall'

const SCREENS: Size[] = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
]

/** 場景的原始碼；不合規定的話 mount 會拒絕或找不到 Svg。 */
const drawOn = async ($: Engine, surface: 'desktop' | 'mobile') => (await backdropOf($, SCENE, surface))?.source as string | undefined

/** `#rrggbb` 的相對亮度（WCAG 2）。 */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

test('手機畫得出葉影：好幾根大枝，每一根都有葉子', async $ => {
  const source = (await drawOn($, 'mobile'))!
  const boughs = leavesOf(source)

  expect(boughs.length).toBeGreaterThan(5)
  for (const [i, leaves] of boughs.entries()) expect(leaves.length, `第 ${i} 根大枝`).toBeGreaterThan(10)
})

// 桌面上 shader 準備好之前、開了「減少動態」、shader 播不動時，看到的是這一張。
test('桌面墊在 shader 底下的是一面跟配色同色的素牆', async ($, on) => {
  const { sets } = engineOn(on)
  await look($, '樹影')
  const { colors } = sets.at(-1)!

  const fill = (await drawOn($, 'desktop'))!.match(/fill="(#[0-9a-f]{6})"/)![1]!
  expect(JSON.stringify(colors)).toContain(fill)
  expect(luminance(fill)).toBeGreaterThan(0.8)
})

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

test('場景有動畫：每根大枝都一直在晃，方向有來有回', async $ => {
  const source = (await drawOn($, 'mobile'))!
  const css = styleOf(source)
  const swaying = movingParts(source).filter(({ animation }) => {
    const frames = css.match(new RegExp(`@keyframes ${animation}\\s*\\{((?:[^{}]*\\{[^}]*\\})*)`))?.[1] ?? ''
    const angles = [...frames.matchAll(/rotate\((-?[\d.]+)deg\)/g)].map(m => Number(m[1]))

    return (
      Math.min(...angles) < 0 && Math.max(...angles) > 0 && new RegExp(`animation:\\s*${animation}\\b[^;}]*\\binfinite\\b`).test(css)
    )
  })

  expect(swaying.length).toBe(leavesOf(source).length)
})

// 手機開啟「減少動態」時拿掉動畫、照標記直接畫，所以標記本身要是完整的靜止畫面。
test('會動的元件拿掉動畫後都有靜止狀態：停在畫面裡，而且看得見', async $ => {
  const source = (await drawOn($, 'mobile'))!
  const moving = movingParts(source)
  expect(moving.length).toBeGreaterThan(0)

  for (const { animation, attributes, around } of moving) {
    const seen = [...around, attributes].reduce((product, layer) => product * Number(layer.opacity ?? 1), 1)
    expect(seen, animation).toBeGreaterThan(0.05)
  }

  // 每根大枝不管在哪種螢幕上，都有好幾片葉子在畫面裡。
  for (const size of SCREENS) {
    const { left, bottom } = shownOf(source, size)
    for (const [i, leaves] of leavesOf(source).entries()) {
      const shown = leaves.filter(([x, y]) => x > left && x < 1600 && y > 0 && y < bottom)
      expect(shown.length, `第 ${i} 根大枝在 ${size.width}x${size.height}`).toBeGreaterThanOrEqual(4)
    }
  }

  // <style> 裡除了動畫什麼都不設，所以拿掉動畫後只剩標記說了算。
  const rules = styleOf(source).replace(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
  expect(rules).toContain('animation')
  for (const [, declarations] of rules.matchAll(/\{([^}]*)\}/g)) {
    expect(declarations).toMatch(/^\s*animation:[^;]*;?\s*$/)
  }
})

/** 每根大枝的每片葉子靜止時在畫布的哪裡（葉柄和葉尖的中間）；畫布是 1600x1000。 */
function leavesOf(source: string): (readonly [number, number])[][] {
  return [...source.matchAll(/<g transform="translate\((-?[\d.]+) (-?[\d.]+)\)">([^]*?)<\/g><\/g><\/g>/g)].map(([, x, y, body]) =>
    [...body!.matchAll(/M(-?[\d.]+) (-?[\d.]+)C-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+ (-?[\d.]+) (-?[\d.]+)/g)].map(m => {
      const [x0, y0, x1, y1] = m.slice(1).map(Number) as [number, number, number, number]
      return [Number(x) + (x0 + x1) / 2, Number(y) + (y0 + y1) / 2] as const
    }),
  )
}

/** 這個大小的螢幕看得到畫布的哪一塊：貼齊右上角、蓋滿，左邊和下面裁掉。 */
function shownOf(source: string, { width, height }: Size) {
  expect(source).toContain('viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMin slice"')
  const scale = Math.max(width / 1600, height / 1000)
  return { left: 1600 - width / scale, bottom: height / scale }
}
