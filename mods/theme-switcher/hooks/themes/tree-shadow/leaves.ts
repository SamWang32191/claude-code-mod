// 樹影在桌面 app 播的葉影：樹葉的影子落在牆上，隨著微風晃，偶爾來一陣風。
//
// 這個檔不是一般的 TypeScript：引擎只讀不跑，把它編成 GPU 程式，所以只能 import 'claude-code/shader'。
// 手機不播它，顯示 scene.gen.ts 那張 SVG（從 scenes/tree-shadow.ts 組的）；兩邊要是同一棵樹，repo 的 tests/shaders.test.ts 會比。
// 桌面不播它的時候（「減少動態」、shader 播不動）看不到那張 SVG，只有 theme.ts 墊的一面素牆。
//
// 運算都寫成純量，不讓向量直接加減乘除：repo 的測試會在 CPU 上真的跑這個檔，量葉影蓋住多少面積、文字後面有多深。
//
// 座標是 1600x1000 的畫布，y 往下，陽光從右上來。樹枝分三層，離牆越遠影子越軟、越淡，也晃得越少。
import {
  type Buffer, abs, buffer, clamp, composer, cos, exp, floor, int, length, max, min, mix, picture, pow, shader, shapes, signed, sin, size,
  smoothstep, table, time, vec2, vec3, vec4,
} from 'claude-code/shader'

// ── 樹 ─────────────────────────────────────
// 這幾張表和 hash 的數字跟 scenes/tree-shadow.ts 裡的一樣（那邊把 TWIGS 和 TWIG_OF 併成一張），改一邊就要改另一邊。

/** 大枝：長在哪裡 x, y、第幾層（0 遠、1 中、2 近）、多粗。 */
const BOUGHS = table([
  [1680, -60, 0, 9], [1690, 120, 0, 8], [1250, -90, 0, 8],
  [1660, -40, 1, 6], [1670, 190, 1, 6], [1390, -60, 1, 6],
  [1650, 20, 2, 5], [1660, 330, 2, 5], [1510, -50, 2, 5],
])
/** 大枝的枝幹，一根分五段：x0, y0, x1, y1。 */
const SPINES = table([
  [1680, -60, 1492, 20], [1492, 20, 1309, 110], [1309, 110, 1166, 189], [1166, 189, 991, 295], [991, 295, 823, 410],
  [1690, 120, 1571, 225], [1571, 225, 1459, 336], [1459, 336, 1373, 429], [1373, 429, 1273, 552], [1273, 552, 1180, 680],
  [1250, -90, 1187, -18], [1187, -18, 1127, 57], [1127, 57, 1080, 118], [1080, 118, 1025, 196], [1025, 196, 972, 276],
  [1660, -40, 1532, 38], [1532, 38, 1410, 125], [1410, 125, 1316, 200], [1316, 200, 1204, 300], [1204, 300, 1100, 408],
  [1670, 190, 1591, 276], [1591, 276, 1519, 368], [1519, 368, 1467, 445], [1467, 445, 1407, 545], [1407, 545, 1355, 650],
  [1390, -60, 1340, 7], [1340, 7, 1294, 76], [1294, 76, 1259, 133], [1259, 133, 1219, 206], [1219, 206, 1183, 281],
  [1650, 20, 1571, 77], [1571, 77, 1496, 141], [1496, 141, 1440, 196], [1440, 196, 1376, 269], [1376, 269, 1317, 348],
  [1660, 330, 1613, 394], [1613, 394, 1570, 460], [1570, 460, 1539, 515], [1539, 515, 1504, 587], [1504, 587, 1474, 660],
  [1510, -50, 1480, 5], [1480, 5, 1452, 61], [1452, 61, 1431, 106], [1431, 106, 1408, 164], [1408, 164, 1387, 223],
])
/** 小枝：從哪裡長出來 x, y、朝哪邊（度，0 是往右、90 是往下）、多長。 */
const TWIGS = table([
  [1455, 38, 186, 305], [1345, 91, 99, 313], [1273, 129, 184, 378], [1166, 189, 99, 346], [1095, 230, 196, 294], [991, 295, 94, 323],
  [923, 340, 192, 318], [823, 410, 144, 312], [1525, 268, 189, 414], [1459, 336, 99, 336], [1415, 382, 175, 367], [1353, 453, 89, 337],
  [1292, 527, 174, 260], [1235, 603, 79, 346], [1180, 680, 124, 234], [1150, 27, 164, 264], [1103, 87, 78, 326], [1058, 149, 164, 350],
  [1014, 212, 79, 293], [972, 276, 122, 293], [1507, 55, 188, 315], [1434, 107, 99, 231], [1386, 143, 194, 276], [1316, 200, 88, 225],
  [1271, 239, 184, 227], [1204, 300, 94, 272], [1162, 342, 172, 193], [1100, 408, 132, 187], [1562, 312, 171, 283], [1519, 368, 91, 249],
  [1492, 406, 164, 230], [1454, 465, 77, 212], [1418, 525, 156, 233], [1385, 587, 71, 257], [1355, 650, 114, 175], [1312, 48, 175, 289],
  [1276, 104, 70, 247], [1242, 162, 158, 222], [1211, 221, 65, 173], [1183, 281, 114, 167], [1540, 102, 179, 233], [1496, 141, 103, 225],
  [1468, 168, 171, 204], [1427, 210, 85, 229], [1388, 254, 168, 192], [1351, 300, 87, 173], [1317, 348, 124, 186], [1595, 420, 165, 173],
  [1562, 474, 74, 202], [1539, 515, 152, 160], [1518, 558, 75, 182], [1492, 616, 157, 179], [1474, 660, 110, 193], [1463, 38, 151, 219],
  [1441, 83, 61, 172], [1422, 129, 166, 192], [1403, 176, 62, 164], [1387, 223, 108, 132],
])
/** 同一根小枝：葉子多大、長在第幾根大枝上。 */
const TWIG_OF = table([
  [107, 0], [105, 0], [102, 0], [100, 0], [98, 0], [96, 0], [94, 0], [92, 0], [99, 1], [97, 1], [94, 1], [92, 1],
  [90, 1], [88, 1], [85, 1], [92, 2], [89, 2], [86, 2], [83, 2], [80, 2], [78, 3], [77, 3], [75, 3], [73, 3],
  [72, 3], [70, 3], [69, 3], [67, 3], [74, 4], [72, 4], [71, 4], [69, 4], [67, 4], [66, 4], [64, 4], [70, 5],
  [67, 5], [65, 5], [63, 5], [61, 5], [63, 6], [61, 6], [60, 6], [58, 6], [57, 6], [56, 6], [54, 6], [59, 7],
  [57, 7], [56, 7], [54, 7], [52, 7], [51, 7], [56, 8], [55, 8], [53, 8], [51, 8], [49, 8],
])

