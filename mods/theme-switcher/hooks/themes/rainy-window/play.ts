import type { SceneElement, Theme } from '../../theme.js'

/**
 * 在底下那張 SVG 上面播 rain.ts。
 *
 * 不寫成 JSX：repo 的檢查會在引擎外面載入主題清單，那裡沒有 JSX 的執行環境。
 * `h` 的型別把字串和空值也算進去，這裡包的一定是元件。
 */
export const playRain: NonNullable<NonNullable<Theme['scene']>['play']> = (Shader, still) =>
  h(Shader, { module: './rain.ts' }, still) as SceneElement
