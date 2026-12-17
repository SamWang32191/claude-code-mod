import { expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { ATTEMPTS, engineOn, isStored, look, NONE, start } from './engine.js'

/** 規格列的名稱對照。 */
const NAMES = [
  ['rainy-window', '雨窗'],
  ['paper-notebook', '紙本筆記'],
  ['chalkboard', '黑板'],
] as const

test('/look 立即執行，不用等 Claude 回覆完', async ($, on) => {
  const { commands } = engineOn(on)
  await start($)

  expect(commands.map(({ name, immediate }) => ({ name, immediate }))).toEqual([{ name: 'look', immediate: true }])
})

test('/look 登記不上時，主題照樣套用、session.start 照樣往下走', async ($, on) => {
  const engine = engineOn(on)
  engine.world.register = { deny: 'look 已經有人用了' }
  await start($)

  expect(engine.sets.length).toBe(1)
  expect(engine.continued()).toBe(1)
})

test('還沒選過時，session 開始就套用雨窗', async ($, on) => {
  const { sets } = engineOn(on)
  await start($)
  await look($, '雨窗')

  expect(sets.length).toBe(2)
  expect(sets[0]).toEqual(sets[1])
})

test('中文名、英文名都換到同一個主題，不分大小寫，忽略前後空白', async ($, on) => {
  const { sets, opened } = engineOn(on)
  const seen = new Set<string>()

  for (const [name, label] of NAMES) {
    sets.length = 0
    const typed = [label, name, name.toUpperCase(), `  ${name} `, `　${label}\n`]

    for (const args of typed) {
      expect(await look($, args), args).toContain(label)
    }

    expect(sets.length).toBe(typed.length)
    for (const set of sets) {
      expect(set, name).toEqual(sets[0])
    }
    seen.add(JSON.stringify(sets[0]))
  }

  expect(seen.size).toBe(NAMES.length)
  // 直接指定名稱時不開面板。
  expect(opened).toEqual([])
})

test('名稱不認得時列出可用的名稱，主題和選擇不變', async ($, on) => {
  const { sets, status } = engineOn(on)
  await look($, '紙本筆記')
  const [chosen, written] = [sets.at(-1), status.length]

  for (const args of ['紙本', 'rainy window', 'constructor', '雨窗 紙本筆記']) {
    const reply = await look($, args)

    expect(reply, args).toContain(args)
    for (const { name, label } of [...THEMES, NONE]) {
      expect(reply, args).toContain(name)
      expect(reply, args).toContain(label)
    }
  }
  expect(sets.length).toBe(1)
  expect(status.length).toBe(written)

  await start($)
  expect(sets.at(-1)).toEqual(chosen)
})

test('任意順序切換，重新開始後的主題只取決於最後一次成功的選擇，送出的內容也不受之前的主題影響', async ($, on) => {
  const engine = engineOn(on)
  const { sets, status } = engine
  const looks = new Map<string, unknown>()
  for (const { name } of THEMES) {
    await look($, name)
    looks.set(name, sets.at(-1))
  }
  let stands = THEMES.at(-1)!.name

  for (const { name, label } of [...THEMES, ...THEMES]) {
    for (const attempt of ATTEMPTS) {
      const where = `${stands} → ${name}：${attempt.join('→')}`
      const reason = engine.plan(attempt).at(-1)!
      const [setsBefore, statusBefore] = [sets.length, status.length]
      const reply = await look($, name)

      // 完整版被拒才退回沒有 style 的版本。
      expect(sets.length, where).toBe(setsBefore + attempt.length)
      expect(sets[setsBefore], where).toEqual(looks.get(name))
      if (attempt.length > 1) {
        expect(sets.at(-1), where).toEqual({ ...(looks.get(name) as object), style: undefined })
      }

      // 成功就清掉狀態列的舊訊息；失敗時回覆和狀態列都說明原因。
      expect(status.length, where).toBe(statusBefore + 1)
      expect(reply, where).toContain(label)
      if (isStored(attempt)) {
        stands = name
        expect(status.at(-1), where).toBeUndefined()
      } else {
        expect(status.at(-1), where).toContain(reason)
        expect(reply, where).toContain(reason)
      }

      await start($)
      expect(sets.at(-1), where).toEqual(looks.get(stands))
    }
  }
})

// 重新載入後 mod 自己的變數都不在了，只剩 $.state 裡的選擇，所以直接從那裡給。
test('mod 重新載入後，沿用這個 session 選的主題；不認得的名稱當作這個 session 沒選過', async ($, on) => {
  const { sets, store } = engineOn(on)
  let held: string | undefined
  on('state.get', () => ({ value: { value: held, version: 1 } }))

  const looks = new Map<string, unknown>()
  for (const { name } of THEMES) {
    await look($, name)
    looks.set(name, sets.at(-1))
  }

  for (const { name } of THEMES) {
    held = name
    await start($)
    expect(sets.at(-1), name).toEqual(looks.get(name))
  }

  // 跨 session 的選擇還在就用它，再沒有就用雨窗。
  held = '移除了的主題'
  await look($, '紙本筆記')
  await start($)
  expect(sets.at(-1)).toEqual(looks.get('paper-notebook'))

  store.clear()
  await start($)
  expect(sets.at(-1)).toEqual(looks.get('rainy-window'))
})

test('沒有 app 會畫主題時不算失敗，回覆說明主題只在 app 顯示', async ($, on) => {
  const engine = engineOn(on)

  engine.plan(['waiting'])
  const waiting = await look($, '紙本筆記')
  expect(waiting).toContain('紙本筆記')
  expect(waiting).toMatch(/只在.*app/)
  expect(engine.status.at(-1)).toBeUndefined()

  engine.plan(['drawn'])
  expect(await look($, '紙本筆記')).not.toMatch(/只在.*app/)
})
