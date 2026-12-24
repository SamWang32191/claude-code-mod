// 雨窗在桌面 app 播的那一層：水珠折射後面的城市，滑過起霧的玻璃會留下擦痕。
//
// 這個檔不是一般的 TypeScript：引擎只讀不跑，把它編成 GPU 程式，所以只能 import 'claude-code/shader'。
// 手機不播它，顯示 scene.gen.ts 那張 SVG（從 scenes/rainy-window.ts 組的）；兩邊的城市燈光（LAMPS）要一樣，repo 的 tests/shaders.test.ts 會比。
// 桌面不播它的時候（「減少動態」、shader 播不動）看不到那張 SVG，只有 theme.ts 墊的一片深色。
//
// 由遠到近：窗外的城市（skyline 是不動的那張，city 再加上雨絲和會動的燈）→ 霧被擦掉多少（film）→ 玻璃（glass）→ 擦痕裡留下的水珠（beads）→ 停著的水珠 → 滑落的水珠。
// 滑落的水珠碰到停著的會把它吃掉：停著的那顆朝它伸過去、一下子被吸乾，水加到滑落的那顆身上。
import {
  type Buffer, abs, atan, buffer, clamp, dot, dt, exp, first, floor, fract, length, max, min, mix, mod, picture, pow, px, range, shader,
  shapes, sin, size, smoothstep, sqrt, step, table, time, vec2, vec3, vec4,
} from 'claude-code/shader'

const hash = (n: number): number => fract(sin(n * 12.9898 + 4.1414) * 43758.5453)

/** 0 是中間的文字區，1 是右側和下緣。 */
const edge = (uv: vec2): number => smoothstep(0.55, 1.1, length(vec2((uv - vec2(0.4, 0.62)) / vec2(0.52, 0.56))))

/** 1600x1000 畫布（y 往下）對到 -1..1，靠右下、蓋滿。 */
const onCanvas = (x: number, y: number): vec2 => {
  const s = max(size.x / 1600, size.y / 1000)
  return vec2((vec2(size.x - (1600 - x) * s, (1000 - y) * s) / size) * 2 - 1)
}
/** 平滑的亂數，-1..1。 */
const wander = (x: number, seed: number): number => {
  const k = floor(x)
  const f = smoothstep(0, 1, fract(x))
  return mix(hash(k + seed), hash(k + 1 + seed), f) * 2 - 1
}
const corner = (v: number): vec2 => vec2((v % 2) * 2 - 1, v < 2 ? -1 : 1)
/** 這一幀過了幾秒，最多算 0.1 秒：掉幀時水珠才不會一次跳太遠，霧也不會一次回太多。 */
const frameTime = (): number => min(dt, 0.1)

// ── 窗外的城市 ─────────────────────────────
// 隔著窗看出去的暮色城市，跟 scenes/rainy-window.ts 是同一個構圖：粉紫到深藍的天、幾抹薄雲、
// 三層樓群和一根特別高的尖塔、樓群腳下一條橘色的公路、左下一片綠光。
// 中間留給文字，看得到的是右邊一長條和下緣一橫條，所以市中心和尖塔靠右，樓群、公路和綠光壓在下緣。
//
// 不會動的部分（skyline）只在開始和視窗改大小時算一次，所以畫得細也不佔每一格的時間；
// 每一格只把它搬進 city、加上雨絲，再疊上會動的燈。

const streak = (point: vec2, wide: number, tall: number, speed: number, seed: number): number => {
  const x = point.x + point.y * 0.07
  const col = floor(x / wide)
  const y = point.y / tall + time * speed * (0.8 + 0.4 * hash(col + seed)) + hash(col * 3.7 + seed) * 9
  const id = hash(col * 7.3 + floor(y) * 1.7 + seed)
  const off = abs(fract(x / wide) - 0.2 - 0.6 * id) * wide
  const along = fract(y)
  return smoothstep(1.8, 0.2, off) * smoothstep(0, 0.05, along) * smoothstep(0.4, 0.05, along) * step(0.5, id)
}

/** 這一點在 1600x1000 畫布（y 往下）上的座標；onCanvas 反過來。 */
const canvasOf = (point: vec2): vec2 => {
  const s = max(size.x / 1600, size.y / 1000)
  return vec2(1600 - (size.x - point.x) / s, 1000 - point.y / s)
}
/** 樓群站的地面（畫布的 y）。 */
const GROUND = 850
/** 公路在 x 這裡的高度。 */
const road = (x: number): number => 893 + 7 * sin(x / 250)
/** 一團光暈：中心是 1，到橢圓的邊是 0。 */
const oval = (at: vec2, center: vec2, radius: vec2): number => smoothstep(1, 0, length(vec2((at - center) / radius)))
/** 鐘形：正中是 1，離開 wide 那麼遠剩三成多。 */
const bell = (off: number, wide: number): number => exp(-(off / wide) * (off / wide))
/** 樓有多高：尖塔附近的市中心是 1，往兩邊掉；左邊和中間各有一小群比較高的。 */
const downtown = (x: number): number => bell(x - 1430, 250) + 0.28 * bell(x - 520, 170) + 0.16 * bell(x - 960, 120)
/** 一排燈：這一點到最近一顆的距離。 */
const dots = (x: number, off: number, every: number, shift: number): number => length(vec2((fract(x / every + shift) - 0.5) * every, off))

const corner2 = (cell: vec2): number => hash(cell.x * 1.31 + cell.y * 17.7)
/** 平滑的雜訊，0..1。 */
const noise = (at: vec2): number => {
  const cell = vec2(floor(at))
  const f = vec2(smoothstep(0, 1, fract(at)))
  return mix(
    mix(corner2(cell), corner2(vec2(cell + vec2(1, 0))), f.x),
    mix(corner2(vec2(cell + vec2(0, 1))), corner2(vec2(cell + vec2(1, 1))), f.x),
    f.y,
  )
}

