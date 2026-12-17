import { expect, test } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'
import { ATTEMPTS, engineOn, isStored, look } from './engine.js'

// 歷來修過的狀態列 bug，改寫成「$.theme.set 不管回什麼都成立」的性質，窮舉每一種結果：
//
// - 4412776：reload 之後，上一次留下的「主題沒畫出來」還掛在狀態列。
//   → 每次 session.start 都恰好寫一次狀態列，上一次的字一定被這一次蓋掉。
// - fef6db7：純終端機（isDrawn: false 但帶著 requestId）也把原因放上狀態列。
//   → 只有主題沒存起來時狀態列才有字，而且寫的是這一次的原因。
// - fef6db7：session.attach 清狀態列，app 一連上就把真正的錯誤清掉。
//   → app 連上時，狀態列不動。
for (const { name, label } of THEMES) {
  test(`${label}：每次 session.start 之後，狀態列只說這一次的結果；app 連上時不動`, async ($, on) => {
    const engine = engineOn(on)
    const { sets, status } = engine
    await look($, name)
    const chosen = sets.at(-1)

    // 每一種「上一次 → 這一次」都走一遍，上一次的狀態列就是 reload 前留下來的。
    for (const before of ATTEMPTS) {
      for (const now of ATTEMPTS) {
        for (const start of [before, now]) {
          const reasons = engine.plan(start)
          const [setsBefore, statusBefore, continuedBefore] = [sets.length, status.length, engine.continued()]

          await $.session.start({ cwd: '/', surface: null, isInteractive: true })

          const where = `${before.join('→')} 然後 ${now.join('→')}，這次是 ${start.join('→')}`
          const setsNow = sets.slice(setsBefore)
          const written = status.slice(statusBefore)

          // 先試完整外觀；被拒才試一次同樣的東西、只少了 style。
          expect(setsNow.length, where).toBe(start.length)
          expect(setsNow[0], where).toEqual(chosen)
          expect(setsNow[0]?.style, where).toBeDefined()
          if (setsNow[1] !== undefined) {
            const { style: _, ...ground } = setsNow[0]!
            expect(setsNow[1], where).toEqual(ground)
            expect(setsNow[1].style, where).toBeUndefined()
          }

          // 狀態列恰好寫一次，所以上一次的字一定被蓋掉。
          expect(written.length, where).toBe(1)

          if (isStored(start)) {
            expect(written[0], where).toBeUndefined()
          } else if (start.at(-1) === 'lost') {
            expect(written[0], where).toBe(reasons.at(-1))
          } else {
            // 兩次都被拒：主題完全沒設上，要說出被拒的原因。
            expect(written[0], where).toContain(reasons.at(-1))
          }

          // 不管主題怎樣，session.start 都要往下走。
          expect(engine.continued(), where).toBe(continuedBefore + 1)

          // app 之後才連上：狀態列不動，真正的錯誤不會被清掉。
          for (const surface of ['desktop', 'mobile'] as const) {
            await $.session.attach({ surface, clientId: `${surface}-1` })
          }
          expect(status.length, where).toBe(statusBefore + 1)
        }
      }
    }
  })
}
