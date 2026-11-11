import type { Config } from 'tailwindcss';

// Palette taken from the BLNK mark (bone on black) and the washed-dye cap range.
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#121212',
        coal: '#1a1a1a',
        graphite: '#242424',
        slate: '#34363a',
        bone: '#ece9e2',
        ash: '#9a988f',
        brass: '#b89b5e',
        signal: '#d8553a',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { tightest: '-0.04em' },
    },
  },
  plugins: [],
} satisfies Config;
