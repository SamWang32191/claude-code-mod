import type { Register, ThemeMessageRule, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// 白天是米黃色的筆記本紙，晚上是檯燈下的同一本筆記本。
const { theme, problems } = makeColors({
  label: '紙本筆記',
  // 鋼筆藍、紅筆、綠色螢光筆、琥珀色便利貼、紫色鉛筆
  roles: { accent: '#2f5d8c', danger: '#b3392f', success: '#4e7d3a', warning: '#a86f14', pro: '#6d4f94' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#efe6d3',
        'surface-1': '#f4ecdc',
        'surface-2': '#faf5e9',
        'text-primary': '#2a241d',
        'text-secondary': '#544a3d',
        'text-muted': '#6a5f50',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#1f1a15',
        'surface-1': '#28221b',
        'surface-2': '#312a22',
        'surface-3': '#3a3229',
        'text-primary': '#f0e7d7',
        'text-secondary': '#cfc4b2',
        'text-muted': '#aca08d',
      },
    },
  },
})

// 你的訊息是一張便利貼：亮色是淡黃，暗色是檯燈下的舊黃紙。
const colors: typeof theme = {
  ...theme,
  inputs: {
    light: { ...theme.inputs.light, 'bg-user-message': '#f7e7a6', 'text-user-message': '#2a241d' },
    dark: { ...theme.inputs.dark, 'bg-user-message': '#3f3524', 'text-user-message': '#f0e7d7' },
  },
}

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
    // 開發時用：如果配色會讓桌面版整套不畫，用 toast 提醒。
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    // 舊版 app 不認得 style 時會整個丟錯，就退回只有顏色和底紋的版本。
    const set = await $.theme.set(LOOK).catch(async (error: unknown) => {
      $.ui.log(`paper-notebook: ${String(error)}`)
      return $.theme.set(GROUND)
    })

    // 純終端機沒有 client 會畫主題，這時 isDrawn 是 false 但帶著 requestId：
    // 主題已經存著，等桌面版或手機版連上就會畫，不算問題，不上狀態列。
    // 只有主題沒存起來（沒有 requestId）才把原因放上狀態列；
    // 其他情況一律清掉，免得 reload 前留下的舊訊息還掛著。
    const stands = set.isDrawn || set.requestId !== undefined
    $.ui.status(stands ? undefined : set.reason)

    return next(e)
  })
}
