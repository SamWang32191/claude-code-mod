import type { ElementConstructor, RenderElement, ShaderProps, SvgProps, ThemeSetArgs, ThemeStyle } from 'claude-code'

/** 一套主題的完整內容。切換的部分只認這份定義，不認得任何一個主題。 */
export type Theme = {
  /** 英文名稱，`/look` 收這個，選擇也是記這個；小寫，改名等於換了一個主題。 */
  name: string
  /** 中文名稱，面板和回覆顯示這個，`/look` 也收。 */
  label: string
  /** 顏色和背景：舊版 app 不認得 style，就只套這些。 */
  ground: ThemeSetArgs
  /** 訊息和工具區塊的樣式；完整外觀是 ground 加上這個。 */
  style: ThemeStyle
  /** 背景場景，ground 的 backdrop 用了 scene 才需要。 */
  scene?: {
    /** 跟 backdrop.scene 同一個名字，不能和別的主題重複。 */
    name: string
    draw: (at: SceneMoment) => SvgProps
    /**
     * 在畫好的場景上面再播一層 shader，回傳要交給 app 的元件。
     *
     * shader 的檔名要寫死在 `<Shader module="...">` 上，所以由主題自己的檔案來包，切換的部分不經手。
     * app 不播 shader 時（手機、「減少動態」、shader 太慢）只顯示 `still`；桌面上 shader 準備好之前也會先看到它。
     */
    play?: (Shader: ElementConstructor<ShaderProps>, still: SceneElement) => SceneElement
  }
}

/** 交給 app 畫的元件。 */
export type SceneElement = RenderElement

/** 畫場景時知道的事。 */
export type SceneMoment = {
  surface: 'desktop' | 'mobile'
  /** 這個主題上次套用的時間，給會隨日期變的場景用；還沒套用過就沒有，場景照樣要畫得出來。 */
  appliedAt: Date | undefined
}
