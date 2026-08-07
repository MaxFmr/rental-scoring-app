import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef7f4",
          100: "#d6ece4",
          500: "#0f9d76",
          600: "#0c8163",
          700: "#0a6650",
        },
      },
    },
  },
  plugins: [],
};

export default config;
