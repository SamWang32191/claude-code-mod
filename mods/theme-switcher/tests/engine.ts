import type { CommandSpec, On, RenderSurface, ThemeResult, ThemeSetArgs, UiOpenResult } from 'claude-code'
import { type Engine, mock } from 'claude-code/testing'

import { THEMES } from '../hooks/themes/index.js'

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

/** 規格裡「不套主題」的名稱。 */
export const NONE = { name: 'none', label: '不套主題' } as const

/**
 * 站在 mod 底下的引擎：記下 mod 送出的東西，$.theme.set 照 `plan` 排好的結果回答（沒排就是畫出來了）。
 * 時鐘從 `now` 開始，之後只能往後撥。
 */
export function engineOn(on: On, now = new Date(2026, 11, 4, 12)) {
  const clock = mock.clock(on, { now: now.getTime() })
  const sets: ThemeSetArgs[] = []
  const status: (string | undefined)[] = []
  const toasts: string[] = []
  const commands: CommandSpec[] = []
  const opened: string[] = []
  const world: {
    surfaces: RenderSurface[]
    register?: { deny: string }
    storeGet?: { deny: string }
    storeSet?: { deny: string }
    clear?: { deny: string }
    open: () => { value: UiOpenResult } | { deny: string }
    /** $.theme.set 收到主題、還沒回答前做的事，例如 app 這時就來要場景。 */
    whileSetting?: () => Promise<void>
  } = {
    surfaces: ['desktop'],
    open: () => ({ value: { isPlaced: true } }),
  }
  const store = new Map<string, unknown>()
  let pending: { outcome: Outcome; reason: string }[] = []
  let continued = 0
  let clears = 0
  let standing: ThemeSetArgs | undefined
  // 固定種子的亂數：原因的字每次都不同，失敗時又能重現。
  let state = 20261204

  on('theme.set', async (_, e) => {
    sets.push(e)
    await world.whileSetting?.()
    const { outcome, reason } = pending.shift() ?? { outcome: 'drawn', reason: '' }

    if (isStored([outcome])) standing = e
    // 引擎拒絕這次呼叫：mod 的 $.theme.set 會帶著原因 reject。
    return outcome === 'refused' ? { deny: reason } : { value: answer(outcome, reason) }
  })
  on('theme.clear', () => {
    clears += 1
    if (world.clear !== undefined) return world.clear
    standing = undefined
    // 清掉了也是 isDrawn: false，沒有 requestId。
    return { value: { isDrawn: false, reason: '主題清掉了' } }
  })
  on('ui.status', (_, e) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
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
  on('store.get', (_, e) => world.storeGet ?? { value: store.get(e.key) })
  on('store.set', (_, e) => {
    if (world.storeSet !== undefined) return world.storeSet
    store.set(e.key, e.value)
    return { value: undefined }
  })
  on('session.attach', (_, e) => ({ clientId: e.clientId }))

  return {
    /** 現在時間，測試可以往後撥。 */
    clock,
    /** mod 送出的每一個主題。 */
    sets,
    /** 狀態列寫過的每一句。 */
    status,
    /** 跳出過的通知。 */
    toasts,
    /** 登記過的指令。 */
    commands,
    /** 開過的面板。 */
    opened,
    /** 跨 session 的儲存區，所有 session 共用。 */
    store,
    /** 連著哪些畫面、指令登記得上嗎、儲存區讀寫得了嗎、主題清不清得掉、面板打不打得開；測試可以改。 */
    world,
    /** $.theme.clear 被叫了幾次。 */
    clears: () => clears,
    /** 現在生效的主題；沒有主題，或清掉了，就是 undefined。 */
    standing: () => standing,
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

/**
 * 同時開著的幾個 session：$.state 各有一份，儲存區共用。回傳 `as`，接下來的事都發生在那個 session 裡。
 *
 * 在同一個 session 裡再 start 一次就是重新載入 mod：它自己的變數不算數，只剩 $.state 裡的值。
 */
export function sessionsOn(on: On) {
  const sessions = new Map<string, Map<string, { value: unknown; version: number }>>()
  let now = ''
  const world: { stateGet?: { deny: string }; stateSet?: { deny: string } } = {}
  const nameOf = ({ key, id }: { key: string; id?: string }) => JSON.stringify([key, id])
  const held = (name: string) => sessions.get(now)?.get(name) ?? { value: undefined, version: 0 }

  on('state.get', (_, e) => world.stateGet ?? { value: held(nameOf(e)) as never })
  on('state.set', (_, e) => {
    if (world.stateSet !== undefined) return world.stateSet
    const { version } = held(nameOf(e))
    if (e.ifVersion !== undefined && e.ifVersion !== version) return { value: { isSet: false, version } }
    sessions.get(now)!.set(nameOf(e), { value: e.value, version: version + 1 })
    return { value: { isSet: true, version: version + 1 } }
  })

  return {
    /** $.state 讀寫得了嗎；測試可以改。 */
    world,
    as(name: string) {
      now = name
      if (!sessions.has(name)) sessions.set(name, new Map())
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

/**
 * 每個選擇換上之後生效的主題，從 `/look` 取得；「不套主題」是 undefined。
 * 換完會停在 `choices` 的最後一個。
 */
export async function looksOf($: Engine, { standing }: { standing: () => unknown }, choices: readonly { name: string }[] = THEMES) {
  const looks = new Map<string, unknown>()
  for (const { name } of choices) {
    await look($, name)
    looks.set(name, standing())
  }

  return looks
}

/** 掛上 Backdrop，等於 app 來要 `plugin` 的這個場景。 */
export const mountBackdrop = ($: Engine, scene: string, surface: 'desktop' | 'mobile', plugin = 'theme-switcher') =>
  $.ui.mount({
    plugin: 'theme-switcher',
    component: 'Backdrop',
    surface,
    props: { scene, plugin, glass: { blur: 0, opacity: 0 } },
  })

/** app 畫這個場景時收到的 Svg；這個 mod 沒有畫就是 undefined。 */
export async function backdropOf(...asked: Parameters<typeof mountBackdrop>) {
  const ui = await mountBackdrop(...asked)
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()

  return svg?.props
}

/** 掛上 `/look` 打開的面板。 */
export const mountPanel = ($: Engine, requestId: string, surface: RenderSurface = 'desktop') =>
  $.ui.mount({
    plugin: 'theme-switcher',
    component: 'Pane',
    requestId,
    surface,
    props: {
      title: '主題',
      isFocused: false,
      bodyColumns: 40,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  })

export const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
