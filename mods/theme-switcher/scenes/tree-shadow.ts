// 樹影的場景：一張固定的 SVG。這個檔不會被 mod 載入：`bun run gen` 用它組出 hooks/themes/tree-shadow/scene.gen.ts。
//
// 只有手機看得到這一張：手機不播 shader，所以它自己要是完整的畫面。
// 桌面 app 的葉影是 shader 畫的（hooks/themes/tree-shadow/leaves.ts）；「減少動態」、shader 播不動的時候，桌面只有 theme.ts 墊的一面素牆。
//
// 手機的字佔滿整個寬度，沒有「欄外」可以放很深的葉影，所以最深只到桌面文字欄裡的程度，比桌面的右側淡：
// 全部的葉影放在同一個半透明的群組裡，疊再多層也不會比 DEEPEST 更深，淡色小字才看得清楚。
//
// 影子的柔邊是用幾圈越來越寬、半透明的描邊疊出來的，不用模糊濾鏡：枝葉一直在動，用濾鏡的話每一格都要重算一次模糊。
// 標記本身就是完整的靜止畫面，動畫拿掉後直接顯示它。

/** 牆的顏色，跟配色的 surface-0 一樣；影子的顏色，跟 shader 裡的一樣。 */
const WALL = '#f3eee3'
const SHADOW = '#645f42'

/** 葉影最深多深。這已經是上限：再深，淡色小字在上面就不到 4.5:1。 */
const DEEPEST = 0.3

// ── 樹 ─────────────────────────────────────
// 畫布是 1600x1000，y 往下，陽光從右上來。
// 這幾張表和 hash 的數字跟 shader 裡的一樣（那邊的小枝拆成 TWIGS、TWIG_OF 兩張），改一邊就要改另一邊；
// repo 的 tests/shaders.test.ts 會比畫出來是不是同一棵樹。

/** 大枝：長在哪裡 x, y、第幾層（0 遠、1 中、2 近）、多粗。 */
const BOUGHS = [
  [1680, -60, 0, 9], [1690, 120, 0, 8], [1250, -90, 0, 8],
  [1660, -40, 1, 6], [1670, 190, 1, 6], [1390, -60, 1, 6],
  [1650, 20, 2, 5], [1660, 330, 2, 5], [1510, -50, 2, 5],
] as const
/** 大枝的枝幹，一根分五段：x0, y0, x1, y1。 */
const SPINES = [
  [1680, -60, 1492, 20], [1492, 20, 1309, 110], [1309, 110, 1166, 189], [1166, 189, 991, 295], [991, 295, 823, 410],
  [1690, 120, 1571, 225], [1571, 225, 1459, 336], [1459, 336, 1373, 429], [1373, 429, 1273, 552], [1273, 552, 1180, 680],
  [1250, -90, 1187, -18], [1187, -18, 1127, 57], [1127, 57, 1080, 118], [1080, 118, 1025, 196], [1025, 196, 972, 276],
  [1660, -40, 1532, 38], [1532, 38, 1410, 125], [1410, 125, 1316, 200], [1316, 200, 1204, 300], [1204, 300, 1100, 408],
  [1670, 190, 1591, 276], [1591, 276, 1519, 368], [1519, 368, 1467, 445], [1467, 445, 1407, 545], [1407, 545, 1355, 650],
  [1390, -60, 1340, 7], [1340, 7, 1294, 76], [1294, 76, 1259, 133], [1259, 133, 1219, 206], [1219, 206, 1183, 281],
  [1650, 20, 1571, 77], [1571, 77, 1496, 141], [1496, 141, 1440, 196], [1440, 196, 1376, 269], [1376, 269, 1317, 348],
  [1660, 330, 1613, 394], [1613, 394, 1570, 460], [1570, 460, 1539, 515], [1539, 515, 1504, 587], [1504, 587, 1474, 660],
  [1510, -50, 1480, 5], [1480, 5, 1452, 61], [1452, 61, 1431, 106], [1431, 106, 1408, 164], [1408, 164, 1387, 223],
] as const
/** 小枝：從哪裡長出來 x, y、朝哪邊（度，0 是往右、90 是往下）、多長、葉子多大、長在第幾根大枝上。 */
const TWIGS = [
  [1455, 38, 186, 305, 107, 0], [1345, 91, 99, 313, 105, 0], [1273, 129, 184, 378, 102, 0], [1166, 189, 99, 346, 100, 0], [1095, 230, 196, 294, 98, 0],
  [991, 295, 94, 323, 96, 0], [923, 340, 192, 318, 94, 0], [823, 410, 144, 312, 92, 0], [1525, 268, 189, 414, 99, 1], [1459, 336, 99, 336, 97, 1],
  [1415, 382, 175, 367, 94, 1], [1353, 453, 89, 337, 92, 1], [1292, 527, 174, 260, 90, 1], [1235, 603, 79, 346, 88, 1], [1180, 680, 124, 234, 85, 1],
  [1150, 27, 164, 264, 92, 2], [1103, 87, 78, 326, 89, 2], [1058, 149, 164, 350, 86, 2], [1014, 212, 79, 293, 83, 2], [972, 276, 122, 293, 80, 2],
  [1507, 55, 188, 315, 78, 3], [1434, 107, 99, 231, 77, 3], [1386, 143, 194, 276, 75, 3], [1316, 200, 88, 225, 73, 3], [1271, 239, 184, 227, 72, 3],
  [1204, 300, 94, 272, 70, 3], [1162, 342, 172, 193, 69, 3], [1100, 408, 132, 187, 67, 3], [1562, 312, 171, 283, 74, 4], [1519, 368, 91, 249, 72, 4],
  [1492, 406, 164, 230, 71, 4], [1454, 465, 77, 212, 69, 4], [1418, 525, 156, 233, 67, 4], [1385, 587, 71, 257, 66, 4], [1355, 650, 114, 175, 64, 4],
  [1312, 48, 175, 289, 70, 5], [1276, 104, 70, 247, 67, 5], [1242, 162, 158, 222, 65, 5], [1211, 221, 65, 173, 63, 5], [1183, 281, 114, 167, 61, 5],
  [1540, 102, 179, 233, 63, 6], [1496, 141, 103, 225, 61, 6], [1468, 168, 171, 204, 60, 6], [1427, 210, 85, 229, 58, 6], [1388, 254, 168, 192, 57, 6],
  [1351, 300, 87, 173, 56, 6], [1317, 348, 124, 186, 54, 6], [1595, 420, 165, 173, 59, 7], [1562, 474, 74, 202, 57, 7], [1539, 515, 152, 160, 56, 7],
  [1518, 558, 75, 182, 54, 7], [1492, 616, 157, 179, 52, 7], [1474, 660, 110, 193, 51, 7], [1463, 38, 151, 219, 56, 8], [1441, 83, 61, 172, 55, 8],
  [1422, 129, 166, 192, 53, 8], [1403, 176, 62, 164, 51, 8], [1387, 223, 108, 132, 49, 8],
] as const

