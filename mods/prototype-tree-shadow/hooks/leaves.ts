// 原型，用完就丟。版本 3：純葉影的 shader。引擎只讀不跑，所以只能 import 'claude-code/shader'。
// 跟 SVG 版是同一組樹枝，差別：每片葉子自己會抖、陣風的時間和強度每次不同、離牆越遠的影子邊緣越軟。
import {
  type Buffer, abs, buffer, clamp, composer, cos, exp, floor, fract, length, max, min, mix, mod, picture, pow, shader, shapes, sin, size, smoothstep,
  step, table, time, values, vec2, vec3, vec4,
} from 'claude-code/shader'

// 由 build/shader.ts 寫入：
// 小枝：x, y, 方向（度）, 長度
const TWIGS = table([[1455, 38, 186, 305], [1345, 91, 99, 313], [1273, 129, 184, 378], [1166, 189, 99, 346], [1095, 230, 196, 294], [991, 295, 94, 323], [923, 340, 192, 318], [823, 410, 144, 312], [1525, 268, 189, 414], [1459, 336, 99, 336], [1415, 382, 175, 367], [1353, 453, 89, 337], [1292, 527, 174, 260], [1235, 603, 79, 346], [1180, 680, 124, 234], [1150, 27, 164, 264], [1103, 87, 78, 326], [1058, 149, 164, 350], [1014, 212, 79, 293], [972, 276, 122, 293], [1507, 55, 188, 315], [1434, 107, 99, 231], [1386, 143, 194, 276], [1316, 200, 88, 225], [1271, 239, 184, 227], [1204, 300, 94, 272], [1162, 342, 172, 193], [1100, 408, 132, 187], [1562, 312, 171, 283], [1519, 368, 91, 249], [1492, 406, 164, 230], [1454, 465, 77, 212], [1418, 525, 156, 233], [1385, 587, 71, 257], [1355, 650, 114, 175], [1312, 48, 175, 289], [1276, 104, 70, 247], [1242, 162, 158, 222], [1211, 221, 65, 173], [1183, 281, 114, 167], [1540, 102, 179, 233], [1496, 141, 103, 225], [1468, 168, 171, 204], [1427, 210, 85, 229], [1388, 254, 168, 192], [1351, 300, 87, 173], [1317, 348, 124, 186], [1595, 420, 165, 173], [1562, 474, 74, 202], [1539, 515, 152, 160], [1518, 558, 75, 182], [1492, 616, 157, 179], [1474, 660, 110, 193], [1463, 38, 151, 219], [1441, 83, 61, 172], [1422, 129, 166, 192], [1403, 176, 62, 164], [1387, 223, 108, 132]])
// 小枝：葉子大小, 第幾根大枝
const TWIG_OF = table([[107, 0], [105, 0], [102, 0], [100, 0], [98, 0], [96, 0], [94, 0], [92, 0], [99, 1], [97, 1], [94, 1], [92, 1], [90, 1], [88, 1], [85, 1], [92, 2], [89, 2], [86, 2], [83, 2], [80, 2], [78, 3], [77, 3], [75, 3], [73, 3], [72, 3], [70, 3], [69, 3], [67, 3], [74, 4], [72, 4], [71, 4], [69, 4], [67, 4], [66, 4], [64, 4], [70, 5], [67, 5], [65, 5], [63, 5], [61, 5], [63, 6], [61, 6], [60, 6], [58, 6], [57, 6], [56, 6], [54, 6], [59, 7], [57, 7], [56, 7], [54, 7], [52, 7], [51, 7], [56, 8], [55, 8], [53, 8], [51, 8], [49, 8]])
// 大枝：x, y, 哪一層, 粗細
const BOUGHS = table([[1680, -60, 0, 9], [1690, 120, 0, 8], [1250, -90, 0, 8], [1660, -40, 1, 6], [1670, 190, 1, 6], [1390, -60, 1, 6], [1650, 20, 2, 5], [1660, 330, 2, 5], [1510, -50, 2, 5]])
// 枝幹，一根 5 段：x0, y0, x1, y1
const SPINES = table([[1680, -60, 1492, 20], [1492, 20, 1309, 110], [1309, 110, 1166, 189], [1166, 189, 991, 295], [991, 295, 823, 410], [1690, 120, 1571, 225], [1571, 225, 1459, 336], [1459, 336, 1373, 429], [1373, 429, 1273, 552], [1273, 552, 1180, 680], [1250, -90, 1187, -18], [1187, -18, 1127, 57], [1127, 57, 1080, 118], [1080, 118, 1025, 196], [1025, 196, 972, 276], [1660, -40, 1532, 38], [1532, 38, 1410, 125], [1410, 125, 1316, 200], [1316, 200, 1204, 300], [1204, 300, 1100, 408], [1670, 190, 1591, 276], [1591, 276, 1519, 368], [1519, 368, 1467, 445], [1467, 445, 1407, 545], [1407, 545, 1355, 650], [1390, -60, 1340, 7], [1340, 7, 1294, 76], [1294, 76, 1259, 133], [1259, 133, 1219, 206], [1219, 206, 1183, 281], [1650, 20, 1571, 77], [1571, 77, 1496, 141], [1496, 141, 1440, 196], [1440, 196, 1376, 269], [1376, 269, 1317, 348], [1660, 330, 1613, 394], [1613, 394, 1570, 460], [1570, 460, 1539, 515], [1539, 515, 1504, 587], [1504, 587, 1474, 660], [1510, -50, 1480, 5], [1480, 5, 1452, 61], [1452, 61, 1431, 106], [1431, 106, 1408, 164], [1408, 164, 1387, 223]])
const SEGMENTS = 5
const LEAVES = 7
const LEAF_COUNT = 406
const STEM_COUNT = 103
const SPINE_COUNT = 45

