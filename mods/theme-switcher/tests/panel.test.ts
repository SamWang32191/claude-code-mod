import { expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { ATTEMPTS, engineOn, isStored, look, mountPanel, NONE, sessionsOn, start } from './engine.js'

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

type Panel = Awaited<ReturnType<typeof mountPanel>>

/** 面板上的按鈕，和標成「目前」的那些。 */
async function buttonsOf(ui: Panel) {
  const buttons = await ui.findAll({ type: 'Button' })

  return {
    all: buttons.map(({ props }) => String(props.label)),
    current: buttons.filter(({ props }) => String(props.label).includes('目前')).map(({ key }) => key),
  }
}

test('/look 打開面板：每個主題和「不套主題」各一顆按鈕，在哪個畫面都標出目前的主題', async ($, on) => {
  const { opened, sets } = engineOn(on)
  await start($)
  const before = sets.length
  await look($, '  ')

  expect(opened.length).toBe(1)
  // 打開面板不會換主題。
  expect(sets.length).toBe(before)

  for (const surface of SURFACES) {
    const ui = await mountPanel($, opened[0]!, surface)
    const { all, current } = await buttonsOf(ui)

    expect(all.length, surface).toBe(THEMES.length + 1)
    ;[...THEMES, NONE].forEach(({ label }, i) => expect(all[i], surface).toContain(label))
    expect(current, surface).toEqual(['rainy-window'])
    await ui.unmount()
  }
})

test('按按鈕跟打名稱換到同一個主題；面板留著，標記跟著換', async ($, on) => {
  const { opened, sets } = engineOn(on)
  let closed = 0
  on('ui.close', () => {
    closed += 1
    return { value: undefined }
  })
  await look($)
  const ui = await mountPanel($, opened[0]!)

  for (const { name, label } of [...THEMES, ...THEMES]) {
    await look($, label)
    const typed = sets.at(-1)
    // 先換到別的，這樣按下去真的有換。
    await look($, THEMES.find(other => other.name !== name)!.name)

    const before = sets.length
    await ui.press({ key: name })

    expect(sets.length, name).toBe(before + 1)
    expect(sets.at(-1), name).toEqual(typed)
    expect((await buttonsOf(ui)).current, name).toEqual([name])
  }

  expect(closed).toBe(0)
  expect(opened.length).toBe(1)
  await ui.unmount()
})

test('從面板換失敗時，狀態列說明原因，標記留在原本的主題；之後換成功就清掉', async ($, on) => {
  const engine = engineOn(on)
  await look($)
  const ui = await mountPanel($, engine.opened[0]!)

  for (const attempt of ATTEMPTS.filter(attempt => !isStored(attempt))) {
    await ui.press({ key: 'paper-notebook' })
    const reason = engine.plan(attempt).at(-1)!
    await ui.press({ key: 'rainy-window' })

    expect(engine.status.at(-1), attempt.join('→')).toContain(reason)
    expect((await buttonsOf(ui)).current, attempt.join('→')).toEqual(['paper-notebook'])

    await ui.press({ key: 'rainy-window' })
    expect(engine.status.at(-1), attempt.join('→')).toBeUndefined()
    expect((await buttonsOf(ui)).current, attempt.join('→')).toEqual(['rainy-window'])
  }
  await ui.unmount()
})

test('從面板換成功卻沒記住時跳出通知說明原因，狀態列照樣清掉；記住了就不通知', async ($, on) => {
  const engine = engineOn(on)
  const session = sessionsOn(on)
  session.as('這個')
  await start($)
  const ui = await mountPanel($, 'look')

  for (const { name, label } of [...THEMES, NONE]) {
    for (const layer of ['跨 session', '這個 session'] as const) {
      const where = `${name}：${layer}`
      engine.plan(['lost'])
      await look($, '雨窗')
      expect(engine.status.at(-1), where).toBeDefined()
      engine.toasts.length = 0

      const reason = `${layer}寫不了`
      engine.world.storeSet = layer === '跨 session' ? { deny: reason } : undefined
      session.world.stateSet = layer === '這個 session' ? { deny: reason } : undefined
      await ui.press({ key: name })

      expect(engine.toasts, where).toEqual([expect.stringContaining(reason)])
      expect(engine.toasts[0], where).toContain(label)
      expect(engine.status.at(-1), where).toBeUndefined()

      engine.world.storeSet = undefined
      session.world.stateSet = undefined
      await ui.press({ key: name })
      expect(engine.toasts.length, where).toBe(1)
    }
  }
  await ui.unmount()
})

test('按「不套主題」清掉主題，標記移過去；清不掉時標記留在原本的主題', async ($, on) => {
  const engine = engineOn(on)
  await start($)
  await look($)
  const ui = await mountPanel($, engine.opened[0]!)

  engine.world.clear = { deny: '不給清' }
  await ui.press({ key: 'none' })
  expect(engine.status.at(-1)).toContain('不給清')
  expect((await buttonsOf(ui)).current).toEqual(['rainy-window'])

  engine.world.clear = undefined
  await ui.press({ key: 'none' })
  expect(engine.status.at(-1)).toBeUndefined()
  expect(engine.standing()).toBeUndefined()
  const { all, current } = await buttonsOf(ui)
  expect(current).toEqual(['none'])
  expect(all.filter(label => label.includes('目前'))).toEqual([expect.stringContaining('不套主題')])
  await ui.unmount()
})

test('面板打不開時，列出可用的名稱，讓人改用 /look <名稱>', async ($, on) => {
  const { world, sets } = engineOn(on)

  for (const open of [() => ({ value: { isPlaced: false as const, reason: 'no-surface' } }), () => ({ deny: '不給開' })]) {
    world.open = open
    const reply = await look($)

    expect(reply).toContain('/look <名稱>')
    for (const { name, label } of [...THEMES, NONE]) {
      expect(reply).toContain(name)
      expect(reply).toContain(label)
    }
  }
  expect(sets).toEqual([])
})

test('純 terminal 打開面板時，回覆說明主題只在 app 顯示；有 app 連著就不說', async ($, on) => {
  const { world } = engineOn(on)

  for (const [surfaces, isTold] of [
    [['terminal'], true],
    [['terminal', 'vscode'], true],
    [['desktop'], false],
    [['terminal', 'mobile'], false],
  ] as const) {
    world.surfaces = [...surfaces]
    expect(/只在.*app/.test(await look($)), surfaces.join('+')).toBe(isTold)
  }
})

test('別的面板交給底下的人畫', async $ => {
  const ui = await mountPanel($, 'someone-else')

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})
