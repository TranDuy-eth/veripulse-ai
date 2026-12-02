import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#06090F",
        surface: "#0D131F",
        card: "#131B2B",
        borderSubtle: "#1E293B",
        cyanPulse: "#38BDF8",
        emeraldPulse: "#10B981",
        violetPulse: "#A855F7",
      },
    },
  },
  plugins: [],
};
export default config;
