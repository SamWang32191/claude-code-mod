// bun run test：整個 repo 的檢查，一個指令跑完。
//
// 每個步驟各跑各的 process、互不相干，所以同時跑；結果照下面的順序印，跟一個一個跑時看到的一樣。
// 只有需要 venv 的 Python 測試要等自己那個 skill 的 bootstrap.py 做完。
//
// 1. bun test：repo 層級的檢查（tests/），包括 colors.gen.ts 和 scene.gen.ts 是否過期、配色能否出貨、有改動的 mod 和 skill plugin 有沒有升版本號。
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

const failed: string[] = []

type Ran = { command: string[]; output: string; isOk: boolean }

/** 跑一個步驟，收下它印的東西；不在這裡印，免得同時跑的步驟把輸出攪在一起。 */
async function run(command: string[]): Promise<Ran> {
  const child = Bun.spawn(command, {
    cwd: ROOT,
    stdout: 'pipe',
    stderr: 'pipe',
    // 不在 plugins/ 裡留下 __pycache__：從本機資料夾安裝時會一起被複製走。
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  })
  const [out, err, exitCode] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  const output = `${out}${err}`

  // validate 把型別錯誤算成 warning、照樣 exit 0；這裡一律當失敗。
  return { command, output, isOk: exitCode === 0 && !output.includes('passed with warnings') }
}

/** 一組步驟的結果，照要印的順序；字串是沒有跑成、直接算失敗的原因。 */
type Group = Promise<(Ran | string)[]>

const each = (commands: string[][]): Group => Promise.all(commands.map(run))

const python = Bun.which('python3') ?? Bun.which('python') ?? 'python3'

/** 一個 skill 的 Python 測試，一個檔案跑一次。 */
async function pythonTests(plugin: string, skill: string): Group {
  const folder = `plugins/${plugin}/skills/${skill}`
  const tests = [...new Bun.Glob('tests/{test_*,*.tests}.py').scanSync({ cwd: join(ROOT, folder) })].sort()
  const before: (Ran | string)[] = []
  let interpreter = python

  // 需要第三方套件的 skill 自帶 bootstrap.py；測試用它建的 venv，跟使用者實際跑的是同一套流程。
  if (tests.length > 0 && (await Bun.file(join(ROOT, folder, 'scripts/bootstrap.py')).exists())) {
    const bootstrap = await run([python, `${folder}/scripts/bootstrap.py`, '--venv', `.venv/${plugin}`])
    const venv = bootstrap.output.match(/^VENV_PYTHON=(.+)$/m)?.[1]?.trim()
    before.push(bootstrap)
    if (venv === undefined) {
      return [...before, `${folder}/tests：bootstrap.py 沒有回報 VENV_PYTHON，測試沒有跑`]
    }
    interpreter = venv
  }

  return [...before, ...(await each(tests.map(file => [interpreter, `${folder}/${file}`])))]
}

const skills = (await Promise.all(plugins.map(async plugin => (await foldersIn(`plugins/${plugin}/skills`)).map(skill => [plugin, skill] as const)))).flat()

const groups: Group[] = [
  each([
    ['bun', 'test'],
    ['claude', 'plugin', 'validate', '.'],
    ...mods.flatMap(mod => [
      ['claude', 'plugin', 'validate', `./mods/${mod}`],
      ['claude', 'plugin', 'test', `./mods/${mod}`],
    ]),
    ...plugins.map(plugin => ['claude', 'plugin', 'validate', `./plugins/${plugin}`]),
  ]),
  ...skills.map(([plugin, skill]) => pythonTests(plugin, skill)),
]

for (const group of groups) {
  for (const ran of await group) {
    if (typeof ran === 'string') {
      failed.push(ran)
      continue
    }
    console.log(`\n$ ${ran.command.join(' ')}`)
    process.stdout.write(ran.output)
    if (!ran.isOk) failed.push(ran.command.join(' '))
  }
}

if (failed.length > 0) {
  console.error(`\n失敗：\n${failed.map(line => `  ${line}`).join('\n')}`)
  process.exit(1)
}

console.log('\n全部通過。')
