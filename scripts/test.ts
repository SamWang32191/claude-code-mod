// bun run test：整個 repo 的檢查，一個指令跑完。
//
// 1. bun test：repo 層級的檢查（tests/），包括 colors.gen.ts 是否過期、配色能否出貨。
// 2. claude plugin validate：marketplace 和每個 mod，引擎會拒絕的東西、型別錯誤（含測試檔）；有 warning 就算失敗。
// 3. claude plugin test：每個 mod 自己的測試（mods/<mod>/tests/），跑在引擎的測試環境裡。
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const mods = (await readdir(join(ROOT, 'mods'), { withFileTypes: true }))
  .filter(d => d.isDirectory())
  .map(d => d.name)
  .sort()

const steps: string[][] = [
  ['bun', 'test'],
  ['claude', 'plugin', 'validate', '.'],
  ...mods.flatMap(mod => [
    ['claude', 'plugin', 'validate', `./mods/${mod}`],
    ['claude', 'plugin', 'test', `./mods/${mod}`],
  ]),
]

const failed: string[] = []

for (const command of steps) {
  console.log(`\n$ ${command.join(' ')}`)
  const run = Bun.spawnSync(command, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' })
  const output = `${run.stdout.toString()}${run.stderr.toString()}`
  process.stdout.write(output)

  // validate 把型別錯誤算成 warning、照樣 exit 0；這裡一律當失敗。
  if (run.exitCode !== 0 || output.includes('passed with warnings')) {
    failed.push(command.join(' '))
  }
}

if (failed.length > 0) {
  console.error(`\n失敗：\n${failed.map(line => `  ${line}`).join('\n')}`)
  process.exit(1)
}

console.log('\n全部通過。')
