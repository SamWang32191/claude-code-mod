import type { SceneElement, Theme } from '../../theme.js'

/** 在底下那面素牆上播 leaves.ts。不寫成 JSX 的原因跟雨窗的 play.ts 一樣：repo 的檢查會在引擎外面載入主題清單。 */
export const playLeaves: NonNullable<NonNullable<Theme['scene']>['play']> = (Shader, still) =>
  h(Shader, { module: './leaves.ts' }, still) as SceneElement
