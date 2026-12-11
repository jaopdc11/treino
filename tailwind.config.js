const v = (name) => `rgb(var(${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: v('--canvas'),
        surface: { 1: v('--surface-1'), 2: v('--surface-2'), 3: v('--surface-3') },
        fg: { DEFAULT: v('--fg'), muted: v('--fg-muted'), faint: v('--fg-faint') },
        line: v('--line'),
        good: v('--good'),
        warn: v('--warn'),
        bad: v('--bad'),
        accent: { DEFAULT: v('--accent'), hi: v('--accent-hi'), soft: v('--accent-soft'), ink: v('--accent-ink') },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Saira Variable"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { '4xl': '1.75rem' },
      transitionTimingFunction: { out: 'cubic-bezier(.2,.8,.2,1)', spring: 'cubic-bezier(.34,1.56,.64,1)' },
    },
  },
  plugins: [],
}
