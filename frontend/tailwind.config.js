/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class", // toggle via la classe .dark sur <html>, pas via prefers-color-scheme
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",   // ← inclure .ts et .tsx
  ],
  theme: {
    extend: {
      colors: {
        // Accent de marque — teal-acier "vigilance", volontairement différent
        // du bleu SaaS par défaut. Utilisé pour l'identité (logo, liens actifs, CTA).
        brand: {
          50:  "#eef5f6",
          100: "#d7e8ea",
          400: "#2f7d8c",
          500: "#1c6472",
          600: "#155562",
          700: "#0f434e",
          900: "#0a2e36",
        },
        // Tokens neutres pilotés par variables CSS (voir index.css) :
        // une seule source de vérité pour le clair et le sombre.
        app:      "rgb(var(--color-app) / <alpha-value>)",
        surface:  "rgb(var(--color-surface) / <alpha-value>)",
        surface2: "rgb(var(--color-surface-2) / <alpha-value>)",
        line:     "rgb(var(--color-line) / <alpha-value>)",
        line2:    "rgb(var(--color-line-2) / <alpha-value>)",
        fg:       "rgb(var(--color-fg) / <alpha-value>)",
        fg2:      "rgb(var(--color-fg-2) / <alpha-value>)",
        fg3:      "rgb(var(--color-fg-3) / <alpha-value>)",
      },
    },
  },
  plugins: [],
}
