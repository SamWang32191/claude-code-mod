// 原型，用完就丟。樹影的配色：葉綠是強調色，「成功」改成藍綠才分得開。
export default {
  label: '樹影',
  only: 'light',
  light: {
    roles: { accent: '#5f7f2c', danger: '#b3392f', success: '#1f7a6c', warning: '#a8620f', pro: '#6d4f94' },
    gray: {
      anchors: {
        'surface-0': '#f3eee3', 'surface-1': '#f8f4eb', 'surface-2': '#fcf9f2',
        'text-primary': '#2b2a24', 'text-secondary': '#47443b', 'text-muted': '#57534a',
      },
    },
  },
  messages: { light: { 'bg-user-message': '#fffdf8', 'text-user-message': '#2b2a24' } },
} as const
