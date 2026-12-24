import type { Palette } from '../../../scripts/gen-colors.ts'

// 樹影的配色。這個檔不會被 mod 載入：`bun run gen` 用它算出 hooks/themes/tree-shadow/colors.gen.ts。
// 曬到太陽的米白牆，比紙本筆記的紙更白：只有亮色一套，不管 app 是亮是暗都是白天。
export default {
  label: '樹影',
  only: 'light',
  light: {
    // 葉綠、磚紅、藍綠、赭黃、紫。「成功」用藍綠，才不會跟葉綠的強調色混在一起。
    roles: { accent: '#5f7f2c', danger: '#b3392f', success: '#1f7a6c', warning: '#a8620f', pro: '#6d4f94' },
    gray: {
      anchors: {
        'surface-0': '#f3eee3',
        'surface-1': '#f8f4eb',
        'surface-2': '#fcf9f2',
        'text-primary': '#2b2a24',
        // 這兩個比對比門檻要的還深：字後面有葉影，留給影子的空間是從這裡來的。
        'text-secondary': '#47443b',
        'text-muted': '#57534a',
      },
    },
  },
  // 你的訊息是一張白卡片。
  messages: {
    light: { 'bg-user-message': '#fffdf8', 'text-user-message': '#2b2a24' },
  },
} satisfies Palette
