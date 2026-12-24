import type { ThemeMessageRule } from 'claude-code'

import type { Theme } from '../../theme.js'
import { colors } from './colors.gen.js'
import { playLeaves } from './play.js'
import { scene } from './scene.gen.js'

const SCENE = 'tree-shadow-wall'

/**
 * 桌面上 shader 準備好之前先看到的那一張：一面沒有葉影的牆。
 * 放手機那張完整的葉影的話，切進對話時會看到兩棵樹交接。
 */
const WALL = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect width="100%" height="100%" fill="#f3eee3"/></svg>'

/** 用紙膠帶貼在牆上的白卡片。陽光從右上來，所以卡片的影子落在左下。`tape` 是膠帶的輪廓。 */
const card = (tape: string, rotate: number): ThemeMessageRule => ({
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  paddingX: 20,
  paddingTop: 24,
  paddingBottom: 14,
  shadow: { x: -4, y: 5, blur: 12, color: '#5a523a3d' },
  rotate,
  fill: {
    vector: {
      viewBox: 100,
      // 上、右、下、左。膠帶整段落在左上角那一格裡，卡片拉寬時才不會跟著變長；一邊最多 48，再大整套主題會被拒。
      slice: [24, 10, 10, 48],
      paths: [
        { d: 'M0 9H100V100H0Z', color: 'bg-user-message' },
        { d: tape, color: '#bcd09cd9' },
      ],
    },
  },
})

export const treeShadow: Theme = {
  name: 'tree-shadow',
  label: '樹影',
  ground: {
    colors,
    // 整個視窗是同一面牆：側邊欄、標題列、對話區都不加毛玻璃，葉影的軟硬由場景自己畫。
    backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } },
  },
  style: {
    Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
    UserMessage: [
      card('M6 3L46 0L47 16L7 19Z', -0.6),
      card('M5 0L45 3L44 19L4 16Z', 0.5),
      card('M7 2L47 1L47 17L8 18Z', -0.3),
    ],
    // Claude 的回覆直接寫在牆上：不給 AssistantMessage，就沒有底、也沒有邊框。
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderColor: 'border',
      radius: 4,
      paddingX: 8,
    },
  },
  scene: {
    name: SCENE,
    // 桌面的葉影是 shader 畫的，底下只墊素牆；手機不播 shader，畫完整的葉影。
    draw: ({ surface }) =>
      surface === 'desktop'
        ? { source: WALL, alt: '米白的牆' }
        : {
            source: scene,
            alt: '陽光從右上照在米白的牆上，樹葉的影子隨著微風輕輕晃',
            // 放進能播動畫的框，不然只當一張圖畫；場景本身不理觸控。
            isInteractive: true,
          },
    play: playLeaves,
  },
}
