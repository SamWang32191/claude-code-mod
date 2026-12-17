import type { Register, ThemeResult, ThemeSetArgs } from 'claude-code'

import { colors } from './colors.gen.js'
import { RAINY_WINDOW } from './scene.js'

const SCENE = 'rainy-window-night'

const GROUND: ThemeSetArgs = {
  colors,
  // 整個視窗是同一面玻璃：app 的側邊欄、標題列、對話區都不再加毛玻璃，
  // 燈光的模糊由場景自己畫，才不會在面板交界看到接縫。
  backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } },
}

const LOOK: ThemeSetArgs = {
  ...GROUND,
  style: {
    Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
    // 紙片：整片冷色裡唯一的暖色，擺正，邊緣帶一點檯燈的光。
    UserMessage: {
      backgroundColor: 'bg-user-message',
      color: 'text-user-message',
      radius: 5,
      paddingX: 18,
      paddingY: 14,
      shadow: { y: 2, blur: 14, color: '#f0a04b33' },
    },
    AssistantMessage: {
      backgroundColor: 'bg-assistant-message',
      color: 'text-assistant-message',
      radius: 12,
      borderWidth: 0,
      paddingX: 18,
      paddingY: 14,
    },
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderWidth: 0,
      radius: 8,
      paddingX: 10,
    },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // 舊版 app 不認得 style 時會整個丟錯，就退回只有顏色和場景的版本。
    // 連這個也被拒，就當作主題沒存起來：照樣把原因寫上狀態列、照樣往下走，
    // 不然 hook 會被跳過，reload 前留下的舊訊息就一直掛著。
    const set: ThemeResult = await $.theme
      .set(LOOK)
      .catch(async (error: unknown) => {
        $.ui.log(`rainy-window: ${String(error)}`)
        return $.theme.set(GROUND)
      })
      .catch((error: unknown) => ({ isDrawn: false, reason: `rainy-window: ${String(error)}` }))

    // 純終端機沒有 client 會畫主題（isDrawn 為 false 但有 requestId），不算問題。
    // 只有主題沒存起來才把原因放上狀態列，其他情況清掉舊訊息。
    const stands = set.isDrawn || set.requestId !== undefined
    $.ui.status(stands ? undefined : set.reason)

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.scene !== SCENE || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    // isInteractive：desktop 才會把場景放進能播動畫的框，不然只當一張圖畫；場景本身不理滑鼠。
    return <Svg source={RAINY_WINDOW} alt="雨夜的玻璃窗，幾顆水珠慢慢往下滑，後面是模糊的城市燈光" isInteractive />
  })
}