/** 天：上面深藍，往地平線轉粉紫，餘暉往兩側淡掉，幾抹被照亮的薄雲。 */
const sky = (at: vec2): vec3 => {
  let c = vec3(mix(vec3(0.055, 0.075, 0.19), vec3(0.13, 0.13, 0.33), smoothstep(0, 420, at.y)))
  c = vec3(mix(c, vec3(0.3, 0.19, 0.4), smoothstep(380, 700, at.y)))
  c = vec3(mix(c, vec3(0.5, 0.26, 0.38), smoothstep(640, 800, at.y)))
  c = vec3(mix(c, vec3(0.64, 0.38, 0.35), smoothstep(770, 840, at.y)))
  c = vec3(mix(c, vec3(0.1, 0.12, 0.3), 0.4 * smoothstep(300, 1100, abs(at.x - 1100)) * smoothstep(300, 800, at.y)))
  const puff = 0.6 * noise(vec2(at.x / 300 + 3, at.y / 34)) + 0.4 * noise(vec2(at.x / 120, at.y / 15 + 9))
  const cloud = smoothstep(0.5, 0.85, puff) * smoothstep(430, 640, at.y) * smoothstep(835, 760, at.y)
  return vec3(c + vec3(0.75, 0.4, 0.45) * 0.16 * cloud)
}

// 三層樓，由遠到近：一棟佔多寬, 最矮多高, 市中心再加多高, 窗有多亮
const BLOCKS = table([[24, 40, 120, 0.22], [37, 52, 240, 0.5], [55, 44, 340, 0.75]])
// 牆的顏色 r, g, b, 腳下被霧氣染掉多少：越遠越淡
const WALLS = table([[0.2, 0.16, 0.3, 0.75], [0.085, 0.09, 0.2, 0.55], [0.04, 0.052, 0.12, 0.4]])
// 窗的色調：暖白、冷白、青、粉
const PANES = table([[1, 0.78, 0.5], [0.72, 0.84, 1], [0.4, 0.9, 0.85], [1, 0.55, 0.8]])

/** 第 n 層樓在這一點：rgb 是顏色，a 是蓋住多少。 */
const layer = (at: vec2, n: number): vec4 => {
  const block = BLOCKS.at(n)
  const wall = WALLS.at(n)
  const shift = (n + 1) * 77.7
  const u = (at.x + shift) / block.x
  const col = floor(u)
  const f = u - col
  const k = col * 1.7 + (n + 1) * 13.1
  const h = hash(k)
  const crown = hash(k + 11.9)
  const tall = block.y * (0.35 + 0.65 * h) + block.z * downtown((col + 0.5) * block.x - shift) * h * h
  const half = 0.25 + 0.21 * hash(k + 5.3)
  const fx = abs(f - 0.5) / half
  // 樓頂：有的退縮一階，有的斜，有的加天線
  const top = GROUND - tall + (crown > 0.5 && fx > 0.55 ? tall * 0.14 : 0) + (crown < 0.2 ? fx * tall * 0.1 : 0)
  const stands = smoothstep(GROUND + 10, GROUND - 2, at.y)
  const body = smoothstep(1, 1 - 3 / (half * block.x), fx) * smoothstep(top - 1.5, top + 1.5, at.y) * stands
  const tip = top - tall * 0.2
  const mast = crown > 0.72 ? smoothstep(0.09, 0.03, fx) * smoothstep(tip - 2, tip + 2, at.y) * stands : 0
  let c = vec3(mix(wall.rgb, vec3(0.5, 0.33, 0.45), wall.a * smoothstep(GROUND - 110, GROUND + 10, at.y)))
  // 窗：一棟一種色調、一種亮燈的比例；少數幾棟整層整層亮
  const lx = (f - 0.5 + half) * block.x
  const cell = vec2(floor(lx / 8), floor(at.y / 11))
  const within = vec2(fract(lx / 8), fract(at.y / 11))
  const id = k * 3.1 + cell.x * 7.3 + cell.y * 1.9
  const share = hash(k + 2.2)
  const band = hash(k + 7.7) > 0.84 && hash(cell.y * 3.3 + k) < 0.55 ? 1 : 0
  const on = max(hash(id) < 0.1 + 0.62 * share * sqrt(share) ? 0.3 + 0.7 * hash(id + 3) : 0, band * 0.8)
  const pane = smoothstep(0.12, 0.3, within.x) * smoothstep(0.88, 0.7, within.x) * smoothstep(0.15, 0.3, within.y) * smoothstep(0.8, 0.62, within.y)
  const pick = hash(k + 9.1)
  const tone = PANES.at(band > 0.5 ? 1 : pick < 0.45 ? 0 : pick < 0.8 ? 1 : pick < 0.92 ? 2 : 3)
  c = vec3(c + tone * block.w * on * pane * body)
  // 少數幾棟的邊有一條燈帶
  const strip = hash(k + 4.4) > 0.88 ? 0.5 * smoothstep(0.8, 0.9, fx) * body : 0
  c = vec3(c + (hash(k + 4.9) < 0.5 ? vec3(0.3, 0.5, 1) : vec3(1, 0.4, 0.8)) * strip)
  return vec4(c, max(body, mast))
}

/** 尖塔：一階一階往上收，左右錯開；中線一道光、每一階的平台一圈燈、稀疏的窗。 */
const spire = (at: vec2): vec4 => {
  const t = (at.y - 150) / (GROUND - 150)
  const off = at.x - 1455
  const tier = off < 0 ? floor(t * 9) / 9 : floor(t * 9 + 0.5) / 9 - 0.03
  const wide = 1.3 + 30 * pow(max(tier, 0), 1.45)
  const cover = smoothstep(1.2, -1.2, abs(off) - wide) * smoothstep(148, 152, at.y) * smoothstep(GROUND + 10, GROUND - 2, at.y)
  let c = vec3(mix(vec3(0.05, 0.062, 0.14), vec3(0.5, 0.33, 0.45), 0.4 * smoothstep(GROUND - 110, GROUND + 10, at.y)))
  const deck = smoothstep(0.1, 0.02, fract(t * 9)) * smoothstep(0.25, 0.4, t)
  c = vec3(c + vec3(0.6, 0.72, 1) * (0.2 * smoothstep(3.5, 0, abs(off)) + 0.4 * deck))
  const cell = vec2(floor(off / 6), floor(at.y / 9))
  const within = vec2(fract(off / 6), fract(at.y / 9))
  const id = cell.x * 7.3 + cell.y * 1.9
  const pane = smoothstep(0.2, 0.35, within.x) * smoothstep(0.8, 0.65, within.x) * smoothstep(0.2, 0.35, within.y) * smoothstep(0.8, 0.65, within.y)
  c = vec3(c + vec3(0.8, 0.88, 1) * (hash(id) < 0.3 ? 0.5 * hash(id + 3) : 0) * pane)
  return vec4(c, cover)
}

