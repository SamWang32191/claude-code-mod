import type { EngineInterface, Register, RenderSurface, ThemeResult } from 'claude-code'

import type { Theme } from './theme.js'
import { DEFAULT_THEME, THEMES } from './themes/index.js'

/** 這個 mod 的名稱，跟 plugin.json 的 name 一樣。 */
const PLUGIN = 'theme-switcher'
const COMMAND = 'look'
const PANE = 'look'
/** 這個 session 的選擇，重新載入 mod 後仍在。 */
const CHOICE = { plugin: 'theme-switcher', key: 'choice' } as const
/** 每個主題上次套用的時間，id 是主題的 name。 */
const APPLIED_AT = { plugin: 'theme-switcher', key: 'appliedAt' } as const
/** 跨 session 的選擇在 $.store 裡的鍵，給之後開始的 session 用。 */
const STORE_KEY = 'choice'

const APP_ONLY = '主題只在 Claude 桌面和手機 app 顯示。'

/** 會畫主題的畫面。 */
const DRAWS_THEMES: readonly RenderSurface[] = ['desktop', 'mobile']

/** 「不套主題」：回到 app 原本的外觀。它是一個選擇，但沒有內容，不算主題。 */
const NONE = { name: 'none', label: '不套主題' } as const

type Choice = Theme | typeof NONE

const isTheme = (choice: Choice): choice is Theme => choice !== NONE

/** 可以選的，照面板列出的順序。 */
const CHOICES: readonly Choice[] = [...THEMES, NONE]

const AVAILABLE = `可以選的：${CHOICES.map(({ name, label }) => `${label}（${name}）`).join('、')}。`

/** 給使用者看的、記進 log 的錯誤：哪個 mod、做什麼時出的錯、原因。 */
const describe = (error: unknown, what?: string) => [PLUGIN, what, String(error)].filter(part => part !== undefined).join(': ')

/** 接在 .catch 後面：錯誤只記進 log，不往外丟，結果當作沒有。 */
const logError = ($: EngineInterface, what?: string) => (error: unknown): undefined => {
  $.ui.log(describe(error, what))
}

/** 使用者打的字是哪個選擇：中文、英文都收，不分大小寫，忽略前後空白。 */
function choiceFromTyped(typed: string): Choice | undefined {
  const wanted = typed.trim().toLowerCase()

  return CHOICES.find(({ name, label }) => name === wanted || label === wanted)
}

/** 存起來的名稱是哪個選擇；沒選過，或選的已經不收錄了，就沒有。 */
function choiceFromStored(stored: unknown): Choice | undefined {
  return CHOICES.find(({ name }) => name === stored)
}

/**
 * 目前的選擇：先看這個 session 的，沒有才用跨 session 的，再沒有就是預設的那個。讀不到就當作沒選過。
 *
 * `held` 是這個 session 的選擇讀到的樣子，讀不到就沒有。
 */
async function readChoice($: EngineInterface) {
  const held = await $.state.get(CHOICE).catch(logError($))
  const choice =
    choiceFromStored(held?.value) ?? choiceFromStored(await $.store.get(STORE_KEY).catch(logError($))) ?? DEFAULT_THEME

  return { choice, held }
}

/**
 * 套用一個主題，狀態列只說這一次的結果。
 *
 * 舊版 app 不認得 style 時會整個丟錯，就退回沒有 style 的版本。
 * 連這個也被拒，就當作主題沒存起來，原因一樣從回傳值和狀態列說出來，不往外丟。
 */
async function apply($: EngineInterface, theme: Theme): Promise<ThemeResult> {
  // 先記下時間再送：主題一設上 app 就會來要場景，不等這裡收到結果。
  const before = await appliedAt($, theme)
  await recordAppliedAt($, theme, () => $.clock.now())

  const set: ThemeResult = await $.theme
    .set({ ...theme.ground, style: theme.style })
    .catch(async (error: unknown) => {
      logError($, theme.name)(error)
      return $.theme.set(theme.ground)
    })
    .catch((error: unknown) => ({ isDrawn: false, reason: describe(error) }))

  // 只有主題沒存起來才把原因放上狀態列；其他情況一律清掉，免得之前留下的舊訊息還掛著。
  $.ui.status(isStored(set) ? undefined : set.reason)

  // 沒設上的話，畫面上還是上一次的場景，時間也還給它。
  if (!isStored(set) && before !== undefined) {
    await recordAppliedAt($, theme, () => before)
  }

  return set
}

