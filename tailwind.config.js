/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#f6f7f9',
          100: '#eceef2',
          200: '#d4d9e2',
          300: '#aeb6c6',
          400: '#818da5',
          500: '#62708a',
          600: '#4d5972',
          700: '#3f495d',
          800: '#373f4f',
          900: '#121826',
          950: '#0a0f1a'
        },
        brass: {
          50: '#fbf7ef',
          100: '#f5ecd8',
          200: '#e9d6ae',
          300: '#dbb97e',
          400: '#ce9d55',
          500: '#c0863f',
          600: '#a86b33',
          700: '#8a522c',
          800: '#714429',
          900: '#5e3925'
        },
        steel: {
          50: '#f3f7f9',
          100: '#e3edf2',
          200: '#c9dde5',
          300: '#a0c3d2',
          400: '#6fa2b8',
          500: '#4f869f',
          600: '#3e6d86',
          700: '#35596d',
          800: '#314b5b',
          900: '#2d414e'
        },
        sage: {
          50: '#f2f7f4',
          100: '#e0ede5',
          200: '#c2dbcc',
          300: '#97c0aa',
          400: '#699f84',
          500: '#4a8267',
          600: '#376751',
          700: '#2d5343',
          800: '#264337',
          900: '#20382f'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.12)',
        lift: '0 18px 40px -18px rgba(15, 23, 42, 0.35)'
      },
      borderRadius: {
        xl2: '1.1rem'
      },
      backgroundImage: {
        'grid-fade':
          'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)'
      }
    }
  },
  plugins: []
};
