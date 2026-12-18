import type { Theme } from '../../theme.js'
import { colors } from './colors.gen.js'
import { playRain } from './play.js'
import { RAINY_WINDOW } from './scene.js'

const SCENE = 'rainy-window-night'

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
    draw: () => ({
      source: RAINY_WINDOW,
      alt: '雨夜的玻璃窗，幾顆水珠慢慢往下滑，後面是模糊的城市燈光',
      // desktop 才會把場景放進能播動畫的框，不然只當一張圖畫；場景本身不理滑鼠。
      isInteractive: true,
    }),
    play: playRain,
  },
}
