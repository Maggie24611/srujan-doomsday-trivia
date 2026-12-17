const ORANGE_AVENUE_STACK = [
  '"Orange Avenue DEMO"',
  '"Orange Avenue"',
  '"Cormorant Garamond"',
  'Georgia',
  'serif',
];

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#040806',
        charcoal: '#0b1410',
        doom: {
          DEFAULT: '#10b981',
          bright: '#22c55e',
          glow: '#34d399',
          dark: '#065f46',
          deep: '#03291d',
        },
        silver: {
          DEFAULT: '#cbd5e1',
          muted: '#8b9bb0',
        },
        gold: {
          DEFAULT: '#f5c542',
          warm: '#d4af37',
        },
      },
      fontFamily: {
        display: ORANGE_AVENUE_STACK,
        heading: ['Rajdhani', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'doom-glow': '0 0 25px rgba(16, 185, 129, 0.45), 0 0 60px rgba(6, 95, 70, 0.28)',
        'gold-glow': '0 0 25px rgba(245, 197, 66, 0.35)',
        glass: '0 8px 32px rgba(0, 0, 0, 0.65)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
};
