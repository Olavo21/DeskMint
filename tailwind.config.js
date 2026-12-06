/** @type {import('tailwindcss').Config} */
// As cores vêm de theme/tokens.js (o único sítio onde se definem).
const { colors: c } = require('./theme/tokens')

module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Nomes com função — usar estes em código novo:
        // bg-canvas, bg-surface, border-line, text-ink, text-muted, bg-accent…
        brand: c.brand,
        accent: { DEFAULT: c.accent, soft: c.accentSoft },
        canvas: c.canvas,
        surface: { DEFAULT: c.surface, muted: c.surfaceMuted },
        pressed: c.pressed,
        line: c.line,
        ink: { DEFAULT: c.ink, soft: c.inkSoft },
        muted: c.muted,
        subtle: c.subtle,
        'on-brand': c.onBrand,
        track: c.track,
        expense: c.expense,
        wants: { DEFAULT: c.wants, soft: c.wantsSoft },
        danger: { DEFAULT: c.danger, text: c.dangerText, soft: c.dangerSoft },
        warning: { DEFAULT: c.warning, soft: c.warningSoft, line: c.warningLine, text: c.warningText },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui'],
      },
    },
  },
  plugins: [],
}