// 不會動的城市。a 是這一點的霧氣被燈照得多亮，雨絲靠它才看得到。
const skyline: Buffer = buffer({ scale: 0.5, once: true }, p => {
  const at = canvasOf(p.point)
  const earth = vec3(mix(vec3(0.075, 0.085, 0.2), vec3(0.028, 0.045, 0.11), smoothstep(GROUND, 1000, at.y)))
  let c = vec3(mix(sky(at), earth, smoothstep(GROUND - 3, GROUND + 3, at.y)))
  for (let n = 0; n < 3; n += 1) {
    const l = layer(at, n)
    c = vec3(mix(c, l.rgb, l.a))
  }
  const tower = spire(at)
  c = vec3(mix(c, tower.rgb, tower.a))
  // 樓群腳下的光暈
  const dome = oval(at, vec2(1430, GROUND), vec2(560, 300))
  const base = bell(at.y - GROUND, 70) * (0.5 + 0.5 * downtown(at.x))
  c = vec3(c + vec3(0.62, 0.42, 0.6) * (0.2 * dome + 0.16 * base))
  // 公路：兩排路燈，遠處再一條，右邊一個匝道的圈
  const off = at.y - road(at.x)
  const lane = smoothstep(3.4, 1.2, dots(at.x, off + 5, 13, 0)) + smoothstep(3.4, 1.2, dots(at.x, off - 5, 13, 0.5))
  const off2 = at.y - (866 + 4 * sin(at.x / 310 + 1))
  const lane2 = 0.5 * smoothstep(2.3, 0.8, dots(at.x, off2, 9, 0))
  const ring = length(vec2((at - vec2(1215, 896)) / vec2(125, 24)))
  const beads = 0.55 + 0.45 * smoothstep(0.3, 0.5, fract(atan(at.y - 896, (at.x - 1215) / 5.2) * 4.5))
  const loop = 0.5 * smoothstep(3.5, 1, abs(ring - 1) * 24) * beads
  const glow = 0.24 * bell(off, 11) + 0.1 * bell(off, 42) + 0.08 * bell(off2, 8)
  // 路面是濕的：路燈往下拖出一條條倒影
  const wet = 0.22 * exp(-max(off, 0) / 36) * (0.25 + 0.75 * noise(vec2(at.x / 7, 2))) * smoothstep(0, 8, off)
  c = vec3(c + vec3(1, 0.62, 0.24) * (glow + wet) + vec3(1, 0.74, 0.38) * (0.72 * lane + lane2 + loop))
  // 左下：一片綠白的燈
  const patch = oval(at, vec2(250, 985), vec2(560, 130))
  const g = vec2(floor(at.x / 40), floor((at.y - 905) / 26))
  const gid = g.x * 5.7 + g.y * 23.3
  const gd = length(vec2(at.x - (g.x + 0.3 + 0.4 * hash(gid + 1)) * 40, at.y - 905 - (g.y + 0.35 + 0.3 * hash(gid + 2)) * 26))
  const gr = 1.4 + 2.4 * hash(gid + 3) * hash(gid + 3)
  const lit = at.y > 905 && hash(gid) < 0.8 * smoothstep(780, 300, at.x) ? smoothstep(gr, gr * 0.4, gd) + 0.22 * smoothstep(gr * 2.4, 0, gd) : 0
  c = vec3(c + vec3(0.25, 0.8, 0.52) * 0.2 * patch + (hash(gid + 4) < 0.6 ? vec3(0.28, 0.95, 0.55) : vec3(0.8, 1, 0.9)) * lit)
  // 右下：零星幾盞
  const s = vec2(floor(at.x / 90), floor((at.y - 915) / 34))
  const sid = s.x * 3.9 + s.y * 17.1 + 50
  const sd = length(vec2(at.x - (s.x + 0.3 + 0.4 * hash(sid + 1)) * 90, at.y - 915 - (s.y + 0.35 + 0.3 * hash(sid + 2)) * 34))
  const few = at.x > 760 && at.y > 915 && hash(sid) < 0.3 ? 0.6 * smoothstep(2.4, 0.8, sd) + 0.12 * smoothstep(8, 0, sd) : 0
  c = vec3(c + (hash(sid + 4) < 0.5 ? vec3(1, 0.62, 0.24) : vec3(0.8, 0.88, 1)) * few)
  // 綠光外緣一條冷白的路
  const rim = dots(at.x, at.y - (905 + 95 * (at.x / 760) * (at.x / 760)), 24, 0)
  c = vec3(c + vec3(0.85, 0.95, 1) * (at.x < 760 ? 0.8 * smoothstep(3.4, 1.2, rim) + 0.2 * smoothstep(11, 0, rim) : 0))
  const grain = (hash(p.point.x * 0.71 + p.point.y * 1.37) - 0.5) / 128
  return vec4(c + grain, 0.2 * dome + 0.16 * base + glow + 0.2 * patch)
})

const city: Buffer = buffer({ scale: 0.5, filter: 'mipmap' }, p => {
  const far = skyline.sample(p.uv, 0)
  const rain = streak(p.point, 26, 300, 1.9, 3) + 0.6 * streak(p.point, 15, 210, 1.5, 17)
  return vec4(far.rgb + vec3(0.6, 0.72, 0.85) * rain * (0.05 + 0.7 * far.a), 1)
})

// 琥珀、暖白、冷白、綠、青、洋紅
const HUES = table([
  [0.95, 0.6, 0.26], [1, 0.82, 0.58], [0.86, 0.89, 1], [0.32, 0.83, 0.55], [0.3, 0.7, 0.68], [0.79, 0.48, 0.85],
])

