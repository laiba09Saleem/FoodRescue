/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#143C36',
          dark: '#0F2D28',
        },
        fresh: {
          DEFAULT: '#2E8B68',
          light: '#3AA47D',
          dark: '#257056',
        },
        mint: {
          DEFAULT: '#DCEFE6',
          light: '#EBF7F0',
        },
        offwhite: '#F7F8F4',
        darktext: '#24312D',
        amber: '#E9A23B',
        coral: '#D96B61',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
