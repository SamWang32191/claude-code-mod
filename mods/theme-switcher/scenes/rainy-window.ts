// 雨窗的場景：一張固定的 SVG。這個檔不會被 mod 載入：`bun run gen` 用它組出 hooks/themes/rainy-window/scene.gen.ts。
// 排水珠要幾毫秒，所以先組好，mod 載入時只拿現成的字串。
//
// 只有手機看得到這一張：手機不播 shader，所以它自己要是完整的畫面。
// 桌面 app 的雨窗是 shader 畫的（hooks/themes/rainy-window/rain.ts）；「減少動態」、shader 播不動的時候，桌面只有 theme.ts 墊的一片深色。
//
// 由遠到近五層：暮色的天 → 失焦的城市燈光 → 把中間壓暗的一層 → 玻璃上的霧 → 水珠。
//
// 怎麼適應各種視窗：根元素沒有 viewBox，大小就是視窗本身。
// - 城市和細水珠畫在 1600×1000 的畫布上，靠右下角對齊、放大到蓋滿，窄窗看到的是右下那一塊。
// - 壓暗、遮罩和大顆的水珠用百分比定位，所以不管多寬，中間都是乾淨的。
//
// 會動的只有 RUNNERS 那幾顆，動畫只改 transform 和 opacity，也不放進模糊、霧和遮罩裡，
// 瀏覽器才不用每一格重畫整面玻璃。標記本身就是完整的靜止畫面，動畫拿掉後直接顯示它。

/** 城市和細水珠的畫布：靠右下角對齊，蓋滿整個視窗。 */
const CANVAS = 'width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMax slice"'

/** 固定種子的亂數：水珠看起來是隨手灑的，但每次算出來都一樣。 */
function seeded(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state / 2 ** 31
  }
}

// ── 城市 ──────────────────────────────────────────────
// 隔著窗看出去的暮色城市：粉紫到深藍的天、幾抹薄雲、三層樓群和一根特別高的尖塔、
// 樓群腳下一條橘色的公路、左下一片綠光。
// 中間留給文字，看得到的是右邊一長條和下緣一橫條，所以市中心和尖塔靠右，樓群、公路和綠光壓在下緣。
// hooks/themes/rainy-window/rain.ts 的 skyline 是同一個構圖，數字（地面、公路、尖塔、三層樓）對著抄；
// 兩邊的亂數不一樣，所以樓不會一棟對一棟，只有 LAMPS 是逐顆相同的。

const LIGHTS = {
  amber: '#f2a14a',
  warm: '#ffd9a0',
  white: '#dbe4ff',
  green: '#52d48c',
  teal: '#58b8b4',
  magenta: '#c97bd8',
} as const

type Light = keyof typeof LIGHTS

/** 樓群站的地面，和尖塔的位置；畫布是 1600×1000。 */
const GROUND = 850
const SPIRE = { x: 1455, top: 150 }

/** 公路在 x 這裡的高度：橫過整個畫面，微微起伏。 */
const road = (x: number): number => 893 + 7 * Math.sin(x / 250)
/** 更遠的那一條。 */
const farRoad = (x: number): number => 866 + 4 * Math.sin(x / 310 + 1)
const bell = (off: number, wide: number): number => Math.exp(-((off / wide) ** 2))
/** 樓有多高：尖塔附近的市中心是 1，往兩邊掉；左邊和中間各有一小群比較高的。 */
const downtown = (x: number): number => bell(x - 1430, 250) + 0.28 * bell(x - 520, 170) + 0.16 * bell(x - 960, 120)

/**
 * 失焦的大光斑：[顏色, x, y, 半徑, 亮度]，座標在 1600×1000 的畫布上。市中心、樓群、公路、左下的綠光各幾顆。
 *
 * hooks/themes/rainy-window/rain.ts 的 LAMPS 是同一份，改這裡也要改那裡：桌面播 shader 時看到的是那一份，其他時候是這一份。
 */
export const LAMPS: readonly (readonly [Light, number, number, number, number])[] = [
  ['warm', 1500, 800, 24, 0.55],
  ['white', 1560, 740, 18, 0.5],
  ['teal', 1380, 810, 20, 0.45],
  ['white', 1300, 790, 15, 0.45],
  ['magenta', 1430, 835, 17, 0.5],
  ['warm', 1590, 830, 22, 0.5],
  ['white', 1455, 690, 11, 0.4],
  ['amber', 1570, 650, 13, 0.35],
  ['white', 1455, 420, 7, 0.4],
  ['white', 1455, 270, 6, 0.35],
  ['teal', 1160, 822, 14, 0.35],
  ['warm', 1040, 815, 13, 0.35],
  ['white', 900, 826, 11, 0.3],
  ['warm', 740, 830, 10, 0.3],
  ['white', 560, 834, 9, 0.25],
  ['amber', 1585, 888, 24, 0.7],
  ['amber', 1460, 890, 22, 0.65],
  ['amber', 1330, 888, 20, 0.6],
  ['amber', 1190, 886, 19, 0.6],
  ['amber', 1040, 887, 17, 0.5],
  ['amber', 880, 890, 16, 0.45],
  ['amber', 700, 895, 15, 0.4],
  ['amber', 520, 899, 14, 0.35],
  ['green', 170, 945, 24, 0.55],
  ['green', 330, 975, 20, 0.5],
  ['white', 450, 935, 15, 0.45],
  ['green', 70, 985, 18, 0.45],
  ['teal', 250, 925, 13, 0.35],
]