// 失焦的大光斑：x, y, 半徑, 顏色編號 + 亮度。市中心、樓群、公路、左下的綠光各幾顆
const LAMPS = table([
  [1500, 800, 24, 1.55], [1560, 740, 18, 2.5], [1380, 810, 20, 4.45], [1300, 790, 15, 2.45], [1430, 835, 17, 5.5],
  [1590, 830, 22, 1.5], [1455, 690, 11, 2.4], [1570, 650, 13, 0.35], [1455, 420, 7, 2.4], [1455, 270, 6, 2.35],
  [1160, 822, 14, 4.35], [1040, 815, 13, 1.35], [900, 826, 11, 2.3], [740, 830, 10, 1.3], [560, 834, 9, 2.25],
  [1585, 888, 24, 0.7], [1460, 890, 22, 0.65], [1330, 888, 20, 0.6], [1190, 886, 19, 0.6], [1040, 887, 17, 0.5],
  [880, 890, 16, 0.45], [700, 895, 15, 0.4], [520, 899, 14, 0.35], [170, 945, 24, 3.55], [330, 975, 20, 3.5],
  [450, 935, 15, 2.45], [70, 985, 18, 3.45], [250, 925, 13, 4.35],
])

const lamps = shapes({ count: 4, instances: 28, cover: 0.2, draw: 'strip', into: city, blend: 'add' }, (v, i) => {
  const lamp = LAMPS.at(i)
  const c = corner(v)
  const s = max(size.x / 1600, size.y / 1000)
  const kind = floor(lamp.w)
  // 每盞燈各自慢慢呼吸
  const breath = 1 - 0.45 * (0.5 + 0.5 * sin(time * (0.15 + 0.35 * hash(i)) + i * 2.4))
  const hue = HUES.at(kind)
  return { at: vec2(onCanvas(lamp.x, lamp.y) + (c * lamp.z * s * 2) / size), a: vec4(c, 0, 0), b: vec4(hue, (lamp.w - kind) * breath) }
}, s => {
  const d = length(s.a.xy)
  const m = smoothstep(1, 0.7, d) * (0.62 + 0.38 * smoothstep(0.35, 0.85, d))
  return vec4(s.b.rgb * m * s.b.a, 0)
})

// 小光點：樓群裡的、公路上的、左下的綠光、右下零星幾顆；少數會慢慢暗掉再亮起
const sparks = shapes({ count: 4, instances: 120, cover: 0.1, draw: 'strip', into: city, blend: 'add' }, (v, i) => {
  const c = corner(v)
  const zone = hash(i * 5.3)
  const u = hash(i + 0.5)
  const w = hash(i * 1.9)
  const pick = hash(i * 8.3)
  const x = zone < 0.5 ? 1600 * sqrt(u) : zone < 0.75 ? 1600 * u : zone < 0.9 ? 700 * u * sqrt(u) : 700 + 900 * u
  const y = zone < 0.5 ? GROUND - 8 - w * w * (34 + 190 * downtown(x)) : zone < 0.75 ? road(x) + 20 * (w - 0.5) : zone < 0.9 ? 1000 - 85 * w : 915 + 85 * w
  const inTown = pick < 0.45 ? 2 : pick < 0.8 ? 1 : pick < 0.92 ? 4 : 5
  const hue = HUES.at(zone < 0.5 ? inTown : zone < 0.75 ? 0 : zone < 0.9 ? (pick < 0.7 ? 3 : 2) : pick < 0.5 ? 0 : 2)
  const s = max(size.x / 1600, size.y / 1000)
  const r = 3 + 4 * hash(i * 3.1)
  const slow = 0.5 + 0.5 * sin(time * (0.1 + 0.3 * hash(i * 9.1)) + i)
  const lit = mix(1, smoothstep(0.1, 0.5, slow), step(0.6, hash(i * 7.7)))
  return { at: vec2(onCanvas(x, y) + (c * r * s * 2) / size), a: vec4(c, 0, 0), b: vec4(hue, 0.6 * lit) }
}, s => vec4(s.b.rgb * smoothstep(1, 0.4, length(s.a.xy)) * s.b.a, 0))

// 公路上的車燈：白的往左、紅的往右，兩盞一組；白的在路的近側，紅的在遠側
const cars = shapes({ count: 4, instances: 28, cover: 0.1, draw: 'strip', into: city, blend: 'add' }, (v, i) => {
  const c = corner(v)
  const car = floor(i / 2)
  const red = car % 2
  const r = 5.5 - red + 1.5 * hash(car + 40)
  const speed = (12 + 12 * hash(car + 11)) * (red > 0.5 ? 1 : -1)
  const x = mod(hash(car * 2.7) * 1900 + time * speed, 1900) - 150 + (i % 2) * r * 1.7
  const y = road(x) + mix(5, -5, red)
  const s = max(size.x / 1600, size.y / 1000)
  const hue = red > 0.5 ? vec3(0.95, 0.2, 0.16) : vec3(1, 0.88, 0.7)
  return {
    at: vec2(onCanvas(x, y) + (c * r * s * 2) / size),
    a: vec4(c, 0, 0),
    b: vec4(hue, 0.18 + 0.5 * smoothstep(0, 1300, x)),
  }
}, s => {
  const d = length(s.a.xy)
  return vec4(s.b.rgb * smoothstep(1, 0.65, d) * (0.7 + 0.3 * d) * s.b.a, 0)
})

// ── 停著的水珠在哪 ─────────────────────────
// 停著的水珠不記狀態：位置和大小從編號算，還在不在看腳下的霧（film）。滑落的水珠要吃它，也是從這裡問。

/** 停著的水珠排成的網格：一排 COLS 顆、共 ROWS 排。resting 和 swallow 的 instances 是兩個相乘。 */
const COLS = 24
const ROWS = 14

/** 第 i 顆停著的水珠：x, y（0..1）, 長滿時的半徑, 網格的這個位置有沒有水珠（0 或 1）。 */
const restingAt = (i: number): vec4 => {
  const at = vec2(((i % COLS) + 0.2 + 0.6 * hash(i + 0.3)) / COLS, (floor(i / COLS) + 0.2 + 0.6 * hash(i * 1.7)) / ROWS)
  const e = edge(at)
  const h = hash(i * 2.9)
  return vec4(at, mix(1.3, 1.6 + 5 * h * h * h * h, e), step(hash(i * 6.1), 0.07 + 0.93 * e))
}

/** 它還有多少水沒被吃（半徑）：腳下的霧被擦掉就是 0，回霧時慢慢長回來。 */
const waterLeft = (drop: vec4): number => drop.z * drop.w * (1 - smoothstep(0.03, 0.35, film.sample(drop.xy, 0).x))

