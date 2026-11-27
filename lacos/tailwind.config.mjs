/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        wine: { 600: '#a3122a', 700: '#8b1020', 800: '#6d0b19', 900: '#4a0711' },
        gold: { 300: '#ecd283', 400: '#dcb65f', 500: '#c9a24b', 600: '#a98534' },
        cream: { 50: '#fffcf6', 100: '#fff8ec', 200: '#f8ecd5' }
      },
      fontFamily: { display: ['"Playfair Display"', 'Georgia', 'serif'], sans: ['Inter', 'system-ui', 'sans-serif'] }
    }
  },
  plugins: []
};
