/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        neutralwhite: "#ffffff",
        neutralgray: {
          20: "#f5f5f5",
          60: "#9ca3af",
          90: "#111827",
        },
        blueblue: {
          70: "#3b82f6",
        },
      },
    },
  },
  plugins: [],
};