// ── 滑落的水珠 ─────────────────────────────
// 它們的資料、顆數、大小、速度、朝向，和吃掉停著的水珠的規則，都在這一節。
//
// 別的 pass 不直接讀 slidersNow，只問五件事：
// - slidingAt：第幾顆現在的樣子
// - tailOf：第幾顆的尾端朝哪個方向
// - cameFrom：第幾顆上一幀在哪
// - eaten：這顆停著的水珠被吃了沒
// - nearestSliding：離這裡最近的是哪一顆
// 別的 pass 要用這裡的數字時照名字拿，不另外抄一份。

// 顆數：編號從右側開始，接著是下緣，最後是左緣。
const ON_RIGHT = 6
const ON_BOTTOM = 2
const ON_LEFT = 1
/** 共有幾顆；一顆畫一次的 pass，instances 就是它。 */
const SLIDERS = ON_RIGHT + ON_BOTTOM + ON_LEFT

// 大小：以半徑計，單位是點；倍率和每秒的量另外註明。
/** 剛出現時的大小：NEW_R 到 NEW_R + NEW_R_SPREAD。 */
const NEW_R = 1.5
const NEW_R_SPREAD = 3
/** 開場的第一批大一點：NEW_R_SPREAD 再乘上這個。 */
const OPENING = 1.4
/** 長到多大才撐不住、開始滑：RIPE_R 到 RIPE_R + RIPE_R_SPREAD。 */
const RIPE_R = 5.5
const RIPE_R_SPREAD = 2
/** 最大能長到多大。meal 只往外看兩圈網格，調大時要重算夠不夠。 */
const MAX_R = 11
/** 一路流掉水，比這個還小就當作流乾了，重新出現。 */
const DRY_R = 0.5
/** 開始滑之前長大的速度（點／秒）；每顆再乘上 0.6 到 1.4。 */
const GROW = 0.2
/** 每滑一點的距離，還沒擦過的霧讓它長大多少、一路留下的水讓它縮小多少。 */
const GAIN_PER_POINT = 0.014
const LOSS_PER_POINT = 0.009
/** 長寬比：不動時高是寬的 TALL 倍；滑得越快拉得越長，最多再加 STRETCH。 */
const TALL = 1.12
const STRETCH = 0.75
/** 中心低於下緣這麼多才算離開畫面：MAX_R 的一顆拉到最長時，上緣大約就在中心上方這麼遠。改了 MAX_R、TALL、STRETCH 要重算。 */
const GONE_BELOW = 30

// 速度和轉向：單位是點／秒，PACE_R、CATCH_UP 和 TURN_LAG 除外。前四個是目標速度，照半徑 PACE_R 的水珠訂的，由 paceOf 換算成每一顆自己的。
/** 少數幾次一路衝到底。 */
const RUSH = 240
/** 黏住，幾乎不動。 */
const STUCK = 2
/** 慢滑：GLIDE + GLIDE_SPREAD × 0.35 到 1，也就是 30 到 60。 */
const GLIDE = 14
const GLIDE_SPREAD = 46
/** 目標速度照多大的水珠訂（半徑，點）。 */
const PACE_R = 7
/** 半徑 r 的水珠實際要滑多快：跟半徑成正比，大顆的快。改了上面的大小，PACE_R 也要跟著改，速度才會跟原本一樣。 */
const paceOf = (goal: number, r: number): number => goal * (r / PACE_R)
/** 多快追上目標速度（每秒）：越大越快。 */
const CATCH_UP = 2.2
/** 比這個還慢就當作沒在滑，不擦霧。 */
const MOVING = 1
/** 每快這麼多，長寬比就加 1，加到 STRETCH 為止。 */
const STRETCH_SPEED = 110
/**
 * 轉彎時身體多慢才跟上：每滑過半徑的這麼多倍，跟新方向的差距縮到三成七。
 * 身體有長度，圓的那一頭進了彎，尾端還沒到：太小會整顆一下子甩過去，太大尾端會偏出剛滑過的擦痕。
 * 照滑過的距離算，黏住不動時就不會自己轉。
 */
const TURN_LAG = 1.2

// 吃掉停著的水珠。
/** 滑落的水珠邊緣壓進停著的水珠多深才算吃到：0 是剛碰到邊，1 是壓到它的中心。 */
const BITE = 0.25
/** 停著的水珠至少要剩這麼多水（半徑）才吃得到。resting 也照它決定畫不畫，才不會有水珠看得到卻吃不到。 */
const EDIBLE = 0.5
/** 吃到的水多快長上去（每秒）：越大越快。 */
const SOAK = 9

/** 從現在的中心到上一幀中心的點數：這一幀往下滑了 went 點，每往下 1 點往右 drift 點。 */
const backBy = (drift: number, went: number): vec2 => vec2(vec2(-drift, 1) * went)

/** 這一幀滑過的那一段（從現在的中心到上一幀的中心 back）上，離 off 最近的一點。 */
const nearestOn = (back: vec2, off: vec2): vec2 => vec2(back * clamp(dot(off, back) / max(dot(back, back), 0.000001), 0, 1))

/**
 * 半徑 r 的滑落的水珠碰到 drop 了沒（0 或 1）。off 是從它到 drop 的點數，back 是從它到上一幀中心的點數：
 * 滑過的那一段都算，滑得快也不會跳過去。wipe 擦的也是這一段：這裡少算的話，會有水珠被擦掉卻沒算吃到。
 *
 * meal（加水）和 eaten（swallow 靠它決定要不要讓 drop 消失）都問這一個、給一樣的數字：兩邊答案只要不同，就會有水珠消失了卻沒加到水，或是加了兩次。
 */
const touches = (off: vec2, back: vec2, r: number, drop: vec4): number =>
  step(length(vec2(off - nearestOn(back, off))), r + drop.z * (1 - BITE))

