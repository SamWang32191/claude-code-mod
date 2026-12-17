/** 選擇記的是英文名稱：主題是 hooks/theme.ts 的 Theme.name，「不套主題」是 none。 */
export type ChoiceName = string

declare module 'claude-code' {
  interface PluginState {
    'theme-switcher': {
      /** 這個 session 的選擇：開始時沿用的，或之後自己換的。重新載入 mod 後仍在。 */
      choice: ChoiceName
      /** 每個主題（id 是它的英文名稱）在這個 session 上次套用的時間，毫秒；場景照它寫日期。 */
      appliedAt: StateFamily<number>
    }
  }
}
