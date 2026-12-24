// 在 CPU 上跑一個 claude-code/shader 的檔案：形狀放在哪、每一點是什麼顏色，都由那個檔案自己算出來。
// 引擎只讀不跑，`claude plugin validate` 也不看畫面，所以「有沒有東西、看不看得清楚」要靠這裡。
//
// 只認得 `count: 4, draw: 'strip', blend: 'add'` 的 shapes、沒有本體的 buffer 和一個 picture；遇到別的就丟錯。
// JS 沒辦法讓向量直接加減乘除，所以 shader 要寫成純量運算；不小心寫了 `向量 * 數字` 也會丟錯，不會默默算錯。
import { mock } from 'bun:test'

export type Point = readonly [x: number, y: number]
export type Size = { width: number; height: number }
export type Strip = { from: Point; to: Point; half: number; channel: number }

/** 播放的當下：第幾秒、視窗多大（點）、輸入框的左右邊界（0 到 1；還沒量到時 app 給的是 0、0）。 */
export type Moment = Size & { time: number; composer?: readonly [left: number, right: number] }

/** 向量。讀得到一個一個的分量；拿去做運算就丟錯。 */
class Vec {
  constructor(readonly lanes: number[]) {}
  get x() { return this.lanes[0]! }
  get y() { return this.lanes[1]! }
  get z() { return this.lanes[2]! }
  get w() { return this.lanes[3]! }
  get r() { return this.lanes[0]! }
  get g() { return this.lanes[1]! }
  get b() { return this.lanes[2]! }
  get a() { return this.lanes[3]! }
  valueOf(): never {
    throw new Error('向量不能直接加減乘除，改成一個分量一個分量算')
  }
}

const vec = (lanes: number[]) => new Vec(lanes)

const isVec = (value: unknown): value is Vec => value instanceof Vec
const lanesOf = (value: unknown): number[] => (isVec(value) ? value.lanes : [Number(value)])

/** 每個分量各算各的；混著給數字時，那個數字給每個分量用。 */
const laneWise =
  (f: (...n: number[]) => number) =>
  (...args: (number | Vec)[]) => {
    // 絕大多數的呼叫只有數字，不用繞一圈。
    if (!args.some(isVec)) return f(...(args as number[]))
    const all = args.map(lanesOf)
    const width = Math.max(...all.map(lanes => lanes.length))
    return vec(Array.from({ length: width }, (_, i) => f(...all.map(lanes => (lanes.length === 1 ? lanes[0]! : lanes[i]!)))))
  }

const build =
  (width: number) =>
  (...parts: unknown[]) => {
    const lanes = parts.flatMap(lanesOf)
    if (lanes.length !== 1 && lanes.length !== width) throw new Error(`vec${width} 收到 ${lanes.length} 個分量`)
    return vec(lanes.length === 1 ? Array(width).fill(lanes[0]) : lanes)
  }

const clamp = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

type Target = { kind: 'buffer'; scale: number; width: number; height: number; data: Float32Array; sample: (uv: Vec) => Vec }
type Vertex = { at: Vec; a?: Vec; b?: Vec }
type Shapes = {
  kind: 'shapes'
  options: { count: number; instances: number; cover: number; draw?: string; into?: Target; blend?: string; clear?: boolean }
  place: (vertex: number, instance: number) => Vertex
  paint: (spot: { a: Vec; b: Vec }) => Vec
}
type Picture = { kind: 'picture'; color: (p: { uv: Vec; point: Vec; cell: Vec }) => Vec }
type Program = { passes: (Target | Shapes | Picture)[] }

const now = { time: 0, width: 1, height: 1, size: vec([1, 1]), composer: vec([0, 0, 0, 0]) }

/** `time` 這種每一格都變的數字：shader 拿它做運算時才讀現在的值。 */
const live = (read: () => number) => ({ valueOf: read })

