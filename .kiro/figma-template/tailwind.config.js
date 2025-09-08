/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        "blueblue-70": "var(--blueblue-70)",
        "color-background-brand-default":
          "var(--color-background-brand-default)",
        "color-background-brand-hover": "var(--color-background-brand-hover)",
        "color-background-default-default":
          "var(--color-background-default-default)",
        "color-background-neutral-tertiary":
          "var(--color-background-neutral-tertiary)",
        "color-background-neutral-tertiary-hover":
          "var(--color-background-neutral-tertiary-hover)",
        "color-background-utilities-scrim":
          "var(--color-background-utilities-scrim)",
        "color-border-brand-default": "var(--color-border-brand-default)",
        "color-border-default-default": "var(--color-border-default-default)",
        "color-border-neutral-secondary":
          "var(--color-border-neutral-secondary)",
        "color-primitives-brand-300": "var(--color-primitives-brand-300)",
        "color-primitives-gray-600": "var(--color-primitives-gray-600)",
        "color-primitives-slate-1000": "var(--color-primitives-slate-1000)",
        "color-primitives-slate-500": "var(--color-primitives-slate-500)",
        "color-primitives-white-500": "var(--color-primitives-white-500)",
        "color-text-brand-on-brand": "var(--color-text-brand-on-brand)",
        "color-text-default-default": "var(--color-text-default-default)",
        "color-text-default-secondary": "var(--color-text-default-secondary)",
        "color-text-neutral-default": "var(--color-text-neutral-default)",
        "color-text-utilities-text-on-overlay":
          "var(--color-text-utilities-text-on-overlay)",
        "neutralgray-20": "var(--neutralgray-20)",
        "neutralgray-60": "var(--neutralgray-60)",
        "neutralgray-90": "var(--neutralgray-90)",
        neutralwhite: "var(--neutralwhite)",
      },
      fontFamily: {
        "body-base": "var(--body-base-font-family)",
        heading: "var(--heading-font-family)",
        "single-line-body-base": "var(--single-line-body-base-font-family)",
        subtitle: "var(--subtitle-font-family)",
        "title-hero": "var(--title-hero-font-family)",
      },
    },
  },
  plugins: [],
};
