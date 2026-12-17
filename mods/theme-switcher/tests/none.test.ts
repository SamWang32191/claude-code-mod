import { expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { engineOn, look, NONE, sessionsOn, start } from './engine.js'

const CHOICES = [...THEMES, NONE]

test('「不套主題」中文名、英文名都收：清掉主題，不設主題，也清掉狀態列的舊訊息', async ($, on) => {
  const engine = engineOn(on)

  for (const typed of ['不套主題', 'none', ' NONE\n']) {
    await look($, '雨窗')
    engine.plan(['lost'])
    await look($, '紙本筆記')
    expect(engine.standing(), typed).toBeDefined()
    expect(engine.status.at(-1), typed).toBeDefined()
    const [sets, clears] = [engine.sets.length, engine.clears()]

    const reply = await look($, typed)

    expect(reply, typed).toContain('不套主題')
    expect(reply, typed).not.toContain('沒有')
    expect(engine.standing(), typed).toBeUndefined()
    expect(engine.sets.length, typed).toBe(sets)
    expect(engine.clears(), typed).toBe(clears + 1)
    expect(engine.status.at(-1), typed).toBeUndefined()
  }
})

// 清了會連別的 mod 設的主題一起清掉。
test('session 開始時的選擇是「不套主題」：不設也不清，狀態列清掉，指令照樣登記，照樣往下走', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('選的')
  await look($, '不套主題')
  const [sets, clears] = [engine.sets.length, engine.clears()]

  // 新的 session，再重新載入一次；還有當初選的那個重新載入。
  for (const name of ['新的', '新的', '選的']) {
    const [commands, continued, status] = [engine.commands.length, engine.continued(), engine.status.length]
    as(name)
    await start($)

    expect(engine.sets.length, name).toBe(sets)
    expect(engine.clears(), name).toBe(clears)
    expect(engine.status.slice(status), name).toEqual([undefined])
    expect(engine.commands.length, name).toBe(commands + 1)
    expect(engine.continued(), name).toBe(continued + 1)
  }
})

test('開始時是「不套主題」的 session，別的 session 換了主題後重新載入，還是不套主題', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('別的')
  await look($, '不套主題')
  as('這個')
  await start($)
  as('別的')
  await look($, '紙本筆記')
  const sets = engine.sets.length

  as('這個')
  await start($)
  expect(engine.sets.length).toBe(sets)
})

test('清不掉主題時，回覆和狀態列說明原因，這個 session 和跨 session 的選擇都不變', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('這個')
  await look($, '紙本筆記')
  const chosen = engine.sets.at(-1)

  engine.world.clear = { deny: '不給清' }
  expect(await look($, '不套主題')).toContain('不給清')
  expect(engine.status.at(-1)).toContain('不給清')

  for (const name of ['這個', '新的']) {
    const sets = engine.sets.length
    as(name)
    await start($)
    expect(engine.sets.length, name).toBe(sets + 1)
    expect(engine.sets.at(-1), name).toEqual(chosen)
  }
})

test('任意順序切換，包括換失敗的：生效的主題、重新載入和新的 session 都只取決於最後一次成功的選擇', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = new Map<string, unknown>()
  for (const { name } of CHOICES) {
    await look($, name)
    looks.set(name, engine.standing())
  }
  expect(looks.get('none')).toBeUndefined()
  let opened = 0

  for (const first of CHOICES) {
    for (const second of CHOICES) {
      for (const isRefused of [false, true]) {
        const where = `${first.name} → ${second.name}${isRefused ? '（失敗）' : ''}`
        const last = looks.get((isRefused ? first : second).name)
        as(`session ${(opened += 1)}`)
        await look($, first.name)

        engine.plan(isRefused && second !== NONE ? ['refused', 'lost'] : [])
        engine.world.clear = isRefused ? { deny: '不給清' } : undefined
        await look($, second.name)
        engine.world.clear = undefined
        expect(engine.standing(), where).toEqual(last)

        for (const session of [opened, (opened += 1)]) {
          const sets = engine.sets.length
          as(`session ${session}`)
          await start($)
          expect(engine.sets.slice(sets), where).toEqual(last === undefined ? [] : [last])
        }
      }
    }
  }
})

// 舊版 app 會拒絕完整版，退回去再設一次；這中間又按了別的，先按的不能蓋掉後按的。
test('前一次還沒換完就又換，生效的和記住的都是最後那一個', async ($, on) => {
  const engine = engineOn(on)

  for (const first of CHOICES) {
    for (const second of CHOICES.filter(choice => choice !== first)) {
      const where = `${first.name} → ${second.name}`
      await look($, second.name)
      const last = engine.standing()

      if (first !== NONE) engine.plan(['refused', 'drawn'])
      await Promise.all([look($, first.name), look($, second.name)])

      expect(engine.standing(), where).toEqual(last)
      expect([...engine.store.values()], where).toEqual([second.name])
    }
  }
})
