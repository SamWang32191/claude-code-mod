// 把組起來要花時間的場景先組好，寫成 scene.gen.ts：
//
//   mods/<mod>/scenes/<主題>.ts    → hooks/themes/<主題>/scene.gen.ts
//
// 場景檔的 default export 是一個回傳整張 SVG 的函式，只在這裡跑；mod 載入時直接拿組好的字串。
//
//   bun run gen          寫出每個場景的 scene.gen.ts（連同 gen-colors.ts 的配色）
//   bun run gen --check  只比對；有檔案過期就 exit 1
import { dirname, join, relative } from 'node:path'

import { Glob } from 'bun'

const MODS = join(import.meta.dir, '..', 'mods')

/** scene.gen.ts 的完整內容。SVG 照原樣分行放進 template literal，改場景時 diff 才看得出改了哪裡。 */
export function render(svg: string, source: string): string {
  // CR 要寫成 \r：template literal 會把原樣的 CR、CRLF 換行都讀成 LF。
  const literal = svg.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${').replaceAll('\r', '\\r')

  return `// 由 scripts/gen-scenes.ts 從 ${source} 組出來，不要手改：改 ${source.split('/').at(-1)} 後執行 \`bun run gen\`。
export const scene = \`${literal}\`
`
}

/** 所有 mod 的每一個事先組好的場景：檢查結果裡怎麼稱呼它、從哪個檔組到哪個檔。 */
export function scenes(): { name: string; source: string; file: string }[] {
  return [...new Glob('*/scenes/*.ts').scanSync({ cwd: MODS })].sort().map(path => {
    const [mod, , file] = path.split(/[\\/]/) as [string, string, string]
    const theme = file.replace(/\.ts$/, '')

    return { name: `${mod}/${theme}`, source: join(MODS, path), file: join(MODS, mod, 'hooks', 'themes', theme, 'scene.gen.ts') }
  })
}

/** 每個場景的結果：磁碟上的 scene.gen.ts 跟現在組出來的是否一致。 */
export async function generate({ write }: { write: boolean }) {
  const results = []

  for (const { name, source, file } of scenes()) {
    const { default: build } = (await import(source)) as { default: () => string }
    const want = render(build(), relative(dirname(file), source).replaceAll('\\', '/'))
    const onDisk = (await Bun.file(file).exists()) ? await Bun.file(file).text() : undefined

    if (write && onDisk !== want) {
      await Bun.write(file, want)
    }

    results.push({ name, source, file, isFresh: write || onDisk === want })
  }

  return results
}

if (import.meta.main) {
  let failed = false

  for (const { name, source, file, isFresh } of await generate({ write: !process.argv.includes('--check') })) {
    if (isFresh) {
      console.log(`${name}: ok`)
    } else {
      console.error(`${name}: ${file} 跟 ${source} 不一致，執行 \`bun run gen\`。`)
      failed = true
    }
  }

  process.exit(failed ? 1 : 0)
}