const SEGMENTS = 5
const SPINE_COUNT = 45
const TWIG_COUNT = 58
/** 一根小枝幾片葉子，最後一片長在枝頭。 */
const LEAVES = 7

/**
 * 0 到 1 的亂數，n 是小於 65536 的整數。
 *
 * 用整數算：常見的 fract(sin(n)) 在每種 GPU 上算出來都不同，手機那張 SVG 就會變成另一棵樹。
 * 乘數不能再大，JS 才算得準（SVG 那邊和測試都是用 JS 算的）。
 */
const hash = (n: number): number => {
  const a = int(int(n) * 374761393)
  const b = int(int(a ^ (a >>> 15)) * 1274126)
  return signed(int(int(b ^ (b >>> 13)) & 65535)) / 65536
}

// ── 風 ─────────────────────────────────────

const rad = (deg: number): number => deg * 0.0174533

/** 一陣風現在吹到 x 這裡有多強，0 到 1 多一點。平均 45 秒一次，間隔在 30 到 60 秒之間，每次的強度也不同；從右邊吹過來，慢慢停下。 */
const gust = (x: number): number => {
  const t = time + 32 - (1600 - x) / 900
  const turn = floor(t / 45)
  const since = t - turn * 45 - 4 - 15 * hash(turn * 2)
  const swell = smoothstep(0, 2.2, since) * exp(-max(since - 2.2, 0) / 3.6)
  return swell * (0.65 + 0.45 * hash(turn * 2 + 1)) * (1 + 0.38 * sin(since * 2.3))
}

/** 大枝現在轉了幾度。 */
const swing = (bough: number): number => {
  const b = BOUGHS.at(bough)
  const calm = 0.42 * sin(time * (0.5 + 0.2 * hash(bough + 60000)) + bough * 2.1) + 0.16 * sin(time * 1.13 + bough * 4.7)
  return calm * (0.7 + 0.25 * b.z) - gust(b.x - 300 + 60 * bough) * (2.4 + 1.1 * b.z)
}