/** 在 at、半徑 r 的滑落的水珠這一幀吃到多少：碰到的每一顆停著的水珠的面積（半徑平方）加起來。 */
const meal = (at: vec2, r: number, back: vec2): number => {
  let got = 0
  // 只看自己腳下和往外兩圈的網格位置：視窗寬 510 點、高 350 點以上，掉到 10 fps 時更遠的也碰不到。改了 MAX_R、RUSH、PACE_R 或 drift 的幅度要重算
  for (const k of range(25)) {
    const gx = floor(at.x * COLS) + (k % 5) - 2
    const gy = floor(at.y * ROWS) + floor(k / 5) - 2
    const drop = restingAt(gx + gy * COLS)
    const l = waterLeft(drop)
    const onGrid = step(0, gx) * step(gx, COLS - 1) * step(0, gy) * step(gy, ROWS - 1)
    got = got + l * l * onGrid * step(EDIBLE, l) * touches(vec2((drop.xy - at) * size), back, r, drop)
  }
  return got
}

// 一顆三個 texel：第 0 列是 x, y（0..1）, 半徑, 速度（點／秒）；第 1 列是 倒數, 第幾次, 目標速度, 開始滑的半徑；
// 第 2 列是 吃到了但還沒長上去的面積, 這一幀拿去問 touches 的半徑, 身體往哪邊斜, 這一幀往哪邊偏（後兩個都是每往下 1 點往右幾點）
const slidersNow: Buffer = buffer({ size: [SLIDERS, 3], float: 32, filter: 'nearest' }, p => {
  const i = p.cell.x
  const a = slidersNow.at(vec2(i, 0))
  const b = slidersNow.at(vec2(i, 1))
  const c = slidersNow.at(vec2(i, 2))
  let owed = c.x
  let lean = c.z
  let drift = 0
  const t = frameTime()
  let x = a.x
  let y = a.y
  let r = a.z
  let v = a.w
  let wait = b.x
  let n = b.y
  let goal = b.z
  let ripe = b.w

  if (first || r < DRY_R || y * size.y < -GONE_BELOW) {
    n = n + 1
    const h = hash(i * 17.3 + n * 3.1)
    x = i < ON_RIGHT - 0.5 ? 0.76 + (0.23 * (i + 0.15 + 0.7 * h)) / ON_RIGHT : i < ON_RIGHT + ON_BOTTOM - 0.5 ? 0.14 + 0.28 * (i - ON_RIGHT) + 0.24 * h : 0.015 + 0.04 * h
    y = i < ON_RIGHT - 0.5 ? 0.5 + 0.47 * hash(h * 91 + i) : i < ON_RIGHT + ON_BOTTOM - 0.5 ? 0.16 + 0.1 * h : 0.35 + 0.4 * h
    r = NEW_R + NEW_R_SPREAD * hash(i + n * 7.7) * (n < 1.5 ? OPENING : 1)
    v = 0
    wait = 2 * h
    goal = 0
    ripe = RIPE_R + RIPE_R_SPREAD * hash(h * 37)
    owed = 0
    lean = 0
  } else if (r < ripe && goal < 0.5) {
    // 慢慢長大，重到撐不住才開始滑
    r = r + t * GROW * (0.6 + 0.8 * hash(i * 5.1 + n))
  } else {
    wait = wait - t
    if (wait < 0) {
      const h = hash(n * 13.7 + i * 5.9 + floor(y * 997))
      const quick = step(0.86, hash(i * 3.3 + n * 11.9))
      // 黏住、慢滑；少數幾次一路衝到底
      goal = quick > 0.5 ? RUSH : h < 0.35 ? STUCK : GLIDE + GLIDE_SPREAD * h
      wait = 0.7 + 2.6 * hash(h * 53)
    }
    v = v + (paceOf(goal, r) - v) * (1 - exp(-t * CATCH_UP))
    const ahead = film.sample(vec2(x, y - (r * 1.5) / size.y), 0)
    // 還沒被擦過的地方有小水珠可以吃；一路也會留下一些水
    r = min(MAX_R, r + v * t * (GAIN_PER_POINT * (1 - smoothstep(0, 0.6, ahead.x)) - LOSS_PER_POINT))
    const turn = wander((y * size.y) / 34, i * 31.7 + n)
    drift = turn * turn * turn * 0.75 + 0.05 * wander(y * size.y / 9, i * 7.1)
    x = x + (drift * v * t) / size.x
    y = y - (v * t) / size.y
    lean = mix(drift, lean, exp(-(v * t) / (r * TURN_LAG)))
  }
  // 吃掉碰到的停著的水珠：面積相加，分幾幀長上去才不會跳一下。
  // 同一幀稍後 swallow 問 eaten，用的是同樣的位置和 bite，把它們腳下的霧擦掉，下一幀就不會再算一次
  const bite = r
  owed = owed + meal(vec2(x, y), bite, backBy(drift, v * t))
  const gain = owed * (1 - exp(-t * SOAK))
  r = min(MAX_R, sqrt(r * r + gain))
  owed = owed - gain
  return p.cell.y < 0.5 ? vec4(x, y, r, v) : p.cell.y < 1.5 ? vec4(wait, n, goal, ripe) : vec4(owed, bite, lean, drift)
})

/** 第 k 顆現在的樣子：中心 at（0..1）、半徑 r、速度 speed（點／秒）。 */
const slidingAt = (k: number): { at: vec2; r: number; speed: number } => {
  const a = slidersNow.at(vec2(k, 0))
  return { at: a.xy, r: a.z, speed: a.w }
}

/** 第 k 顆的身體朝哪裡：從圓的那一頭指向尾端，長度 1。直直往下滑時是正上方。 */
const tailOf = (k: number): vec2 => {
  const lean = slidersNow.at(vec2(k, 2)).z
  return vec2(vec2(-lean, 1) / length(vec2(lean, 1)))
}

/** 第 k 顆上一幀在哪：從現在的中心到那裡的點數。 */
const cameFrom = (k: number): vec2 => backBy(slidersNow.at(vec2(k, 2)).w, slidingAt(k).speed * frameTime())

/** 停著的水珠 drop 這一幀被吃了沒。left 是它還剩多少水（waterLeft）：已經沒水的不算。 */
const eaten = (drop: vec4, left: number): boolean => {
  let hit = 0
  for (const k of range(SLIDERS)) {
    const { at } = slidingAt(k)
    hit = max(hit, touches(vec2((drop.xy - at) * size), cameFrom(k), slidersNow.at(vec2(k, 2)).y, drop))
  }
  return !(hit < 0.5 || left < EDIBLE)
}

