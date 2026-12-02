// Builds the studio (studio/studio.ts, the live engine on one page) into one standalone HTML file.
//
//   node packages/character/scripts/studio.ts <out.html>
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { build } from "esbuild";

const out = process.argv[2];
if (!out) throw new Error("Usage: studio.ts <out.html>");
const here = new URL("../studio/", import.meta.url);
const bundle = await build({
  entryPoints: [new URL("studio.ts", here).pathname],
  bundle: true,
  format: "iife",
  target: "es2022",
  write: false,
  legalComments: "none",
});
const script = bundle.outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script");
const page = readFileSync(new URL("studio.html", here), "utf8").replace("/*STUDIO*/", () => script);
writeFileSync(resolve(out), page);
console.log(`${resolve(out)} (${Math.round(page.length / 1024)} KB)`);
