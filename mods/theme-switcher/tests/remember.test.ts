import { type Engine, expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { ATTEMPTS, engineOn, isStored, look, sessionsOn, start } from './engine.js'

/** 每個主題送出的內容，從 `/look` 取得。 */
async function looksOf($: Engine, sets: readonly unknown[]) {
  const looks = new Map<string, unknown>()
  for (const { name } of THEMES) {
    await look($, name)
    looks.set(name, sets.at(-1))
  }

  return looks
}

test('新的 session 沿用上次成功套用的選擇；主題被拒時兩層選擇都不變', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, engine.sets)
  let opened = 0

  // 每次都從另一個主題換過來，換失敗時才看得出選擇有沒有跟著變。
  for (const before of THEMES) {
    for (const { name } of THEMES.filter(theme => theme !== before)) {
      for (const attempt of ATTEMPTS) {
        const where = `${before.name} → ${name}：${attempt.join('→')}`
        as(`session ${(opened += 1)}`)
        await look($, before.name)
        engine.plan(attempt)
        await look($, name)

        // 這個 session 重新載入，然後開一個新的。
        for (const session of [opened, (opened += 1)]) {
          as(`session ${session}`)
          await start($)
          expect(engine.sets.at(-1), where).toEqual(looks.get(isStored(attempt) ? name : before.name))
        }
      }
    }
  }
})

test('別的 session 換了主題，這個 session 重新載入仍用自己的：不管是自己選的，還是開始時沿用的', async ($, on) => {
  const { sets, plan } = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, sets)
  await look($, '雨窗')

  as('自己選的')
  await start($)
  await look($, '雨窗')
  as('沿用的')
  await start($)
  as('開始時主題沒設上的')
  plan(['refused', 'refused'])
  await start($)

  as('別的')
  await start($)
  await look($, '紙本筆記')

  for (const name of ['自己選的', '沿用的', '開始時主題沒設上的']) {
    as(name)
    await start($)
    expect(sets.at(-1), name).toEqual(looks.get('rainy-window'))
  }
})

test('從沒選過就開始的 session，也不受別的 session 影響', async ($, on) => {
  const { sets } = engineOn(on)
  const { as } = sessionsOn(on)
  as('先開的')
  await start($)
  const first = sets.at(-1)

  as('別的')
  await look($, '紙本筆記')
  expect(sets.at(-1)).not.toEqual(first)

  as('先開的')
  await start($)
  expect(sets.at(-1)).toEqual(first)
})

test('記住的名稱已經不存在時，當作沒選過', async ($, on) => {
  const { sets, store } = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, sets)
  await look($, '紙本筆記')
  expect([...store.values()]).toEqual(['paper-notebook'])
  const [key] = [...store.keys()]

  for (const gone of ['移除了的主題', 'constructor', '', null, 7, { name: 'paper-notebook' }]) {
    store.set(key!, gone)
    as(`session ${JSON.stringify(gone)}`)
    await start($)
    expect(sets.at(-1), JSON.stringify(gone)).toEqual(looks.get('rainy-window'))
  }
})

test('儲存區讀不了或寫不了時，主題照樣套用，session.start 照樣往下走', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, engine.sets)

  engine.world.storeGet = { deny: '讀不了' }
  engine.world.storeSet = { deny: '寫不了' }
  as('新的')
  await start($)
  expect(engine.sets.at(-1)).toEqual(looks.get('rainy-window'))
  expect(engine.continued()).toBe(1)

  // 換成功了，只是沒記住：要說出來，這個 session 仍用自己的選擇。
  const reply = await look($, '紙本筆記')
  expect(reply).toContain('已換成「紙本筆記」')
  expect(reply).toContain('寫不了')
  await start($)
  expect(engine.sets.at(-1)).toEqual(looks.get('paper-notebook'))

  engine.world.storeSet = undefined
  expect(await look($, '紙本筆記')).not.toContain('記住')
})
