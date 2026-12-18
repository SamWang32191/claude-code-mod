// 把每個 mod 的配色算成 colors.gen.ts。一個 mod 有兩種放法：
//
//   mods/<mod>/palette.ts            → hooks/colors.gen.ts                  一個 mod 一份
//   mods/<mod>/palettes/<主題>.ts    → hooks/themes/<主題>/colors.gen.ts    一個 mod 多份
//
// makeColors 只在這裡跑：mod 載入時直接拿算好的顏色，不用每個 session 重算一次，
// 也不用每個 mod 各帶一份 1000 多行的 make-colors.js。
// 桌面版會整套不畫的配色、看不清楚的訊息顏色，在這裡就擋下來，不會等到 session 開始才發現。
//
//   bun run gen          寫出每份配色的 colors.gen.ts（連同 gen-scenes.ts 的場景）
//   bun run gen --check  只比對；有檔案過期或配色不合格就 exit 1
import { dirname, join, relative } from 'node:path'

import { Glob } from 'bun'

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

/** source 是配色的位置，相對於 colors.gen.ts。 */
const header = (source: string) => `// 由 scripts/gen-colors.ts 從 ${source} 算出來，不要手改：改 ${source.split('/').at(-1)} 後執行 \`bun run gen\`。
import type { ThemeColors } from 'claude-code'
`

/** WCAG 2 的對比值。 */
function contrast(a: string, b: string): number {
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
export function render(colors: unknown, source = '../palette.ts'): string {
  return `${header(source)}\nexport const colors: ThemeColors = ${JSON.stringify(colors, null, 2)}\n`
}

/** 一份配色：屬於哪個 mod、檢查結果裡怎麼稱呼它、從哪個檔算到哪個檔。 */
type PaletteFile = { mod: string; name: string; source: string; file: string }

/** 所有 mod 的每一份配色。 */
export function palettes(): PaletteFile[] {
  const found = ['*/palette.ts', '*/palettes/*.ts'].flatMap(pattern => [...new Glob(pattern).scanSync({ cwd: MODS })]).sort()

  return found.map(path => {
    const [mod, ...rest] = path.split(/[\\/]/) as [string, ...string[]]
    const theme = rest.length > 1 ? rest.at(-1)!.replace(/\.ts$/, '') : undefined

    return {
      mod,
      name: theme === undefined ? mod : `${mod}/${theme}`,
      source: join(MODS, path),
      file: join(MODS, mod, 'hooks', ...(theme === undefined ? [] : ['themes', theme]), 'colors.gen.ts'),
    }
  })
}

/** 每份配色的結果：問題、和磁碟上的 colors.gen.ts 是否一致。 */
export async function generate({ write }: { write: boolean }) {
  const results = []

  for (const { mod, name, source, file } of palettes()) {
    const { default: palette } = (await import(source)) as { default: Palette }
    const { colors, problems } = colorsOf(palette)
    const want = render(colors, relative(dirname(file), source).replaceAll('\\', '/'))
    const onDisk = (await Bun.file(file).exists()) ? await Bun.file(file).text() : undefined
    const isFresh = onDisk === want

    if (write && problems.length === 0 && !isFresh) {
      await Bun.write(file, want)
    }

    results.push({ mod, name, source, file, problems, isFresh: isFresh || (write && problems.length === 0) })
  }

  return results
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  let failed = false

  for (const { name, source, file, problems, isFresh } of await generate({ write: !check })) {
    for (const line of problems) {
      console.error(`${name}: ${line}`)
    }
    if (!isFresh) {
      console.error(`${name}: ${file} 跟 ${source} 不一致，執行 \`bun run gen\`。`)
    }
    failed ||= problems.length > 0 || !isFresh
    if (problems.length === 0 && isFresh) {
      console.log(`${name}: ok`)
    }
  }

  process.exit(failed ? 1 : 0)
}
