module.exports = {
  content: [
    './App.{js,jsx,ts,tsx}',
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#0A66C2',
        secondary: '#004182',
        warning: '#F59E0B',
        danger: '#DC2626',
        success: '#16A34A',
      },
    },
  },
  plugins: [],
};