const SEGMENTS = 5
/** 一根小枝幾片葉子，最後一片長在枝頭。 */
const LEAVES = 7

/** 0 到 1 的亂數，n 是小於 65536 的整數；算法要跟 shader 裡的一樣。 */
function hash(n: number): number {
  const a = Math.imul(n, 374761393)
  const b = Math.imul(a ^ (a >>> 15), 1274126)
  return ((b ^ (b >>> 13)) & 65535) / 65536
}

const rad = (deg: number) => deg * 0.0174533
const round = (n: number) => String(Math.round(n))

/** 一片葉子的輪廓，從葉柄到葉尖再回來；座標從大枝長出來的地方算起。i 是整棵樹的第幾片。 */
function leaf(i: number): string {
  const twig = Math.floor(i / LEAVES)
  const k = i % LEAVES
  const isTip = k === LEAVES - 1
  const side = 1 - (k % 2) * 2
  const [x, y, angle, length, size, bough] = TWIGS[twig]!
  const [ox, oy] = BOUGHS[bough]!

  const along = (length * (k + 0.6)) / LEAVES
  const face = rad(angle + (isTip ? 0 : side * (38 + 26 * hash(i))) + 10 * (hash(i + 1000) - 0.5) + 8 * Math.cos(rad(angle)))
  const long = size * (0.72 + 0.5 * hash(i + 2000)) * (isTip ? 1.05 : 1)
  // 葉柄那端圓、葉尖尖。
  const slim = (0.36 + 0.14 * hash(i + 3000)) * 0.72
  const at = (u: number, v: number) => {
    const px = x + Math.cos(rad(angle)) * along - ox + (Math.cos(face) * u - Math.sin(face) * v) * long
    const py = y + Math.sin(rad(angle)) * along - oy + (Math.sin(face) * u + Math.cos(face) * v) * long
    return `${round(px)} ${round(py)}`
  }

  return `M${at(0, 0)}C${at(0.12, slim)} ${at(0.55, slim)} ${at(1, 0)}C${at(0.55, -slim)} ${at(0.12, -slim)} ${at(0, 0)}Z`
}

