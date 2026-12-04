// 把每個 mod 的 palette.ts 算成 hooks/colors.gen.ts。
//
// makeColors 只在這裡跑：mod 載入時直接拿算好的顏色，不用每個 session 重算一次，
// 也不用每個 mod 各帶一份 1000 多行的 make-colors.js。
// 桌面版會整套不畫的配色、看不清楚的訊息顏色，在這裡就擋下來，不會等到 session 開始才發現。
//
//   bun run gen          寫出每個 mod 的 hooks/colors.gen.ts
//   bun run gen --check  只比對；有檔案過期或配色不合格就 exit 1（測試會跑這個）
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

import { checkColors, makeColors } from '../tools/make-colors.js'

type MessageColor = 'bg-user-message' | 'text-user-message' | 'bg-assistant-message' | 'text-assistant-message'

/** makeColors 收的定義，加上 makeColors 不收、要在之後加進同一個模式的訊息顏色。 */
export type Palette = Parameters<typeof makeColors>[0] & {
  messages?: Partial<Record<'light' | 'dark', Partial<Record<MessageColor, string>>>>
}

/** checkColors 裡仍然會畫的對比提醒，例如「text-muted on surface-0 is 4.21:1 in dark mode; it needs 4.5:1 …」。 */
const CONTRAST_NOTE = / is \d+\.\d+:1 in (light|dark) mode; it needs /

const ROOT = join(import.meta.dir, '..')
const MODS = join(ROOT, 'mods')

const HEADER = `// 由 scripts/gen-colors.ts 從 ../palette.ts 算出來，不要手改：改 palette.ts 後執行 \`bun run gen\`。
import type { ThemeColors } from 'claude-code'
`

/** WCAG 2 的對比值。 */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c =>
      c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
    )
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** 配色算出來的 colors，和會讓它不能出貨的問題。 */
export function colorsOf(palette: Palette) {
  const { messages = {}, ...definition } = palette
  const { theme } = makeColors(definition)
  const problems: string[] = []

  for (const mode of Object.keys(messages)) {
    if (!(mode in theme.inputs)) {
      problems.push(`messages.${mode}：這個配色沒有 ${mode} 模式（only: '${palette.only}'），這些顏色畫不出來。`)
    }
  }

  // 保持 theme 的鍵順序，只把訊息顏色接在同一個模式後面。
  const inputs = Object.fromEntries(
    Object.entries(theme.inputs).map(([mode, half]) => [mode, { ...half, ...messages[mode as 'light' | 'dark'] }]),
  )
  const colors = { ...theme, inputs }

  // 擋下會讓主題整套不畫、或某些顏色畫不出來的問題（打錯的顏色名稱、不是六位 hex……）；
  // 只有「設計系統門檻以下、仍然會畫」的對比提醒不擋。
  problems.push(...checkColors(colors).filter(line => line.startsWith("Desktop won't paint") || !CONTRAST_NOTE.test(line)))

  // makeColors 的對比檢查不看訊息顏色，所以自己量：字和底至少要 4.5:1（WCAG AA）。
  for (const [mode, half] of Object.entries(inputs)) {
    for (const who of ['user', 'assistant']) {
      const bg = (half as Record<string, string>)[`bg-${who}-message`]
      const text = (half as Record<string, string>)[`text-${who}-message`]
      if (bg !== undefined && text !== undefined && contrast(text, bg) < 4.5) {
        problems.push(`${mode} 模式的 text-${who}-message ${text} 在 bg-${who}-message ${bg} 上只有 ${contrast(text, bg).toFixed(2)}:1，至少要 4.5:1。`)
      }
    }
  }

  return { colors, problems }
}

/** colors.gen.ts 的完整內容。 */
export function render(colors: unknown): string {
  return `${HEADER}\nexport const colors: ThemeColors = ${JSON.stringify(colors, null, 2)}\n`
}

/** 每個有 palette.ts 的 mod。 */
export async function modsWithPalette(): Promise<string[]> {
  const names = await readdir(MODS)
  const found = await Promise.all(names.map(async name => ((await Bun.file(join(MODS, name, 'palette.ts')).exists()) ? name : undefined)))
  return found.filter((name): name is string => name !== undefined).sort()
}

/** 每個 mod 的結果：問題、和磁碟上的 colors.gen.ts 是否一致。 */
export async function generate({ write }: { write: boolean }) {
  const results = []

  for (const mod of await modsWithPalette()) {
    const { default: palette } = (await import(join(MODS, mod, 'palette.ts'))) as { default: Palette }
    const { colors, problems } = colorsOf(palette)
    const file = join(MODS, mod, 'hooks', 'colors.gen.ts')
    const want = render(colors)
    const onDisk = (await Bun.file(file).exists()) ? await Bun.file(file).text() : undefined
    const isFresh = onDisk === want

    if (write && problems.length === 0 && !isFresh) {
      await Bun.write(file, want)
    }

    results.push({ mod, file, problems, isFresh: isFresh || (write && problems.length === 0) })
  }

  return results
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  let failed = false

  for (const { mod, file, problems, isFresh } of await generate({ write: !check })) {
    for (const line of problems) {
      console.error(`${mod}: ${line}`)
    }
    if (!isFresh) {
      console.error(`${mod}: ${file} 跟 palette.ts 不一致，執行 \`bun run gen\`。`)
    }
    failed ||= problems.length > 0 || !isFresh
    if (problems.length === 0 && isFresh) {
      console.log(`${mod}: ok`)
    }
  }

  process.exit(failed ? 1 : 0)
}
