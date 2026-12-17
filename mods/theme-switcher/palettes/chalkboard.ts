import type { Palette } from '../../../scripts/gen-colors.ts'

// 黑板的配色。這個檔不會被 mod 載入：`bun run gen` 用它算出 hooks/themes/chalkboard/colors.gen.ts。
// 小時候教室裡的墨綠黑板：只有暗色一套，不管 app 是亮是暗都是黑板。
export default {
  label: '黑板',
  only: 'dark',
  dark: {
    // 彩色粉筆：黃、紅、綠、橘、藍
    roles: { accent: '#f0d36a', danger: '#f08c86', success: '#a8d48e', warning: '#f2a65e', pro: '#8ec5ea' },
    gray: {
      anchors: {
        'surface-0': '#1c3327',
        'surface-1': '#20372a',
        'surface-2': '#233b2e',
        'surface-3': '#243c2f',
        'text-primary': '#f1efe7',
        'text-secondary': '#d3d9cf',
        'text-muted': '#b2c0b3',
      },
    },
  },
  // 你的訊息：板擦剛擦過、比較亮的一塊，再用粉筆框起來。
  messages: {
    dark: { 'bg-user-message': '#243d2c', 'text-user-message': '#f4f2ea' },
  },
} satisfies Palette