/** (x, y) 跟著它的大枝一起轉之後在哪裡。 */
const onBough = (x: number, y: number, bough: number): vec2 => {
  const b = BOUGHS.at(bough)
  const a = rad(swing(bough))
  return vec2(b.x + (x - b.x) * cos(a) - (y - b.y) * sin(a), b.y + (x - b.x) * sin(a) + (y - b.y) * cos(a))
}

// ── 畫布到視窗 ─────────────────────────────

/**
 * 畫布貼齊右上角、蓋滿視窗，但最多放大 1.5 倍；再大的視窗，左邊和下面就只有牆。
 *
 * 一定要有上限。shapes 的 cover 是絕對面積（幾個 1512x945 點的視窗），葉子跟著視窗放大，面積就會超過；
 * 一超過，app 會整批都不畫，也不報錯，只剩一面空牆。
 */
const fit = (): number => min(max(size.x / 1600, size.y / 1000), 1.5)

const toClip = (x: number, y: number): vec2 =>
  vec2(((size.x - (1600 - x) * fit()) / size.x) * 2 - 1, ((size.y - y * fit()) / size.y) * 2 - 1)

// ── 葉影 ───────────────────────────────────
// 一層一個顏色通道，累加起來是「這裡被幾片葉子擋住」。畫牆的時候才換算成深淺，所以葉子疊再多也不會一直變黑。

const shade: Buffer = buffer({ scale: 0.5, float: 16 })

/** 影子的邊緣有多軟（畫布的點）：離牆越遠越軟。 */
const soft = (layer: number): number => (layer < 0.5 ? 17 : layer < 1.5 ? 6.5 : 2.6)

/** 這一層的顏色通道，加上邊緣多軟。 */
const channel = (layer: number): vec4 =>
  vec4(layer < 0.5 ? 1 : 0, layer > 0.5 && layer < 1.5 ? 1 : 0, layer > 1.5 ? 1 : 0, soft(layer))

/** 長條的四個角：x 是左或右，y 是頭（0）或尾（1）。 */
const corner = (v: number): vec2 => vec2((v % 2) * 2 - 1, v < 2 ? 0 : 1)

/** 枝幹和小枝。 */
const stems = shapes({ count: 4, instances: SPINE_COUNT + TWIG_COUNT, cover: 1.8, draw: 'strip', into: shade, blend: 'add', clear: true }, (v, i) => {
  const isSpine = i < SPINE_COUNT
  const s = SPINES.at(i)
  const w = TWIGS.at(i - SPINE_COUNT)
  const bough = isSpine ? floor(i / SEGMENTS) : TWIG_OF.at(i - SPINE_COUNT).y
  const b = BOUGHS.at(bough)
  const p = onBough(isSpine ? s.x : w.x, isSpine ? s.y : w.y, bough)
  const q = onBough(isSpine ? s.z : w.x + cos(rad(w.z)) * w.w, isSpine ? s.w : w.y + sin(rad(w.z)) * w.w, bough)
  const long = max(length(vec2(q.x - p.x, q.y - p.y)), 1)
  const half = (isSpine ? b.w : b.w / 2.4) / 2
  const c = corner(v)
  const across = c.x * (half + soft(b.z))
  return {
    at: toClip(mix(p.x, q.x, c.y) - ((q.y - p.y) / long) * across, mix(p.y, q.y, c.y) + ((q.x - p.x) / long) * across),
    a: vec4(across, half, 0, 0),
    b: channel(b.z),
  }
}, s => {
  // 比邊緣的柔邊還細的枝條，影子本來就淡。
  const k = smoothstep(s.a.y + s.b.a, s.a.y - s.b.a, abs(s.a.x)) * min(1, (s.a.y * 2) / s.b.a)
  return vec4(s.b.r * k, s.b.g * k, s.b.b * k, 0)
})