/** 這個主題上次套用的時間，毫秒；還沒套用過，或讀不到，就沒有。 */
async function appliedAt($: EngineInterface, theme: Theme): Promise<number | undefined> {
  const held = await $.state.get({ ...APPLIED_AT, id: theme.name }).catch(logError($, theme.name))

  return held?.value
}

/** 記下套用這個主題的時間。記不下來只影響場景上的日期，主題照樣要套用，所以不往外丟。 */
async function recordAppliedAt($: EngineInterface, theme: Theme, time: () => number | Promise<number>): Promise<void> {
  try {
    await $.state.set({ ...APPLIED_AT, id: theme.name }, await time())
  } catch (error) {
    logError($, theme.name)(error)
  }
}

/**
 * 主題有沒有存起來。純終端機沒有 client 會畫主題，這時 isDrawn 是 false 但帶著 requestId：
 * 主題已經存著，等桌面版或手機版連上就會畫，不算失敗。
 */
function isStored(set: ThemeResult): set is ThemeResult & { requestId: string } {
  return set.requestId !== undefined
}

/**
 * 清掉主題，狀態列只說這一次的結果；清不掉就回傳原因。
 *
 * 清掉了也是 isDrawn: false，所以只有丟錯才算失敗。
 * 不管是哪個 mod 設的主題都會清掉，只在使用者自己選了「不套主題」時呼叫。
 */
async function clear($: EngineInterface): Promise<string | undefined> {
  const failure = await $.theme.clear().then(
    () => undefined,
    (error: unknown) => describe(error),
  )
  $.ui.status(failure)

  return failure
}

/** 還在排隊的套用和切換。 */
let queue: Promise<unknown> = Promise.resolve()

/** 成功換過幾次。 */
let switches = 0

/**
 * 會動到主題和選擇的事一件一件做，前一件做完才開始：同時進行的話，最後生效的和記住的可能不是同一個。
 * 前一件出錯不會卡住後面的。排進來的事不能再等另一件排隊的事，會互相等。
 */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job)
  queue = result.catch(() => undefined)

  return result
}

/** session 開始：套用沿用的選擇。 */
function begin($: EngineInterface): Promise<void> {
  const before = switches

  return inTurn(async () => {
    // 排隊時使用者已經換好了，以他換的為準。
    if (switches !== before) return

    const { choice, held } = await readChoice($)
    // 固定這個 session 從哪個選擇開始，否則別的 session 之後換了主題，這裡重新載入時會跟著變。
    // 帶著版本寫：讀到之後有人換過，或這次讀不到但其實選過，都不會蓋掉。
    const pinned = await $.state.set(CHOICE, choice.name, { ifVersion: held?.version ?? 0 }).catch(logError($))
    // 讀到的是換之前的：換的那一次已經套用好了。
    if (held !== undefined && pinned?.isSet === false) return

    if (isTheme(choice)) {
      await apply($, choice)
    } else {
      // 不設，也不清：清了會連別的 mod 設的主題一起清掉。只清掉狀態列上之前留下的訊息。
      $.ui.status(undefined)
    }
  })
}

/** 換一次的結果。 */
type Switched = {
  /** 給使用者看的一行結果。 */
  text: string
  /** 換成功了，但沒有全部記住；原因在 text 裡。 */
  isForgotten: boolean
  /** 主題存起來了，但還沒有 app 會畫。 */
  isWaiting: boolean
}

/** 換到一個選擇：連按幾個時，最後生效的和記住的才會是最後按的那一個。 */
const switchTo = ($: EngineInterface, choice: Choice): Promise<Switched> => inTurn(() => switchNow($, choice))

