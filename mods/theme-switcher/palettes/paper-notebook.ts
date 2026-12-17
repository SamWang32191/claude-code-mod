import type { Palette } from '../../../scripts/gen-colors.ts'

// 紙本筆記的配色。這個檔不會被 mod 載入：`bun run gen` 用它算出 hooks/themes/paper-notebook/colors.gen.ts。
// 白天是米黃色的筆記本紙，晚上是檯燈下的同一本筆記本。
export default {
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
  // 你的訊息是一張便利貼：亮色是淡黃，暗色是檯燈下的舊黃紙。
  messages: {
    light: { 'bg-user-message': '#f7e7a6', 'text-user-message': '#2a241d' },
    dark: { 'bg-user-message': '#3f3524', 'text-user-message': '#f0e7d7' },
  },
} satisfies Palette
