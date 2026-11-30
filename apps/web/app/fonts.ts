import localFont from "next/font/local";

// Auni's face, from this app's own package, so the build and the page fetch nothing. As T3 Code
// sets it (tokens.css `--font-sans`), an Apple device draws its own SF Pro and every other one
// this Inter; mono is the system's own (`--font-mono`), for addresses, hashes and commands only.

/** Inter on its weight axis alone, T3's cut: big figures keep the text cut's shapes. */
const inter = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-italic.woff2",
      style: "italic",
    },
  ],
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

/** The class that puts Inter's variable on the document. */
export const FONT_VARIABLES = inter.variable;
