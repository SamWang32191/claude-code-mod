// 原型，用完就丟。bun mods/prototype-tree-shadow/build/build.ts：重新產生 hooks/ 裡的 *.gen.ts 和 leaves.ts。
import { colorsOf, render } from '../../../scripts/gen-colors.ts'
import palette from './palette.ts'
import { writeShader } from './shader.ts'
import { framed, pure } from './svg.ts'
const root = `${import.meta.dir}/..`
const { colors, problems } = colorsOf(palette as never)
if (problems.length > 0) throw new Error(problems.join('\n'))
await Bun.write(`${root}/hooks/colors.gen.ts`, render(colors, '../build/palette.ts'))
const out = { PURE: pure(), PURE_MOBILE: pure(0.35), FRAMED: framed(), FRAMED_MOBILE: framed(0.35) }
await Bun.write(`${root}/hooks/scenes.gen.ts`, Object.entries(out).map(([name, svg]) => `export const ${name} = ${JSON.stringify(svg)}\n`).join(''))
await writeShader(root)
console.log(Object.entries(out).map(([name, svg]) => `${name} ${svg.length}`).join(', '))
