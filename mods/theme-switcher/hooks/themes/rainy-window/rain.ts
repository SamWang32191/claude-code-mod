// 雨窗在桌面 app 播的那一層：水珠折射後面的城市，滑過起霧的玻璃會留下擦痕。
//
// 這個檔不是一般的 TypeScript：引擎只讀不跑，把它編成 GPU 程式，所以只能 import 'claude-code/shader'。
// app 不播它的時候顯示 scene.gen.ts 那張 SVG（從 scenes/rainy-window.ts 組的）；兩邊的城市燈光（LAMPS）要一樣，repo 的 tests/shaders.test.ts 會比。
//
// 由遠到近：窗外的城市（city）→ 霧被擦掉多少（film）→ 玻璃（glass）→ 停著的水珠 → 滑落的水珠。
import {
  type Buffer, abs, buffer, dt, exp, first, floor, fract, length, max, min, mix, mod, picture, shader, shapes, sin, size,
  smoothstep, sqrt, step, table, time, vec2, vec3, vec4,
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

// ── 窗外的城市 ─────────────────────────────

const streak = (point: vec2, wide: number, tall: number, speed: number, seed: number): number => {
  const x = point.x + point.y * 0.07
  const col = floor(x / wide)
  const y = point.y / tall + time * speed * (0.8 + 0.4 * hash(col + seed)) + hash(col * 3.7 + seed) * 9
  const id = hash(col * 7.3 + floor(y) * 1.7 + seed)
  const off = abs(fract(x / wide) - 0.2 - 0.6 * id) * wide
  const along = fract(y)
  return smoothstep(1.8, 0.2, off) * smoothstep(0, 0.05, along) * smoothstep(0.4, 0.05, along) * step(0.5, id)
}

const city: Buffer = buffer({ scale: 0.5, filter: 'mipmap' }, p => {
  const uv = p.uv
  let c = vec3(mix(vec3(0.125, 0.175, 0.235), vec3(0.075, 0.118, 0.175), smoothstep(0, 0.45, uv.y)))
  c = vec3(mix(c, vec3(0.05, 0.08, 0.125), smoothstep(0.45, 1, uv.y)))
  // 樓群的剪影，越靠右越高
  const col = floor(uv.x * 15 + 0.3)
  const top = 0.1 + 0.1 * hash(col + 2) + 0.5 * smoothstep(0.7, 1, (col + 0.5) / 15)
  c = vec3(c * (1 - 0.3 * smoothstep(top + 0.02, top - 0.02, uv.y)))
  // 街燈照亮的霧氣
  const right = smoothstep(1, 0, length(vec2((uv - vec2(0.95, 0.12)) / vec2(0.42, 0.55))))
  const low = smoothstep(1, 0, length(vec2((uv - vec2(0.6, -0.04)) / vec2(0.8, 0.26))))
  const haze = right * 0.2 + low * 0.15
  c = vec3(c + vec3(0.9, 0.5, 0.27) * haze)
  const rain = streak(p.point, 26, 300, 1.9, 3) + 0.6 * streak(p.point, 15, 210, 1.5, 17)
  c = vec3(c + vec3(0.6, 0.72, 0.85) * rain * (0.05 + 0.7 * haze))
  return vec4(c + (hash(p.point.x * 0.71 + p.point.y * 1.37) - 0.5) / 128, 1)
})

const HUES = table([
  [0.95, 0.6, 0.26], [1, 0.82, 0.58], [0.92, 0.28, 0.24], [0.3, 0.7, 0.68], [0.45, 0.62, 0.88], [0.62, 0.46, 0.85],
])

// x, y, 半徑, 顏色編號 + 亮度
const LAMPS = table([
  [1508, 742, 40, 0.75], [1418, 806, 30, 1.6], [1562, 596, 34, 0.6], [1452, 664, 24, 2.6], [1576, 846, 32, 3.5],
  [1366, 716, 20, 5.5], [1530, 468, 24, 1.45], [1466, 540, 18, 4.45], [1588, 352, 26, 0.4], [1500, 380, 14, 3.35],
  [1556, 250, 13, 2.3], [1588, 148, 16, 1.2], [1330, 862, 32, 0.65], [1462, 910, 36, 1.55], [1230, 872, 20, 5.35],
  [1120, 884, 22, 1.5], [1052, 930, 28, 0.5], [1004, 870, 15, 4.4], [936, 906, 19, 3.4], [868, 936, 22, 1.4],
  [800, 894, 17, 0.4], [596, 938, 20, 0.36], [528, 904, 13, 5.3], [450, 942, 16, 1.3], [372, 920, 13, 4.25],
  [290, 954, 17, 0.28], [196, 934, 12, 1.2], [96, 956, 14, 0.22],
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

// 更遠的小光點：沿著樓群散開，少數會慢慢暗掉再亮起
const sparks = shapes({ count: 4, instances: 120, cover: 0.1, draw: 'strip', into: city, blend: 'add' }, (v, i) => {
  const c = corner(v)
  const x = 1600 * sqrt(hash(i + 0.5))
  const u = x / 1600
  const reach = 70 + 520 * u * u * u * u * u
  const s = max(size.x / 1600, size.y / 1000)
  const r = 3 + 4 * hash(i * 3.1)
  const pick = hash(i * 5.3)
  const hue = HUES.at(pick < 0.42 ? 0 : pick < 0.78 ? 1 : pick < 0.9 ? 2 : 4)
  const slow = 0.5 + 0.5 * sin(time * (0.1 + 0.3 * hash(i * 9.1)) + i)
  const lit = mix(1, smoothstep(0.1, 0.5, slow), step(0.6, hash(i * 7.7)))
  return { at: vec2(onCanvas(x, 985 - hash(i * 1.9) * reach) + (c * r * s * 2) / size), a: vec4(c, 0, 0), b: vec4(hue, 0.6 * lit) }
}, s => vec4(s.b.rgb * smoothstep(1, 0.4, length(s.a.xy)) * s.b.a, 0))

// 車燈：白的往左、紅的往右，兩盞一組
const cars = shapes({ count: 4, instances: 28, cover: 0.1, draw: 'strip', into: city, blend: 'add' }, (v, i) => {
  const c = corner(v)
  const car = floor(i / 2)
  const red = car % 2
  const r = mix(13, 11, red) + 5 * hash(car + 40)
  const speed = (12 + 12 * hash(car + 11)) * (red > 0.5 ? 1 : -1)
  const x = mod(hash(car * 2.7) * 1900 + time * speed, 1900) - 150 + (i % 2) * r * 1.7
  const y = mix(948, 918, red) + 10 * hash(car + 70)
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

// ── 會滑的水珠 ─────────────────────────────
// 一顆兩格：第 0 列是 x, y（0..1）, 半徑, 速度（點／秒）；第 1 列是 倒數, 第幾次, 目標速度, 開始滑的半徑


const slidersNow: Buffer = buffer({ size: [9, 2], float: 32, filter: 'nearest' }, p => {
  const i = p.cell.x
  const a = slidersNow.at(vec2(i, 0))
  const b = slidersNow.at(vec2(i, 1))
  const t = min(dt, 0.1)
  let x = a.x
  let y = a.y
  let r = a.z
  let v = a.w
  let wait = b.x
  let n = b.y
  let goal = b.z
  let ripe = b.w

  if (first || r < 0.5 || y * size.y < -30) {
    n = n + 1
    const h = hash(i * 17.3 + n * 3.1)
    // 0–5 在右側，6、7 在下緣，8 在左緣
    x = i < 5.5 ? 0.76 + (0.23 * (i + 0.15 + 0.7 * h)) / 6 : i < 7.5 ? 0.14 + 0.28 * (i - 6) + 0.24 * h : 0.015 + 0.04 * h
    y = i < 5.5 ? 0.5 + 0.47 * hash(h * 91 + i) : i < 7.5 ? 0.16 + 0.1 * h : 0.35 + 0.4 * h
    r = 2 + 4.5 * hash(i + n * 7.7) * (n < 1.5 ? 1.4 : 1)
    v = 0
    wait = 2 * h
    goal = 0
    ripe = 8 + 3 * hash(h * 37)
  } else if (r < ripe && goal < 0.5) {
    // 慢慢長大，重到撐不住才開始滑
    r = r + t * 0.3 * (0.6 + 0.8 * hash(i * 5.1 + n))
  } else {
    wait = wait - t
    if (wait < 0) {
      const h = hash(n * 13.7 + i * 5.9 + floor(y * 997))
      const quick = step(0.86, hash(i * 3.3 + n * 11.9))
      // 黏住、慢滑；少數幾次一路衝到底
      goal = quick > 0.5 ? 240 : h < 0.35 ? 2 : 14 + 46 * h
      wait = 0.7 + 2.6 * hash(h * 53)
    }
    v = v + (goal * (r / 10) - v) * (1 - exp(-t * 2.2))
    const ahead = film.sample(vec2(x, y - (r * 1.5) / size.y), 0)
    // 還沒被擦過的地方有小水珠可以吃；一路也會留下一些水
    r = min(16, r + v * t * (0.014 * (1 - smoothstep(0, 0.6, ahead.x)) - 0.009))
    const turn = wander((y * size.y) / 34, i * 31.7 + n)
    x = x + ((turn * turn * turn * 0.75 + 0.05 * wander(y * size.y / 9, i * 7.1)) * v * t) / size.x
    y = y - (v * t) / size.y
  }
  return p.cell.y < 0.5 ? vec4(x, y, r, v) : vec4(wait, n, goal, ripe)
})

// ── 玻璃上的霧被擦掉多少 ───────────────────
// x 是擦掉的程度（約 25 秒回霧），y 是擦痕中線還留著的水

const film: Buffer = buffer({ scale: 0.75, float: 16 }, p => {
  const f = film.sample(p.uv, 0)
  const t = min(dt, 0.1)
  return first ? vec4(0) : vec4(max(0, f.x - t / 25), max(0, f.y - t / 14), 0, 1)
})

const wipe = shapes({ count: 4, instances: 9, cover: 0.1, draw: 'strip', into: film }, (v, i) => {
  const a = slidersNow.at(vec2(i, 0))
  const c = corner(v)
  const went = a.w * min(dt, 0.1)
  const r = a.z * (0.7 + 0.18 * wander((a.y * size.y) / 13, i * 3.3))
  const at = vec2(a.x * size.x + c.x * r, a.y * size.y + (c.y > 0 ? r + went : -r * 0.6))
  return { at: vec2((at / size) * 2 - 1), a: vec4(c.x, (at.y - a.y * size.y) / r, went / r, 0), hide: a.w < 1 }
}, s => {
  const y = s.a.y > 0 ? max(0, s.a.y - s.a.z) : s.a.y
  const d = length(vec2(s.a.x, y))
  const m = smoothstep(1, 0.55, d)
  return vec4(m, m * smoothstep(0.5, 0.3, abs(s.a.x)), 0, m)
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
  // 擦痕裡留下的水珠
  const id = vec2(floor(p.point.x / 9), floor(p.point.y / 13))
  const n = id.x * 3.1 + id.y * 41.7
  const at = vec2((id.x + 0.5 + 0.3 * (hash(n) - 0.5)) * 9, (id.y + 0.3 + 0.4 * hash(n + 2)) * 13)
  const left = film.sample(vec2(at / size), 0).y
  const r = 3.2 * smoothstep(0.1, 0.7, left) * (0.45 + 0.55 * hash(n + 5)) * step(0.45, hash(n + 9))
  if (r > 0.4) {
    const bead = lens(vec2((p.point - at) / r), vec2(at / size), r)
    c = vec3(c * (1 - bead.a) + bead.rgb)
  }
  // 中間壓暗，留給文字
  const grain = (hash(p.point.x * 0.37 + p.point.y * 1.91) - 0.5) / 160
  return vec4(mix(vec3(0.071, 0.102, 0.149), c, 0.12 + 0.88 * e) + grain, 1)
})

// 停著的水珠：被滑過的吃掉，回霧時慢慢長回來
const resting = shapes({ count: 4, instances: 336, cover: 0.12, draw: 'strip' }, (v, i) => {
  const c = corner(v)
  const gx = i % 24
  const gy = floor(i / 24)
  const at = vec2((gx + 0.2 + 0.6 * hash(i + 0.3)) / 24, (gy + 0.2 + 0.6 * hash(i * 1.7)) / 14)
  const e = edge(at)
  const h = hash(i * 2.9)
  const eaten = smoothstep(0.03, 0.35, film.sample(at, 0).x)
  const r = mix(1.6, 2 + 8 * h * h * h * h, e) * (1 - eaten)
  const wide = 0.95 + 0.2 * hash(i * 4.3)
  return {
    at: vec2((at + (c * vec2(r * wide, r)) / size) * 2 - 1),
    a: vec4(c, at),
    b: vec4(r, 0.25 + 0.75 * e, 0, 0),
    hide: r < 0.5 || hash(i * 6.1) > 0.07 + 0.93 * e,
  }
}, s => vec4(lens(s.a.xy, s.a.zw, s.b.x) * s.b.y))

const sliding = shapes({ count: 4, instances: 9, cover: 0.08, draw: 'strip' }, (v, i) => {
  const a = slidersNow.at(vec2(i, 0))
  const c = corner(v)
  const tall = 1.12 + min(0.75, a.w / 110)
  const at = vec2(vec2(a.x, a.y) * size + c * vec2(a.z, a.z * tall) + vec2(0, (tall - 1) * a.z))
  return { at: vec2((at / size) * 2 - 1), a: vec4(c, a.x, a.y), b: vec4(a.z, tall, 0, 0) }
}, s => {
  // 上面窄、下面圓
  const q = vec2(s.a.x * (1 + (s.b.y - 1) * 0.75 * max(0, s.a.y + 0.2)), s.a.y)
  return lens(q, s.a.zw, s.b.x)
})

export default shader({ fps: 30, passes: [city, lamps, sparks, cars, slidersNow, film, wipe, glass, resting, sliding] })
