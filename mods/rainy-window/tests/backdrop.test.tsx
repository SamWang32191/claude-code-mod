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