/** 離 from（0..1）最近的那顆滑落的水珠：to 是從 from 到它中心的點數，gap 是到它邊緣還差幾點。 */
const nearestSliding = (from: vec2): { to: vec2; gap: number } => {
  let to = vec2(0, -1)
  let gap = 4000
  for (const k of range(SLIDERS)) {
    const { at, r } = slidingAt(k)
    const off = vec2((at - from) * size)
    const closer = step(length(off) - r, gap)
    to = vec2(mix(to, off, closer))
    gap = min(gap, length(off) - r)
  }
  return { to, gap }
}

// ── 玻璃上的霧被擦掉多少 ───────────────────
// x 是擦掉的程度（約 25 秒回霧），y 是擦痕中線還留著的水，z 是這裡的水珠剛被吃掉、還在被吸過去：被吃時還剩幾成，0.3 秒內降到 0

const film: Buffer = buffer({ scale: 0.75, float: 16 }, p => {
  const f = film.sample(p.uv, 0)
  const t = frameTime()
  return first ? vec4(0) : vec4(max(0, f.x - t / 25), max(0, f.y - t / 14), max(0, f.z - t / 0.3), 1)
})

const wipe = shapes({ count: 4, instances: SLIDERS, cover: 0.1, draw: 'strip', into: film }, (v, i) => {
  const drop = slidingAt(i)
  const c = corner(v)
  const r = drop.r * (0.7 + 0.18 * wander((drop.at.y * size.y) / 13, i * 3.3))
  const back = cameFrom(i)
  // 框住這一幀滑過的整段：左右各多 r，往上到上一幀的位置再多 r
  const off = vec2(c.x > 0 ? r + max(0, back.x) : min(0, back.x) - r, c.y > 0 ? r + back.y : -r * 0.6)
  return { at: vec2((drop.at + off / size) * 2 - 1), a: vec4(off / r, back / r), hide: drop.speed < MOVING }
}, s => {
  // 沿著這一幀滑過的斜線擦：只擦直的一段，滑得快又在轉彎時，擦痕的邊會一階一階的
  const off = vec2(s.a.xy - nearestOn(s.a.zw, s.a.xy))
  const m = smoothstep(1, 0.55, length(off))
  return vec4(m, m * smoothstep(0.5, 0.3, abs(off.x)), 0, m)
})

// 被吃掉的那一幀，把停著的水珠腳下的霧擦掉：meal 下一幀就不會再算它，它也要等約 25 秒後回霧才長回來。
// 原地的霧也跟著清出一個小圓。
const swallow = shapes({ count: 4, instances: COLS * ROWS, cover: 0.05, draw: 'strip', into: film }, (v, i) => {
  const drop = restingAt(i)
  const c = corner(v)
  const l = waterLeft(drop)
  const r = max(drop.z, 2.5)
  // eaten 只算還有水的：一直擦的話，滑落的水珠黏在旁邊不動時，會讓它永遠停在「正在被吸」
  return { at: vec2((drop.xy + (c * r) / size) * 2 - 1), a: vec4(c, l / drop.z, 0), hide: !eaten(drop, l) }
}, s => {
  const m = smoothstep(1, 0.6, length(s.a.xy))
  return vec4(m, 0, m * s.a.z, m)
})

// ── 水珠的樣子 ─────────────────────────────

/** 水珠像一顆小透鏡：後面的景色上下顛倒地映在裡面。q 是 -1..1。 */
const lens = (q: vec2, at: vec2, r: number): vec4 => {
  const d = length(q)
  const bend = 0.35 + 0.65 * d * d
  // 只看正後方那一小塊，上下左右顛倒；水珠越小看到的越糊
  const reach = vec2(vec2(r * 11 + 46, r * 15 + 62) / size)
  const uv = vec2(at - q * bend * reach)
  const seen = city.sample(uv, 2).rgb
  // 透鏡把光聚在一起：亮的地方更亮，暗的地方維持暗
  let c = vec3(seen * (0.85 + 1.5 * max(seen.r, max(seen.g, seen.b))))
  // 邊緣變暗，上緣最暗
  c = vec3(c * (1 - smoothstep(0.72, 1, d) * (0.5 + 0.25 * q.y)))
  // 下緣透出一點後面的光，不是白色的反光
  const under = city.sample(vec2(at.x, at.y - reach.y * 0.5), 3.5).rgb
  c = vec3(c + (under * 1.1 + vec3(0.07, 0.085, 0.11)) * smoothstep(0.6, 0.92, d) * smoothstep(1, 0.9, d) * smoothstep(0.2, 1, -q.y / max(d, 0.01)))
  c = vec3(c + vec3(0.5, 0.56, 0.64) * smoothstep(0.2, 0.05, length(vec2(q - vec2(-0.32, 0.44)))) * 0.14)
  const alpha = smoothstep(1, 1 - min(0.6, 1.6 / r), d)
  return vec4(c * alpha, alpha)
}

// ── 玻璃 ───────────────────────────────────

/** 一格一顆的細水珠，被擦過就不見，回霧時再長出來。回傳亮度。 */
const mist = (real: vec2, point: vec2, cell: number, seed: number): number => {
  const id = vec2(floor(vec2(point / cell)))
  const n = id.x * 1.37 + id.y * 57.31 + seed
  const big = hash(n)
  const r = cell * (0.07 + 0.16 * big * big)
  const c = vec2((id + 0.2 + 0.6 * vec2(hash(n + 1.7), hash(n + 3.9))) * cell)
  const q = vec2((point - c) / r)
  const gone = smoothstep(0.02, 0.3, film.sample(vec2(real / size), 0).x)
  return smoothstep(1, 0.5, length(q)) * (1 - gone) * hash(n + 8.1) * hash(n + 8.1) * (0.55 - 0.45 * q.y)
}

/**
 * 中間壓暗，留給文字；加一點雜訊，暗部才看不出色階。c 是預乘的顏色，e 是 edge。
 *
 * glass 和疊在它上面的 beads 都經過這裡：各自壓暗再疊，跟疊好再一起壓暗的結果一樣。
 */
const dimmed = (c: vec4, e: number, point: vec2): vec4 => {
  const keep = 0.12 + 0.88 * e
  const grain = (hash(point.x * 0.37 + point.y * 1.91) - 0.5) / 160
  return vec4(c.rgb * keep + (vec3(0.071, 0.102, 0.149) * (1 - keep) + grain) * c.a, c.a)
}

