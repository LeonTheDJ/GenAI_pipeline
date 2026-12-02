/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Archivo Variable"', 'Archivo', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          petrol: '#01605B',
          petrolDark: '#014945',
          mint: '#ccfff0',
          violet: '#edddf6',
          mintDark: '#CBFCE9',
          gray: '#f2f2f2',
          mintSoft: '#E8FDF5',
          cta: '#1D1D1B',
          ctaHover: '#32322F',
          canvas: '#F4F6F6',
          ink: '#191919',
          muted: '#525858',
          subtle: '#848C8B',
          border: '#DCE2E1',
        },
      },
      borderRadius: {
        btn: '8px',
        card: '12px',
      },
    },
  },
  plugins: [],
};
