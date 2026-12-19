/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./public/**/*.html", "./public/js/**/*.js"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0F1117",
        surface: "#171A23",
        "surface-2": "#1E2230",
        "surface-3": "#242938",
        border: "#262B3A",
        "border-light": "#32394D",
        ink: "#F8FAFC",
        muted: "#94A3B8",
        dim: "#64748B",
        indigoAccent: "#6366F1",
        pinkAccent: "#EC4899",
        cyanAccent: "#22D3EE",
        online: "#22C55E",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px -4px rgba(99, 102, 241, 0.45), 0 0 18px -6px rgba(236, 72, 153, 0.35)",
        "glow-pink": "0 0 18px -3px rgba(236, 72, 153, 0.55)",
        "glow-cyan": "0 0 18px -3px rgba(34, 211, 238, 0.5)",
        studio: "0 24px 60px -15px rgba(0, 0, 0, 0.65)",
      },
      keyframes: {
        "pulse-dot": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(1.25)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "react-pop": {
          "0%": { opacity: "0", transform: "translateY(10px) scale(0.6)" },
          "20%": { opacity: "1", transform: "translateY(-10px) scale(1.2)" },
          "100%": { opacity: "0", transform: "translateY(-110px) scale(0.95)" },
        },
        "ripple-out": {
          "0%": { transform: "translate(-50%, -50%) scale(0.35)", opacity: "0.9" },
          "100%": { transform: "translate(-50%, -50%) scale(2.6)", opacity: "0" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "pulse-dot": "pulse-dot 2s ease-in-out infinite",
        "float-slow": "float-slow 5s ease-in-out infinite",
        "react-pop": "react-pop 1.8s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "ripple-out": "ripple-out 0.65s ease-out forwards",
        "fade-in-up": "fade-in-up 0.32s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};