/** 葉影多濃：0 是第一版的淡，1 最濃。 */
const knobs = values({ depth: [0, 1] })

const hash = (n: number): number => fract(sin(n * 12.9898 + 4.1414) * 43758.5453)
const rad = (deg: number): number => deg * 0.0174533
const turned = (v: vec2, a: number): vec2 => vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a))
const corner = (v: number): vec2 => vec2((v % 2) * 2 - 1, v < 2 ? -1 : 1)

/**
 * 1600x1000 的畫布（y 往下）貼齊右上角、蓋滿視窗；最多放大 1.5 倍，更大的視窗左邊和下面就只有牆。
 *
 * 一定要有上限：shapes 的 cover 是絕對面積（幾個 1512x945），葉子跟著視窗放大，面積就會超過。
 * 一超過，app 會整批形狀都不畫，也不報錯，只剩一面空牆。
 */
const fit = (): number => min(max(size.x / 1600, size.y / 1000), 1.5)
const toClip = (at: vec2): vec2 => vec2((vec2(size.x - (1600 - at.x) * fit(), size.y - at.y * fit()) / size) * 2 - 1)
const toCanvas = (point: vec2): vec2 => vec2(1600 - (size.x - point.x) / fit(), (size.y - point.y) / fit())

/** 陣風，0 到 1 多一點：大約 45 秒一次，每次的時間和強度都不一樣。x 越靠左越晚吹到。 */
const gust = (x: number): number => {
  const t = time + 32 - (1600 - x) / 900
  const k = floor(t / 45)
  const u = t - k * 45 - 4 - 22 * hash(k * 1.7)
  const swell = smoothstep(0, 2.2, u) * exp(-max(u - 2.2, 0) / 3.6)
  return swell * (0.65 + 0.45 * hash(k + 3)) * (1 + 0.38 * sin(u * 2.3))
}

/** 影子離牆多遠，邊緣就有多軟（畫布的點）。 */
const soft = (layer: number): number => (layer < 0.5 ? 17 : layer < 1.5 ? 6.5 : 2.6)

/** 大枝現在轉了幾度。 */
const swing = (bough: number): number => {
  const b = BOUGHS.at(bough)
  const calm = 0.42 * sin(time * (0.5 + 0.2 * hash(bough)) + bough * 2.1) + 0.16 * sin(time * 1.13 + bough * 4.7)
  return calm * (0.7 + 0.25 * b.z) - gust(b.x - 300 + 60 * bough) * (2.4 + 1.1 * b.z)
}
/** 跟著大枝一起轉。 */
const withBough = (at: vec2, bough: number): vec2 => {
  const b = BOUGHS.at(bough)
  return vec2(b.xy + turned(vec2(at - b.xy), rad(swing(bough))))
}

// 一層一個顏色通道，累加起來是「這裡被幾片葉子擋住」；畫牆的時候再換算成影子，所以葉子疊很多也不會越來越黑。
const shade: Buffer = buffer({ scale: 0.5, float: 16 })
const channel = (layer: number): vec3 => vec3(layer < 0.5 ? 1 : 0, abs(layer - 1) < 0.5 ? 1 : 0, layer > 1.5 ? 1 : 0)

const stems = shapes({ count: 4, instances: STEM_COUNT, cover: 2.4, draw: 'strip', into: shade, blend: 'add', clear: true }, (v, i) => {
  const isSpine = i < SPINE_COUNT
  const s = SPINES.at(i)
  const w = TWIGS.at(i - SPINE_COUNT)
  const bough = isSpine ? floor(i / SEGMENTS) : TWIG_OF.at(i - SPINE_COUNT).y
  const b = BOUGHS.at(bough)
  const from = vec2(isSpine ? s.xy : w.xy)
  const to = vec2(isSpine ? s.zw : vec2(w.xy + vec2(cos(rad(w.z)), sin(rad(w.z))) * w.w))
  const p = withBough(from, bough)
  const q = withBough(to, bough)
  const c = corner(v)
  const way = vec2((q - p) / max(length(vec2(q - p)), 1))
  const half = (isSpine ? b.w : b.w / 2.4) / 2
  const wide = half + soft(b.z)
  const at = vec2(mix(p, q, c.y * 0.5 + 0.5) + vec2(-way.y, way.x) * c.x * wide)
  return { at: toClip(at), a: vec4(c.x * wide, half, soft(b.z), 0), b: vec4(channel(b.z), 0) }
}, s => vec4(s.b.rgb * smoothstep(s.a.y + s.a.z, s.a.y - s.a.z, abs(s.a.x)) * min(1, (s.a.y * 2) / s.a.z), 0))

