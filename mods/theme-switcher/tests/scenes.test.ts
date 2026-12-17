import { type Engine, expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { engineOn, look } from './engine.js'

/** app 畫這個場景時，看到的 Svg。 */
async function drawn($: Engine, scene: string, surface: 'desktop' | 'mobile', plugin = 'theme-switcher') {
  const ui = await $.ui.mount({
    plugin: 'theme-switcher',
    component: 'Backdrop',
    surface,
    props: { scene, plugin, glass: false },
  })
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return svg?.props.source as string | undefined
}

/** mod 送出的主題用了哪個場景。 */
const sceneOf = (set: { backdrop?: object } | undefined) =>
  set?.backdrop !== undefined && 'scene' in set.backdrop ? (set.backdrop.scene as string) : undefined

// 漏掉場景時 app 什麼都不畫，也不報錯。
// desktop 靜止顯示場景時會把標記重寫一遍，超過 131,072 字元就整張不畫；
// 短標籤多的場景重寫後可能變成約兩倍長，所以原始碼留在 55,000 以內。
test('每個用到場景的主題，桌面和手機都畫得出自己的場景，原始碼不超過 55,000 字元', async ($, on) => {
  const { sets } = engineOn(on)
  const scenes: string[] = []

  for (const { name } of THEMES) {
    await look($, name)
    const scene = sceneOf(sets.at(-1))
    if (scene === undefined) continue
    scenes.push(scene)

    for (const surface of ['desktop', 'mobile'] as const) {
      const source = await drawn($, scene, surface)
      expect(source, `${name} 在 ${surface}`).toBeDefined()
      expect(source!.length, `${name} 在 ${surface}`).toBeLessThanOrEqual(55_000)
    }
  }

  expect(scenes.length).toBeGreaterThan(0)
  expect(new Set(scenes).size).toBe(scenes.length)
})

test('別的場景，和別的 mod 的同名場景，都交給底下的人畫', async $ => {
  expect(await drawn($, 'lagoon', 'desktop')).toBeUndefined()
  expect(await drawn($, 'rainy-window-night', 'desktop', 'rainy-window')).toBeUndefined()
})

test('從雨窗換到紙本筆記後，不留下雨窗的場景和訊息樣式', async ($, on) => {
  const { sets } = engineOn(on)
  await look($, '雨窗')
  expect(sceneOf(sets.at(-1))).toBeDefined()
  expect(sets.at(-1)?.style?.AssistantMessage).toBeDefined()

  await look($, '紙本筆記')
  expect(sets.at(-1)?.backdrop).toBeDefined()
  expect(sceneOf(sets.at(-1))).toBeUndefined()
  expect(sets.at(-1)?.style?.AssistantMessage).toBeUndefined()
})
