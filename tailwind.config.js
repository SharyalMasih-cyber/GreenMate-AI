/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#173F32",
        primary: "#245B40",
        leaf: "#78A56E",
        cream: "#F7F8F3",
        botanical: "#243D31",
        lime: "#DCE9B8",
      },
      fontFamily: {
        heading: ["Manrope", "sans-serif"],
        body: ["DM Sans", "sans-serif"],
      },
      boxShadow: {
        soft: "0 16px 45px rgba(23, 63, 50, .08)",
      },
    },
  },
  plugins: [],
};