import type { ThemeMessageRule } from 'claude-code'

import type { Theme } from '../../theme.js'
import { colors } from './colors.gen.js'
import { board } from './scene.js'

const SCENE = 'chalkboard-classroom'

// 桌面版側邊欄預設的寬度（點）：黑板從這裡開始，側邊欄收起或拉寬時就對不齊。
const SIDEBAR_WIDTH = 320

// 粉筆框：四條線在角落交叉、多畫出去一點，像老師隨手框起來的重點。
const CHALK_LINE = '#eceee6d9'
const CHALK_GHOST = '#eceee659'

const NOTE: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  padding: 18,
  shadow: 'none',
  fill: {
    vector: {
      viewBox: 48,
      slice: 16,
      paths: [
        { d: 'M6 6H42V42H6Z', color: 'bg-user-message' },
        { d: 'M1 6.5H47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M1 41.5H47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M6 1V47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M42 1V47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M3 8.5L45 8', strokeWidth: 1, color: CHALK_GHOST },
        { d: 'M3 39.5L45 40', strokeWidth: 1, color: CHALK_GHOST },
      ],
    },
  },
}

export const chalkboard: Theme = {
  name: 'chalkboard',
  label: '黑板',
  ground: {
    colors,
    // app 的側邊欄、標題列、對話區都是毛玻璃：blur 會把木框和粉筆字糊掉，
    // 蓋上一層色又會讓左邊和上面的木框變暗，所以整片透明，整個視窗就是一面黑板。
    backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } },
  },
  style: {
    Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
    UserMessage: [
      { ...NOTE, rotate: -0.6 },
      { ...NOTE, rotate: 0.5 },
      { ...NOTE, rotate: -0.3 },
    ],
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderColor: 'border',
      radius: 3,
      paddingX: 8,
    },
  },
  scene: {
    name: SCENE,
    draw: ({ surface, appliedAt }) => ({
      source: board(appliedAt, surface === 'desktop' ? SIDEBAR_WIDTH : 0),
      alt: '教室裡的墨綠黑板，木框、粉筆槽，右邊寫著日期和值日生',
    }),
  },
}
