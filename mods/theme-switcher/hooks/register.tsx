import type { EngineInterface, Register, RenderSurface, ThemeResult } from 'claude-code'

import type { Theme } from './theme.js'
import { DEFAULT_THEME, THEMES } from './themes/index.js'

/** 這個 mod 的名稱，跟 plugin.json 的 name 一樣。 */
const PLUGIN = 'theme-switcher'
const COMMAND = 'look'
const PANE = 'look'
const CHOICE = { plugin: 'theme-switcher', key: 'choice' } as const
const APPLIED_AT = { plugin: 'theme-switcher', key: 'appliedAt' } as const

const APP_ONLY = '主題只在 Claude 桌面和手機 app 顯示。'

/** 會畫主題的畫面。 */
const DRAWS_THEMES: readonly RenderSurface[] = ['desktop', 'mobile']

const AVAILABLE = `可用的主題：${THEMES.map(({ name, label }) => `${label}（${name}）`).join('、')}。`

/** 使用者打的名稱是哪個主題：中文、英文都收，不分大小寫，忽略前後空白。 */
function themeCalled(typed: string): Theme | undefined {
  const wanted = typed.trim().toLowerCase()

  return THEMES.find(({ name, label }) => name === wanted || label === wanted)
}

/** 這個 session 目前選的主題；沒選過，或選的已經不收錄了，就是預設的那個。 */
async function chosen($: EngineInterface): Promise<Theme> {
  const { value } = await $.state.get(CHOICE)

  return THEMES.find(({ name }) => name === value) ?? DEFAULT_THEME
}

/**
 * 套用一個主題，狀態列只說這一次的結果。
 *
 * 舊版 app 不認得 style 時會整個丟錯，就退回沒有 style 的版本。
 * 連這個也被拒，就當作主題沒存起來，原因一樣從回傳值和狀態列說出來，不往外丟。
 */
async function apply($: EngineInterface, theme: Theme): Promise<ThemeResult> {
  // 先記下時間再送：主題一設上 app 就會來要場景，不等這裡收到結果。
  const at = { ...APPLIED_AT, id: theme.name }
  const { value: before } = await $.state.get(at)
  const { version } = await $.state.set(at, await $.clock.now())

  const set: ThemeResult = await $.theme
    .set({ ...theme.ground, style: theme.style })
    .catch(async (error: unknown) => {
      $.ui.log(`${PLUGIN}: ${theme.name}: ${String(error)}`)
      return $.theme.set(theme.ground)
    })
    .catch((error: unknown) => ({ isDrawn: false, reason: `${PLUGIN}: ${String(error)}` }))

  // 只有主題沒存起來才把原因放上狀態列；其他情況一律清掉，免得之前留下的舊訊息還掛著。
  $.ui.status(isStored(set) ? undefined : set.reason)

  // 沒設上的話，畫面上還是上一次的場景，時間也還給它；這段時間又套用過一次就不動。
  if (!isStored(set) && before !== undefined) {
    await $.state.set(at, before, { ifVersion: version })
  }

  return set
}

/**
 * 主題有沒有存起來。純終端機沒有 client 會畫主題，這時 isDrawn 是 false 但帶著 requestId：
 * 主題已經存著，等桌面版或手機版連上就會畫，不算失敗。
 */
function isStored(set: ThemeResult): set is ThemeResult & { requestId: string } {
  return set.requestId !== undefined
}

/** 換到一個主題；真的存起來後才記成這個 session 的選擇。回傳給使用者看的一行結果。 */
async function switchTo($: EngineInterface, theme: Theme): Promise<string> {
  const set = await apply($, theme)

  if (!isStored(set)) {
    return `沒有換成${theme.label}：${set.reason}`
  }
  await $.state.set(CHOICE, theme.name)

  return `已換成${theme.label}。${set.isDrawn ? '' : APP_ONLY}`
}

/** `/look` 後面打了什麼，就回什麼。 */
async function answer($: EngineInterface, typed: string): Promise<string> {
  if (typed.trim() === '') {
    return openPanel($)
  }
  const theme = themeCalled(typed)

  return theme === undefined ? `沒有「${typed.trim()}」這個主題。${AVAILABLE}` : switchTo($, theme)
}

/** 打開面板；打不開就列出名稱，讓人改用 `/look <名稱>`。回傳給使用者看的一行結果。 */
async function openPanel($: EngineInterface): Promise<string> {
  const isPlaced = await $.ui.open({ id: PANE, title: '主題' }).then(
    opened => opened.isPlaced,
    (error: unknown) => {
      $.ui.log(`${PLUGIN}: ${String(error)}`)
      return false
    },
  )
  const isInApp = (await $.session.surfaces()).some(surface => DRAWS_THEMES.includes(surface))
  const reply = isPlaced ? '在面板選一個主題，按了就換。' : `面板打不開，請改用 /${COMMAND} <名稱>。${AVAILABLE}`

  return `${reply}${isInApp ? '' : APP_ONLY}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await apply($, await chosen($))
    await $.command
      .register({
        name: COMMAND,
        description: '換主題：不帶名稱時打開面板',
        argumentHint: '[主題名稱]',
        // Claude 回覆途中也能換。
        immediate: true,
      })
      .catch((error: unknown) => $.ui.log(`${PLUGIN}: /${COMMAND}: ${String(error)}`))

    return next(e)
  })

  // isTextDisplayOnly：回覆只給使用者看，不佔 Claude 的對話內容。
  on('command.run', { command: COMMAND }, async ($, e) => ({ text: await answer($, e.args), isTextDisplayOnly: true }))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const current = await chosen($)

    return (
      <Box flexDirection="column" gap={1}>
        {THEMES.map(theme => (
          <Button
            key={theme.name}
            label={theme === current ? `${theme.label}（目前）` : theme.label}
            variant={theme === current ? 'primary' : 'secondary'}
            onPress={() => switchTo($, theme)}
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

    const { Svg } = $.ui.resolve(e)
    const { value: appliedAt } = await $.state.get({ ...APPLIED_AT, id: theme.name })

    return <Svg {...theme.scene.draw({ surface: e.surface, appliedAt: appliedAt === undefined ? undefined : new Date(appliedAt) })} />
  })
}