const leaves = shapes({ count: 4, instances: TWIG_COUNT * LEAVES, cover: 6.5, draw: 'strip', into: shade, blend: 'add' }, (v, i) => {
  const twig = floor(i / LEAVES)
  const k = i - twig * LEAVES
  const isTip = k > LEAVES - 1.5
  const side = 1 - (k % 2) * 2
  const w = TWIGS.at(twig)
  const leafSize = TWIG_OF.at(twig).x
  const bough = TWIG_OF.at(twig).y
  const b = BOUGHS.at(bough)

  // 小枝比大枝慢半拍，葉子再自己抖。
  const wind = gust(w.x)
  const lag = 0.9 * sin(time * (0.8 + 0.5 * hash(twig + 61000)) + twig * 1.9) - wind * (2.5 + 2 * hash(twig + 62000))
  const flutter = 2.2 * sin(time * (1.1 + 0.9 * hash(i + 4000)) + i * 2.4) * (1 + 1.2 * wind) - wind * 7 * side * hash(i + 5000)

  const along = (w.w * (k + 0.6)) / LEAVES
  const stalk = onBough(w.x + cos(rad(w.z + lag)) * along, w.y + sin(rad(w.z + lag)) * along, bough)
  // 葉子左右交錯，會往下垂一點。
  const rest = w.z + (isTip ? 0 : side * (38 + 26 * hash(i))) + 10 * (hash(i + 1000) - 0.5) + 8 * cos(rad(w.z))
  const face = rad(rest + lag + flutter + swing(bough))
  const long = leafSize * (0.72 + 0.5 * hash(i + 2000)) * (isTip ? 1.05 : 1)
  const slim = 0.36 + 0.14 * hash(i + 3000)

  const c = corner(v)
  const u = mix(-soft(b.z), long + soft(b.z), c.y)
  const across = c.x * (0.56 * slim * long + soft(b.z))
  return {
    at: toClip(stalk.x + u * cos(face) - across * sin(face), stalk.y + u * sin(face) + across * cos(face)),
    a: vec4(u, across, long, slim),
    b: channel(b.z),
  }
}, s => {
  // 葉柄那端圓、葉尖尖。
  const t = clamp(s.a.x / s.a.z, 0, 1)
  const half = 1.5 * s.a.w * pow(t, 0.62) * (1 - t) * s.a.z
  const past = max(-s.a.x, s.a.x - s.a.z)
  const off = past > 0 ? length(vec2(past, s.a.y)) : abs(s.a.y) - half
  const k = smoothstep(s.b.a, -s.b.a, off)
  return vec4(s.b.r * k, s.b.g * k, s.b.b * k, 0)
})

// ── 牆 ─────────────────────────────────────

const wall = picture(p => {
  const x = 1600 - (size.x - p.point.x) / fit()
  const y = (size.y - p.point.y) / fit()

  // 右上被太陽照著，往左下暗一點點。
  const down = clamp(((1600 - x) / 1600 + y / 1000) / 2, 0, 1)
  const sunlit = mix(vec3(0.984, 0.965, 0.918), vec3(0.953, 0.933, 0.89), smoothstep(0, 0.5, down))
  const base = mix(sunlit, vec3(0.93, 0.906, 0.855), smoothstep(0.5, 1, down))

  // 三層各有自己最深能多深。最遠那層壓得最低：它疊起來會變成一整片灰，葉子的形狀反而看不出來。
  const hit = shade.sample(p.uv)
  const light = (1 - 0.24 * (1 - exp(-1.3 * hit.r))) * (1 - 0.394 * (1 - exp(-2 * hit.g))) * (1 - 0.469 * (1 - exp(-2.6 * hit.b)))

  // 從右上角往左下慢慢淡掉。
  const away = length(vec2((x - 1680) / 620, (y - 120) / 1000))
  const open = 1 - 0.616 * smoothstep(0.29, 0.65, away) - 0.1 * smoothstep(0.7, 1.2, away)

  // 文字欄跟輸入框一樣寬，欄裡的葉影最多三成，淡色小字才看得清楚；欄外 120 點以內慢慢放開。
  // 還沒量到輸入框時四個值都是 0，先照一般視窗的位置猜。
  const isKnown = composer.z > composer.x + 0.05
  const left = (isKnown ? composer.x : 0.3) * size.x
  const right = (isKnown ? composer.z : 0.85) * size.x
  const inText = smoothstep(left - 120, left, p.point.x) * smoothstep(right + 120, right, p.point.x)

  const color = mix(base, vec3(0.393, 0.374, 0.259), (1 - light) * min(open, mix(1, 0.3, inText)))
  // 很淡的雜點，大片漸層才不會出現一條一條的色階。
  const grain = (hash((p.cell.x % 251) * 251 + (p.cell.y % 251)) - 0.5) / 200
  return vec4(color.r + grain, color.g + grain, color.b + grain, 1)
})

export default shader({ fps: 30, passes: [shade, stems, leaves, wall] })
