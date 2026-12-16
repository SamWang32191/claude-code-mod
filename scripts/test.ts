// bun run test：整個 repo 的檢查，一個指令跑完。
//
// 1. bun test：repo 層級的檢查（tests/），包括 colors.gen.ts 是否過期、配色能否出貨。
// 2. claude plugin validate：marketplace、每個 mod 和每個 skill plugin，引擎會拒絕的東西、型別錯誤（含測試檔）；有 warning 就算失敗。
// 3. claude plugin test：每個 mod 自己的測試（mods/<mod>/tests/），跑在引擎的測試環境裡。
// 4. Python 測試：每個 skill 自己的測試（plugins/<plugin>/skills/<skill>/tests/），一個檔案跑一次。
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const foldersIn = async (path: string) =>
  (await readdir(join(ROOT, path), { withFileTypes: true }))
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort()

const mods = await foldersIn('mods')
const plugins = await foldersIn('plugins')

const steps: string[][] = [
  ['bun', 'test'],
  ['claude', 'plugin', 'validate', '.'],
  ...mods.flatMap(mod => [
    ['claude', 'plugin', 'validate', `./mods/${mod}`],
    ['claude', 'plugin', 'test', `./mods/${mod}`],
  ]),
  ...plugins.map(plugin => ['claude', 'plugin', 'validate', `./plugins/${plugin}`]),
]

const failed: string[] = []

/** 跑一個步驟、印出結果、記下失敗，回傳它印的東西。 */
function run(command: string[]): string {
  console.log(`\n$ ${command.join(' ')}`)
  const result = Bun.spawnSync(command, {
    cwd: ROOT,
    stdout: 'pipe',
    stderr: 'pipe',
    // 不在 plugins/ 裡留下 __pycache__：從本機資料夾安裝時會一起被複製走。
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  })
  const output = `${result.stdout.toString()}${result.stderr.toString()}`
  process.stdout.write(output)

  // validate 把型別錯誤算成 warning、照樣 exit 0；這裡一律當失敗。
  if (result.exitCode !== 0 || output.includes('passed with warnings')) {
    failed.push(command.join(' '))
  }
  return output
}

for (const command of steps) {
  run(command)
}

const python = Bun.which('python3') ?? Bun.which('python') ?? 'python3'

for (const plugin of plugins) {
  for (const skill of await foldersIn(`plugins/${plugin}/skills`)) {
    const folder = `plugins/${plugin}/skills/${skill}`
    const tests = [...new Bun.Glob('tests/{test_*,*.tests}.py').scanSync({ cwd: join(ROOT, folder) })].sort()
    let interpreter: string | undefined = python

    // 需要第三方套件的 skill 自帶 bootstrap.py；測試用它建的 venv，跟使用者實際跑的是同一套流程。
    if (tests.length > 0 && (await Bun.file(join(ROOT, folder, 'scripts/bootstrap.py')).exists())) {
      const output = run([python, `${folder}/scripts/bootstrap.py`, '--venv', `.venv/${plugin}`])
      interpreter = output.match(/^VENV_PYTHON=(.+)$/m)?.[1]?.trim()
      if (interpreter === undefined) {
        failed.push(`${folder}/tests：bootstrap.py 沒有回報 VENV_PYTHON，測試沒有跑`)
        continue
      }
    }

    for (const file of tests) {
      run([interpreter, `${folder}/${file}`])
    }
  }
}

if (failed.length > 0) {
  console.error(`\n失敗：\n${failed.map(line => `  ${line}`).join('\n')}`)
  process.exit(1)
}

console.log('\n全部通過。')
