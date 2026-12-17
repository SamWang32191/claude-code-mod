import type { ThemeSetArgs } from 'claude-code'
import { expect, test } from 'claude-code/testing'

test('紙片和 Claude 的回覆都擺正，不傾斜', async ($, on) => {
  const sets: ThemeSetArgs[] = []
  on('theme.set', (_, e) => {
    sets.push(e)
    return { value: { isDrawn: true, requestId: 'theme-1' } }
  })
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const part of ['UserMessage', 'AssistantMessage'] as const) {
    const rules = [sets[0]?.style?.[part]].flat()

    expect(rules.length, part).toBeGreaterThan(0)
    for (const rule of rules) {
      expect(rule, part).toBeDefined()
      expect(rule?.rotate ?? 0, part).toBe(0)
    }
  }
})