const glass = picture(p => {
  const uv = p.uv
  const e = edge(uv)
  const f = film.sample(uv, 0)
  const fogged = (0.25 + 0.75 * e) * (1 - smoothstep(0, 0.55, f.x))
  const o = vec2(vec2(9, 9) / size)
  const soft = vec3((city.sample(vec2(uv + o), 3.4).rgb + city.sample(vec2(uv - o), 3.4).rgb
    + city.sample(vec2(uv + o * vec2(1, -1)), 3.4).rgb + city.sample(vec2(uv + o * vec2(-1, 1)), 3.4).rgb) / 4)
  let c = vec3(mix(city.sample(uv, 0).rgb, soft * 1.05 + vec3(0.022, 0.03, 0.042), fogged))
  // 細霧珠
  const tilt = vec2(p.point.x * 0.8 + p.point.y * 0.6, p.point.y * 0.8 - p.point.x * 0.6)
  const fine = mist(p.point, tilt, 5.5, 1) + mist(p.point, p.point, 9.5, 5)
  c = vec3(c + (soft * 0.9 + vec3(0.05, 0.06, 0.075)) * fine * e * 0.6)
  return dimmed(vec4(c, 1), e, p.point)
})

/** beads 最多幾顆：約 2560x1440 點的視窗鋪得滿。不多放，用不到的點 GPU 也會每一格算一遍。 */
const BEADS = 32000

// 擦痕裡留下的水珠：玻璃切成 9x13 點一格，一格最多一顆，還留著水的地方才有。
// 不畫在 glass 裡：引擎照最壞情況算成本，會當成每個像素都要折射一次，整個畫面的解析度就被壓低。
const beads = shapes({ count: 1, instances: BEADS, cover: 0.05, draw: 'points' }, (_, i) => {
  // 視窗再大，格子就跟著放大：水珠疏一點，但不會缺一塊
  const cell = vec2(vec2(9, 13) * max(1, sqrt(((size.x / 9 + 2) * (size.y / 13 + 2)) / BEADS)))
  const cols = floor(size.x / cell.x) + 1
  // 加 0.5：GPU 的除法差一點點時，每排的第一顆才不會算到上一排去
  const row = floor((i + 0.5) / cols)
  const col = i - row * cols
  const n = col * 3.1 + row * 41.7
  const at = vec2((col + 0.5 + 0.3 * (hash(n) - 0.5)) * cell.x, (row + 0.3 + 0.4 * hash(n + 2)) * cell.y)
  const left = film.sample(vec2(at / size), 0).y
  const r = 2.3 * smoothstep(0.1, 0.7, left) * (0.45 + 0.55 * hash(n + 5)) * step(0.45, hash(n + 9))
  return { at: vec2((at / size) * 2 - 1), size: max(1, (2 * r) / px), a: vec4(at, r, 0), hide: r < 0.4 }
}, s => {
  const at = s.a.xy
  const r = s.a.z
  return dimmed(lens(vec2((s.point - at) / r), vec2(at / size), r), edge(s.uv), s.point)
})

// 停著的水珠：被滑落的吃掉，回霧時慢慢長回來
const resting = shapes({ count: 4, instances: COLS * ROWS, cover: 0.12, draw: 'strip' }, (v, i) => {
  const c = corner(v)
  const drop = restingAt(i)
  const sucked = film.sample(drop.xy, 0).z
  // 剛被吃掉的那 0.3 秒還看得到：從被吃時的大小縮到沒有
  const r = max(waterLeft(drop), drop.z * drop.w * sucked)
  // 不記是誰吃的，當作是最近的那顆滑落的水珠
  const { to, gap } = nearestSliding(drop.xy)
  // 被吸的時候朝對方伸過去，尖端剛好搭進對方的邊，兩顆連成一個形狀；越縮越細長
  const stretch = step(0.001, sucked) * clamp((gap + 2) / max(r, 0.5) - 1, 0, 1.5)
  const pull = vec2((to / max(length(to), 0.01)) * stretch)
  const wide = 0.95 + 0.2 * hash(i * 4.3)
  return {
    at: vec2((drop.xy + (c * vec2(r * wide, r) * (1 + stretch)) / size) * 2 - 1),
    a: vec4(c * (1 + stretch), drop.xy),
    b: vec4(r, 0.25 + 0.75 * edge(drop.xy), pull),
    hide: r < EDIBLE,
  }
}, s => {
  // 朝 pull 那一側的半徑放大成 1 + |pull|，另一側還是圓的
  const q = s.a.xy
  const toward = max(0, dot(q, s.b.zw)) / max(length(q), 0.01)
  return vec4(lens(vec2(q / (1 + toward)), s.a.zw, s.b.x) * s.b.y)
})

/** 把 q 從水珠自己的方向轉到螢幕的方向：原本朝正上方的，轉成朝 tail。 */
const turned = (q: vec2, tail: vec2): vec2 => vec2(q.x * tail.y + q.y * tail.x, q.y * tail.y - q.x * tail.x)

// 滑落的水珠：尾端朝著它滑過來的方向，整顆繞著圓的那一頭轉
const sliding = shapes({ count: 4, instances: SLIDERS, cover: 0.08, draw: 'strip' }, (v, i) => {
  const drop = slidingAt(i)
  const c = corner(v)
  const tall = TALL + min(STRETCH, drop.speed / STRETCH_SPEED)
  const tail = tailOf(i)
  const at = vec2(drop.at * size + turned(vec2(c * vec2(drop.r, drop.r * tall) + vec2(0, (tall - 1) * drop.r)), tail))
  return { at: vec2((at / size) * 2 - 1), a: vec4(c, drop.at), b: vec4(drop.r, tall, tail) }
}, s => {
  // 尾端窄、另一頭圓
  const q = vec2(s.a.x * (1 + (s.b.y - 1) * 0.75 * max(0, s.a.y + 0.2)), s.a.y)
  // 轉的只有外形：光從哪裡來跟水珠朝哪裡無關，暗邊和亮點照螢幕的上下畫
  return lens(turned(q, s.b.zw), s.a.zw, s.b.x)
})

export default shader({ fps: 30, passes: [skyline, city, lamps, sparks, cars, slidersNow, film, wipe, swallow, glass, beads, resting, sliding] })
