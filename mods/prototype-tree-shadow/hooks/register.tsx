// 原型，用完就丟：樹影主題長什麼樣子？三個版本只有背景不同，配色和訊息樣式一樣。
//   1. SVG，純葉影　2. SVG，葉影加窗框　3. shader，純葉影
// 用 /tree、/tree 1|2|3、/tree off，或對話框上面那一列按鈕切換。只存在記憶體，不記住選擇。
import type { EngineInterface, Register, ThemeMessageRule, ThemeSetArgs } from 'claude-code'

import { colors } from './colors.gen.js'
import { FRAMED, FRAMED_MOBILE, PURE, PURE_MOBILE } from './scenes.gen.js'

const VARIANTS = [
  { scene: 'tree-1', label: '1　SVG：純葉影' },
  { scene: 'tree-2', label: '2　SVG：葉影加窗框' },
  { scene: 'tree-3', label: '3　shader：純葉影' },
] as const

// 用紙膠帶貼在牆上的白卡片。陽光從右上來，所以影子落在左下。
const CARD: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  paddingX: 20,
  paddingTop: 24,
  paddingBottom: 14,
  shadow: { x: -4, y: 5, blur: 12, color: '#5a523a3d' },
}
const card = (tape: string, rotate: number): ThemeMessageRule => ({
  ...CARD,
  rotate,
  fill: {
    vector: {
      viewBox: 100,
      // 上、右、下、左；膠帶要整段落在左上角那一格裡才不會被拉長，一邊最多 48 點。
      slice: [24, 10, 10, 48],
      paths: [
        { d: 'M0 9H100V100H0Z', color: 'bg-user-message' },
        { d: tape, color: '#bcd09cd9' },
      ],
    },
  },
})

const STYLE: ThemeSetArgs['style'] = {
  Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
  Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
  UserMessage: [
    card('M6 3L46 0L47 16L7 19Z', -0.6),
    card('M5 0L45 3L44 19L4 16Z', 0.5),
    card('M7 2L47 1L47 17L8 18Z', -0.3),
  ],
  ToolUse: { fontFamily: ['mono'], color: 'text-secondary', backgroundColor: 'surface-1', borderColor: 'border', radius: 4, paddingX: 8 },
}

/** 現在是第幾個版本；undefined 是關掉。使用者選了版本 3，所以從它開始。 */
let current: number | undefined = 2

/** 版本 3 的葉影多濃。 */
const DEPTHS = [
  { label: '淡', value: 0.35 },
  { label: '中', value: 0.65 },
  { label: '濃', value: 1 },
] as const
let depth: (typeof DEPTHS)[number] = DEPTHS[1]

async function show($: EngineInterface, index: number | undefined): Promise<string> {
  current = index
  try {
    if (index === undefined) {
      await $.theme.clear()
      return '原型關掉了。用 /look 換回原本的主題。'
    }
    const set = await $.theme.set({ colors, backdrop: { scene: VARIANTS[index]!.scene, glass: { blur: 0, opacity: 0 } }, style: STYLE })
    return set.requestId === undefined ? `沒有換成：${set.isDrawn ? "" : set.reason}` : `樹影原型：${VARIANTS[index]!.label}`
  } catch (error) {
    $.ui.log(`prototype-tree-shadow: ${String(error)}`)
    return `沒有換成：${String(error)}`
  } finally {
    $.ui.invalidate('ui.render')
  }
}

const step = (by: number) => ((current ?? 0) + by + VARIANTS.length) % VARIANTS.length

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'tree', description: '樹影原型：換下一個版本，或 1、2、3、off', argumentHint: '[1|2|3|淡|中|濃|off]', immediate: true })
    const result = await next(e)
    // 等 theme-switcher 先套完自己的主題，再蓋過去。
    await show($, current)
    return result
  })

  on('command.run', { command: 'tree' }, async ($, e) => {
    const typed = e.args.trim()
    const wanted = DEPTHS.find(({ label }) => label === typed)
    if (wanted !== undefined) {
      depth = wanted
      return { text: `${await show($, 2)}，${depth.label}`, isTextDisplayOnly: true }
    }
    const index = typed === 'off' ? undefined : /^[123]$/.test(typed) ? Number(typed) - 1 : current === undefined ? 0 : step(1)
    return { text: await show($, index), isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (current === undefined || e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box gap="sm">
        <Button key="prev" label="←" onPress={async () => void (await show($, step(-1)))} />
        <Text>樹影原型　{VARIANTS[current]!.label}</Text>
        <Button key="next" label="→" onPress={async () => void (await show($, step(1)))} />
        {current === 2 &&
          DEPTHS.map(choice => (
            <Button
              key={choice.label}
              label={choice.label}
              variant={choice === depth ? 'primary' : 'secondary'}
              onPress={() => {
                depth = choice
                $.ui.invalidate('ui.render')
              }}
            />
          ))}
        <Button key="off" label="關掉" onPress={async () => void (await show($, undefined))} />
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.plugin !== 'prototype-tree-shadow') return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    const isMobile = e.surface === 'mobile'
    const alt = '米白牆上的樹影'
    if (e.props.scene === 'tree-2') return <Svg source={isMobile ? FRAMED_MOBILE : FRAMED} alt={alt} isInteractive />
    const plain = <Svg source={isMobile ? PURE_MOBILE : PURE} alt={alt} isInteractive />
    if (e.props.scene !== 'tree-3' || isMobile) return plain
    return (
      <Shader module="./leaves.ts" values={{ depth: depth.value }}>
        <Svg source={'<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect width="100%" height="100%" fill="#f3eee3"/></svg>'} alt={alt} />
      </Shader>
    )
  })
}
