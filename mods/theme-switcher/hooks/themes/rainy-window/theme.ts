import type { Theme } from '../../theme.js'
import { colors } from './colors.gen.js'
import { playRain } from './play.js'
import { rainyWindow as scene } from './scene.js'

const SCENE = 'rainy-window-night'

/**
 * 桌面上 shader 準備好之前先看到的那一張：一片跟玻璃中間同色的深色。
 * 放完整的雨窗的話，切進對話時會先看到它、再被 shader 的畫面換掉，像是慢半拍才起霧。
 */
const DARK = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect width="100%" height="100%" fill="#121a26"/></svg>'

export const rainyWindow: Theme = {
  name: 'rainy-window',
  label: '雨窗',
  ground: {
    colors,
    // 整個視窗是同一面玻璃：app 的側邊欄、標題列、對話區都不再加毛玻璃，
    // 燈光的模糊由場景自己畫，才不會在面板交界看到接縫。
    backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } },
  },
  style: {
    Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
    // 紙片：整片冷色裡唯一的暖色，擺正，邊緣帶一點檯燈的光。
    UserMessage: {
      backgroundColor: 'bg-user-message',
      color: 'text-user-message',
      radius: 5,
      paddingX: 18,
      paddingY: 14,
      shadow: { y: 2, blur: 14, color: '#f0a04b33' },
    },
    AssistantMessage: {
      backgroundColor: 'bg-assistant-message',
      color: 'text-assistant-message',
      radius: 12,
      borderWidth: 0,
      paddingX: 18,
      paddingY: 14,
    },
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderWidth: 0,
      radius: 8,
      paddingX: 10,
    },
  },
  scene: {
    name: SCENE,
    // 桌面的雨窗是 shader 畫的，底下只墊一片深色；手機不播 shader，畫完整的雨窗。
    draw: ({ surface }) =>
      surface === 'desktop'
        ? { source: DARK, alt: '雨夜的玻璃窗' }
        : {
            source: scene(),
            alt: '雨夜的玻璃窗，幾顆水珠慢慢往下滑，後面是模糊的城市燈光',
            // 放進能播動畫的框，不然只當一張圖畫；場景本身不理觸控。
            isInteractive: true,
          },
    play: playRain,
  },
}