const leaves = shapes({ count: 4, instances: LEAF_COUNT, cover: 8, draw: 'strip', into: shade, blend: 'add' }, (v, i) => {
  const twig = floor(i / LEAVES)
  const k = i - twig * LEAVES
  const w = TWIGS.at(twig)
  const of = TWIG_OF.at(twig)
  const bough = of.y
  const b = BOUGHS.at(bough)
  const id = twig * 17.3 + k * 3.7
  const isTip = k > LEAVES - 1.5
  const side = (k % 2) * -2 + 1
  const wind = gust(w.x)
  // 小枝比大枝慢半拍；葉子再自己抖
  const lag = 0.9 * sin(time * (0.8 + 0.5 * hash(twig)) + twig * 1.9) - wind * (2.5 + 2 * hash(twig + 9))
  const flutter = 2.2 * sin(time * (1.1 + 0.9 * hash(id + 7)) + id) * (1 + 1.2 * wind) - wind * 7 * side * hash(id + 8)
  const dir = rad(w.z + lag)
  const stalk = vec2(w.xy + vec2(cos(dir), sin(dir)) * w.w * ((k + 0.6) / LEAVES))
  const droop = 10 * (hash(id + 1) - 0.5) + 8 * cos(rad(w.z))
  const face = rad(w.z + lag + (isTip ? 0 : side * (38 + 26 * hash(id))) + droop + flutter + swing(bough))
  const long = of.x * (0.72 + 0.5 * hash(id + 2)) * (isTip ? 1.05 : 1)
  const slim = 0.36 + 0.14 * hash(id + 5)
  const blur = soft(b.z)
  const c = corner(v)
  const u = mix(-blur, long + blur, c.y * 0.5 + 0.5)
  const across = c.x * (0.56 * slim * long + blur)
  return {
    at: toClip(vec2(withBough(stalk, bough) + turned(vec2(u, across), face))),
    a: vec4(u, across, long, slim),
    b: vec4(channel(b.z), blur),
  }
}, s => {
  const along = s.a.x / s.a.z
  const t = clamp(along, 0, 1)
  const half = 1.5 * s.a.w * pow(t, 0.62) * (1 - t) * s.a.z
  const past = max(-along, along - 1) * s.a.z
  const off = past > 0 ? length(vec2(past, s.a.y)) : abs(s.a.y) - half
  return vec4(s.b.rgb * smoothstep(s.b.a, -s.b.a, off), 0)
})

const wall = picture(p => {
  const at = toCanvas(p.point)
  // 右上被太陽照著，往左下暗一點點
  const down = clamp(((1600 - at.x) / 1600 + at.y / 1000) / 2, 0, 1)
  const base = vec3(mix(mix(vec3(0.984, 0.965, 0.918), vec3(0.953, 0.933, 0.89), smoothstep(0, 0.5, down)), vec3(0.93, 0.906, 0.855), smoothstep(0.5, 1, down)))
  const hit = shade.sample(p.uv)
  // 遠的那層壓低：它疊起來會變成一整片灰，葉子的形狀反而看不出來
  const cover = vec3(1 - exp(-1.3 * hit.r), 1 - exp(-2 * hit.g), 1 - exp(-2.6 * hit.b))
  const k = knobs.depth
  const light = (1 - mix(0.2, 0.26, k) * cover.r) * (1 - mix(0.27, 0.46, k) * cover.g) * (1 - mix(0.3, 0.56, k) * cover.b)
  // 越靠近文字越淡：跟 SVG 版的 fade 同一個橢圓
  const away = length(vec2((at - vec2(1680, 120)) / vec2(620, 1000)))
  const open = 1 - mix(0.83, 0.5, k) * smoothstep(mix(0.2, 0.34, k), mix(0.52, 0.72, k), away) - 0.1 * smoothstep(0.7, 1.2, away)
  // 文字欄跟輸入框一樣寬：欄裡的葉影最多三成，淡色小字才維持 4.5:1；出了欄外 120 點就完全放開
  const column = composer.z > composer.x + 0.05 ? vec2(composer.xz) : vec2(0.3, 0.85)
  const inText = smoothstep(column.y * size.x + 120, column.y * size.x, p.point.x) * smoothstep(column.x * size.x - 120, column.x * size.x, p.point.x)
  const keep = min(open, mix(1, 0.3, inText))
  const grain = (hash(p.pixel.x * 0.71 + p.pixel.y * 1.37) - 0.5) / 200
  return vec4(mix(base, vec3(mix(vec3(0.435, 0.4, 0.275), vec3(0.37, 0.36, 0.25), k)), (1 - light) * keep) + grain, 1)
})

export default shader({ fps: 30, passes: [shade, stems, leaves, wall] })
