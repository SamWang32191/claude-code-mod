import type { Theme } from '../theme.js'
import { chalkboard } from './chalkboard/theme.js'
import { paperNotebook } from './paper-notebook/theme.js'
import { rainyWindow } from './rainy-window/theme.js'
import { treeShadow } from './tree-shadow/theme.js'

/** 還沒選過時用的主題。 */
export const DEFAULT_THEME: Theme = rainyWindow

/** 收錄的主題，照面板列出的順序。新主題在這裡登記。 */
export const THEMES: readonly Theme[] = [rainyWindow, paperNotebook, chalkboard, treeShadow]
