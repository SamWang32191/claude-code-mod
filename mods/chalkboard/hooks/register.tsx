import type { Register, ThemeMessageRule, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// 小時候教室裡的墨綠黑板：只有暗色一套，不管 app 是亮是暗都是黑板。
const { theme, problems } = makeColors({
  label: '黑板',
  only: 'dark',
  dark: {
    // 彩色粉筆：黃、紅、綠、橘、藍
    roles: { accent: '#f0d36a', danger: '#f08c86', success: '#a8d48e', warning: '#f2a65e', pro: '#8ec5ea' },
    gray: {
      anchors: {
        'surface-0': '#2e4739',
        'surface-1': '#324b3d',
        'surface-2': '#354f41',
        'surface-3': '#365042',
        'text-primary': '#f1efe7',
        'text-secondary': '#d3d9cf',
        'text-muted': '#b2c0b3',
      },
    },
  },
})

// 你的訊息：板擦剛擦過、比較亮的一塊，再用粉筆框起來。
const colors: typeof theme = {
  ...theme,
  inputs: {
    dark: { ...theme.inputs.dark, 'bg-user-message': '#36523f', 'text-user-message': '#f4f2ea' },
  },
}

const SCENE = 'chalkboard-classroom'

// 桌面版側邊欄預設的寬度（點）：黑板從這裡開始，側邊欄收起或拉寬時就對不齊。
const SIDEBAR_WIDTH = 320

const DIGITS = '〇一二三四五六七八九'

/** 1 到 31 寫成國字：四、十二、二十三。 */
function inChinese(n: number): string {
  if (n <= 10) {
    return n === 10 ? '十' : DIGITS.charAt(n)
  }

  const tens = Math.floor(n / 10)
  const ones = n % 10

  return `${tens === 1 ? '' : DIGITS.charAt(tens)}十${ones === 0 ? '' : DIGITS.charAt(ones)}`
}

/** 座號寫成全形數字，直寫時才不會躺下來。 */
function fullWidth(n: number): string {
  return String(n).replace(/[0-9]/g, d => String.fromCharCode(d.charCodeAt(0) + 0xfee0))
}

/** 黑板右邊的日期和值日生：座號跟日期一樣的那兩位同學。 */
function roster(now: Date): string {
  const month = now.getMonth() + 1
  const day = now.getDate()
  const weekday = '日一二三四五六'.charAt(now.getDay())
  const partner = day > 20 ? day - 20 : day + 20

  return `
  <svg x="100%" y="0" width="1" height="1" overflow="visible">
    <g filter="url(#chalk)" fill="#eeeee6" font-family="Kaiti TC, BiauKai, STKaiti, KaiTi, serif" font-size="26">
      <text x="-64" y="70" writing-mode="tb" letter-spacing="6">${inChinese(month)}月${inChinese(day)}日</text>
      <text x="-108" y="70" writing-mode="tb" letter-spacing="6">星期${weekday}</text>
      <text x="-64" y="330" writing-mode="tb" letter-spacing="6" fill="#f2d672">值日生</text>
      <text x="-108" y="330" writing-mode="tb" letter-spacing="4">${fullWidth(day)}號</text>
      <text x="-108" y="${330 + 40 * (String(day).length + 1) + 24}" writing-mode="tb" letter-spacing="4">${fullWidth(partner)}號</text>
    </g>
  </svg>`
}

/**
 * 木框的一條邊：12 點寬的木頭，靠黑板那側多 2 點深色當陰影。
 * 橫的一條 `length` 是寬，直的是高；`x` 是這條邊（含陰影）的左緣。
 */
function frameBar(x: number, length: string, along: 'H' | 'V', shadowOnLeft = false): string {
  const size = (thickness: number) =>
    along === 'H' ? `width="${length}" height="${thickness}"` : `width="${thickness}" height="${length}"`
  const wood = shadowOnLeft ? x + 2 : x

  return `
    <rect x="${x}" y="0" ${size(14)} fill="#3f2b19"/>
    <rect x="${wood}" y="0" ${size(12)} fill="url(#frame${along})"/>
    <rect x="${wood}" y="0" ${size(12)} fill="#000000" filter="url(#grain${along})" opacity="0.55"/>`
}

/**
 * 整面黑板：板面、板擦擦過的痕跡、粉筆灰、木框、粉筆槽，和右上角的日期與值日生。
 *
 * `left` 是黑板左緣離視窗左邊幾點。桌面版的側邊欄會蓋在左邊，主題拿不到它開著沒、有多寬，
 * 所以照預設寬度把黑板從側邊欄右邊開始畫，側邊欄底下是深色的牆。
 */
function board(now: Date | undefined, left: number): string {
  const wall = left > 0 ? `<rect x="0" y="0" width="${left}" height="100%" fill="#1f2d25"/>` : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
  <defs>
    <radialGradient id="board" cx="45%" cy="40%" r="80%">
      <stop offset="0" stop-color="#34503f"/>
      <stop offset="0.7" stop-color="#2e4739"/>
      <stop offset="1" stop-color="#273d31"/>
    </radialGradient>
    <filter id="dust" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.93  0 0 0 0 0.95  0 0 0 0 0.92  3.2 0 0 0 -1.95"/>
    </filter>
    <filter id="smear" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.035" numOctaves="4" seed="4" result="streak"/>
      <feColorMatrix in="streak" type="matrix" values="0 0 0 0 0.93  0 0 0 0 0.95  0 0 0 0 0.92  1.3 0 0 0 -0.3" result="streakWhite"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="30" result="soft"/>
      <feComposite in="streakWhite" in2="soft" operator="in"/>
    </filter>
    <filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="holes"/>
      <feComposite in="SourceGraphic" in2="holes" operator="in" result="broken"/>
      <feDisplacementMap in="broken" in2="grain" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="grainH" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.45" numOctaves="2" seed="2"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.20  0 0 0 0 0.12  0 0 0 0 0.06  0 0 0 1.1 -0.35"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <filter id="grainV" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.45 0.012" numOctaves="2" seed="5"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.20  0 0 0 0 0.12  0 0 0 0 0.06  0 0 0 1.1 -0.35"/>
      <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <linearGradient id="frameH" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8a6240"/>
      <stop offset="0.55" stop-color="#76522f"/>
      <stop offset="1" stop-color="#5a3c22"/>
    </linearGradient>
    <linearGradient id="frameV" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8a6240"/>
      <stop offset="0.55" stop-color="#76522f"/>
      <stop offset="1" stop-color="#5a3c22"/>
    </linearGradient>
    <linearGradient id="tray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9a7049"/>
      <stop offset="0.35" stop-color="#7b5532"/>
      <stop offset="1" stop-color="#4f341d"/>
    </linearGradient>
  </defs>

  <!-- the wall beside the board, under the sidebar -->
  ${wall}

  <!-- the board -->
  <rect x="${left}" y="0" width="100%" height="100%" fill="url(#board)"/>

  <!-- wiped with the felt eraser, it keeps long hazy swaths -->
  <svg x="${left}" y="0" width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="none">
    <g filter="url(#smear)" opacity="0.2" fill="none" stroke="#ffffff" stroke-linecap="round">
      <path d="M90 170 C 420 120 760 210 1180 150 S 1500 180 1560 160" stroke-width="110"/>
      <path d="M160 420 C 520 470 880 380 1240 450" stroke-width="95"/>
      <path d="M60 700 C 380 650 640 760 980 690 S 1400 720 1540 680" stroke-width="120"/>
      <path d="M1120 820 C 1300 860 1420 820 1560 860" stroke-width="80"/>
      <path d="M280 900 C 520 930 700 880 900 920" stroke-width="70"/>
    </g>
  </svg>

  <!-- chalk dust settled everywhere -->
  <rect x="${left}" y="0" width="100%" height="100%" filter="url(#dust)" opacity="0.16"/>

  <!-- the wooden frame: top, left, then right -->
  ${frameBar(left, '100%', 'H')}
  ${frameBar(left, '100%', 'V')}
  <svg x="100%" y="0" width="1" height="100%" overflow="visible">
    ${frameBar(-14, '100%', 'V', true)}
  </svg>
${now === undefined ? '' : roster(now)}
  <!-- the chalk tray along the foot, with chalk and the eraser on it -->
  <svg x="0" y="100%" width="100%" height="1" overflow="visible">
    <rect x="${left}" y="-26" width="100%" height="26" fill="url(#tray)"/>
    <rect x="${left}" y="-26" width="100%" height="2" fill="#b38a5f" opacity="0.8"/>
    <rect x="${left}" y="-26" width="100%" height="26" fill="#000000" filter="url(#grainH)" opacity="0.5"/>
    <svg x="100%" y="0" width="1" height="1" overflow="visible">
      <rect x="-250" y="-46" width="92" height="22" rx="3" fill="#3d5f8a"/>
      <rect x="-250" y="-46" width="92" height="6" rx="3" fill="#5c80ad"/>
      <rect x="-250" y="-30" width="92" height="6" fill="#d9d6cc"/>
      <rect x="-142" y="-34" width="44" height="8" rx="4" fill="#f4f3ee"/>
      <rect x="-92" y="-34" width="30" height="8" rx="4" fill="#f2d672"/>
      <rect x="-56" y="-33" width="22" height="7" rx="3.5" fill="#ee8f8a"/>
    </svg>
  </svg>
</svg>`
}

// 粉筆框：四條線在角落交叉、多畫出去一點，像老師隨手框起來的重點。
const CHALK_LINE = '#eceee6d9'
const CHALK_GHOST = '#eceee659'

const NOTE: ThemeMessageRule = {
  backgroundColor: 'bg-user-message',
  color: 'text-user-message',
  padding: 18,
  shadow: 'none',
  fill: {
    vector: {
      viewBox: 48,
      slice: 16,
      paths: [
        { d: 'M6 6H42V42H6Z', color: 'bg-user-message' },
        { d: 'M1 6.5H47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M1 41.5H47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M6 1V47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M42 1V47', strokeWidth: 2, color: CHALK_LINE },
        { d: 'M3 8.5L45 8', strokeWidth: 1, color: CHALK_GHOST },
        { d: 'M3 39.5L45 40', strokeWidth: 1, color: CHALK_GHOST },
      ],
    },
  },
}

const GROUND: ThemeSetArgs = {
  colors,
  // app 的側邊欄、標題列、對話區都是毛玻璃：blur 會把木框和粉筆字糊掉，
  // 蓋上一層色又會讓左邊和上面的木框變暗，所以整片透明，整個視窗就是一面黑板。
  backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0 } },
}

const LOOK: ThemeSetArgs = {
  ...GROUND,
  style: {
    Text: { fontFamily: ['sans'], fontSize: 16, lineHeight: 26 },
    Heading: { fontFamily: ['sans'], fontWeight: 'semibold' },
    UserMessage: [
      { ...NOTE, rotate: -0.6 },
      { ...NOTE, rotate: 0.5 },
      { ...NOTE, rotate: -0.3 },
    ],
    ToolUse: {
      fontFamily: ['mono'],
      color: 'text-secondary',
      backgroundColor: 'surface-1',
      borderColor: 'border',
      radius: 3,
      paddingX: 8,
    },
  },
}

export const register: Register = on => {
  // 黑板在 session 開始時寫上當天日期；還沒拿到時間前先畫沒有日期的版本。
  let today: Date | undefined

  on('session.start', async ($, e, next) => {
    today = new Date(await $.clock.now())

    // 開發時用：如果配色會讓桌面版整套不畫，用 toast 提醒。
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    // 舊版 app 不認得 style 時會整個丟錯，就退回只有顏色和黑板的版本。
    const set = await $.theme.set(LOOK).catch(async (error: unknown) => {
      $.ui.log(`chalkboard: ${String(error)}`)
      return $.theme.set(GROUND)
    })

    // 純終端機沒有 client 會畫主題（isDrawn 為 false 但有 requestId），不算問題。
    // 只有主題沒存起來才把原因放上狀態列，其他情況清掉舊訊息。
    const stands = set.isDrawn || set.requestId !== undefined
    $.ui.status(stands ? undefined : set.reason)

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.scene !== SCENE || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    const left = e.surface === 'desktop' ? SIDEBAR_WIDTH : 0

    return <Svg source={board(today, left)} alt="教室裡的墨綠黑板，木框、粉筆槽，右邊寫著日期和值日生" />
  })
}
