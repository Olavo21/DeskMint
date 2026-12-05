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

        // DeskMint brand — teal/mint (escala antiga, mantém-se para os ecrãs
        // ainda não passados; mint-700 = accent).
        mint: {
          50:  '#f0fdf9',
          100: '#ccfbef',
          200: '#99f6df',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: c.accent,
          800: '#115e59',
          900: '#134e4a',
        },
        // ANTIGA: escala "dark-*" invertida (dark-50 é o texto escuro, dark-900 o
        // fundo claro). Mantém-se para as 600 classes existentes, mas aponta para
        // as cores novas. Não usar em código novo; desaparece ecrã a ecrã.
        dark: {
          50:  c.ink,          // texto principal
          100: '#1e293b',      // texto muito escuro
          200: c.inkSoft,      // texto forte secundário
          300: '#475569',      // texto médio
          400: c.muted,        // texto secundário
          500: c.subtle,       // texto apagado / placeholder
          600: c.line,         // bordas e divisórias
          700: c.surfaceMuted, // campos / superfície interior
          800: c.surface,      // cartões
          900: c.canvas,       // fundo dos ecrãs
          950: c.pressed,      // premido
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui'],
      },
    },
  },
  plugins: [],
}