/** 公路上的車燈，兩盞一組：[是不是紅的尾燈, x, 半徑]。shader 裡的車會動，這裡停在路上。 */
const CARS: readonly (readonly [boolean, number, number])[] = [
  [false, 1404, 6.5], [true, 1296, 5.5], [false, 1150, 6.5], [true, 1010, 5], [false, 884, 6],
  [true, 742, 5], [false, 640, 6], [true, 486, 4.5], [false, 336, 5.5], [true, 214, 4.5],
]

// 光斑：中間稍暗、外圈一道亮邊，像失焦的燈。
const gradientsOfLights = Object.entries(LIGHTS)
  .map(([name, color]) => {
    const stops = [[0, 0.6], [0.4, 0.62], [0.72, 0.9], [0.88, 0.4], [1, 0]].map(([at, o]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${o}"/>`)
    return `\n    <radialGradient id="${name}">${stops.join('')}</radialGradient>`
  })
  .join('')

// 一種顏色一組，顏色寫在群組上。
const lamps = (Object.keys(LIGHTS) as Light[])
  .map(light => {
    const discs = LAMPS.filter(([name]) => name === light).map(([, x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`)
    return `<g fill="url(#${light})">${discs.join('')}</g>`
  })
  .join('\n      ')

// 越往左越遠，也越暗；白的在路的近側，紅的在遠側。一種顏色一組。
const cars = [false, true].map(red => {
  const lights = CARS.filter(([isRed]) => isRed === red).flatMap(([, x, r]) =>
    [x, x + Math.round(r * 1.7)].map(cx => `<circle cx="${cx}" cy="${Math.round(road(cx) + (red ? -5 : 5))}" r="${r}" opacity="${(0.18 + 0.5 * Math.min(1, x / 1300)).toFixed(2)}"/>`),
  )
  return `<g fill="${red ? '#f0372b' : '#ffe2b4'}">${lights.join('')}</g>`
}).join('\n      ')

/** 幾抹被餘暉照亮的薄雲：[x, y, 半寬, 半高, 亮度]。 */
const CLOUDS: readonly (readonly [number, number, number, number, number])[] = [
  [420, 610, 330, 9, 0.5], [1010, 655, 420, 11, 0.6], [1380, 585, 260, 8, 0.45], [180, 700, 280, 10, 0.55],
  [760, 735, 360, 10, 0.7], [1290, 745, 300, 9, 0.6], [560, 780, 300, 7, 0.6],
]
const clouds = CLOUDS.map(([x, y, rx, ry, o]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${o}"/>`).join('')

/** 窗的色調：暖白、冷白、青、粉。 */
const PANES = ['#ffc780', '#b8d6ff', '#66e6d9', '#ff8ccc'] as const

/** 三層樓，由遠到近：一棟佔多寬、最矮多高、市中心再加多高、牆的顏色、窗有多亮。 */
const BLOCKS = [
  { wide: 24, low: 40, high: 120, wall: '#3b2f52', lit: 0.3 },
  { wide: 37, low: 52, high: 240, wall: '#181a36', lit: 0.6 },
  { wide: 55, low: 44, high: 340, wall: '#0b0e20', lit: 0.85 },
] as const

/**
 * 一層樓：`walls` 是所有樓連成的一條輪廓（沿著地面從左走到右，遇到樓就上去再下來），`panes` 是窗，一種色調一條路徑。
 * 窗是一條條直的虛線：一段亮、一段暗，暗的長短不一，看起來就是有的樓層亮、有的沒亮。
 */
function block(index: number): { walls: string; panes: string[] } {
  const { wide, low, high } = BLOCKS[index]
  const random = seeded(101 + index * 7)
  const panes = PANES.map(() => '')
  // 每種色調上一條窗線畫到哪：下一條從那裡用相對座標接著畫，路徑短很多
  const lastPane: (number | undefined)[] = PANES.map(() => undefined)
  const floor = GROUND - 4

  // 輪廓用相對座標寫：筆從左邊的地面出發，一路往右。
  const pen = { x: -40, y: GROUND }
  let walls = `M${pen.x} ${pen.y}`
  const across = (x: number) => { if (x !== pen.x) walls += `h${x - pen.x}`; pen.x = x }
  const upTo = (y: number) => { if (y !== pen.y) walls += `v${y - pen.y}`; pen.y = y }
  const lineTo = (x: number, y: number) => { walls += `l${x - pen.x} ${y - pen.y}`; pen.x = x; pen.y = y }

  for (let slot = -1; slot * wide < 1600; slot += 1) {
    const [h, w, crown, share, pick] = [random(), random(), random(), random(), random()]
    const center = Math.round((slot + 0.5) * wide)
    const tall = low * (0.35 + 0.65 * h) + high * downtown(center) * h * h
    const half = (0.25 + 0.21 * w) * wide
    const [left, right] = [Math.round(center - half), Math.round(center + half)]
    const y = Math.round(GROUND - tall)

    across(left)
    // 樓頂：近的兩層有的退縮一階（其中一些再加天線），有的斜；其餘和最遠那層是平的
    if (index > 0 && crown > 0.5) {
      const step = Math.round(tall * 0.14)
      const inset = Math.round(half * 0.45)
      upTo(y + step); across(left + inset); upTo(y)
      if (crown > 0.72) { across(center - 1); upTo(y - Math.round(tall * 0.2)); across(center + 1); upTo(y) }
      across(right - inset); upTo(y + step); across(right)
    } else if (index > 0 && crown < 0.2) {
      const drop = Math.round(tall * 0.1)
      upTo(y + drop); lineTo(center, y); lineTo(right, y + drop)
    } else {
      upTo(y); across(right)
    }
    upTo(GROUND)

    // 最遠那層只是剪影，不畫窗
    if (index === 0) continue
    const tone = pick < 0.45 ? 0 : pick < 0.8 ? 1 : pick < 0.92 ? 2 : 3
    for (let x = left + 4; x < right - 2; x += 8) {
      if (random() > 0.15 + 0.7 * share) continue
      const top = Math.min(floor - 3, y + 6 + Math.round(random() * 11))
      const last = lastPane[tone]
      panes[tone] += last === undefined ? `M${x} ${top}V${floor}` : `m${x - last}${top - floor}V${floor}`
      lastPane[tone] = x
    }
  }

  across(1640)
  return { walls: `${walls}Z`, panes }
}

const blocks = (): string =>
  BLOCKS.map(({ wall, lit }, index) => {
    const { walls, panes } = block(index)
    const windows = panes
      .map((d, tone) => (d ? `<path d="${d}" stroke="${PANES[tone]}" stroke-dasharray="${tone % 2 ? '6 16 6 5 6 27' : '6 5 6 16 6 38'}"/>` : ''))
      .join('')
    return `<path d="${walls}" fill="${wall}" filter="url(#crisp)"/><g fill="none" stroke-width="4" opacity="${lit}" filter="url(#crisp)">${windows}</g>`
  }).join('\n    ')

/** 尖塔：一階一階往上收，左右錯開。回傳輪廓，和每一階平台的那一圈燈。 */
function spire(): { wall: string; decks: string } {
  const { x, top } = SPIRE
  const widthAt = (tier: number) => 1.3 + 30 * Math.max(tier, 0) ** 1.45
  let left = ''
  let right = ''
  let decks = ''

  for (let tier = 0; tier <= 9; tier += 1) {
    const y = Math.round(top + ((GROUND - top) * tier) / 9)
    const yHalf = Math.round(top + ((GROUND - top) * (tier - 0.5)) / 9)
    // 左邊在整數階收，右邊錯開半階
    left = `L${(x - widthAt(tier / 9)).toFixed(1)} ${y}` + (tier < 9 ? `V${Math.round(top + ((GROUND - top) * (tier + 1)) / 9)}` : '') + left
    if (tier > 0) right += `L${(x + widthAt(tier / 9 - 0.03)).toFixed(1)} ${yHalf}V${Math.min(GROUND, Math.round(top + ((GROUND - top) * (tier + 0.5)) / 9))}`
    if (tier > 2 && tier < 9) decks += `M${(x - widthAt(tier / 9)).toFixed(1)} ${y + 3}H${(x + widthAt(tier / 9 - 0.03)).toFixed(1)}`
  }

  return { wall: `M${x} ${top}${right}L${x - 31.3} ${GROUND}${left.replace(/^L[^V]*V\d+/, '')}Z`, decks }
}

/** 沿著 `at` 橫過整張畫布的一條折線，每 64 點一段。 */
const along = (at: (x: number) => number): string => {
  let d = ''
  for (let x = 0; x <= 1600; x += 64) d += `${d ? 'L' : 'M'}${x} ${at(x).toFixed(1)}`
  return d
}

/** 小光點，圓頭筆畫糊掉就是小光斑；一種顏色一條路徑，`at` 決定灑在哪一帶。 */
const SPARKS: readonly { light: Light; count: number; width: number; seed: number; at: (random: () => number) => readonly [number, number] }[] = [
  // 樓群裡：越靠右越密，市中心的灑得比較高
  { light: 'white', count: 26, width: 8, seed: 23, at: r => { const x = 1600 * r() ** 0.5; return [x, GROUND - 8 - r() ** 2 * (34 + 190 * downtown(x))] } },
  { light: 'warm', count: 22, width: 9, seed: 27, at: r => { const x = 1600 * r() ** 0.5; return [x, GROUND - 8 - r() ** 2 * (34 + 190 * downtown(x))] } },
  { light: 'teal', count: 9, width: 8, seed: 35, at: r => { const x = 1600 * r() ** 0.5; return [x, GROUND - 8 - r() ** 2 * (34 + 190 * downtown(x))] } },
  { light: 'magenta', count: 6, width: 8, seed: 37, at: r => { const x = 1600 * r() ** 0.5; return [x, GROUND - 8 - r() ** 2 * (34 + 190 * downtown(x))] } },
  // 公路上
  { light: 'amber', count: 22, width: 10, seed: 31, at: r => { const x = 1600 * r(); return [x, road(x) + 20 * (r() - 0.5)] } },
  // 左下的綠光
  { light: 'green', count: 16, width: 10, seed: 41, at: r => [700 * r() ** 1.5, 1000 - 85 * r()] },
  { light: 'white', count: 7, width: 9, seed: 43, at: r => [700 * r() ** 1.5, 1000 - 85 * r()] },
  // 右下零星幾顆
  { light: 'amber', count: 6, width: 8, seed: 47, at: r => [700 + 900 * r(), 915 + 85 * r()] },
]

const sparks = () => SPARKS.map(({ light, count, width, seed, at }) => {
  const random = seeded(seed)
  let d = ''

  for (let n = 0; n < count; n += 1) {
    const [x, y] = at(random)
    d += `M${Math.round(x)} ${Math.round(y)}h0`
  }

  return `<path d="${d}" stroke="${LIGHTS[light]}" stroke-width="${width}"/>`
}).join('\n      ')

/** 左下那片綠白的燈：比 SPARKS 小而密，清楚的小點。一種顏色、一種大小一條路徑。 */
const siteLights = (): string => {
  const random = seeded(53)
  const paths = new Map<string, string>()

  for (let gx = 0; gx < 20; gx += 1) {
    for (let gy = 0; gy < 4; gy += 1) {
      const [keep, jx, jy, size, pick] = [random(), random(), random(), random(), random()]
      const x = (gx + 0.3 + 0.4 * jx) * 40
      // 越往右越稀
      if (keep > 0.8 * Math.min(1, Math.max(0, (780 - x) / 480))) continue
      const key = `${pick < 0.6 ? '#47f28c' : '#ccffe6'}|${size * size < 0.3 ? 4 : 7}`
      paths.set(key, `${paths.get(key) ?? ''}M${Math.round(x)} ${Math.round(905 + (gy + 0.35 + 0.3 * jy) * 26)}h0`)
    }
  }

  return [...paths].map(([key, d]) => `<path d="${d}" stroke="${key.split('|')[0]}" stroke-width="${key.split('|')[1]}"/>`).join('')
}

/** 綠光外緣那條冷白的路：從左邊往右下彎。 */
const rim = (): string => {
  let d = ''
  for (let x = 0; x <= 760; x += 76) d += `${d ? 'L' : 'M'}${x} ${Math.round(905 + 95 * (x / 760) ** 2)}`
  return d
}

const city = (): string => {
  const tower = spire()

  return `<rect width="1600" height="1000" fill="url(#dusk)"/>
    <rect y="300" width="900" height="${GROUND - 300}" fill="url(#dim)"/>
    <g fill="#bf6673" filter="url(#far)" opacity="0.3">${clouds}</g>
    <rect y="${GROUND}" width="1600" height="${1000 - GROUND}" fill="url(#earth)"/>
    ${blocks()}
    <path d="${tower.wall}" fill="#0d1024" filter="url(#crisp)"/>
    <g fill="none" stroke="#99b8ff" filter="url(#crisp)">
      <path d="M${SPIRE.x} ${SPIRE.top + 30}V${GROUND}" stroke-width="3" opacity="0.3"/>
      <path d="${tower.decks}" stroke-width="2" opacity="0.5"/>
      <path d="M${SPIRE.x - 9} 560V${GROUND}M${SPIRE.x + 8} 600V${GROUND}M${SPIRE.x - 20} 720V${GROUND}M${SPIRE.x + 19} 740V${GROUND}" stroke-width="3" stroke-dasharray="5 13 5 4 5 22" opacity="0.4"/>
    </g>
    <ellipse cx="1430" cy="${GROUND}" rx="560" ry="300" fill="url(#dome)"/>
    <rect y="${GROUND - 110}" width="1600" height="220" fill="url(#base)"/>
    <rect y="893" width="1600" height="107" fill="url(#wet)"/>
    <g fill="none" stroke="#ff9e3d" filter="url(#soft)">
      <use href="#road" stroke-width="20" opacity="0.4"/>
      <use href="#far-road" stroke-width="9" opacity="0.2"/>
    </g>
    <g fill="none" stroke="#ffbd61" stroke-linecap="round" filter="url(#crisp)">
      <use href="#road" y="-5" stroke-width="5" stroke-dasharray="0 13" opacity="0.75"/>
      <use href="#road" y="5" stroke-width="5" stroke-dasharray="0 13" stroke-dashoffset="6.5" opacity="0.75"/>
      <use href="#far-road" stroke-width="3" stroke-dasharray="0 9" opacity="0.5"/>
      <ellipse cx="1215" cy="896" rx="125" ry="24" stroke-width="4" stroke-dasharray="0 12" opacity="0.5"/>
    </g>
    <ellipse cx="250" cy="985" rx="560" ry="130" fill="url(#glow-green)"/>
    <g fill="none" stroke-linecap="round" filter="url(#crisp)">
      ${siteLights()}
      <path d="${rim()}" stroke="#d9f2ff" stroke-width="5" stroke-dasharray="0 24" opacity="0.8"/>
    </g>
    <g filter="url(#near)" fill="none" stroke-linecap="round" opacity="0.5">
      ${sparks()}
    </g>
    <g filter="url(#near)">
      ${lamps}
    </g>
    <g filter="url(#near)">
      ${cars}
    </g>`
}

// ── 玻璃上的細水珠 ────────────────────────────────────

/** 一條路徑裝幾百顆細水珠：每顆是長度 0 的線，靠圓頭筆畫畫成圓點。 */
function mist(seed: number, count: number): string {
  const random = seeded(seed)
  let d = ''

  for (let i = 0; i < count; i += 1) {
    d += `M${Math.round(random() * 1600)} ${Math.round(random() * 1000)}h0`
  }

  return d
}

const MIST = [
  { id: 'mist-s', size: 2.4, seed: 3, count: 760 },
  { id: 'mist-m', size: 4.2, seed: 5, count: 340 },
  { id: 'mist-l', size: 6.6, seed: 8, count: 130 },
]

const mistDefs = () => MIST.map(({ id, seed, count }) => `<path id="${id}" d="${mist(seed, count)}"/>`).join('\n    ')

// 每一批畫兩次：一次是水珠本身，一次是左上角偏一點的亮點。
const mistLayers = MIST.map(
  ({ id, size }) =>
    `<use href="#${id}" stroke="#a9bdd4" stroke-opacity="0.3" stroke-width="${size}"/>` +
    `<use href="#${id}" x="${-size * 0.18}" y="${-size * 0.2}" stroke="#e6f0fa" stroke-opacity="0.6" stroke-width="${(size * 0.36).toFixed(1)}"/>`,
).join('\n      ')

// ── 大顆的水珠 ────────────────────────────────────────

/** 水珠的外形，中心在原點、半徑大約 10。 */
const SHAPES = {
  round: 'M0 -9.6C5.6 -9.8 9.6 -5.4 9.5 0.3C9.4 6 5.4 10.2 -0.2 10.1C-5.8 10 -9.6 5.8 -9.5 0.1C-9.4 -5.4 -5.4 -9.4 0 -9.6Z',
  squat: 'M-1 -8.2C4.2 -9.4 10.8 -6 10.9 -0.4C11 5.6 6.6 8.8 0.6 9C-5.6 9.2 -10.8 6.2 -10.6 0.6C-10.4 -4.4 -6 -7.2 -1 -8.2Z',
  tall: 'M0.2 -14C3.6 -13 5.4 -7.6 7.2 -2.6C9.4 3.6 7 10.8 0 10.9C-7 11 -9.2 3.8 -7.2 -2.4C-5.6 -7.4 -3.4 -13.2 0.2 -14Z',
} as const

type Shape = keyof typeof SHAPES

/** 水珠映著的光：夜空的冷光，或街燈的暖光。 */
type Tone = 'cool' | 'glow'

/** 玻璃上一顆不動的水珠；x、y 是視窗的百分比，size 是外形放大幾倍。 */
type Drop = { shape: Shape; tone: Tone; x: number; y: number; size: number }

/** 畫一顆水珠：暗的上緣、映著燈光的下緣，再點一個高光。 */
const dropDefs = (Object.keys(SHAPES) as Shape[])
  .flatMap(shape =>
    (['cool', 'glow'] as const satisfies readonly Tone[]).map(
      tone =>
        `<g id="${shape}-${tone}"><path d="${SHAPES[shape]}" fill="url(#lens-${tone})" stroke="url(#rim-${tone})" stroke-width="0.7"/>` +
        `<ellipse cx="-3.2" cy="-4.4" rx="2" ry="1.3" transform="rotate(-35 -3.2 -4.4)" fill="#f4f9ff" opacity="0.28"/></g>`,
    ),
  )
  .join('\n    ')

const dropAt = ({ shape, tone, x, y, size }: Drop) =>
  `<svg x="${x}%" y="${y}%" overflow="visible"><use href="#${shape}-${tone}" transform="scale(${size})"/></svg>`

/** 中間的文字區只有這幾顆，小而淡。 */
const CALM_DROPS: readonly Drop[] = [
  { shape: 'round', tone: 'cool', x: 34, y: 17, size: 0.45 },
  { shape: 'squat', tone: 'cool', x: 58, y: 31, size: 0.5 },
  { shape: 'round', tone: 'cool', x: 43, y: 56, size: 0.4 },
  { shape: 'round', tone: 'cool', x: 27, y: 70, size: 0.45 },
]

/**
 * 一顆正往下滑的水珠和它身後的擦痕；原點在水珠中心，擦痕往上長 `trail` 點。
 *
 * 動起來時，水珠從靜止位置上方 `rise` 點出發，經過靜止位置，再往下 `fall` 點淡掉，
 * 一趟 `seconds` 秒。`phase` 是一打開場景時已經走到一趟的哪裡（0 到 1）。
 */
type Runner = {
  x: number
  y: number
  size: number
  trail: number
  tone: Tone
  rise: number
  fall: number
  seconds: number
  phase: number
}

/**
 * 滑過的水珠。靜止時就停在這裡：擦痕和水珠都完整，單看這一格也成立。
 *
 * 最前面兩顆的水平位置最近，在手機上只差幾點，所以一趟的秒數相同、第二顆永遠領先，
 * 才不會並排滑下去；其他幾顆的秒數都不同，不會整片同進同出。
 */
const RUNNERS: readonly Runner[] = [
  { x: 85.6, y: 47, size: 1.25, trail: 230, tone: 'glow', rise: 230, fall: 75, seconds: 37, phase: 0.45 },
  { x: 91, y: 70, size: 1.5, trail: 330, tone: 'glow', rise: 330, fall: 150, seconds: 37, phase: 0.65 },
  { x: 96.4, y: 33, size: 1.1, trail: 210, tone: 'cool', rise: 165, fall: 55, seconds: 29, phase: 0.78 },
  { x: 89, y: 19, size: 0.9, trail: 130, tone: 'cool', rise: 130, fall: 32, seconds: 23, phase: 0.12 },
  { x: 73.5, y: 88, size: 1.1, trail: 130, tone: 'glow', rise: 130, fall: 130, seconds: 27, phase: 0.64 },
  { x: 3.2, y: 78, size: 0.9, trail: 120, tone: 'cool', rise: 120, fall: 60, seconds: 25, phase: 0.4 },
]

/**
 * 排水珠時用的視窗大小：保證不重疊的範圍裡最擠的兩個，直的和橫的。
 *
 * 位置是百分比、大小是固定點數，所以視窗越大，水珠之間只會離得越遠：
 * 在這兩個大小不重疊，寬和高都不比其中一個小的視窗就都不會重疊。
 *
 * 更小的不保證。這不是最小的手機：360×640、320×568 上，RUNNERS 裡 (91, 70) 那條長擦痕會碰到 (89, 19) 的水珠；
 * 那兩顆是手擺的，不歸這裡的避讓管。
 */
const TIGHTEST = [
  { width: 360, height: 667 },
  { width: 667, height: 360 },
]

type Placed = { x: number; y: number; size: number; trail?: number }

/** 一顆水珠佔的方框，有擦痕的再加一條；單位是點，從水珠中心量起，寧可估大一點。 */
function boxes({ size, trail }: Placed) {
  // 11 和 14 是 SHAPES 裡最寬、最高的那顆，從中心量到邊。
  const drop = { side: 11 * size, up: 14 * size, down: 11 * size }
  // 擦痕半寬 3.6 倍，左右再擺約 2 點，見 runner()。
  return trail === undefined ? [drop] : [drop, { side: 3.6 * size + 2, up: trail, down: 0 }]
}

/** 一顆水珠的位置和它佔的方框。方框只看大小和擦痕，先算好，比對時不用每次重算。 */
type Boxed = { x: number; y: number; boxes: ReturnType<typeof boxes> }

const boxed = (placed: Placed): Boxed => ({ x: placed.x, y: placed.y, boxes: boxes(placed) })

/** 兩顆水珠（連同擦痕）在某個視窗大小會不會碰到。 */
function touches(a: Boxed, b: Boxed, { width, height }: (typeof TIGHTEST)[number]): boolean {
  const dx = Math.abs(((a.x - b.x) / 100) * width)
  const dy = ((a.y - b.y) / 100) * height

  // 排一次水珠要比幾十萬次，所以寫成迴圈，不替每次比對配置閉包。
  for (const p of a.boxes) {
    for (const q of b.boxes) {
      if (dx < p.side + q.side && dy < p.up + q.down && -dy < q.up + p.down) return true
    }
  }

  return false
}

/** 右側和下緣的水珠，加上零星幾顆在左邊和上緣。 */
function edgeDrops(): readonly Drop[] {
  const random = seeded(42)
  const shapes: readonly Shape[] = ['round', 'squat', 'round', 'tall']
  const drops: Drop[] = []
  const taken = [...CALM_DROPS, ...RUNNERS].map(boxed)
  // 碰到別顆水珠或擦痕就換個地方再試：真的水珠碰在一起會併成一顆，不會疊著。
  const add = (size: number, spot: () => readonly [number, number]) => {
    for (let tries = 0; tries < 60; tries += 1) {
      const [x, y] = spot()
      const here = boxed({ x, y, size })
      let isTaken = false
      for (let i = 0; i < taken.length && !isTaken; i += 1) {
        isTaken = touches(here, taken[i]!, TIGHTEST[0]!) || touches(here, taken[i]!, TIGHTEST[1]!)
      }
      if (isTaken) continue

      const shape = shapes[Math.floor(random() * shapes.length)]!
      const tone = y > 45 && random() < 0.6 ? 'glow' : 'cool'
      const drop: Drop = { shape, tone, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), size: Number(size.toFixed(2)) }
      drops.push(drop)
      // 之後的水珠是跟記下來的（四捨五入過的）位置比，跟畫出來的一致。
      taken.push(boxed(drop))
      return
    }
  }

  // 越小的越多：取平方，大顆的就少。
  const size = (max: number) => 0.35 + random() ** 2 * max
  for (let i = 0; i < 56; i += 1) add(size(1), () => [100 - random() ** 1.4 * 22, random() * 100])
  for (let i = 0; i < 46; i += 1) add(size(0.8), () => [random() * 80, 100 - random() ** 1.4 * 17])
  for (let i = 0; i < 10; i += 1) add(size(0.4), () => [random() * 78, random() * 9])
  for (let i = 0; i < 6; i += 1) add(size(0.5), () => [random() * 6, 48 + random() * 36])

  return drops
}

/**
 * 一趟的步調：[時間, 走了多遠]，都是 0 到 1。真的水珠不是等速，會黏住、再滑一段，
 * 所以每顆各自分成幾段，每段長短不一、慢慢起步慢慢停。
 */
function gait(random: () => number): (readonly [number, number])[] {
  const legs = [0, 1, 2, 3, 4].map(() => ({ time: 0.8 + random() * 0.5, far: 0.5 + random() }))
  const total = (key: 'time' | 'far') => legs.reduce((sum, leg) => sum + leg[key], 0)
  const [time, far] = [total('time'), total('far')]
  const stops: (readonly [number, number])[] = [[0, 0]]

  for (const leg of legs) {
    const [t, d] = stops.at(-1)!
    stops.push([t + leg.time / time, d + leg.far / far])
  }

  return stops
}

/**
 * 一顆水珠的動畫：`run` 帶著整組往下滑，`wake` 讓擦痕從出發點慢慢拉長。
 * 兩個用同一組時間點和同一種緩動，擦痕的頂端才會留在出發點，不會跟著飄。
 * 頭尾都完全透明，接回開頭時看不出跳動。
 */
function motion({ trail, rise, fall, seconds, phase }: Runner, index: number): string {
  const distance = rise + fall
  const stops = gait(seeded(7 + index * 29))
  const percent = (t: number) => `${Number((t * 100).toFixed(1))}%`
  const run = stops.map(([t, d]) => `${percent(t)}{transform:translateY(${Math.round(d * distance - rise)}px)}`).join('')
  const wake = stops.map(([t, d]) => `${percent(t)}{transform:scaleY(${Math.min(1, (d * distance) / trail).toFixed(3)})}`).join('')
  const timing = `${seconds}s ease-in-out -${(phase * seconds).toFixed(1)}s infinite`

  return `
    @keyframes run-${index}{${run}}
    @keyframes wake-${index}{${wake}}
    .run-${index}{animation:run-${index} ${timing},fade ${timing}}
    .wake-${index}{animation:wake-${index} ${timing}}`
}

/** 畫一顆滑過的水珠：擦痕、斷在擦痕裡的小水珠、水珠本身，包在同一個群組裡一起滑。 */
function runner({ x, y, size, trail, tone }: Runner, index: number): string {
  const random = seeded(61 + index * 17)
  const w = 3.6 * size
  // 擦痕左右微微擺動，底端收在水珠裡面。
  const sway = (random() - 0.5) * 14
  const [upper, lower, end] = [-trail * 0.68, -trail * 0.32, -5 * size].map(n => Math.round(n)) as [number, number, number]
  const front = `C${(sway + w * 0.6).toFixed(1)} ${upper} ${(-sway * 0.7 + w).toFixed(1)} ${lower} ${w.toFixed(1)} ${end}`
  const back = `C${(-sway * 0.7 - w).toFixed(1)} ${lower} ${(sway - w * 0.6).toFixed(1)} ${upper} 0 ${-trail}Z`

  // 斷在擦痕裡的小水珠，間隔和大小都不一。
  let beads = ''
  for (let at = 0.16 + random() * 0.1; at < 0.97; at += 0.07 + random() * 0.2) {
    // 擦痕中線（貝茲曲線）在這個高度的位置。
    const t = 1 - at
    const cx = 3 * t * at * sway * (at - 0.7 * t)
    beads += `<circle cx="${cx.toFixed(1)}" cy="${Math.round(-trail * at)}" r="${((0.6 + random() * 1.1) * size).toFixed(1)}"/>`
  }

  return `<svg x="${x}%" y="${y}%" overflow="visible"><g class="run-${index}" opacity="1">
      <g class="wake-${index}" opacity="1">
        <path d="M0 ${-trail}${front}H${(-w).toFixed(1)}${back}" fill="url(#trail)"/>
        <g fill="#cfdded" opacity="0.5">${beads}</g>
      </g>
      <use href="#tall-${tone}" transform="scale(${size})"/>
    </g></svg>`
}

// ── 整張場景 ──────────────────────────────────────────

/** 完整的雨窗。 */
export default (): string => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
  <style>
    @keyframes fade{0%{opacity:0}9%{opacity:1}88%{opacity:1}100%{opacity:0}}${RUNNERS.map(motion).join('')}
  </style>
  <defs>
    <linearGradient id="dusk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${GROUND}">
      <stop offset="0" stop-color="#0e1330"/>
      <stop offset="0.3" stop-color="#191b44"/>
      <stop offset="0.5" stop-color="#232254"/>
      <stop offset="0.72" stop-color="#3f2a60"/>
      <stop offset="0.85" stop-color="#63375f"/>
      <stop offset="0.94" stop-color="#84465f"/>
      <stop offset="1" stop-color="#a36159"/>
    </linearGradient>${gradientsOfLights}
    <linearGradient id="dim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1a1f4d" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#1a1f4d" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="earth" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#131633"/>
      <stop offset="1" stop-color="#070b1c"/>
    </linearGradient>
    <radialGradient id="dome">
      <stop offset="0" stop-color="#9e6b99" stop-opacity="0.34"/>
      <stop offset="1" stop-color="#9e6b99" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9e6b99" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#9e6b99" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#9e6b99" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="wet" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff9e3d" stop-opacity="0.16"/>
      <stop offset="0.5" stop-color="#ff9e3d" stop-opacity="0.04"/>
      <stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="glow-green">
      <stop offset="0" stop-color="#46c98a" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#46c98a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="calm" cx="0.42" cy="0.4" r="0.62">
      <stop offset="0" stop-color="#121a26" stop-opacity="0.92"/>
      <stop offset="0.6" stop-color="#121a26" stop-opacity="0.78"/>
      <stop offset="1" stop-color="#121a26" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="clear" cx="0.42" cy="0.4" r="0.66">
      <stop offset="0.5" stop-color="#000000"/>
      <stop offset="1" stop-color="#ffffff"/>
    </radialGradient>
    <mask id="edges"><rect width="100%" height="100%" fill="url(#clear)"/></mask>
    <path id="road" d="${along(road)}"/>
    <path id="far-road" d="${along(farRoad)}"/>
    <filter id="far" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="crisp" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.8"/></filter>
    <filter id="near" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="fog" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.0045" numOctaves="2" seed="6"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.66  0 0 0 0 0.75  0 0 0 0 0.86  1.5 0 0 0 -0.5"/>
    </filter>
    <linearGradient id="lens-cool" x1="0.4" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#070c14" stop-opacity="0.72"/>
      <stop offset="0.55" stop-color="#2c3d54" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#a9c2dc" stop-opacity="0.72"/>
    </linearGradient>
    <linearGradient id="lens-glow" x1="0.4" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#0b0d14" stop-opacity="0.74"/>
      <stop offset="0.5" stop-color="#4d3f3c" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffc27a" stop-opacity="0.85"/>
    </linearGradient>
    <linearGradient id="rim-cool" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ea6c0" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#dfeaf6" stop-opacity="0.7"/>
    </linearGradient>
    <linearGradient id="rim-glow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8ea6c0" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#ffe2b8" stop-opacity="0.8"/>
    </linearGradient>
    <linearGradient id="trail" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1019" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#0a1019" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#0a1019" stop-opacity="0.42"/>
    </linearGradient>
    ${dropDefs}
    ${mistDefs()}
  </defs>

  <!-- 視窗比畫布還空的地方（不會有，保險用） -->
  <rect width="100%" height="100%" fill="#0d1630"/>

  <!-- 窗外失焦的城市 -->
  <svg ${CANVAS}>
    ${city()}
  </svg>

  <!-- 中間壓暗，留給文字 -->
  <rect width="100%" height="100%" fill="url(#calm)"/>

  <!-- 玻璃上的霧和細水珠 -->
  <rect width="100%" height="100%" filter="url(#fog)" opacity="0.07"/>
  <g mask="url(#edges)">
    <rect width="100%" height="100%" fill="#9fb2c6" opacity="0.1"/>
    <svg ${CANVAS} fill="none" stroke-linecap="round">
      ${mistLayers}
    </svg>
  </g>

  <!-- 大顆的水珠 -->
  <g opacity="0.6">
    ${CALM_DROPS.map(dropAt).join('\n    ')}
  </g>
  <g>
    ${edgeDrops().map(dropAt).join('\n    ')}
  </g>

  <!-- 滑過的水珠和擦痕 -->
  <g>
    ${RUNNERS.map(runner).join('\n    ')}
  </g>
</svg>`