/** 換到一個選擇；主題真的存起來或清掉後，才更新兩層選擇。 */
async function switchNow($: EngineInterface, choice: Choice): Promise<Switched> {
  let isWaiting = false
  let failure: string | undefined

  if (isTheme(choice)) {
    const set = await apply($, choice)
    if (isStored(set)) isWaiting = !set.isDrawn
    else failure = set.reason
  } else {
    failure = await clear($)
  }
  if (failure !== undefined) {
    return { text: `沒有換成「${choice.label}」：${failure}。`, isForgotten: false, isWaiting }
  }
  switches += 1

  // 兩層各記各的，一層寫不進去不影響另一層：畫面已經換了，能記住多少就記多少。
  const forgotten = [
    await failureOf($, $.state.set(CHOICE, choice.name), '面板的標記不會動，這個對話重新載入後可能換回之前的'),
    await failureOf($, $.store.set(STORE_KEY, choice.name), '新的對話不會沿用'),
  ].filter(line => line !== undefined)
  const warning = forgotten.length === 0 ? '' : `但沒有記住，${forgotten.join('；')}。`

  return { text: `已換成「${choice.label}」。${warning}`, isForgotten: warning !== '', isWaiting }
}

/** 寫不進去時，給使用者看的後果和原因；寫進去了就沒有。 */
async function failureOf($: EngineInterface, write: Promise<unknown>, consequence: string): Promise<string | undefined> {
  try {
    await write
  } catch (error) {
    logError($)(error)
    return `${consequence}：${String(error)}`
  }
}

/** 按了面板上的按鈕。面板沒有地方回話，狀態列換成功就要清掉，所以沒記住時跳一則通知。 */
async function press($: EngineInterface, choice: Choice): Promise<void> {
  const { text, isForgotten } = await switchTo($, choice)
  if (isForgotten) $.ui.toast(text)
}

/** `/look` 後面打了什麼，就回什麼；沒有 app 會畫主題時，每一種回覆都說明主題只在 app 顯示。 */
async function answer($: EngineInterface, typed: string): Promise<string> {
  const choice = choiceFromTyped(typed)
  let text: string
  let isWaiting = false

  if (typed.trim() === '') {
    text = await openPanel($)
  } else if (choice === undefined) {
    text = `沒有「${typed.trim()}」這個主題。${AVAILABLE}`
  } else {
    ;({ text, isWaiting } = await switchTo($, choice))
  }
  const isInApp = (await $.session.surfaces()).some(surface => DRAWS_THEMES.includes(surface))

  return isWaiting || !isInApp ? `${text}${APP_ONLY}` : text
}

/** 打開面板；打不開就列出名稱，讓人改用 `/look <名稱>`。回傳給使用者看的一行結果。 */
async function openPanel($: EngineInterface): Promise<string> {
  const isPlaced = await $.ui.open({ id: PANE, title: '主題' }).then(
    opened => opened.isPlaced,
    logError($),
  )

  return isPlaced ? '在面板選一個主題，按了就換。' : `面板打不開，請改用 /${COMMAND} <名稱>。${AVAILABLE}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await begin($)
    await $.command
      .register({
        name: COMMAND,
        description: '換主題：不帶名稱時打開面板',
        argumentHint: '[主題名稱]',
        // Claude 回覆途中也能換。
        immediate: true,
      })
      .catch(logError($, `/${COMMAND}`))

    return next(e)
  })

  // isTextDisplayOnly：回覆只給使用者看，不佔 Claude 的對話內容。
  on('command.run', { command: COMMAND }, async ($, e) => ({ text: await answer($, e.args), isTextDisplayOnly: true }))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const { choice: current } = await readChoice($)

    return (
      <Box flexDirection="column" gap={1}>
        {CHOICES.map(choice => (
          <Button
            key={choice.name}
            label={choice === current ? `${choice.label}（目前）` : choice.label}
            variant={choice === current ? 'primary' : 'secondary'}
            onPress={() => press($, choice)}
          />
        ))}
        <Text dimColor>也可以輸入 /{COMMAND} {'<名稱>'}，例如 /{COMMAND} {current.name}</Text>
      </Box>
    )
  })

  // e.props 說的就是現在生效的背景，照它找場景；改看記住的選擇，會在主題剛換、選擇還沒記下時對不上。
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const theme = e.props.plugin === PLUGIN ? THEMES.find(({ scene }) => scene?.name === e.props.scene) : undefined

    if (theme?.scene === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Shader, Svg } = $.ui.resolve(e)
    const at = await appliedAt($, theme)
    const still = <Svg {...theme.scene.draw({ surface: e.surface, appliedAt: at === undefined ? undefined : new Date(at) })} />

    return theme.scene.play?.(Shader, still) ?? still
  })
}
