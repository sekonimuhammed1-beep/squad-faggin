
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

        // Application theme surfaces
        surface: {
          DEFAULT: '#FFFFFF',
          dark: '#151E2E',
          secondary: '#F8FAFC',
          'secondary-dark': '#1B2738',
        },

        // Application theme text
        apptext: {
          DEFAULT: '#172033',
          secondary: '#64748B',
          dark: '#F1F5F9',
          'secondary-dark': '#A0AEC0',
        },

        // Application borders
        appborder: {
          DEFAULT: '#E2E8F0',
          dark: '#2D3A4F',
        },
      },

      fontFamily: {
        heading: ['Poppins', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },

      transitionProperty: {
        theme: 'background-color, border-color, color, fill, stroke',
      },
    },
  },

  plugins: [],
};
