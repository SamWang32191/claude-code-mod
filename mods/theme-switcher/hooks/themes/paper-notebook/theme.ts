import type { ThemeMessageRule } from 'claude-code'

import type { Theme } from '../../theme.js'
import { colors } from './colors.gen.js'

const NOTE: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  radius: 2,
  padding: 14,
  shadow: { y: 2, blur: 6, color: '#00000026' },
}

export const paperNotebook: Theme = {
  name: 'paper-notebook',
  label: '紙本筆記',
  // 點陣筆記本：紙色底，每 20pt 一個淡淡的墨點。
  ground: {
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
  },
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
