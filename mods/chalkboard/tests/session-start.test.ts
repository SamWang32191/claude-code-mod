import type { ThemeResult, ThemeSetArgs } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// 和 paper-notebook、rainy-window 的同名測試是同一組性質：三個 mod 的 session.start 是同一套寫法，
// 測試又不能 import mod 資料夾以外的檔案，所以各留一份。改一份時三份一起改。
//
// 歷來修過的狀態列 bug，改寫成「$.theme.set 不管回什麼都成立」的性質，窮舉每一種結果：
//
// - 4412776：reload 之後，上一次留下的「主題沒畫出來」還掛在狀態列。
//   → 每次 session.start 都恰好寫一次狀態列，上一次的字一定被這一次蓋掉。
// - fef6db7：純終端機（isDrawn: false 但帶著 requestId）也把原因放上狀態列。
//   → 只有主題沒存起來時狀態列才有字，而且寫的是這一次的原因。
// - fef6db7：session.attach 清狀態列，app 一連上就把真正的錯誤清掉。
//   → app 連上時，狀態列不動。

/** $.theme.set 一次呼叫的結果。refused 是直接丟錯，例如舊版 app 不認得 style。 */
type Outcome = 'drawn' | 'waiting' | 'lost' | 'refused'

const OUTCOMES: readonly Outcome[] = ['drawn', 'waiting', 'lost', 'refused']

/** 一次 session.start 會遇到的結果：先設完整外觀，被拒才退回只有顏色和底紋的版本。 */
const STARTS: readonly (readonly Outcome[])[] = OUTCOMES.flatMap(look =>
  look === 'refused' ? OUTCOMES.map(ground => [look, ground]) : [[look]],
)

function answer(outcome: Exclude<Outcome, 'refused'>, reason: string): ThemeResult {
  switch (outcome) {
    case 'drawn':
      return { isDrawn: true, requestId: 'theme-1' }
    case 'waiting':
      return { isDrawn: false, requestId: 'theme-1', reason }
    case 'lost':
      return { isDrawn: false, reason }
  }
}

/** 固定種子的亂數：原因的字每次都不同，失敗時又能重現。 */
function reasons(seed: number): () => string {
  let state = seed

  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return `主題沒畫出來 #${state.toString(36)}`
  }
}

test('每次 session.start 之後，狀態列只說這一次的結果；app 連上時不動', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 4, 12).getTime() })
  const nextReason = reasons(20261204)
  let pending: { outcome: Outcome; reason: string }[] = []
  const sets: ThemeSetArgs[] = []
  const status: (string | undefined)[] = []
  let continued = 0

  on('theme.set', (_, e) => {
    sets.push(e)
    const { outcome, reason } = pending.shift() ?? { outcome: 'drawn', reason: '' }

    // 引擎拒絕這次呼叫：mod 的 $.theme.set 會帶著原因 reject。
    if (outcome === 'refused') {
      return { deny: reason }
    }

    return { value: answer(outcome, reason) }
  })
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))
  on('session.start', (_, e) => {
    continued += 1
    return { cwd: e.cwd }
  })
  on('session.attach', (_, e) => ({ clientId: e.clientId }))

  // 每一種「上一次 → 這一次」都走一遍，上一次的狀態列就是 reload 前留下來的。
  for (const before of STARTS) {
    for (const now of STARTS) {
      for (const start of [before, now]) {
        pending = start.map(outcome => ({ outcome, reason: nextReason() }))
        const reasonsNow = pending.map(p => p.reason)
        const [setsBefore, statusBefore, continuedBefore] = [sets.length, status.length, continued]

        await $.session.start({ cwd: '/', surface: null, isInteractive: true })

        const label = `${before.join('→')} 然後 ${now.join('→')}，這次是 ${start.join('→')}`
        const setsNow = sets.slice(setsBefore)
        const written = status.slice(statusBefore)

        // 先試完整外觀；被拒才試一次同樣的東西、只少了 style。
        expect(setsNow.length, label).toBe(start.length)
        expect(setsNow[0]?.style, label).toBeDefined()
        if (setsNow[1] !== undefined) {
          const { style: _, ...ground } = setsNow[0]!
          expect(setsNow[1], label).toEqual(ground)
        }

        // 狀態列恰好寫一次，所以上一次的字一定被蓋掉。
        expect(written.length, label).toBe(1)

        const last = start.at(-1)!
        const reason = reasonsNow.at(-1)!
        if (last === 'drawn' || last === 'waiting') {
          expect(written[0], label).toBeUndefined()
        } else if (last === 'lost') {
          expect(written[0], label).toBe(reason)
        } else {
          // 兩次都被拒：主題完全沒設上，要說出被拒的原因。
          expect(written[0], label).toContain(reason)
        }

        // 不管主題怎樣，session.start 都要往下走。
        expect(continued, label).toBe(continuedBefore + 1)

        // app 之後才連上：狀態列不動，真正的錯誤不會被清掉。
        for (const surface of ['desktop', 'mobile'] as const) {
          await $.session.attach({ surface, clientId: `${surface}-1` })
        }
        expect(status.length, label).toBe(statusBefore + 1)
      }
    }
  }
})
