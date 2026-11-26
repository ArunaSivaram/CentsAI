/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      fontVariantNumeric: {
        tabular: 'tabular-nums',
      },
      colors: {
        brand: {
          50: '#eff8f3',
          100: '#d5efe0',
          200: '#aedfc4',
          300: '#7cc9a2',
          400: '#4bb181',
          500: '#2a9869',
          600: '#1f7b55',
          700: '#1a6246',
          800: '#174e3a',
          900: '#133f30',
        },
        ink: {
          50: '#f7f7f8',
          100: '#eeeef1',
          200: '#d7d7dd',
          300: '#b2b3bd',
          400: '#8b8d9a',
          500: '#6c6e7c',
          600: '#555664',
          700: '#3f4150',
          800: '#2a2c39',
          900: '#161722',
        },
        accent: {
          500: '#2a9869',
          600: '#1f7b55',
        },
      },
    },
  },
  plugins: [],
};
