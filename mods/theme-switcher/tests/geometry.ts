// 讀場景 SVG 的標記，算出每顆水珠和擦痕在某個視窗大小裡真正畫在哪裡。
// 只認得場景用到的寫法；遇到不認得的就丟錯，免得量錯了還以為沒問題。

type Attributes = Record<string, string>

/** 標記裡的一個元件：自己的屬性，和包著它的每一層的屬性（由外到內）。 */
export type Part = { tag: string; attributes: Attributes; around: Attributes[] }

export type Size = { width: number; height: number }
export type Point = readonly [number, number]

/** 畫出來的一塊：屬於哪個定位的 <svg>、包著它的每一層（含自己）、它的輪廓和外框。 */
export type Outline = { place: Attributes; layers: Attributes[]; points: Point[]; bounds: Bounds }

type Bounds = { left: number; right: number; top: number; bottom: number }

/** 仿射變換，順序跟 SVG 的 matrix(a b c d e f) 一樣。 */
type Matrix = readonly [number, number, number, number, number, number]

export function partsOf(source: string): Part[] {
  const parts: Part[] = []
  const open: Attributes[] = []

  for (const [, closing, tag, rest, selfClosing] of source.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (closing) {
      open.pop()
      continue
    }

    const attributes = Object.fromEntries([...rest!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1]!, m[2]!]))
    parts.push({ tag: tag!, attributes, around: [...open] })
    if (!selfClosing) open.push(attributes)
  }

  return parts
}

/**
 * 大顆水珠和擦痕的輪廓：放在用百分比定位的 <svg x y> 裡的每一條 <path>，
 * 直接寫的和 <use> 引用的都算。高光（ellipse）和擦痕裡的小水珠（circle）不算。
 */
export function outlinesOf(source: string, size: Size): Outline[] {
  const parts = partsOf(source)

  return parts.flatMap(({ tag, attributes, around }) => {
    const place = around.find(isPlace)
    if (place === undefined || (tag !== 'path' && tag !== 'use')) return []

    const layers = [...around, attributes]
    const outer = layers.map(layer => matrixOf(layer, size)).reduce(multiply)
    const draw = (d: string, matrix: Matrix): Outline => {
      const points = flatten(d).map(p => apply(matrix, p))
      return { place, layers, points, bounds: boundsOf(points) }
    }
    if (tag === 'path') return [draw(attributes.d!, outer)]

    const target = parts.find(part => `#${part.attributes.id}` === attributes.href)
    if (target === undefined) throw new Error(`找不到 ${attributes.href}`)

    return parts
      .filter(part => part.tag === 'path' && (part === target || part.around.includes(target.attributes)))
      .map(part => {
        const inner = [...part.around.slice(target.around.length), part.attributes].map(layer => matrixOf(layer, size))
        return draw(part.attributes.d!, [outer, ...inner].reduce(multiply))
      })
  })
}

const isPlace = ({ x, y }: Attributes) => x?.endsWith('%') === true && y?.endsWith('%') === true

/** 兩塊輪廓有沒有碰到：邊有相交，或一塊整個在另一塊裡面。 */
export function overlaps({ points: a, bounds: p }: Outline, { points: b, bounds: q }: Outline): boolean {
  // 外框都沒碰到就不用逐邊比；絕大多數的配對到這裡就結束。
  if (p.left > q.right || q.left > p.right || p.top > q.bottom || q.top > p.bottom) return false

  return edges(a).some(p => edges(b).some(q => crosses(p, q))) || contains(a, b[0]!) || contains(b, a[0]!)
}

function boundsOf(points: Point[]): Bounds {
  const [xs, ys] = [points.map(p => p[0]), points.map(p => p[1])]
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

/** 這一層把裡面的東西移到哪裡。 */
function matrixOf({ x = '0', y = '0', transform = '', style }: Attributes, { width, height }: Size): Matrix {
  if (style !== undefined) throw new Error(`不認得 style="${style}"`)

  const length = (value: string, full: number) => (value.endsWith('%') ? (parseFloat(value) / 100) * full : Number(value))
  const move: Matrix = [1, 0, 0, 1, length(x, width), length(y, height)]
  const steps = [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].map(([, name, list]): Matrix => {
    const [a = 0, b, c = 0] = list!.trim().split(/[\s,]+/).map(Number)
    if (name === 'translate') return [1, 0, 0, 1, a, b ?? 0]
    if (name === 'scale') return [a, 0, 0, b ?? a, 0, 0]
    if (name === 'rotate') {
      const [cos, sin] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      return [cos, sin, -sin, cos, (b ?? 0) * (1 - cos) + c * sin, c * (1 - cos) - (b ?? 0) * sin]
    }
    throw new Error(`不認得 transform="${transform}"`)
  })

  return [...steps, move].reduce(multiply)
}

function multiply([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix {
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f]
}

function apply([a, b, c, d, e, f]: Matrix, [x, y]: Point): Point {
  return [a * x + c * y + e, b * x + d * y + f]
}

/** 把路徑拉直成一圈點；只收 M、C、H、Z（絕對座標）。 */
function flatten(d: string): Point[] {
  const points: Point[] = []

  for (const [, command, list] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = [...list!.matchAll(/-?[\d.]+/g)].map(m => Number(m[0]))
    const [x0, y0] = points.at(-1) ?? [0, 0]

    if (command === 'M' && n.length === 2) points.push([n[0]!, n[1]!])
    else if (command === 'H' && n.length === 1) points.push([n[0]!, y0])
    else if (command === 'C' && n.length === 6) {
      const at = (t: number, p0: number, p1: number, p2: number, p3: number) =>
        (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3
      for (let i = 1; i <= 8; i += 1) {
        points.push([at(i / 8, x0, n[0]!, n[2]!, n[4]!), at(i / 8, y0, n[1]!, n[3]!, n[5]!)])
      }
    } else if (command !== 'Z') throw new Error(`不認得路徑 ${command}${list}`)
  }

  return points
}

type Edge = readonly [Point, Point]

const edges = (points: Point[]): Edge[] => points.map((p, i) => [p, points[(i + 1) % points.length]!])

const side = ([ax, ay]: Point, [bx, by]: Point, [px, py]: Point) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)

const crosses = ([a, b]: Edge, [c, d]: Edge) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/** 從這個點往右畫一條線，穿過輪廓奇數次就是在裡面。 */
const contains = (points: Point[], [x, y]: Point) =>
  edges(points).filter(([[ax, ay], [bx, by]]) => ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)).length % 2 === 1
