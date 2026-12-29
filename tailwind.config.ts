import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        word: {
          blue: '#2B579A',
          blueDark: '#1E3F72',
          blueHover: '#3B6AB2',
          ribbon: '#F3F3F3',
          ribbonBorder: '#D2D2D2',
          canvas: '#E6E6E6',
          rulerBg: '#F0F0F0',
          rulerMargin: '#C8C8C8',
          statusBg: '#F3F3F3',
        },
      },
      fontFamily: {
        ui: ['Vazirmatn', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