mock.module('claude-code/shader', () => ({
  abs: laneWise(Math.abs),
  cos: laneWise(Math.cos),
  exp: laneWise(Math.exp),
  floor: laneWise(Math.floor),
  sin: laneWise(Math.sin),
  max: laneWise(Math.max),
  min: laneWise(Math.min),
  pow: laneWise((base, power) => Math.max(base, 0) ** power),
  clamp: laneWise(clamp),
  mix: laneWise((a, b, t) => a * (1 - t) + b * t),
  smoothstep: laneWise((from, to, x) => {
    const t = clamp((x - from) / (to - from), 0, 1)
    return t * t * (3 - 2 * t)
  }),
  length: (v: unknown) => Math.hypot(...lanesOf(v)),
  vec2: build(2),
  vec3: build(3),
  vec4: build(4),
  // 整數運算在 JS 裡用 double 算，乘積超過 2^53 就不準了：shader 那邊是準的，兩邊會不一樣。
  int: (x: number) => {
    if (Math.abs(x) > Number.MAX_SAFE_INTEGER) throw new Error(`整數乘到 ${x}，JS 算不準`)
    return x | 0
  },
  signed: (x: number) => x,
  time: live(() => now.time),
  size: now.size,
  composer: now.composer,
  table: (rows: readonly (readonly number[])[]) => ({
    length: rows.length,
    at: (i: number) => vec(rows[clamp(Math.floor(i), 0, rows.length - 1)]! as number[]),
  }),
  buffer: (options: { scale?: number }, body?: unknown): Target => {
    if (body !== undefined) throw new Error('不認得有本體的 buffer')
    const target: Target = { kind: 'buffer', scale: options.scale ?? 1, width: 0, height: 0, data: new Float32Array(0), sample: uv => bilinear(target, uv) }
    return target
  },
  shapes: (options: Shapes['options'], place: Shapes['place'], paint: Shapes['paint']): Shapes => {
    if (options.count !== 4 || options.draw !== 'strip' || options.blend !== 'add' || options.into === undefined) {
      throw new Error(`不認得的 shapes：${JSON.stringify({ ...options, into: options.into !== undefined })}`)
    }
    return { kind: 'shapes', options, place, paint }
  },
  picture: (color: Picture['color']): Picture => ({ kind: 'picture', color }),
  shader: (program: Program) => program,
}))

function bilinear({ data, width, height }: Target, uv: Vec): Vec {
  const [x, y] = [clamp(uv.lanes[0]! * width - 0.5, 0, width - 1), clamp(uv.lanes[1]! * height - 0.5, 0, height - 1)]
  const [x0, y0] = [Math.floor(x), Math.floor(y)]
  const [x1, y1] = [Math.min(x0 + 1, width - 1), Math.min(y0 + 1, height - 1)]
  const [right, up] = [x - x0, y - y0]
  // 四個鄰居各自在 data 的哪裡，和各佔多少。
  const near = [
    [y0 * width + x0, (1 - right) * (1 - up)],
    [y0 * width + x1, right * (1 - up)],
    [y1 * width + x0, (1 - right) * up],
    [y1 * width + x1, right * up],
  ] as const
  const lanes = [0, 0, 0, 0]
  for (const [cell, share] of near) {
    for (let lane = 0; lane < 4; lane += 1) lanes[lane]! += data[cell * 4 + lane]! * share
  }

  return vec(lanes)
}

