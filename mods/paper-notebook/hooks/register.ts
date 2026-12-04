import type { Register, ThemeMessageRule, ThemeResult, ThemeSetArgs } from 'claude-code'

import { colors } from './colors.gen.js'

// 點陣筆記本：紙色底，每 20pt 一個淡淡的墨點。
const GROUND: ThemeSetArgs = {
  colors,
  backdrop: {
    vector: {
      viewBox: 20,
      size: [20, 20],
      repeat: true,
      paths: [
        { d: 'M0 0H20V20H0Z', color: 'surface-0' },
        { d: 'M9 10a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z', color: 'border-strong' },
      ],
    },
  },
}

const NOTE: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  radius: 2,
  padding: 14,
  shadow: { y: 2, blur: 6, color: '#00000026' },
}

const LOOK: ThemeSetArgs = {
  ...GROUND,
  style: {
    Text: { fontFamily: ['serif'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['serif'], fontWeight: 'semibold' },
    UserMessage: [
      { ...NOTE, rotate: -1 },
      { ...NOTE, rotate: 0.8 },
      { ...NOTE, rotate: -0.4 },
    ],
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderColor: 'border',
      radius: 4,
      paddingX: 8,
    },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // 舊版 app 不認得 style 時會整個丟錯，就退回只有顏色和底紋的版本。
    // 連這個也被拒，就當作主題沒存起來：照樣把原因寫上狀態列、照樣往下走，
    // 不然 hook 會被跳過，reload 前留下的舊訊息就一直掛著。
    const set: ThemeResult = await $.theme
      .set(LOOK)
      .catch(async (error: unknown) => {
        $.ui.log(`paper-notebook: ${String(error)}`)
        return $.theme.set(GROUND)
      })
      .catch((error: unknown) => ({ isDrawn: false, reason: `paper-notebook: ${String(error)}` }))

    // 純終端機沒有 client 會畫主題，這時 isDrawn 是 false 但帶著 requestId：
    // 主題已經存著，等桌面版或手機版連上就會畫，不算問題，不上狀態列。
    // 只有主題沒存起來（沒有 requestId）才把原因放上狀態列；
    // 其他情況一律清掉，免得 reload 前留下的舊訊息還掛著。
    const stands = set.isDrawn || set.requestId !== undefined
    $.ui.status(stands ? undefined : set.reason)

    return next(e)
  })
}
