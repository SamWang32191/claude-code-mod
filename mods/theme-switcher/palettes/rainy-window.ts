import type { Palette } from '../../../scripts/gen-colors.ts'

// 雨窗的配色。這個檔不會被 mod 載入：`bun run gen` 用它算出 hooks/themes/rainy-window/colors.gen.ts。
// 深夜的玻璃窗：只有暗色一套，不管 app 是亮是暗都是雨夜。
export default {
  label: '雨窗',
  only: 'dark',
  dark: {
    // 街燈的琥珀橘、煞車燈的紅、號誌的綠、偏檸檬的黃（跟主色拉開）、霓虹的紫
    roles: { accent: '#f0a04b', danger: '#f07f78', success: '#8ccf9a', warning: '#e6d955', pro: '#b9a0f0' },
    gray: {
      anchors: {
        'surface-0': '#121a26',
        'surface-1': '#17202d',
        'surface-2': '#1b2533',
        'surface-3': '#1e2937',
        'text-primary': '#e9edf2',
        'text-secondary': '#c3ccd8',
        'text-muted': '#9ba8b8',
      },
    },
  },
  messages: {
    dark: {
      // 你的訊息：檯燈照亮的暖米色紙片。
      'bg-user-message': '#eddcbb',
      'text-user-message': '#2d2317',
      // Claude 的回覆：不透明的深藍灰，燈光和雨滴透不過來。
      'bg-assistant-message': '#1f2b3b',
      'text-assistant-message': '#e6ebf1',
    },
  },
} satisfies Palette
