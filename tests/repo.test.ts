// 整個 repo 層級、不屬於單一 mod 或 skill plugin 的檢查。mod 自己的行為在 mods/<mod>/tests/，由 `claude plugin test` 跑；
// skill 自己的行為在 plugins/<plugin>/skills/<skill>/tests/，由 scripts/test.ts 跑。
import { Glob } from 'bun'
import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, relative } from 'node:path'

import { colorsOf, generate, palettes, render, type Palette } from '../scripts/gen-colors.ts'
import { generate as generateScenes, render as renderScene, scenes } from '../scripts/gen-scenes.ts'
import { makeColors } from '../tools/make-colors.js'

const ROOT = join(import.meta.dir, '..')
const MODS = join(ROOT, 'mods')

const json = async (path: string) => JSON.parse(await Bun.file(join(ROOT, path)).text())
const foldersIn = async (path: string) => (await readdir(join(ROOT, path), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort()
const modNames = () => foldersIn('mods')

type Entry = { name: string; source: string; description: string }

/** a 這個版本號是不是比 b 新。 */
function isNewer(a: string, b: string): boolean {
  const [x, y] = [a, b].map(version => version.split('.').map(Number)) as [number[], number[]]
  const at = x.findIndex((part, i) => part !== y[i])

  return at !== -1 && x[at]! > y[at]!
}

/**
 * 這個 mod 或 skill plugin 是不是改了卻沒升版本號。
 * changed 是分岔之後動過的檔案；was 是分岔時的版本號，那時還沒有這個 plugin 就是 undefined。
 */
function isUnshipped({ changed, was, version }: { changed: string[]; was: string | undefined; version: string }): boolean {
  // 分岔時還沒有的是新的 plugin，第一版就是它的版本號。
  return changed.length > 0 && was !== undefined && !isNewer(version, was)
}

describe('事先算好的顏色', () => {
  test('每份 colors.gen.ts 都是從現在的配色算出來的，而且配色可以出貨', async () => {
    const results = await generate({ write: false })

    expect([...new Set(results.map(r => r.mod))]).toEqual(await modNames())
    for (const { name, problems, isFresh } of results) {
      expect({ name, problems, isFresh }).toEqual({ name, problems: [], isFresh: true })
    }
  })

  // 主題從登記的地方來，不寫死，加主題時不用改這裡。
  // 放了配色卻忘了登記的主題，面板上看不到，mod 自己的測試也不會跑到它，所以兩邊要剛好一樣。
  test('theme-switcher 登記的每個主題各有一份同名的配色，算到自己的主題資料夾，沒有多的', async () => {
    const { THEMES } = (await import(join(MODS, 'theme-switcher/hooks/themes/index.ts'))) as { THEMES: readonly { name: string }[] }
    const themes = THEMES.map(({ name }) => name).sort()
    const found = palettes().filter(({ mod }) => mod === 'theme-switcher')

    // 一個 mod 放多份配色：只剩一份或讀不到時，下面的比對就看不出什麼了。
    expect(themes.length).toBeGreaterThan(1)
    expect(found.map(({ name, source, file }) => [name, relative(MODS, source), relative(MODS, file)]).sort()).toEqual(
      themes.map(theme => [
        `theme-switcher/${theme}`,
        `theme-switcher/palettes/${theme}.ts`,
        `theme-switcher/hooks/themes/${theme}/colors.gen.ts`,
      ]),
    )
  })

  // 沒有配色的 colors.gen.ts 不會被上面的檢查看到，改壞了也不知道。
  test('每份 colors.gen.ts 都有對應的配色', () => {
    const onDisk = [...new Glob('*/hooks/**/colors.gen.ts').scanSync({ cwd: MODS })].sort()

    expect(onDisk).toEqual(palettes().map(({ file }) => relative(MODS, file)).sort())
  })

  test('對任何角色色，算好的 colors 都等於 makeColors 的結果，只是把訊息顏色接在同一個模式最後', async () => {
    // 固定種子的亂數角色色，套在每一份真正的配色上。
    let state = 20261204
    const hex = () => {
      state = (state * 1103515245 + 12345) % 2 ** 31
      return `#${(state % 0x1000000).toString(16).padStart(6, '0')}`
    }

    for (const { source } of palettes()) {
      const { default: palette } = (await import(source)) as { default: Palette }

      for (let run = 0; run < 25; run += 1) {
        const roles = { accent: hex(), danger: hex(), success: hex(), warning: hex(), pro: hex() }
        const varied: Palette = palette.only === undefined ? { ...palette, roles } : { ...palette, [palette.only]: { ...palette[palette.only], roles } }
        const { messages = {}, ...definition } = varied
        const { theme } = makeColors(definition)
        const { colors } = colorsOf(varied)

        // 鍵的順序也要一樣：送給 $.theme.set 的 JSON 才會跟以前逐字相同。
        expect(Object.keys(colors)).toEqual(Object.keys(theme))
        for (const mode of Object.keys(theme.inputs) as ('light' | 'dark')[]) {
          const added = messages[mode] ?? {}
          expect(Object.keys(colors.inputs[mode]!)).toEqual([...Object.keys(theme.inputs[mode]!), ...Object.keys(added)])
          expect(colors.inputs[mode]).toEqual({ ...theme.inputs[mode], ...added })
        }

        // 寫成檔案再讀回來，還是同一個物件。
        const text = render(colors)
        expect(JSON.parse(text.slice(text.indexOf('= ') + 2))).toEqual(colors)
      }
    }
  })
})

describe('事先組好的場景', () => {
  test('每份 scene.gen.ts 都是從現在的場景檔組出來的', async () => {
    const results = await generateScenes({ write: false })

    // 雨窗有一個：一個都沒找到，就是這個測試看不到場景了。
    expect(results.length).toBeGreaterThan(0)
    for (const { name, isFresh } of results) {
      expect({ name, isFresh }).toEqual({ name, isFresh: true })
    }
  })

  // 沒有場景檔的 scene.gen.ts 不會被上面的檢查看到，改壞了也不知道。
  test('每份 scene.gen.ts 都有對應的場景檔', () => {
    const onDisk = [...new Glob('*/hooks/**/scene.gen.ts').scanSync({ cwd: MODS })].sort()

    expect(onDisk).toEqual(scenes().map(({ file }) => relative(MODS, file)).sort())
  })

  test('對任何字串，寫成 scene.gen.ts 再載入，拿到的還是同一個字串', async () => {
    // 固定種子的亂數字串，偏重 template literal 裡要跳脫的字。
    let state = 20261218
    const pick = <T>(from: readonly T[]) => {
      state = (state * 1103515245 + 12345) % 2 ** 31
      return from[state % from.length]!
    }
    const pieces = ['`', '\\', '$', '{', '}', '${', '\\`', '\\${', '\n', '\r\n', '<svg>', '雨', ' ', '\\n', '\\u0041', "'", '"']

    for (let run = 0; run < 200; run += 1) {
      const svg = Array.from({ length: pick([0, 1, 2, 5, 12, 40]) }, () => pick(pieces)).join('')
      const file = join(tmpdir(), `scene-${process.pid}-${run}.gen.ts`)
      await Bun.write(file, renderScene(svg, '../scenes/any.ts'))
      const { scene } = (await import(file)) as { scene: string }
      await rm(file)

      expect({ run, scene }).toEqual({ run, scene: svg })
    }
  })
})

describe('repo 的結構', () => {
  test('make-colors.js 只有 tools/ 這一份，mod 不再各帶一份、也不在載入時跑 makeColors', async () => {
    for (const mod of await modNames()) {
      const hooks = await readdir(join(MODS, mod, 'hooks'), { recursive: true })
      expect(hooks.filter(name => basename(name).startsWith('make-colors'))).toEqual([])

      for (const name of hooks.filter(name => /\.(tsx?|jsx?|mjs)$/.test(name))) {
        const source = await Bun.file(join(MODS, mod, 'hooks', name)).text()
        expect({ file: `${mod}/hooks/${name}`, callsMakeColors: source.includes('makeColors(') }).toEqual({
          file: `${mod}/hooks/${name}`,
          callsMakeColors: false,
        })
      }
    }
  })

  test('marketplace、plugin.json、README 列的是同一組 mod 和 skill plugin，說明也一致', async () => {
    const entries = (await json('.claude-plugin/marketplace.json')).plugins as Entry[]
    const readme = await Bun.file(join(ROOT, 'README.md')).text()
    const folders = [...(await foldersIn('mods')).map(name => `./mods/${name}`), ...(await foldersIn('plugins')).map(name => `./plugins/${name}`)]

    expect(entries.map(entry => entry.source).sort()).toEqual(folders.sort())

    for (const entry of entries) {
      const manifest = await json(join(entry.source, '.claude-plugin', 'plugin.json'))

      expect(entry.source.split('/').at(-1)).toBe(entry.name)
      expect(manifest.name).toBe(entry.name)
      expect(manifest.description).toBe(entry.description)
      expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/)
      expect(readme).toContain(`[\`${entry.name}\`](${entry.source.slice(2)})`)
    }
  })

  // 移除或改名之後，README 很容易留下已經不存在的連結和指令。uninstall 例外：那是給還裝著舊版的人看的。
  test('README 的連結和安裝、載入指令，指到的東西都在', async () => {
    const readme = await Bun.file(join(ROOT, 'README.md')).text()
    const names = ((await json('.claude-plugin/marketplace.json')).plugins as Entry[]).map(entry => entry.name)
    const all = (pattern: RegExp) => [...readme.matchAll(pattern)].map(m => m[1]!)

    const paths = [...all(/\]\((?!https?:|#)([^)#]+)/g), ...all(/--plugin-dir (\S+)/g)]
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) {
      expect({ path, exists: existsSync(join(ROOT, path)) }).toEqual({ path, exists: true })
    }

    const installed = all(/plugin install (\S+)/g)
    expect(installed.length).toBeGreaterThan(0)
    for (const name of installed) {
      expect(names).toContain(name)
    }
  })

  test('每個 mod 的 hooks.json 指到的檔案都在', async () => {
    for (const mod of await modNames()) {
      const hooks = await json(join('mods', mod, 'hooks', 'hooks.json'))
      for (const module of hooks.modules as string[]) {
        expect({ mod, module, exists: await Bun.file(join(MODS, mod, 'hooks', module)).exists() }).toEqual({ mod, module, exists: true })
      }
    }
  })

  // 相依的 plugin 不在同一個 marketplace 裡，安裝會成功、載入卻會失敗。
  test('宣告的相依都裝得到', async () => {
    const entries = (await json('.claude-plugin/marketplace.json')).plugins as Entry[]
    const names = entries.map(entry => entry.name)

    for (const entry of entries) {
      const { dependencies = [] } = await json(join(entry.source, '.claude-plugin', 'plugin.json'))
      for (const dependency of dependencies as string[]) {
        expect(names).toContain(dependency)
      }
    }
  })
})

// 裝好的 plugin 留在快取裡的那一版，版本號沒變就不會更新：改了卻沒升版本號，等於沒出貨。
describe('版本號', () => {
  const git = (...args: string[]) => {
    const { exitCode, stdout } = Bun.spawnSync(['git', ...args], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' })
    return exitCode === 0 ? stdout.toString() : undefined
  }

  test('從 origin/main 分岔之後改動過的 mod 和 skill plugin，版本號也比分岔時新', async () => {
    // 跟分岔點比，不是跟 origin/main 最新的 commit 比：別人後來在 main 上升的版本，不算這個分支沒升。
    // 沒有 origin/main 就找不到分岔點，什麼都比不出來，不能當成通過。
    const BASE = git('merge-base', 'origin/main', 'HEAD')?.trim()
    expect(BASE).toBeDefined()

    const folders = [...(await foldersIn('mods')).map(name => `mods/${name}`), ...(await foldersIn('plugins')).map(name => `plugins/${name}`)]
    expect(folders.length).toBeGreaterThan(0)

    for (const folder of folders) {
      // 還沒 commit 的、還沒加進 git 的也算：push 之前就該看到。
      const changed = `${git('diff', '--name-only', BASE, '--', folder)}${git('ls-files', '--others', '--exclude-standard', '--', folder)}`.split('\n').filter(Boolean)
      const before = git('show', `${BASE}:${folder}/.claude-plugin/plugin.json`)
      const was = before === undefined ? undefined : (JSON.parse(before).version as string)
      const { version } = await json(join(folder, '.claude-plugin', 'plugin.json'))

      expect({ folder, was, version, isUnshipped: isUnshipped({ changed, was, version }) }).toEqual({ folder, was, version, isUnshipped: false })
    }
  })

  test('有改動卻沒升版本號才算沒出貨', () => {
    const changed = ['mods/x/hooks/register.tsx']

    expect(isUnshipped({ changed, was: '0.2.3', version: '0.2.3' })).toBe(true)
    expect(isUnshipped({ changed, was: '0.2.3', version: '0.2.2' })).toBe(true)
    // 只改 plugin.json 別的欄位、版本號沒動，也是沒出貨。
    expect(isUnshipped({ changed: ['mods/x/.claude-plugin/plugin.json'], was: '0.2.3', version: '0.2.3' })).toBe(true)

    expect(isUnshipped({ changed, was: '0.2.3', version: '0.2.4' })).toBe(false)
    expect(isUnshipped({ changed: [], was: '0.2.3', version: '0.2.3' })).toBe(false)
    expect(isUnshipped({ changed, was: undefined, version: '0.1.0' })).toBe(false)
  })

  test('版本號一段一段照數字比，不是照字串比', () => {
    expect(isNewer('0.2.10', '0.2.9')).toBe(true)
    expect(isNewer('0.10.0', '0.9.9')).toBe(true)
    expect(isNewer('1.0.0', '0.99.99')).toBe(true)
    expect(isNewer('0.2.3', '0.2.3')).toBe(false)
    expect(isNewer('0.2.3', '0.2.4')).toBe(false)
    expect(isNewer('0.1.9', '0.2.0')).toBe(false)
  })
})
