import type { Config } from "tailwindcss";

/**
 * SOR-AB design tokens.
 * Tailwind v4 reads the same values through `@theme inline` in
 * client/src/index.css; this config keeps the palette explicit for tooling
 * (IDE, shadcn CLI, design hand-off).
 */
export default {
  content: ["./index.html", "./client/**/*.{ts,tsx}", "./client/src/**/*.css"],
  darkMode: ["class"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        surface2: "var(--surface-2)",
        brand: "var(--blue)",
        brandsoft: "var(--blue-soft)",
        accent: "var(--accent)",
        accentsoft: "var(--accent-soft)",
        ok: "var(--green)",
        warn: "var(--amber)",
        bad: "var(--red)",
        ink: "var(--ink)",
        ink2: "var(--ink-2)",
        ink3: "var(--ink-3)",
        line: "var(--line)",
        sidebar: "var(--sidebar)",
      },
      borderRadius: { card: "12px" },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
