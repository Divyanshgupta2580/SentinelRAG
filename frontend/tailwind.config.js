/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ember: {
          bg: "var(--background)",
          sidebar: "var(--sidebar)",
          surface: "var(--surface)",
          elevated: "var(--surface-elevated)",
          hover: "var(--surface-hover)",
          border: "var(--border)",
          primary: "var(--primary)",
          primaryHover: "var(--primary-hover)",
          accent: "var(--primary-accent)",
          muted: "var(--primary-muted)",
          text: "var(--text-primary)",
          textSec: "var(--text-secondary)",
          textMuted: "var(--text-muted)",
          success: "var(--success)",
          warning: "var(--warning)",
          danger: "var(--danger)",
          info: "var(--info)",
        },
      },
    },
  },
  plugins: [],
};
