import { type Engine, expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { ATTEMPTS, engineOn, isStored, look, looksOf, mountPanel, NONE, sessionsOn, start } from './engine.js'

const CHOICES = [...THEMES, NONE]

/** 使用者換到一個選擇的兩種方式。 */
const WAYS = {
  '/look': ($: Engine, name: string) => look($, name),
  面板: async ($: Engine, name: string) => {
    const ui = await mountPanel($, 'look')
    await ui.press({ key: name })
    await ui.unmount()
  },
}

/** 讓同時在進行的事往前走：跟引擎來回 `trips` 趟。 */
async function letRun($: Engine, trips: number) {
  for (let i = 0; i < trips; i += 1) await $.session.attach({ surface: 'desktop', clientId: 'tick' })
}

// session.start 還在套用沿用的主題時，使用者就換了別的。
test('session 還沒開始完就換：生效的、這個 session 和跨 session 記住的，都是使用者換的那一個', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, engine, CHOICES)
  let opened = 0

  for (const [way, change] of Object.entries(WAYS)) {
    for (const first of CHOICES) {
      for (const second of CHOICES.filter(choice => choice !== first)) {
        for (const attempt of ATTEMPTS.filter(attempt => attempt.at(-1) === 'drawn')) {
          // 換的時機：開始之後走了幾趟；最後一種是主題已經送出去、還沒收到結果。
          for (const when of [0, 1, 2, 3, 5, 8, 'setting'] as const) {
            if (when === 'setting' && first === NONE) continue
            const where = `${way}：${first.name} → ${second.name}：${attempt.join('→')}：${when}`
            as('別的')
            await look($, first.name)
            as(`session ${(opened += 1)}`)
            if (first !== NONE) engine.plan(attempt)

            let changed: Promise<unknown> | undefined
            if (when === 'setting') {
              engine.world.whileSetting = async () => {
                engine.world.whileSetting = undefined
                changed = change($, second.name)
                await letRun($, 20)
              }
              await start($)
            } else {
              const started = start($)
              await letRun($, when)
              changed = change($, second.name)
              await started
            }
            await changed
            engine.plan([])

            expect(engine.standing(), where).toEqual(looks.get(second.name))
            expect([...engine.store.values()], where).toEqual([second.name])

            // 跨 session 的選擇改掉後再重新載入，看到的就是這個 session 自己記住的。
            engine.store.set([...engine.store.keys()][0]!, first.name)
            const sets = engine.sets.length
            await start($)
            expect(engine.sets.slice(sets), where).toEqual(second === NONE ? [] : [looks.get(second.name)])
          }
        }
      }
    }
  }
})

test('session 還沒開始完就換，卻換失敗：留在沿用的主題', async ($, on) => {
  const engine = engineOn(on)
  const { as } = sessionsOn(on)
  as('對照')
  const looks = await looksOf($, engine)
  await look($, '紙本筆記')

  for (const attempt of ATTEMPTS.filter(attempt => !isStored(attempt))) {
    const where = attempt.join('→')
    as(where)
    engine.plan(['drawn', ...attempt])
    await Promise.all([start($), look($, '黑板')])

    expect(engine.standing(), where).toEqual(looks.get('paper-notebook'))
    expect([...engine.store.values()], where).toEqual(['paper-notebook'])
  }
})

test('換的時候 session 重新開始，這個 session 的選擇又寫不進去：畫面還是剛換的那一個', async ($, on) => {
  const engine = engineOn(on)
  const { as, world } = sessionsOn(on)
  as('這個')
  const looks = await looksOf($, engine, CHOICES)

  for (const { name } of CHOICES) {
    await look($, CHOICES.find(choice => choice.name !== name)!.name)
    world.stateSet = { deny: '寫不了' }
    await Promise.all([look($, name), start($)])
    world.stateSet = undefined

    expect(engine.standing(), name).toEqual(looks.get(name))
    expect([...engine.store.values()], name).toEqual([name])
  }
})

// 同一次 dispatch 裡，$.state.get 讀到的都是同一個時間點的值（型別文件這樣寫）：
// session.start 讀到的選擇，可能是使用者換之前的。
test('session.start 讀到的是換之前的選擇時，不蓋掉已經換好的', async ($, on) => {
  const engine = engineOn(on)
  let isStale = false
  on('state.get', (_, e, next) => (isStale ? { value: { value: undefined, version: 0 } } : next(e)))
  await look($, '紙本筆記')
  const chosen = engine.standing()
  engine.store.clear()

  isStale = true
  await start($)
  isStale = false
  expect(engine.standing()).toEqual(chosen)

  await start($)
  expect(engine.standing()).toEqual(chosen)
})
