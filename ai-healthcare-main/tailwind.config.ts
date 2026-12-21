import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1a302b",
        muted: "#6d7f79",
        canvas: "#f6f8f6",
        forest: "#1c7057",
        mint: "#e5f3ed",
        line: "#e6ece8",
      },
      boxShadow: {
        card: "0 2px 12px rgba(27, 55, 45, 0.045)",
      },
    },
  },
  plugins: [],
};

export default config;
