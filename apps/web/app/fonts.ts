import localFont from "next/font/local";

// Auni's faces, from this app's own packages, so the build and the page fetch nothing: Geist for
// every word and figure (tokens.css `--font-sans`), and Geist Mono for addresses, keys and hashes
// only (`--font-mono`). Both are the SIL Open Font License's (THIRD_PARTY_NOTICES.md), on their
// weight axis alone, the Latin cut: Auni's words are English, and an address is hex.

const geist = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-italic.woff2",
      style: "italic",
    },
  ],
  weight: "100 900",
  display: "swap",
  variable: "--font-geist",
});

const geistMono = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
      style: "normal",
    },
  ],
  weight: "100 900",
  display: "swap",
  variable: "--font-geist-mono",
});

/** The classes that put both faces' variables on the document. */
export const FONT_VARIABLES = `${geist.variable} ${geistMono.variable}`;