/** 一根大枝：枝幹、小枝、葉子各一條路徑，座標從它長出來的地方算起。 */
function boughPaths(bough: number) {
  const [ox, oy] = BOUGHS[bough]!
  const spine = SPINES.slice(bough * SEGMENTS, (bough + 1) * SEGMENTS)
  const own = TWIGS.flatMap((twig, i) => (twig[5] === bough ? [i] : []))

  return {
    spine: [spine[0]!.slice(0, 2), ...spine.map(segment => segment.slice(2))].map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x! - ox} ${y! - oy}`).join(''),
    twigs: own
      .map(i => TWIGS[i]!)
      .map(([x, y, angle, length]) => `M${x - ox} ${y - oy}l${round(Math.cos(rad(angle)) * length)} ${round(Math.sin(rad(angle)) * length)}`)
      .join(''),
    leaves: own.flatMap(i => Array.from({ length: LEAVES }, (_, k) => leaf(i * LEAVES + k))).join(''),
  }
}

// ── 風 ─────────────────────────────────────

/** 一陣風多久一次（秒），和這段時間裡吹得多強：先吹開，晃幾下，慢慢停下，其餘時間沒有風。 */
const GUST_EVERY = 46
const GUST = [
  [0, 0],
  [54, 0],
  [58, 1],
  [61, 0.35],
  [64.5, 0.85],
  [68, 0.2],
  [72, 0.5],
  [77, 0.05],
  [82, 0.2],
  [90, 0],
  [100, 0],
] as const

/** 一層的樣子和動得多厲害：多深（最近的那層是 1，三層的比例跟桌面一樣）、每一圈柔邊多寬、微風晃幾度、一陣風吹開幾度。 */
const LAYERS = [
  { depth: 0.4, edges: [32, 27, 22, 17, 12, 7], sway: 0.55, gust: -2.6 },
  { depth: 0.76, edges: [12, 9.5, 7, 4.5, 2], sway: 0.8, gust: -3.8 },
  { depth: 1, edges: [4.5, 3, 1.5], sway: 1, gust: -5 },
] as const

function motion(): string {
  const gusts = LAYERS.map(
    ({ gust }, layer) => `@keyframes gust-${layer}{${GUST.map(([at, strength]) => `${at}%{transform:rotate(${(gust * strength).toFixed(2)}deg)}`).join('')}}`,
  )
  const sways = BOUGHS.map(([, , layer], i) => {
    const amount = (LAYERS[layer].sway * (0.8 + 0.4 * hash(i + 100))) / 2
    // 微風一個來回約 10 秒，每根大枝的步調都不一樣。
    const breath = 4.4 + 1.6 * hash(i + 200)
    return `
.gust-on-${i}{animation:gust-${layer} ${GUST_EVERY}s ${(hash(i + 300) - GUST_EVERY * 0.3).toFixed(2)}s ease-in-out infinite}
.sway-on-${i}{animation:sway-${i} ${breath.toFixed(1)}s ${(-breath * hash(i + 400)).toFixed(1)}s ease-in-out infinite alternate}
@keyframes sway-${i}{from{transform:rotate(${(-amount).toFixed(2)}deg)}to{transform:rotate(${amount.toFixed(2)}deg)}}`
  })

  return [...gusts, ...sways].join('')
}

// ── 畫面 ───────────────────────────────────

/** 一根大枝的影子。最裡面是實的，外面幾圈描邊越來越寬、越來越淡。 */
function boughShadow(bough: number): string {
  const [x, y, layer, thick] = BOUGHS[bough]!
  const { depth, edges } = LAYERS[layer]
  const { spine, twigs, leaves } = boughPaths(bough)
  const id = `leaves-${bough}`
  const around = edges.map((width, i) => `<use href="#${id}" stroke="${SHADOW}" stroke-width="${width}" stroke-linejoin="round" opacity="${(1 / (edges.length + 1 - i)).toFixed(2)}"/>`)

  return `<g transform="translate(${x} ${y})"><g class="gust-on-${bough}"><g class="sway-on-${bough}" opacity="${depth}">${around.join('')}<path id="${id}" d="${leaves}"/><path fill="none" stroke="${SHADOW}" stroke-width="${thick}" stroke-linecap="round" d="${spine}"/><path fill="none" stroke="${SHADOW}" stroke-width="${(thick / 2.4).toFixed(1)}" d="${twigs}"/></g></g></g>`
}

export default function draw(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
<defs>
<linearGradient id="sun" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset=".5" stop-color="${WALL}"/><stop offset="1" stop-color="#ede7da"/></linearGradient>
<radialGradient id="fade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1680 120) scale(620 1000)"><stop offset=".3" stop-color="${WALL}" stop-opacity="0"/><stop offset=".7" stop-color="${WALL}" stop-opacity=".3"/><stop offset="1" stop-color="${WALL}" stop-opacity=".45"/></radialGradient>
</defs>
<style>${motion()}</style>
<rect width="100%" height="100%" fill="${WALL}"/>
<svg width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMin slice">
<rect width="1600" height="1000" fill="url(#sun)"/>
<g opacity="${DEEPEST}" fill="${SHADOW}">
${BOUGHS.map((_, i) => boughShadow(i)).join('\n')}
</g>
<rect width="1600" height="1000" fill="url(#fade)"/>
</svg>
</svg>`
}