/** 載入一個 shader 檔；回傳的東西都照 `moment` 那一刻算。座標跟 shader 一樣，y 往上。 */
export async function loadShader(file: string) {
  const { default: program } = (await import(file)) as { default: Program }
  const drawn = program.passes.filter((pass): pass is Shapes => pass.kind === 'shapes')
  const picture = program.passes.find((pass): pass is Picture => pass.kind === 'picture')
  if (picture === undefined) throw new Error(`${file} 沒有 picture`)

  const go = ({ time, width, height, composer: [left, right] = [0, 0] }: Moment) => {
    Object.assign(now, { time, width, height })
    now.size.lanes.splice(0, 2, width, height)
    now.composer.lanes.splice(0, 4, ...(right > left ? [left, 0.03, right, 0.12] : [0, 0, 0, 0]))
  }
  const cornersOf = ({ place }: Shapes, instance: number) => [0, 1, 2, 3].map(vertex => place(vertex, instance))
  /** 頂點在視窗的哪裡，以點計。 */
  const pointOf = ({ at }: Vertex): Point => [((at.lanes[0]! + 1) / 2) * now.width, ((at.lanes[1]! + 1) / 2) * now.height]

  return {
    /** 每一批形狀宣告的 cover，和這一刻在視窗裡實際蓋住的面積；單位都是「幾個 1512x945 點的視窗」。 */
    covers(moment: Moment) {
      go(moment)
      return drawn.map(pass => {
        // app 的播放器用形狀的外框和面積裡比較小的那個來算，外框先多留 1.5 個畫素。
        const pad = 1.5 / pass.options.into!.scale
        let area = 0
        for (let i = 0; i < pass.options.instances; i += 1) {
          const [a, b, c, d] = cornersOf(pass, i).map(pointOf) as [Point, Point, Point, Point]
          for (const triangle of [[a, b, c], [c, b, d]] as [Point, Point, Point][]) {
            const [p, q, r] = triangle
            const span = (lane: 0 | 1, full: number) => {
              const all = triangle.map(point => point[lane])
              return Math.max(Math.min(Math.max(...all) + pad, full) - Math.max(Math.min(...all) - pad, 0), 0)
            }
            const [wide, tall] = [span(0, now.width), span(1, now.height)]
            const inside = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2
            area += Math.min(wide * tall, inside + (4 * (wide + tall)) / pass.options.into!.scale)
          }
        }
        return { declared: pass.options.cover, actual: area / (1512 * 945) }
      })
    },

    /** 每一批裡的每個形狀：長條的中線從一頭到另一頭、有多寬（一半），畫進 buffer 的哪個顏色通道。 */
    strips(moment: Moment): Strip[][] {
      go(moment)
      const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2]
      return drawn.map(pass =>
        Array.from({ length: pass.options.instances }, (_, i) => {
          const corners = cornersOf(pass, i)
          const [a, b, c, d] = corners.map(pointOf) as [Point, Point, Point, Point]
          // 長條正中央的顏色。
          const [carriedA, carriedB] = (['a', 'b'] as const).map(name =>
            vec([0, 1, 2, 3].map(lane => corners.reduce((sum, corner) => sum + (corner[name]?.lanes[lane] ?? 0) / 4, 0))),
          ) as [Vec, Vec]
          const { lanes } = pass.paint({ a: carriedA, b: carriedB })
          return { from: middle(a, b), to: middle(c, d), half: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, channel: lanes.indexOf(Math.max(...lanes)) }
        }),
      )
    },

    /**
     * 把這一刻的畫面算好，回傳讀顏色的函式（0 到 1 的 r, g, b）。
     * buffer 只算一半的解析度：快四倍，量出來的對比差不到 0.05。
     */
    paint(moment: Moment) {
      go(moment)
      for (const pass of program.passes) {
        if (pass.kind !== 'buffer') continue
        pass.width = Math.ceil(now.width * pass.scale * 0.5)
        pass.height = Math.ceil(now.height * pass.scale * 0.5)
        pass.data = new Float32Array(pass.width * pass.height * 4)
      }
      for (const pass of drawn) fill(pass, cornersOf)

      return ([x, y]: Point): number[] =>
        picture
          .color({ uv: vec([x / now.width, y / now.height]), point: vec([x, y]), cell: vec([Math.floor(x), Math.floor(y)]) })
          .lanes.slice(0, 3)
    },
  }
}

/** 把一批形狀疊加進它的 buffer。 */
function fill(pass: Shapes, cornersOf: (pass: Shapes, instance: number) => Vertex[]) {
  const { width, height, data } = pass.options.into!
  const none = [0, 0, 0, 0]

  for (let i = 0; i < pass.options.instances; i += 1) {
    const corners = cornersOf(pass, i).map(({ at, a, b }) => ({
      x: ((at.lanes[0]! + 1) / 2) * width,
      y: ((at.lanes[1]! + 1) / 2) * height,
      carried: [...(a?.lanes ?? none), ...(b?.lanes ?? none)],
    }))
    for (const [p, q, r] of [[0, 1, 2], [1, 3, 2]].map(triangle => triangle.map(v => corners[v]!)) as (typeof corners)[]) {
      const area = (q!.x - p!.x) * (r!.y - p!.y) - (q!.y - p!.y) * (r!.x - p!.x)
      if (Math.abs(area) < 1e-9) continue
      const xs = [p!.x, q!.x, r!.x]
      const ys = [p!.y, q!.y, r!.y]

      for (let row = Math.max(0, Math.floor(Math.min(...ys))); row <= Math.min(height - 1, Math.max(...ys)); row += 1) {
        for (let col = Math.max(0, Math.floor(Math.min(...xs))); col <= Math.min(width - 1, Math.max(...xs)); col += 1) {
          const [x, y] = [col + 0.5, row + 0.5]
          const v = ((x - p!.x) * (r!.y - p!.y) - (y - p!.y) * (r!.x - p!.x)) / area
          const w = ((q!.x - p!.x) * (y - p!.y) - (q!.y - p!.y) * (x - p!.x)) / area
          // 兩個三角形共用的那條邊只算一次，不然會多出一條深色的線。
          if (v < 0 || w < 0 || v + w >= 1) continue
          const carried = p!.carried.map((n, k) => n * (1 - v - w) + q!.carried[k]! * v + r!.carried[k]! * w)
          const color = pass.paint({ a: vec(carried.slice(0, 4)), b: vec(carried.slice(4)) }).lanes
          for (let lane = 0; lane < 4; lane += 1) data[(row * width + col) * 4 + lane]! += color[lane]!
        }
      }
    }
  }
}
