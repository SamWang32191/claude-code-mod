// 原型，用完就丟。把 tree.ts 的樹枝寫進 hooks/leaves.ts 的表格。
import { BOUGHS, LEAVES, TWIGS, along } from './tree.ts'
const SEGMENTS = 5
const r = Math.round
const rows = (list: number[][]) => list.map(row => `[${row.join(', ')}]`).join(', ')
const spines = BOUGHS.flatMap(b => Array.from({ length: SEGMENTS }, (_, i) => {
  const [p, q] = [along(b, i / SEGMENTS), along(b, (i + 1) / SEGMENTS)]
  return [r(p.x), r(p.y), r(q.x), r(q.y)]
}))
export const tables = `// 由 build/shader.ts 寫入：
// 小枝：x, y, 方向（度）, 長度
const TWIGS = table([${rows(TWIGS.map(w => [r(w.x), r(w.y), r(w.angle), r(w.length)]))}])
// 小枝：葉子大小, 第幾根大枝
const TWIG_OF = table([${rows(TWIGS.map(w => [r(w.leaf), w.bough]))}])
// 大枝：x, y, 哪一層, 粗細
const BOUGHS = table([${rows(BOUGHS.map(b => [b.x, b.y, b.layer, r(b.leaf / 13)]))}])
// 枝幹，一根 ${SEGMENTS} 段：x0, y0, x1, y1
const SPINES = table([${rows(spines)}])
const SEGMENTS = ${SEGMENTS}
const LEAVES = ${LEAVES}
const LEAF_COUNT = ${TWIGS.length * LEAVES}
const STEM_COUNT = ${spines.length + TWIGS.length}
const SPINE_COUNT = ${spines.length}
`
export async function writeShader(root: string) {
  const template = await Bun.file(`${root}/build/leaves.template.ts`).text()
  await Bun.write(`${root}/hooks/leaves.ts`, template.replace('//TABLES//', () => tables))
}
if (import.meta.main) await writeShader(import.meta.dir + '/..')
