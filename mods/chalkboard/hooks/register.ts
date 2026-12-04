import type { Register, ThemeMessageRule, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// 晚上是教室裡的墨綠黑板，白天是會議室的白板。
const { theme, problems } = makeColors({
  label: '黑板',
  light: {
    // 白板馬克筆：藍、紅、綠、橘黃、紫
    roles: { accent: '#1f5fae', danger: '#c0322b', success: '#2f7d3a', warning: '#9a6508', pro: '#6b44a8' },
    gray: {
      anchors: {
        'surface-0': '#f3f4f2',
        'surface-1': '#f7f8f6',
        'surface-2': '#fcfdfc',
        'text-primary': '#1d2126',
        'text-secondary': '#454b52',
        'text-muted': '#5f666d',
      },
    },
  },
  dark: {
    // 彩色粉筆：粉藍、粉紅、粉綠、粉黃、粉紫
    roles: { accent: '#7fb3d9', danger: '#e88a80', success: '#9ccc84', warning: '#e8c86a', pro: '#b89ad6' },
    gray: {
      anchors: {
        'surface-0': '#1c2722',
        'surface-1': '#212d27',
        'surface-2': '#26332c',
        'surface-3': '#2b3931',
        'text-primary': '#e8e6dc',
        'text-secondary': '#c2c7bb',
        'text-muted': '#a7b0a2',
      },
    },
  },
})

// 你的訊息：黑板上用粉筆圈起來、擦得比較亮的一塊；白板上是一張淡黃磁鐵貼。
const colors: typeof theme = {
  ...theme,
  inputs: {
    light: { ...theme.inputs.light, 'bg-user-message': '#fbeea0', 'text-user-message': '#1d2126' },
    dark: { ...theme.inputs.dark, 'bg-user-message': '#2e3e35', 'text-user-message': '#f1efe6' },
  },
}

// 板面底色，加上幾道稀疏、淡淡的粉筆擦痕（每 160pt 重複一次）。
const GROUND: ThemeSetArgs = {
  colors,
  backdrop: {
    vector: {
      viewBox: 160,
      size: [160, 160],
      repeat: true,
      paths: [
        { d: 'M0 0H160V160H0Z', color: 'surface-0' },
        { d: 'M14 38L62 22L63 25L15 41Z', color: 'border' },
        { d: 'M96 92L150 70L151 73L97 95Z', color: 'border' },
        { d: 'M30 136L70 124L71 126L31 138Z', color: 'border' },
      ],
    },
  },
}

const NOTE: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  radius: 6,
  padding: 14,
  shadow: { y: 1, blur: 4, color: '#0000001f' },
}

const LOOK: ThemeSetArgs = {
  ...GROUND,
  style: {
    Text: { fontSize: 16, lineHeight: 26 },
    Heading: { fontWeight: 'semibold' },
    UserMessage: NOTE,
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
    // 開發時用：如果配色會讓桌面版整套不畫，用 toast 提醒。
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    // 舊版 app 不認得 style 時會整個丟錯，就退回只有顏色和底紋的版本。
    const set = await $.theme.set(LOOK).catch(async (error: unknown) => {
      $.ui.log(`chalkboard: ${String(error)}`)
      return $.theme.set(GROUND)
    })

    // 純終端機沒有 client 會畫主題（isDrawn 為 false 但有 requestId），不算問題。
    // 只有主題沒存起來才把原因放上狀態列，其他情況清掉舊訊息。
    const stands = set.isDrawn || set.requestId !== undefined
    $.ui.status(stands ? undefined : set.reason)

    return next(e)
  })
}
