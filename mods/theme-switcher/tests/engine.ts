import type { CommandSpec, On, RenderSurface, ThemeResult, ThemeSetArgs, UiOpenResult } from 'claude-code'
import { type Engine, mock } from 'claude-code/testing'

/** $.theme.set 一次呼叫的結果。refused 是直接丟錯，例如舊版 app 不認得 style。 */
export type Outcome = 'drawn' | 'waiting' | 'lost' | 'refused'

export const OUTCOMES: readonly Outcome[] = ['drawn', 'waiting', 'lost', 'refused']

/** 設一次主題會遇到的結果：先設完整外觀，被拒才退回沒有 style 的版本。 */
export const ATTEMPTS: readonly (readonly Outcome[])[] = OUTCOMES.flatMap(look =>
  look === 'refused' ? OUTCOMES.map(ground => [look, ground]) : [[look]],
)

/** 這一輪的主題有沒有存起來：畫出來了，或存著等 app 連上。 */
export const isStored = (attempt: readonly Outcome[]) => attempt.at(-1) === 'drawn' || attempt.at(-1) === 'waiting'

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

/**
 * 站在 mod 底下的引擎：記下 mod 送出的東西，$.theme.set 照 `plan` 排好的結果回答（沒排就是畫出來了）。
 * 時鐘從 `now` 開始，之後只能往後撥。
 */
export function engineOn(on: On, now = new Date(2026, 11, 4, 12)) {
  const clock = mock.clock(on, { now: now.getTime() })
  const sets: ThemeSetArgs[] = []
  const status: (string | undefined)[] = []
  const commands: CommandSpec[] = []
  const opened: string[] = []
  const world: {
    surfaces: RenderSurface[]
    register?: { deny: string }
    open: () => { value: UiOpenResult } | { deny: string }
    /** $.theme.set 收到主題、還沒回答前做的事，例如 app 這時就來要場景。 */
    whileSetting?: () => Promise<void>
  } = {
    surfaces: ['desktop'],
    open: () => ({ value: { isPlaced: true } }),
  }
  let pending: { outcome: Outcome; reason: string }[] = []
  let continued = 0
  // 固定種子的亂數：原因的字每次都不同，失敗時又能重現。
  let state = 20261204

  on('theme.set', async (_, e) => {
    sets.push(e)
    await world.whileSetting?.()
    const { outcome, reason } = pending.shift() ?? { outcome: 'drawn', reason: '' }

    // 引擎拒絕這次呼叫：mod 的 $.theme.set 會帶著原因 reject。
    return outcome === 'refused' ? { deny: reason } : { value: answer(outcome, reason) }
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
  on('session.surfaces', () => ({ value: world.surfaces }))
  on('command.register', (_, e) => {
    commands.push(e)
    return world.register ?? { value: { command: e.name } }
  })
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return world.open()
  })
  on('session.attach', (_, e) => ({ clientId: e.clientId }))

  return {
    /** 現在時間，測試可以往後撥。 */
    clock,
    /** mod 送出的每一個主題。 */
    sets,
    /** 狀態列寫過的每一句。 */
    status,
    /** 登記過的指令。 */
    commands,
    /** 開過的面板。 */
    opened,
    /** 連著哪些畫面、指令登記得上嗎、面板打不打得開；測試可以改。 */
    world,
    /** session.start 往下走了幾次。 */
    continued: () => continued,
    /** 排好接下來幾次 $.theme.set 的結果，回傳各自的原因。 */
    plan(attempt: readonly Outcome[]): string[] {
      pending = attempt.map(outcome => {
        state = (state * 1103515245 + 12345) % 2 ** 31
        return { outcome, reason: `主題沒畫出來 #${state.toString(36)}` }
      })
      return pending.map(({ reason }) => reason)
    },
  }
}

/** 使用者送出 `/look <args>`，回傳看到的回覆。 */
export async function look($: Engine, args = ''): Promise<string> {
  const { text } = await $.command.run({
    command: 'look',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })

  return text ?? ''
}

export const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
