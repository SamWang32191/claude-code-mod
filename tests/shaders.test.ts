// mod 裡的 shader：`claude plugin validate` 的判定、跟手機那張 SVG 對不對得上，樹影的還在 CPU 上真的跑一遍，量蓋住多少面積、字後面有多深。
import { describe, expect, test } from 'bun:test'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

import palette from '../mods/theme-switcher/palettes/tree-shadow.ts'
import { LAMPS } from '../mods/theme-switcher/scenes/rainy-window.ts'
import drawTreeShadow from '../mods/theme-switcher/scenes/tree-shadow.ts'
import { loadShader, type Point, type Size, type Strip } from './shader-cpu.ts'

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
      // 五分鐘裡每 2.9 秒看一次。一陣風要三、四秒才開始變弱，所以每一陣最強的時候都看得到。
      for (let time = 0; time < 300; time += 2.9) {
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
  const MUTED = luminance(rgb(palette.light.gray.anchors['text-muted']))

  /** 這一塊裡最深的地方有多亮；每 6 點看一次。座標是視窗的點。 */
  function darkest(colorAt: (point: Point) => number[], [left, right]: readonly [number, number], height: number) {
    let least = 1
    for (let x = left; x <= right; x += 6) {
      for (let y = 3; y < height; y += 6) least = Math.min(least, luminance(colorAt([x, y])))
    }
    return least
  }

  test('文字欄不管在哪裡，欄裡最深的葉影上，淡色小字的對比都有 4.5:1；欄外的葉影看得很清楚', async () => {
    const { strips, paint } = await loadShader(LEAVES)

    // 枝葉被吹得最開的那一刻，和風停的時候。
    const reach = Array.from({ length: 200 }, (_, i) => i * 1.1).map(time => ({
      time,
      right: strips({ width: 1512, height: 982, time })[1]!.reduce((sum, { to }) => sum + to[0], 0),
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

  // 手機的字佔滿整個寬度，葉影一定在字的後面。
  test('手機上不管葉影疊了幾層、在牆上哪裡，淡色小字的對比都有 4.5:1；葉影在每個地方都看得出來', () => {
    const colorsAt = wallOf(drawTreeShadow())
    let clearest = 0

    for (let x = 0; x <= 1600; x += 20) {
      for (let y = 0; y <= 1000; y += 20) {
        const { wall, deepest } = colorsAt([x, y])
        expect(contrast(luminance(deepest), MUTED), `(${x}, ${y})`).toBeGreaterThanOrEqual(4.5)
        const seen = contrast(luminance(wall), luminance(deepest))
        expect(seen, `(${x}, ${y})`).toBeGreaterThan(1.2)
        clearest = Math.max(clearest, seen)
      }
    }
    // 桌面在文字欄裡最深也差不多這樣：4.5:1 的門檻不讓它再深了。
    expect(clearest).toBeGreaterThan(1.5)
  })

  // 桌面的葉影是 shader 畫的，手機看到的是 SVG，兩邊的樹枝各寫一份：換裝置看到的要是同一棵樹。
  // shader 裡的枝葉一直在晃，所以比的是它晃動的中心，和 SVG 拿掉動畫後靜止的位置。
  test('shader 裡每一根枝條、每一片葉子，都圍著手機那張 SVG 靜止時的位置晃，一樣長、一樣寬、在同一層', async () => {
    const { strips } = await loadShader(LEAVES)
    const still = stillTree(drawTreeShadow())
    // 視窗剛好是畫布的大小時，視窗的點就是畫布的點，只差 y 的方向。
    const canvas = { width: 1600, height: 1000 }
    const samples = Array.from({ length: 90 }, (_, i) => strips({ ...canvas, time: i * 6.7 }))
    // shader 的長條比形狀本身大一圈，留給影子的柔邊；每一層各量到多少。
    const around: number[][] = [[], [], []]

    for (const [batch, kind] of (['stems', 'leaves'] as const).entries()) {
      const drawn = samples[0]![batch]!
      expect(drawn.length, kind).toBeGreaterThan(50)
      expect(still[kind].length, kind).toBe(drawn.length)

      for (const [i, rest] of still[kind].entries()) {
        const at = samples.map(sample => sample[batch]![i]!)
        const mean = (pick: (strip: Strip) => number) => at.reduce((sum, strip) => sum + pick(strip), 0) / at.length
        const x = mean(({ from, to }) => (from[0] + to[0]) / 2)
        const y = 1000 - mean(({ from, to }) => (from[1] + to[1]) / 2)
        const [wide, tall] = [mean(({ from, to }) => to[0] - from[0]), -mean(({ from, to }) => to[1] - from[1])]
        const [restWide, restTall] = [rest.to[0] - rest.from[0], rest.to[1] - rest.from[1]]
        const turned = (Math.atan2(wide * restTall - tall * restWide, wide * restWide + tall * restTall) * 180) / Math.PI

        // 相鄰的小枝隔著上百點、相鄰的葉子差三十度以上，對錯一根就會超過。
        const off = Math.hypot(x - (rest.from[0] + rest.to[0]) / 2, y - (rest.from[1] + rest.to[1]) / 2)
        expect(off, `${kind} ${i} 的位置`).toBeLessThan(18)
        expect(Math.abs(turned), `${kind} ${i} 的方向`).toBeLessThan(4)

        const { from, to, half, channel } = drawn[i]!
        expect(channel, `${kind} ${i} 在第幾層`).toBe(rest.layer)
        const longer = Math.hypot(to[0] - from[0], to[1] - from[1]) - Math.hypot(restWide, restTall)
        around[channel]!.push(half - rest.half)
        // 枝條的長條只加寬、不加長；葉子兩頭也各多一圈。
        if (kind === 'stems') expect(Math.abs(longer), `${kind} ${i} 的長度`).toBeLessThan(2)
        else around[channel]!.push(longer / 2)
      }
    }

    // 同一層的柔邊都一樣寬：有哪根枝條、哪片葉子的大小跟 SVG 對不上，就會跑出來。離牆越遠的那層越寬。
    for (const [layer, all] of around.entries()) {
      expect(Math.max(...all) - Math.min(...all), `第 ${layer} 層`).toBeLessThan(3.5)
    }
    expect(Math.min(...around[0]!)).toBeGreaterThan(Math.max(...around[1]!))
    expect(Math.min(...around[1]!)).toBeGreaterThan(Math.max(...around[2]!))
  }, 60_000)
})

type Drawn = Omit<Strip, 'channel'> & { layer: number }

const NUMBER = '(-?[\\d.]+)'
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
const blend = (under: number[], over: number[], alpha: number) => under.map((c, i) => c * (1 - alpha) + over[i]! * alpha)

/**
 * 手機那張 SVG 靜止時的樹，順序照標記裡出現的先後；座標是 1600x1000 的畫布，y 往下。
 *
 * 葉子是 `M 葉柄 C … 葉尖 C … 葉柄 Z`，小枝是 `M x y l dx dy`，枝幹是一條 `M x y L x y …` 的折線，
 * 都畫在用 transform="translate(x y)" 擺好的大枝裡。大枝自己的 opacity 分三種，越淡的離牆越遠。
 */
function stillTree(svg: string) {
  const found = { stems: [] as Drawn[], leaves: [] as Drawn[] }
  const twigs: Drawn[] = []
  const boughs = [...svg.matchAll(/<g transform="translate\((-?[\d.]+) (-?[\d.]+)\)">([^]*?)<\/g><\/g><\/g>/g)].map(([, x, y, body]) => ({
    x: Number(x),
    y: Number(y),
    body: body!,
    depth: Number(body!.match(/<g class="[^"]*" opacity="([\d.]+)"/)![1]),
  }))
  const depths = [...new Set(boughs.map(({ depth }) => depth))].sort((a, b) => a - b)
  expect(depths.length).toBe(3)

  for (const { x, y, body, depth } of boughs) {
    const layer = depths.indexOf(depth)
    const point = (px: string, py: string): Point => [x + Number(px), y + Number(py)]

    for (const [tag, d] of body.matchAll(/<path[^>]* d="([^"]*)"/g)) {
      const half = Number(tag.match(/stroke-width="([\d.]+)"/)?.[1] ?? 0) / 2

      for (const m of d!.matchAll(new RegExp(`M${NUMBER} ${NUMBER}C${NUMBER} ${NUMBER} ${NUMBER} ${NUMBER} ${NUMBER} ${NUMBER}C[^Z]*Z`, 'g'))) {
        const [from, c1, c2, to] = [point(m[1]!, m[2]!), point(m[3]!, m[4]!), point(m[5]!, m[6]!), point(m[7]!, m[8]!)]
        const long = Math.hypot(to[0] - from[0], to[1] - from[1])
        const away = (p: Point) => Math.abs((to[0] - from[0]) * (p[1] - from[1]) - (to[1] - from[1]) * (p[0] - from[0])) / long
        // 兩個控制點離中線一樣遠，曲線最寬的地方是那個距離的四分之三。
        found.leaves.push({ from, to, layer, half: ((away(c1) + away(c2)) / 2) * 0.75 })
      }
      for (const m of d!.matchAll(new RegExp(`M${NUMBER} ${NUMBER}l${NUMBER} ${NUMBER}`, 'g'))) {
        const from = point(m[1]!, m[2]!)
        twigs.push({ from, to: [from[0] + Number(m[3]), from[1] + Number(m[4])], layer, half })
      }
      if (/^M[^A-Za-z]*(L[^A-Za-z]*)+$/.test(d!)) {
        const points = [...d!.matchAll(new RegExp(`[ML]${NUMBER} ${NUMBER}`, 'g'))].map(m => point(m[1]!, m[2]!))
        for (const [i, to] of points.slice(1).entries()) found.stems.push({ from: points[i]!, to, layer, half })
      }
    }
  }

  // shader 先畫每一根枝幹，再畫每一根小枝。
  found.stems.push(...twigs)
  return found
}

/**
 * 手機那張 SVG 在畫布上某一點的牆色，和葉影疊到最深時的顏色。
 *
 * 由下到上是三層：牆的漸層、裝著所有大枝的半透明群組、從右上角往外慢慢變濃的一層牆色。
 * 整個群組一起變淡，所以葉影疊再多片，也不會比群組的 opacity 更深。
 */
function wallOf(svg: string) {
  const inside = svg.match(/viewBox="0 0 1600 1000"[^>]*>\n<rect[^>]*fill="url\(#sun\)"\/>\n<g opacity="([\d.]+)" fill="(#[0-9a-f]{6})">([^]*?)\n<\/g>\n<rect[^>]*fill="url\(#fade\)"\/>\n<\/svg>/)!
  const [opacity, shadow] = [Number(inside[1]), rgb(inside[2]!)]
  // 每一根大枝都在這個群組裡，外面一根都沒有。
  expect(inside[3]!.match(/<path/g)!.length).toBe(svg.match(/<path/g)!.length)

  const stopsOf = (id: string) =>
    [...svg.match(new RegExp(`id="${id}"[^]*?</`))![0].matchAll(/offset="([\d.]+)" stop-color="(#[0-9a-f]{6})"(?: stop-opacity="([\d.]+)")?/g)].map(m => ({
      at: Number(m[1]),
      value: [...rgb(m[2]!), Number(m[3] ?? 1)],
    }))
  const [sun, fade] = [stopsOf('sun'), stopsOf('fade')]
  expect(svg).toContain('<linearGradient id="sun" x1="1" y1="0" x2="0" y2="1">')
  const [cx, cy, rx, ry] = svg.match(new RegExp(`gradientTransform="translate\\(${NUMBER} ${NUMBER}\\) scale\\(${NUMBER} ${NUMBER}\\)"`))!.slice(1).map(Number) as [number, number, number, number]

  const along = (stops: typeof sun, t: number) => {
    const next = stops.findIndex(({ at }) => t <= at)
    if (next === 0) return stops[0]!.value
    if (next === -1) return stops.at(-1)!.value
    const [low, high] = [stops[next - 1]!, stops[next]!]
    return blend(low.value, high.value, (t - low.at) / (high.at - low.at))
  }

  return ([x, y]: Point) => {
    const wall = along(sun, (1 - x / 1600 + y / 1000) / 2).slice(0, 3)
    const over = along(fade, Math.hypot((x - cx) / rx, (y - cy) / ry))
    const covered = (under: number[]) => blend(under, over.slice(0, 3), over[3]!)
    return { wall: covered(wall), deepest: covered(blend(wall, shadow, opacity)) }
  }
}
