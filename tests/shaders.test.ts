// mod 裡的 shader：引擎只讀不跑，所以這裡看的是 `claude plugin validate` 的判定，和它跟靜止畫面對不對得上。
import { describe, expect, test } from 'bun:test'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

import { LAMPS } from '../mods/theme-switcher/hooks/themes/rainy-window/scene.ts'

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
  // 判定成 fast 的 shader，弱的 GPU 上只會顯示靜止畫面；60 fps 比較耗電，慢慢滑的水珠也看不出差別。
  test('每個 mod 的 shader 在任何 GPU 都能跑，而且是 30 fps', async () => {
    const mods = (await readdir(join(ROOT, 'mods'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)
    const shaders = mods.flatMap(shadersOf)

    // 雨窗有一個：一個都沒讀到，就是這個測試看不到 shader 了。
    expect(shaders.length).toBeGreaterThan(0)
    for (const { module, verdict, cost } of shaders) {
      expect({ module, verdict, fps: cost?.fps }).toEqual({ module, verdict: 'any', fps: 30 })
    }
  }, 60_000)

  // 桌面播 shader 時城市是 shader 畫的，手機和「減少動態」看到的是 SVG：兩邊的燈要在同一個地方，換裝置才是同一個景。
  // shader 只能 import 'claude-code/shader'，沒辦法共用同一份資料，所以兩邊各寫一份、在這裡比。
  test('雨窗的 shader 和靜止畫面，城市的燈在同樣的位置、同樣大小、同樣顏色和亮度', async () => {
    const source = await Bun.file(join(ROOT, 'mods/theme-switcher/hooks/themes/rainy-window/rain.ts')).text()
    const table = source.match(/const LAMPS = table\(\[([^]*?)\]\)/)?.[1] ?? ''
    // shader 的一列是 x, y, 半徑, 顏色編號 + 亮度；顏色編號照 HUES 的順序。
    const hues = ['amber', 'warm', 'red', 'teal', 'blue', 'violet']
    const inShader = [...table.matchAll(/\[([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\]/g)].map(([, x, y, r, packed]) => {
      const hue = Math.floor(Number(packed))
      return [hues[hue], Number(x), Number(y), Number(r), Number((Number(packed) - hue).toFixed(2))]
    })

    expect(inShader.length).toBeGreaterThan(0)
    expect(inShader).toEqual(LAMPS.map(lamp => [...lamp]))
  })
})
