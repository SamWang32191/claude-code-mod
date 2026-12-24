// 原型，用完就丟。三個版本共用的樹枝：畫布 1600x1000，y 往下，陽光從右上來。
const fr = (n: number) => n - Math.floor(n)
export const hash = (n: number) => fr(Math.sin(n * 12.9898 + 4.1414) * 43758.5453)

/** 一根小枝：起點、方向（度，0 是往右，90 是往下）、長度、葉子大小、第幾根大枝。 */
export type Twig = { x: number; y: number; angle: number; length: number; leaf: number; bough: number }
/** 一根大枝：長在哪、往哪伸、多長、葉子多大、哪一層。 */
type Bough = { x: number; y: number; angle: number; length: number; leaf: number; layer: number; twigs: number; bend: number }
/** 每一層離牆多遠：越遠越糊、越淡。 */
export const LAYERS = [
  { blur: 15, alpha: 0.17 },
  { blur: 6.5, alpha: 0.2 },
  { blur: 2.4, alpha: 0.2 },
] as const

export const BOUGHS: Bough[] = [
  // 遠：大而糊，伸得最遠
  { x: 1680, y: -60, angle: 158, length: 980, leaf: 112, layer: 0, twigs: 8, bend: -14 },
  { x: 1690, y: 120, angle: 140, length: 760, leaf: 104, layer: 0, twigs: 7, bend: -16 },
  { x: 1250, y: -90, angle: 132, length: 460, leaf: 98, layer: 0, twigs: 5, bend: -10 },
  // 中
  { x: 1660, y: -40, angle: 150, length: 720, leaf: 82, layer: 1, twigs: 8, bend: -18 },
  { x: 1670, y: 190, angle: 134, length: 560, leaf: 78, layer: 1, twigs: 7, bend: -20 },
  { x: 1390, y: -60, angle: 128, length: 400, leaf: 74, layer: 1, twigs: 5, bend: -14 },
  // 近：小而清楚，只在右上角
  { x: 1650, y: 20, angle: 146, length: 470, leaf: 66, layer: 2, twigs: 7, bend: -22 },
  { x: 1660, y: 330, angle: 128, length: 380, leaf: 62, layer: 2, twigs: 6, bend: -18 },
  { x: 1510, y: -50, angle: 120, length: 300, leaf: 60, layer: 2, twigs: 5, bend: -12 },
]
export const LEAVES = 7

const rad = (deg: number) => (deg * Math.PI) / 180

/** 大枝上 t（0..1）那一點的位置和方向。 */
export const along = (b: Bough, t: number) => {
  let [x, y] = [b.x, b.y]
  const steps = 24
  for (let i = 0; i < Math.round(t * steps); i++) {
    const a = rad(b.angle + b.bend * (i / steps))
    x += (Math.cos(a) * b.length) / steps
    y += (Math.sin(a) * b.length) / steps
  }
  return { x, y, angle: b.angle + b.bend * t }
}

export const TWIGS: Twig[] = BOUGHS.flatMap((b, bough) =>
  Array.from({ length: b.twigs }, (_, i) => {
    const t = 0.16 + (0.84 * (i + 1)) / b.twigs
    const at = along(b, Math.min(t, 1))
    const isTip = i === b.twigs - 1
    const side = i % 2 === 0 ? 1 : -1
    const h = hash(bough * 7.1 + i)
    return {
      x: at.x, y: at.y, bough,
      angle: at.angle + (isTip ? 0 : side * (32 + 22 * h)),
      length: b.leaf * (2.9 + 1.4 * hash(bough + i * 3.3)) * (1 - 0.25 * t),
      leaf: b.leaf * (1 - 0.18 * t),
    }
  }),
)

/** 小枝上第 k 片葉子：葉柄的位置、朝向、長度、寬度佔長度多少。 */
export const leafOf = (w: Twig, twig: number, k: number) => {
  const id = twig * 17.3 + k * 3.7
  const t = (k + 0.6) / LEAVES
  const isTip = k === LEAVES - 1
  const side = k % 2 === 0 ? 1 : -1
  const a = rad(w.angle)
  return {
    x: w.x + Math.cos(a) * w.length * t,
    y: w.y + Math.sin(a) * w.length * t,
    // 葉子會往下垂一點
    angle: w.angle + (isTip ? 0 : side * (38 + 26 * hash(id))) + 10 * (hash(id + 1) - 0.5) - 8 * Math.cos(a) * -1,
    length: w.leaf * (0.72 + 0.5 * hash(id + 2)) * (isTip ? 1.05 : 1),
    slim: 0.36 + 0.14 * hash(id + 5),
  }
}

const n = (v: number) => String(Math.round(v))

/** 一片葉子的輪廓：葉柄端圓、葉尖尖。 */
const leafPath = (l: ReturnType<typeof leafOf>) => {
  const a = rad(l.angle)
  const p = (u: number, v: number) =>
    `${n(l.x + (Math.cos(a) * u - Math.sin(a) * v) * l.length)} ${n(l.y + (Math.sin(a) * u + Math.cos(a) * v) * l.length)}`
  const s = l.slim * 0.72
  return `M${p(0, 0)}C${p(0.12, s)} ${p(0.55, s)} ${p(1, 0)}C${p(0.55, -s)} ${p(0.12, -s)} ${p(0, 0)}Z`
}

/** 一根大枝的影子：枝幹一條線，葉子合成一個形狀（同一枝的葉子重疊不會更深）。 */
export function boughShadow(bough: number) {
  const b = BOUGHS[bough]!
  const spine = Array.from({ length: 9 }, (_, i) => along(b, i / 8)).map((p, i) => `${i ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`).join('')
  const mine = TWIGS.map((w, i) => ({ w, i })).filter(({ w }) => w.bough === bough)
  const stems = mine.map(({ w }) => `M${n(w.x)} ${n(w.y)}l${n(Math.cos(rad(w.angle)) * w.length)} ${n(Math.sin(rad(w.angle)) * w.length)}`).join('')
  const leaves = mine.flatMap(({ w, i }) => Array.from({ length: LEAVES }, (_, k) => leafPath(leafOf(w, i, k)))).join('')
  return { spine, stems, leaves, pivot: { x: b.x, y: b.y }, layer: b.layer, leaf: b.leaf }
}
