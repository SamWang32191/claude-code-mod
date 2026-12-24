// 原型，用完就丟。版本 1（純葉影）和版本 2（葉影＋窗框）的 SVG。
import { BOUGHS, LAYERS, boughShadow, hash } from './tree.ts'

export const WALL = '#f3eee3'
const SHADOW = '#6f6646'

/** 平常的微風：每根大枝自己的週期，約 10 秒一次來回。陣風：全部同一個週期，右邊先動，慢慢傳到左邊。 */
const GUST = 46
const css = () => {
  const gust = [[0, 0], [54, 0], [58, 1], [61, 0.35], [64.5, 0.85], [68, 0.2], [72, 0.5], [77, 0.05], [82, 0.2], [90, 0], [100, 0]]
  const frames = (deg: number, x: number, y: number) =>
    gust.map(([at, k]) => `${at}%{transform:translate(${(x * k!).toFixed(1)}px,${(y * k!).toFixed(1)}px) rotate(${(deg * k!).toFixed(2)}deg)}`).join('')
  const boughs = BOUGHS.map((b, i) => {
    const amp = [0.55, 0.8, 1][b.layer]! * (0.8 + 0.4 * hash(i))
    const breath = 8.5 + 4 * hash(i * 2.3)
    const o = `transform-origin:${b.x}px ${b.y}px`
    return `
.g${i}{${o};will-change:transform;animation:gust${b.layer} ${GUST}s ${(-GUST * 0.3 + 0.9 * hash(i * 5.1)).toFixed(2)}s ease-in-out infinite}
.b${i}{${o};will-change:transform;animation:b${i} ${breath.toFixed(1)}s ${(-breath * hash(i * 1.7)).toFixed(1)}s ease-in-out infinite alternate}
@keyframes b${i}{from{transform:rotate(${(-amp * 0.5).toFixed(2)}deg)}to{transform:rotate(${(amp * 0.5).toFixed(2)}deg)}}`
  }).join('')
  return `@keyframes gust0{${frames(-2.4, -14, 6)}}@keyframes gust1{${frames(-3.5, -19, 9)}}@keyframes gust2{${frames(-4.7, -22, 12)}}${boughs}`
}

const leaves = () =>
  BOUGHS.map((b, i) => {
    const s = boughShadow(i)
    const thick = b.leaf / 13
    return `<g class="g${i}"><g class="b${i}"><g filter="url(#f${b.layer})" opacity="${LAYERS[b.layer]!.alpha}"><path d="${s.leaves}" fill="${SHADOW}"/><path d="${s.spine}" fill="none" stroke="${SHADOW}" stroke-width="${thick.toFixed(1)}"/><path d="${s.stems}" fill="none" stroke="${SHADOW}" stroke-width="${(thick / 2.4).toFixed(1)}"/></g></g></g>`
  }).join('\n')

const filters = LAYERS.map((l, i) => `<filter id="f${i}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${l.blur}"/></filter>`).join('')

/** 牆面：右上被太陽照著，往左下暗一點點。 */
const sun = `<linearGradient id="sun" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset=".55" stop-color="${WALL}"/><stop offset="1" stop-color="#ede7da"/></linearGradient>`
/** 蓋在葉影上的一層牆色：右上角透明，越往文字區越濃，葉影就越淡。 */
const fade = `<radialGradient id="fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1680 120) scale(620 1000)"><stop offset=".22" stop-color="${WALL}" stop-opacity="0"/><stop offset=".5" stop-color="${WALL}" stop-opacity=".83"/><stop offset=".8" stop-color="${WALL}" stop-opacity=".84"/><stop offset="1" stop-color="${WALL}" stop-opacity=".86"/></radialGradient>`

const wrap = (defs: string, body: string, veil: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><defs>${sun}${fade}${filters}${defs}</defs><style>${css()}</style><rect width="100%" height="100%" fill="${WALL}"/><svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMin slice">${body}</svg>${veil > 0 ? `<rect width="100%" height="100%" fill="${WALL}" opacity="${veil}"/>` : ''}</svg>`

export const pure = (veil = 0) =>
  wrap('', `<rect width="1600" height="1000" fill="url(#sun)"/>${leaves()}<rect width="1600" height="1000" fill="url(#fade)"/>`, veil)

/** 窗格：斜斜照在牆上的光，四格。窗框和窗外是蓋在葉影上面的暗牆，所以葉影只在光裡看得到。 */
export const framed = (veil = 0) => {
  const at = (u: number, v: number) => [1730 - u * 760 - v * 330, -170 + u * 70 + v * 1010]
  const pane = (u0: number, u1: number, v0: number, v1: number) =>
    `M${[at(u0, v0), at(u0, v1), at(u1, v1), at(u1, v0)].map(p => p.map(Math.round).join(' ')).join('L')}Z`
  const panes = [0, 1].flatMap(c => [0, 1, 2].map(r => pane(0.02 + c * 0.5, 0.48 + c * 0.5, 0.01 + r * 0.333, 0.313 + r * 0.333))).join('')
  const shade = `<linearGradient id="shade" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2d9c6"/><stop offset=".45" stop-color="#ebe4d6"/><stop offset="1" stop-color="#eee8dc"/></linearGradient><filter id="edge" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="5"/></filter>`
  const low = `<radialGradient id="low" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1680 120) scale(640 1050)"><stop offset=".24" stop-color="#f8f3e8" stop-opacity="0"/><stop offset=".5" stop-color="#f8f3e8" stop-opacity=".8"/><stop offset="1" stop-color="#f8f3e8" stop-opacity=".84"/></radialGradient>`
  return wrap(
    shade + low,
    `<rect width="1600" height="1000" fill="#fcf7ec"/>${leaves()}<rect width="1600" height="1000" fill="url(#low)"/><path fill-rule="evenodd" fill="url(#shade)" filter="url(#edge)" d="M-200 -200H1900V1200H-200Z${panes}"/>`,
    veil,
  )
}

/** 預覽用：把動畫凍結在第 t 秒。 */
export const freeze = (svg: string, t: number) =>
  svg.replace(/(animation:\S+ [\d.]+s )(-?[\d.]+)s/g, (_, head, delay) => `${head}${(Number(delay) - t).toFixed(2)}s`).replace('</style>', '[class]{animation-play-state:paused!important}</style>')
