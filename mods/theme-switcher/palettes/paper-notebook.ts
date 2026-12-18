import type { Palette } from '../../../scripts/gen-colors.ts'

// 紙本筆記的配色。這個檔不會被 mod 載入：`bun run gen` 用它算出 hooks/themes/paper-notebook/colors.gen.ts。
// 米黃色的筆記本紙：只有亮色一套，不管 app 是亮是暗都是白天的筆記本。
export default {
  label: '紙本筆記',
  only: 'light',
  light: {
    // 鋼筆藍、紅筆、綠色螢光筆、琥珀色便利貼、紫色鉛筆
    roles: { accent: '#2f5d8c', danger: '#b3392f', success: '#4e7d3a', warning: '#a86f14', pro: '#6d4f94' },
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
  // 你的訊息是一張淡黃色的便利貼。
  messages: {
    light: { 'bg-user-message': '#f7e7a6', 'text-user-message': '#2a241d' },
  },
} satisfies Palette
