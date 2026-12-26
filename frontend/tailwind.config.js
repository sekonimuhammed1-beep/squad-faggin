
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',

  content: ['./index.html', './src/**/*.{js,jsx}'],

  theme: {
    extend: {
      colors: {
        navy: '#0A1330',
        brand: '#3AA0FF',
        cyan: '#2DD4F0',
        violet: '#8E86FF',
        silver: '#E6EAF2',
        page: '#F6F8FC',
        muted: '#4A5A7A',
        success: '#16A34A',
        warning: '#F59E0B',
        danger: '#DC2626',
      },

      fontFamily: {
        heading: ['Poppins', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },

  plugins: [],
};
