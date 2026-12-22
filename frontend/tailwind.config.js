/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        santra: {
          50: "#fff7ed",
          100: "#ffedd5",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
        },
        orchard: {
          50: "#ecfdf5",
          100: "#d1fae5",
          600: "#059669",
          800: "#065f46",
          950: "#022c22",
        },
      },
    },
  },
  plugins: [],
};
