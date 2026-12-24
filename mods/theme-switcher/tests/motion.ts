// 讀場景 SVG 的 <style>，找出哪些元件會動。
import { type Part, partsOf } from './geometry.js'

/** 場景裡每個套了 CSS 動畫的元件，連同它的動畫名稱。 */
export function movingParts(source: string): (Part & { animation: string })[] {
  const css = styleOf(source)
  const animations = new Map([...css.matchAll(/\.([\w-]+)\s*\{[^}]*animation:\s*([\w-]+)/g)].map(m => [m[1]!, m[2]!]))

  return partsOf(source).flatMap(part =>
    (part.attributes.class ?? '').split(' ').flatMap(name => {
      const animation = animations.get(name)
      return animation === undefined ? [] : [{ ...part, animation }]
    }),
  )
}

export function styleOf(source: string): string {
  return [...source.matchAll(/<style>([^]*?)<\/style>/g)].map(m => m[1]).join('\n')
}
