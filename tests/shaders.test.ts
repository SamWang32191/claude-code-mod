// mod 裡的 shader：引擎只讀不跑，所以這裡看的是 `claude plugin validate` 的判定，和它跟靜止畫面對不對得上。
import { describe, expect, test } from 'bun:test'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

import palette from '../mods/theme-switcher/palettes/tree-shadow.ts'
import { LAMPS } from '../mods/theme-switcher/scenes/rainy-window.ts'
import drawTreeShadow from '../mods/theme-switcher/scenes/tree-shadow.ts'
import { loadShader, type Point, type Size } from './shader-cpu.ts'

const ROOT = join(import.meta.dir, '..')

type Shader = { module: string; verdict: 'any' | 'fast' | 'refused'; cost: { fps: number } | null }

/** `claude plugin validate` 讀到的每一個 shader。 */
function shadersOf(mod: string): Shader[] {
  const run = Bun.spawnSync(['claude', 'plugin', 'validate', '--json', `./mods/${mod}`], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' })
  const report = JSON.parse(run.stdout.toString()) as { contents: { modules?: { shaders: Shader[] | null }[] }[] }

  return report.contents.flatMap(content => content.modules ?? []).flatMap(module => {
    // null 是 validate 沒辦法列出 shader，不是沒有 shader。
    if (module.shaders === null) throw new Error(`${mod}: validate 列不出 shader`)
    return module.shaders
  })
}

describe('shader', () => {
  // 判定成 fast 的 shader，弱的 GPU 上不會播，只剩底下墊的 SVG，雨窗在桌面就是一片深色；60 fps 比較耗電，慢慢滑落的水珠也看不出差別。
  test('每個 mod 的 shader 在任何 GPU 都能跑，而且是 30 fps', async () => {
    const mods = (await readdir(join(ROOT, 'mods'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)
    const shaders = mods.flatMap(shadersOf)

    // 雨窗有一個：一個都沒讀到，就是這個測試看不到 shader 了。
    expect(shaders.length).toBeGreaterThan(0)
    for (const { module, verdict, cost } of shaders) {
      expect({ module, verdict, fps: cost?.fps }).toEqual({ module, verdict: 'any', fps: 30 })
    }
  }, 60_000)

  // 桌面的城市是 shader 畫的，手機看到的是 SVG：兩邊的燈要在同一個地方，換裝置才是同一個景。
  // shader 只能 import 'claude-code/shader'，沒辦法共用同一份資料，所以兩邊各寫一份、在這裡比。
  test('雨窗的 shader 和靜止畫面，城市的燈在同樣的位置、同樣大小、同樣顏色和亮度', async () => {
    const source = await Bun.file(join(ROOT, 'mods/theme-switcher/hooks/themes/rainy-window/rain.ts')).text()
    const table = source.match(/const LAMPS = table\(\[([^]*?)\]\)/)?.[1] ?? ''
    // shader 的一列是 x, y, 半徑, 顏色編號 + 亮度；顏色編號照 HUES 的順序。
    const hues = ['amber', 'warm', 'white', 'green', 'teal', 'magenta']
    const inShader = [...table.matchAll(/\[([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\]/g)].map(([, x, y, r, packed]) => {
      const hue = Math.floor(Number(packed))
      return [hues[hue], Number(x), Number(y), Number(r), Number((Number(packed) - hue).toFixed(2))]
    })

    expect(inShader.length).toBeGreaterThan(0)
    expect(inShader).toEqual(LAMPS.map(lamp => [...lamp]))
  })
})

// 樹影的葉影是一批一批的形狀。任何一批實際蓋住的面積超過它宣告的 cover，app 就整批不畫，也不報錯、validate 也看不出來：
// 原型就是這樣，在 1920x1080 的視窗只剩一面空牆。
describe('樹影的葉影', () => {
  const LEAVES = join(ROOT, 'mods/theme-switcher/hooks/themes/tree-shadow/leaves.ts')

  /** 從直的小視窗到 4K 全螢幕。 */
  const WINDOWS: Size[] = [
    [900, 1080],
    [1200, 900],
    [1512, 982],
    [1920, 1080],
    [1080, 1920],
    [2560, 1440],
    [3440, 1440],
    [3840, 2160],
  ].map(([width, height]) => ({ width: width!, height: height! }))

  test('不管視窗多大、風多大，每一批葉影蓋住的面積都不超過宣告的 cover', async () => {
    const { covers } = await loadShader(LEAVES)

    for (const window of WINDOWS) {
      // 十分鐘裡每 9.7 秒看一次，錯開 45 秒的週期：風停、風起、風最強的時候都看得到。
      for (let time = 0; time < 600; time += 9.7) {
        const batches = covers({ ...window, time })
        expect(batches.length).toBeGreaterThan(0)
        for (const [batch, { declared, actual }] of batches.entries()) {
          expect(actual, `第 ${batch} 批，${window.width}x${window.height}，第 ${time.toFixed(1)} 秒`).toBeGreaterThan(0)
          // 有些 GPU 上 app 量得比較粗，只放行到宣告值的 1/1.34。
          expect(actual, `第 ${batch} 批，${window.width}x${window.height}，第 ${time.toFixed(1)} 秒`).toBeLessThanOrEqual(declared / 1.34)
        }
      }
    }
  }, 60_000)

  /** 相對亮度，和兩個亮度的對比（WCAG 2）；顏色是 0 到 1 的 r, g, b。 */
  const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  const MUTED = luminance([1, 3, 5].map(i => parseInt(palette.light.gray.anchors['text-muted'].slice(i, i + 2), 16) / 255))

  /** 這一塊裡最深的地方有多亮；每 6 點看一次。座標是視窗的點。 */
  function darkest(colorAt: (point: Point) => number[], [left, right]: readonly [number, number], height: number) {
    let least = 1
    for (let x = left; x <= right; x += 6) {
      for (let y = 3; y < height; y += 6) least = Math.min(least, luminance(colorAt([x, y])))
    }
    return least
  }

  test('文字欄不管在哪裡，欄裡最深的葉影上，淡色小字的對比都有 4.5:1；欄外的葉影看得很清楚', async () => {
    const { axes, paint } = await loadShader(LEAVES)

    // 枝葉被吹得最開的那一刻，和風停的時候。
    const reach = Array.from({ length: 200 }, (_, i) => i * 1.1).map(time => ({
      time,
      right: axes({ width: 1512, height: 982, time })[1]!.reduce((sum, { to }) => sum + to[0], 0),
    }))
    reach.sort((a, b) => a.right - b.right)
    const moments = [reach[0]!, reach[100]!, reach.at(-1)!].map(({ time }) => time)

    // 欄寬 720 點：側邊欄開著時在剩下的那一塊置中，收起來時在整個視窗置中。
    const column = (width: number, sidebar: number) => [sidebar + (width - sidebar - 720) / 2, sidebar + (width - sidebar + 720) / 2] as const
    const layouts = [
      { width: 1512, height: 982, text: column(1512, 320) },
      { width: 1512, height: 982, text: column(1512, 0) },
      { width: 1920, height: 1080, text: column(1920, 320) },
      { width: 900, height: 1080, text: column(900, 0) },
      // app 還沒告訴 shader 輸入框在哪裡。
      { width: 1512, height: 982, text: column(1512, 320), isUnknown: true },
    ]

    for (const { width, height, text, isUnknown } of layouts) {
      for (const time of moments) {
        const where = `${width}x${height}，文字欄 ${text.join(' 到 ')}，第 ${time.toFixed(1)} 秒`
        const colorAt = paint({ width, height, time, composer: isUnknown ? undefined : [text[0] / width, text[1] / width] })

        expect(contrast(darkest(colorAt, text, height), MUTED), where).toBeGreaterThanOrEqual(4.5)
        // 同一個量法在沒有字的地方要量得到深的葉影：不然整面都沒有葉影，上面那條也會過。
        if (width - text[1] > 150) {
          const wall = luminance(colorAt([3, height / 2]))
          expect(contrast(wall, darkest(colorAt, [text[1] + 120, width - 1], height)), where).toBeGreaterThan(1.8)
        }
      }
    }
  }, 60_000)

  // 手機的字佔滿整個寬度，葉影一定在字的後面。所有葉影都在同一個半透明的群組裡，疊再多片也不會比它深。
  test('手機上不管葉影疊了幾層，淡色小字的對比都有 4.5:1，葉影也還看得出來', () => {
    const svg = drawTreeShadow()
    const group = svg.match(/\n<g opacity="([\d.]+)" fill="(#[0-9a-f]{6})">\n([^]*?)\n<\/g>\n/)!
    const [, opacity, shadow, inside] = group
    // 每一根大枝都在這個群組裡，外面一根都沒有。
    expect(inside!.match(/<path/g)!.length).toBe(svg.match(/<path/g)!.length)

    const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    // 牆上最暗的顏色，和它再蓋上最深的葉影。
    const walls = [...svg.matchAll(/stop-color="(#[0-9a-f]{6})"/g)].map(m => rgb(m[1]!))
    const wall = walls.reduce((a, b) => (luminance(a) < luminance(b) ? a : b))
    const deepest = wall.map((c, i) => c * (1 - Number(opacity)) + rgb(shadow!)[i]! * Number(opacity))

    expect(contrast(luminance(deepest), MUTED)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(luminance(wall), luminance(deepest))).toBeGreaterThan(1.3)
  })

  // 桌面的葉影是 shader 畫的，手機看到的是 SVG，兩邊的樹枝各寫一份：換裝置看到的要是同一棵樹。
  // shader 裡的枝葉一直在晃，所以比的是它晃動的中心，和 SVG 拿掉動畫後靜止的位置。
  test('shader 裡每一根枝條、每一片葉子，都圍著手機那張 SVG 靜止時的位置晃', async () => {
    const { axes } = await loadShader(LEAVES)
    const still = stillAxes(drawTreeShadow())
    // 視窗剛好是畫布的大小時，視窗的點就是畫布的點，只差 y 的方向。
    const canvas = { width: 1600, height: 1000 }
    const times = Array.from({ length: 90 }, (_, i) => i * 6.7)
    const samples = times.map(time => axes({ ...canvas, time }))

    for (const [batch, kind] of (['stems', 'leaves'] as const).entries()) {
      const drawn = samples[0]![batch]!
      expect(drawn.length, kind).toBeGreaterThan(50)
      expect(still[kind].length, kind).toBe(drawn.length)

      for (const [i, rest] of still[kind].entries()) {
        const at = samples.map(sample => sample[batch]![i]!)
        const mean = (pick: (axis: { from: Point; to: Point }) => number) => at.reduce((sum, axis) => sum + pick(axis), 0) / at.length
        const x = mean(({ from, to }) => (from[0] + to[0]) / 2)
        const y = 1000 - mean(({ from, to }) => (from[1] + to[1]) / 2)
        const [wide, tall] = [mean(({ from, to }) => to[0] - from[0]), -mean(({ from, to }) => to[1] - from[1])]
        const [restWide, restTall] = [rest.to[0] - rest.from[0], rest.to[1] - rest.from[1]]
        const turned = (Math.atan2(wide * restTall - tall * restWide, wide * restWide + tall * restTall) * 180) / Math.PI

        // 相鄰的小枝隔著上百點、相鄰的葉子差三十度以上，對錯一根就會超過。
        const off = Math.hypot(x - (rest.from[0] + rest.to[0]) / 2, y - (rest.from[1] + rest.to[1]) / 2)
        expect(off, `${kind} ${i} 的位置`).toBeLessThan(18)
        expect(Math.abs(turned), `${kind} ${i} 的方向`).toBeLessThan(4)
      }
    }
  }, 60_000)
})

/**
 * 手機那張 SVG 靜止時每根枝條、每片葉子的中線，順序照標記裡出現的先後；座標是 1600x1000 的畫布，y 往下。
 *
 * 葉子是 `M 葉柄 C … 葉尖 C … 葉柄 Z`，枝條是 `M x y l dx dy` 或一條 `M x y L x y …` 的折線，
 * 都畫在用 transform="translate(x y)" 擺好的大枝裡。
 */
function stillAxes(svg: string) {
  type Axis = { from: Point; to: Point }
  const found = { stems: [] as Axis[], leaves: [] as Axis[] }
  const spines: Axis[] = []
  const twigs: Axis[] = []

  for (const [, x, y, body] of svg.matchAll(/<g transform="translate\((-?[\d.]+) (-?[\d.]+)\)">([^]*?)<\/g><\/g><\/g>/g)) {
    const [ox, oy] = [Number(x), Number(y)]
    const point = (px: string, py: string): Point => [ox + Number(px), oy + Number(py)]
    const n = '(-?[\\d.]+)'
    const drawn = [...body!.matchAll(/<path[^>]* d="([^"]*)"/g)].map(m => m[1]!)

    for (const d of drawn) {
      for (const [, x0, y0, x1, y1] of d.matchAll(new RegExp(`M${n} ${n}C${n} ${n} ${n} ${n} ${n} ${n}C[^Z]*Z`, 'g')).map(m => [m[0], m[1], m[2], m[7], m[8]] as string[])) {
        found.leaves.push({ from: point(x0!, y0!), to: point(x1!, y1!) })
      }
      for (const [, x0, y0, dx, dy] of d.matchAll(new RegExp(`M${n} ${n}l${n} ${n}`, 'g'))) {
        const from = point(x0!, y0!)
        twigs.push({ from, to: [from[0] + Number(dx), from[1] + Number(dy)] })
      }
      if (/^M[^A-Za-z]*(L[^A-Za-z]*)+$/.test(d)) {
        const points = [...d.matchAll(new RegExp(`[ML]${n} ${n}`, 'g'))].map(m => point(m[1]!, m[2]!))
        for (const [i, to] of points.slice(1).entries()) spines.push({ from: points[i]!, to })
      }
    }
  }

  // shader 先畫每一根枝幹，再畫每一根小枝。
  found.stems.push(...spines, ...twigs)
  return found
}
