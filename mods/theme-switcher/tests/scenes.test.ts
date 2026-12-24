import { expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { backdropOf, engineOn, look, mountBackdrop } from './engine.js'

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
      const source = (await backdropOf($, scene, surface))?.source as string | undefined
      expect(source, `${name} 在 ${surface}`).toBeDefined()
      expect(source!.length, `${name} 在 ${surface}`).toBeLessThanOrEqual(55_000)
    }
  }

  expect(scenes.length).toBeGreaterThan(0)
  expect(new Set(scenes).size).toBe(scenes.length)
})

// c01bfa7 修的 bug，寫成對每個播 shader 的主題都成立的性質，不只看雨窗：
// 桌面切進對話時會先畫 shader 底下那張、等 shader 準備好才換上去，
// 底下放的是一張有內容或會動的圖，就會看到兩張畫面交接。
test('每個播 shader 的主題，桌面墊在底下的只有鋪滿的單色、不會動；手機拿到的才是完整的畫面', async $ => {
  const playing = THEMES.filter(({ scene }) => scene?.play !== undefined)
  // 雨窗有：一個都沒有，就是這個測試看不到 shader 了。
  expect(playing.length).toBeGreaterThan(0)

  const shapesOf = (source: string) => [...source.matchAll(/<(?!\/|svg\b)([\w-]+)([^>]*)>/g)].map(m => ({ tag: m[1]!, attributes: m[2]! }))

  for (const { name, scene } of playing) {
    const ground = (await backdropOf($, scene!.name, 'desktop'))!
    const source = ground.source as string
    const shapes = shapesOf(source)

    expect(shapes.length, name).toBeGreaterThan(0)
    for (const { tag, attributes } of shapes) {
      expect(tag, name).toBe('rect')
      expect(attributes, name).toContain('width="100%" height="100%"')
      expect(attributes, name).toMatch(/fill="#[0-9a-f]{6}"/)
      expect(attributes, name).not.toMatch(/\b(filter|style|class|opacity)=/)
    }
    expect(source, name).not.toMatch(/animat|@keyframes|<style/i)
    expect(ground.isInteractive ?? false, name).toBe(false)

    // 手機不播 shader：同一個場景在那裡要自己是一張完整的畫面。
    const still = (await backdropOf($, scene!.name, 'mobile'))!.source as string
    expect(shapesOf(still).length, name).toBeGreaterThan(shapes.length)
  }
})

// app 不播 shader 時，顯示它包著的那張 Svg。
test('雨窗和樹影在桌面和手機都是一層 shader 包著各自的底圖；其他場景只有一張 Svg', async $ => {
  const wrapped: string[] = []

  for (const { name, scene } of THEMES) {
    if (scene === undefined) continue
    for (const surface of ['desktop', 'mobile'] as const) {
      const ui = await mountBackdrop($, scene.name, surface)
      if ((await ui.find({ type: 'Shader' })) !== undefined) wrapped.push(`${name} ${surface}`)
      const still = await ui.find({ type: 'Svg' })
      await ui.unmount()

      expect(still?.props.source, `${name} 在 ${surface}`).toBe(scene.draw({ surface, appliedAt: undefined }).source)
    }
  }

  expect(wrapped).toEqual(['rainy-window desktop', 'rainy-window mobile', 'tree-shadow desktop', 'tree-shadow mobile'])
})

test('別的場景，和別的 mod 的同名場景，都交給底下的人畫', async $ => {
  expect(await backdropOf($, 'lagoon', 'desktop')).toBeUndefined()
  expect(await backdropOf($, 'rainy-window-night', 'desktop', 'rainy-window')).toBeUndefined()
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
