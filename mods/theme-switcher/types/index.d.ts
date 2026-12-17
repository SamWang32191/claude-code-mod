/** 選擇記的是主題的英文名稱，也就是 hooks/theme.ts 的 Theme.name。 */
export type ThemeName = string

declare module 'claude-code' {
  interface PluginState {
    'theme-switcher': {
      /** 這個 session 選的主題；沒選過就沒有值。重新載入 mod 後仍在。 */
      choice: ThemeName
      /** 每個主題（id 是它的 ThemeName）在這個 session 上次套用的時間，毫秒；場景照它寫日期。 */
      appliedAt: StateFamily<number>
    }
  }
}
