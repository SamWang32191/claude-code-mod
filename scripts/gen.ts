// bun run gen：配色和場景都算，參數（--check）原樣交給兩邊。
import { join } from 'node:path'

let failed = false

for (const script of ['gen-colors.ts', 'gen-scenes.ts']) {
  const { exitCode } = Bun.spawnSync(['bun', join(import.meta.dir, script), ...process.argv.slice(2)], { stdio: ['inherit', 'inherit', 'inherit'] })
  failed ||= exitCode !== 0
}

process.exit(failed ? 1 : 0)
