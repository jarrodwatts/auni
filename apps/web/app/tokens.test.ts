import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { cn, SCALE } from "@/lib/utils";

// Every colour a person sees comes from a token (tokens.css), so a look, light or dark or one an
// app brings, changes them all at once. A colour written into a component is one the look can't
// reach: light words on a card that stayed white. This fails the next one that is written in.

const WEB = fileURLToPath(new URL("..", import.meta.url));
const APPS = join(WEB, "../core/src/apps");

/**
 * The colours that may be written in, by file, each for a reason no token answers. One that is
 * no longer in its file fails the test too, so this list never outlives what it allows.
 */
const WRITTEN_IN: Readonly<Record<string, { readonly why: string; readonly colours: string[] }>> = {
  // The sidebar's list fades 12px at each end, as T3's does.
  "components/places/sidebar.css": {
    why: "black inside a CSS mask says where it shows; nobody sees it as a colour",
    colours: ["#000"],
  },
  "components/ai-elements/conversation.css": {
    why: "black inside a CSS mask says where it shows; nobody sees it as a colour",
    colours: ["#000"],
  },
  "components/motion/spotlight-shimmer.css": {
    why: "black inside a CSS mask says where it shows; nobody sees it as a colour",
    colours: ["#000", "rgb(0 0 0 / 0.5)", "rgb(0 0 0 / 0.2)"],
  },
  "components/motion/status-mark.module.css": {
    why: "black inside a CSS mask cuts the arc to a ring; nobody sees it as a colour",
    colours: ["#000"],
  },
  "lib/qr.ts": {
    why: "a canvas takes colours, not classes, and a camera reads a QR code as ink on white",
    colours: ["#18181b", "#ffffff"],
  },
  "app/layout.tsx": {
    why: "the browser's own bar reads no stylesheet: the light page's colour, written out",
    colours: ["#fcfcfc"],
  },
};

/** Whole drawings: every colour in them is the picture's own, the same in every look. */
const DRAWINGS: readonly string[] = [
  "components/brand/mascot-art.tsx",
  "components/brand/vault-art.tsx",
];

/** Where colours live, and the looks apps bring, which may only give those tokens other values. */
const TOKENS: readonly string[] = ["app/tokens.css", "app/app-themes.generated.css"];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const PAINTS =
  "bg|text|border|ring|ring-offset|fill|stroke|from|to|via|outline|shadow|inset-shadow|drop-shadow|divide|decoration|placeholder|caret|accent";

/** Each way a colour gets written in instead of read from a token. */
const WRITTEN: readonly RegExp[] = [
  // A hex value: #fff, #ffffff, with or without its alpha.
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z-])/giu,
  // A colour function given numbers. One given a token or a hue from data (`hsl(var(--hue) …)`,
  // `hsl(${h} …)`) is computed, not written in.
  /(?<![a-z-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.][^)]*\)/giu,
  // A class from Tailwind's fixed palette: bg-white, text-black, border-slate-200.
  new RegExp(`(?<![\\w-])(?:${PAINTS})-(?:white|black|(?:${PALETTE})-\\d{2,3})(?![\\w-])`, "gu"),
  // The two colours CSS names that every look gets wrong.
  /(?<![\w-])(?:white|black)(?![\w-])/gu,
  // A class for the dark look alone: a token holds both looks, so nothing needs a second class.
  /(?<![\w-])dark:[\w[-]+/gu,
];

/** `source` without its comments, which may talk about colours freely. */
const code = (source: string) =>
  source.replace(/\/\*[^]*?\*\//gu, "").replace(/(^|\s)\/\/.*$/gmu, "$1");

/** Every colour written into `source`. */
function writtenIn(source: string): string[] {
  const bare = code(source);
  return WRITTEN.flatMap((pattern) => bare.match(pattern) ?? []);
}

function filesUnder(dir: string, keep: (name: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "node_modules" || entry.name.startsWith(".")
        ? []
        : filesUnder(path, keep);
    return keep(entry.name) ? [path] : [];
  });
}

/** What a person sees is drawn by: the web's own code and styles, and the cards apps draw. */
const SEEN: readonly string[] = [
  ...["app", "components", "lib"].flatMap((dir) =>
    filesUnder(join(WEB, dir), (name) => /\.(?:tsx?|css)$/u.test(name) && !name.includes(".test.")),
  ),
  ...filesUnder(APPS, (name) => name.endsWith(".tsx")),
].filter((path) => ![...DRAWINGS, ...TOKENS].includes(relative(WEB, path)));

describe("colours", () => {
  it("come from a token, never written into a component", () => {
    const stray = SEEN.flatMap((path) => {
      const name = relative(WEB, path);
      const allowed = new Set(WRITTEN_IN[name]?.colours);
      return writtenIn(readFileSync(path, "utf8"))
        .filter((colour) => !allowed.has(colour.toLowerCase()))
        .map((colour) => `${name}: ${colour}`);
    });
    expect(stray, "use a token from app/tokens.css, or add the one the set lacks").toEqual([]);
  });

  it("are allowed in a file only while they are still there", () => {
    for (const [name, { colours }] of Object.entries(WRITTEN_IN)) {
      const found = new Set(
        writtenIn(readFileSync(join(WEB, name), "utf8")).map((colour) => colour.toLowerCase()),
      );
      expect(
        colours.filter((colour) => !found.has(colour)),
        name,
      ).toEqual([]);
    }
  });

  it("set words and icons in red with --negative, never the destructive fill", () => {
    // `--destructive` is a fill dark enough for white words on it, so as words on the dark card it
    // read 3.96:1 (2026-12-01 review). `--negative` is red words, AA on every surface.
    const fillAsWords = SEEN.filter((path) =>
      /(?<![\w-])(?:text-destructive\b|color:\s*var\(--(?:color-)?destructive\))/u.test(
        code(readFileSync(path, "utf8")),
      ),
    ).map((path) => relative(WEB, path));
    expect(fillAsWords, "use text-negative").toEqual([]);
  });

  it("are found however they are written", () => {
    expect(
      writtenIn(
        'className="bg-white text-[#5c6472] ring-slate-200 shadow-[0_1px_2px_rgb(16_22_35/0.05)]" // #fff here is talk',
      ),
    ).toEqual(["#5c6472", "rgb(16_22_35/0.05)", "bg-white", "ring-slate-200"]);
    // Tailwind writes a space as an underscore, so a colour there ends at one.
    expect(writtenIn('"bg-[linear-gradient(180deg,#fdfdfe_0%,#f1f4f8_100%)]"')).toEqual([
      "#fdfdfe",
      "#f1f4f8",
    ]);
    expect(writtenIn('style={{ color: "white", background: "hsl(210 40% 96%)" }}')).toEqual([
      "hsl(210 40% 96%)",
      "white",
    ]);
    expect(writtenIn('className="bg-card dark:bg-popover"')).toEqual(["dark:bg-popover"]);
    // A hue from data and a token are computed, and `whitespace-nowrap` is no colour.
    expect(
      writtenIn(
        "bg-card text-ink whitespace-nowrap hsl(${hue} 78% 95%) hsl(var(--orb-h)_95%_97%) href='#main-content'",
      ),
    ).toEqual([]);
  });
});

// Type and shape come from the same file: a font size is one of the scale's steps (`text-caption`,
// `text-card-money`) and a corner one of five radii or a pill (`rounded-item`, `rounded-compact`,
// `rounded-control`, `rounded-card`, `rounded-sheet`, `rounded-full`), or the corner of what it
// sits in (`rounded-[inherit]`). A size or a radius written in is the next screen that looks a
// little different from the rest, so this fails one.

/** Each way a size or a corner gets written in instead of read from a token. */
const OFF_SCALE: readonly RegExp[] = [
  // An arbitrary size or radius: text-[13.5px], rounded-[14px], rounded-t-[22px].
  /(?<![\w-])text-\[(?:length:)?[\d.]+(?:px|rem|em)\]/gu,
  /(?<![\w-])rounded(?:-[a-z]{1,2})?-\[(?!inherit\])[^\]]+\]/gu,
  // Tailwind's own steps, which say a size, not what it's for, and T3's smaller ones.
  /(?<![\w-])text-(?:[2-5]xs|xs|sm|base|lg|[2-9]?xl)(?![\w-])/gu,
  /(?<![\w-])rounded(?:-[a-z]{1,2})?-(?:xs|sm|md|lg|[2-4]?xl)(?![\w-])/gu,
  // In a stylesheet: a size or a corner that isn't a token (a pill, 999px or 50%, is a shape).
  /font-size:(?!\s*(?:var\(--text-|inherit|calc\(var\())[^;]+/gu,
  /border-radius:(?!\s*(?:var\(--radius-|999px|9999px|50%|0[;\s]|inherit))[^;]+/gu,
];

function offScale(source: string): string[] {
  const bare = code(source);
  return OFF_SCALE.flatMap((pattern) => bare.match(pattern) ?? []);
}

describe("type and shape", () => {
  it("come from the scale, never written into a component", () => {
    const stray = SEEN.flatMap((path) =>
      offScale(readFileSync(path, "utf8")).map((found) => `${relative(WEB, path)}: ${found}`),
    );
    expect(stray, "use a text-* step or a radius from app/tokens.css").toEqual([]);
  });

  it("are found however they are written", () => {
    expect(
      offScale(
        'className="text-[12.5px] sm:text-[40px] rounded-[14px] rounded-t-[22px] text-sm text-2xs text-3xs rounded-md rounded-tl-xl"',
      ),
    ).toEqual([
      "text-[12.5px]",
      "text-[40px]",
      "rounded-[14px]",
      "rounded-t-[22px]",
      "text-sm",
      "text-2xs",
      "text-3xs",
      "rounded-md",
      "rounded-tl-xl",
    ]);
    expect(offScale("a { font-size: 13px; border-radius: 18px; }")).toEqual([
      "font-size: 13px",
      "border-radius: 18px",
    ]);
    expect(
      offScale(
        'className="text-caption text-card-money rounded-control rounded-full rounded-[inherit] text-ink text-[color:var(--x)]" a { font-size: var(--text-ui); border-radius: 999px; }',
      ),
    ).toEqual([]);
  });
});

describe("the scale cn knows", () => {
  const tokens = readFileSync(join(WEB, "app/tokens.css"), "utf8");
  const declared = (prefix: string) => [
    ...new Set(
      [...tokens.matchAll(new RegExp(`^\\s*--${prefix}-([a-z-]+):`, "gmu"))]
        .map(([, name]) => name!)
        .filter((name) => !name.includes("--") && !/^(?:xs|sm|md|lg|base|[2-9]?xl)$/u.test(name)),
    ),
  ];

  it("is every step tokens.css declares", () => {
    expect(SCALE.text).toEqual(declared("text").filter((name) => !name.includes("-line")));
    expect([...SCALE.radius]).toEqual(declared("radius"));
    expect([...SCALE.shadow]).toEqual(declared("shadow"));
  });

  // Lane 6: Tailwind reads `text-code` as the colour when a colour shares the type step's name,
  // so the words took a code block's fill and no size.
  it("names no colour as it names a type step", () => {
    const steps = declared("text").filter((name) => !name.includes("-line"));
    expect(declared("color").filter((name) => steps.includes(name))).toEqual([]);
  });

  it("keeps a size beside a colour", () => {
    expect(cn("text-hero-money text-foreground", "mt-1")).toBe(
      "text-hero-money text-foreground mt-1",
    );
    expect(cn("rounded-card", "rounded-sheet")).toBe("rounded-sheet");
  });
});

// Each pair of colours a screen sets one on the other, read in both looks. Words are AA (4.5:1);
// a field's edge, the only thing that shows where to type, is 3:1 against its own fill and what
// it sits on (WCAG 1.4.11). Light `--faint` read 4.24 on a muted fill and a field's edge 1.36 on
// the page (2026-11-25 council), so a change of token now fails here first.

const TOKENS_CSS = readFileSync(join(WEB, "app/tokens.css"), "utf8");

/** A colour as its red, green and blue (0 to 255) and how much of it covers what's under it. */
type Rgba = { readonly rgb: readonly number[]; readonly alpha: number };

/** One colour as tokens.css writes it: `#rrggbb`, `rgb(r g b / a%)` or `transparent`. */
const COLOUR = String.raw`#[0-9a-f]{6}|rgb\(\d+ \d+ \d+(?: \/ [\d.]+%)?\)|transparent`;

function parse(colour: string): Rgba {
  if (colour === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
  if (colour.startsWith("#"))
    return { rgb: [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)), alpha: 1 };
  const [r, g, b, a] = colour.match(/[\d.]+/gu)!.map(Number);
  return { rgb: [r!, g!, b!], alpha: a === undefined ? 1 : a / 100 };
}

/** `top` laid over the solid `under`, as a screen shows it. */
const over = (top: Rgba, under: Rgba): Rgba => ({
  rgb: top.rgb.map((c, at) => c * top.alpha + under.rgb[at]! * (1 - top.alpha)),
  alpha: 1,
});

/**
 * Each token in both looks, as `light-dark(light, dark)` declares it. A see-through one (a dark
 * fill at 3% white) is read as it shows on that look's page.
 */
const LOOKS: Readonly<Record<string, { readonly light: Rgba; readonly dark: Rgba }>> = (() => {
  const declared = [
    ...TOKENS_CSS.matchAll(
      new RegExp(String.raw`--([a-z-]+):\s*light-dark\((${COLOUR}),\s*(${COLOUR})\)`, "gu"),
    ),
  ].map(([, name, light, dark]) => [name!, { light: parse(light!), dark: parse(dark!) }] as const);
  const page = Object.fromEntries(declared)["background"]!;
  return Object.fromEntries(
    declared.map(([name, looks]) => [
      name,
      { light: over(looks.light, page.light), dark: over(looks.dark, page.dark) },
    ]),
  );
})();

const luminance = ({ rgb }: Rgba) => {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.039_28 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const contrast = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** What words and edges are set on. */
const SURFACES = [
  "background",
  "sidebar",
  "card",
  "popover",
  "muted",
  "secondary",
  "surface",
  "floor",
  "accent",
];

/** [what's set, what it's set on, the least it may read at]. */
const PAIRS: readonly (readonly [string, readonly string[], number])[] = [
  // The ink ramp, on every surface, the amber one too (a waiting card's notes).
  ...["foreground", "ink", "ink-soft", "muted-foreground", "faint", "secondary-label"].map(
    (ink) => [ink, [...SURFACES, "waiting-surface"], 4.5] as const,
  ),
  // Money's colours, a link, and Auni at work, on every surface; a Badge's gain and loss.
  ...["positive", "negative", "link", "working"].map((ink) => [ink, SURFACES, 4.5] as const),
  // Amber words, everywhere but the owner's own message, where nothing waits on them.
  ["waiting", [...SURFACES.filter((on) => on !== "surface"), "waiting-surface"], 4.5],
  ["negative", ["destructive-surface"], 4.5],
  ["popover-foreground", ["popover"], 4.5],
  ["accent-foreground", ["accent"], 4.5],
  ["secondary-foreground", ["secondary"], 4.5],
  ["sidebar-foreground", ["sidebar", "sidebar-sheet"], 4.5],
  ["sidebar-muted-foreground", ["sidebar", "sidebar-sheet"], 4.5],
  // Words on a filled button (primary or destructive), and a glyph on its plate.
  ["paper", ["primary", "destructive"], 4.5],
  ["glyph-ink", ["glyph-plate"], 4.5],
  // A text field's edge, on its own fill and on what it sits on.
  ["field-edge", ["field", "background", "sidebar", "card", "popover", "muted"], 3],
  // The focus ring, on whatever the focused control sits on.
  ["ring", [...SURFACES, "waiting-surface"], 3],
];

describe("contrast", () => {
  it("reads every token pair a screen uses at AA, in both looks", () => {
    const short = PAIRS.flatMap(([ink, on, least]) =>
      on.flatMap((surface) =>
        (["light", "dark"] as const).flatMap((look) => {
          const ratio = contrast(LOOKS[ink]![look], LOOKS[surface]![look]);
          return ratio < least ? [`${look} ${ink} on ${surface}: ${ratio.toFixed(2)}`] : [];
        }),
      ),
    );
    expect(short, "darken (light) or lighten (dark) the token in app/tokens.css").toEqual([]);
  });

  it("gives an off switch an edge that shows where it is", () => {
    // Its grey track read 1.48:1 on a card in the light, 1.34:1 in the dark (2026-12-01 review),
    // so the track alone can't show a switch that's off; its edge is a field's, 3:1 (above).
    const source = readFileSync(join(WEB, "components/ui/switch.tsx"), "utf8");
    expect(source).toMatch(/data-\[state=unchecked\]:inset-ring-field-edge(?![\w/-])/u);
  });

  it("knows each token it checks", () => {
    for (const [ink, on] of PAIRS)
      for (const name of [ink, ...on]) expect(LOOKS).toHaveProperty(name);
  });
});

describe("the page", () => {
  // At 320px, a first layout one scrollbar narrower than the screen met body's old 320px
  // minimum, and the page stayed 327px wide, panning sideways (2026-12-01 e2e, F7).
  it("never holds the body wider than the screen it is on", () => {
    const globals = readFileSync(join(WEB, "app/globals.css"), "utf8");
    const body = /(?:^|\n)body\s*\{([^}]*)\}/u.exec(code(globals))?.[1] ?? "";
    expect(body).not.toMatch(/min-width/u);
  });
});

describe("figures", () => {
  // Tabular figures on the body widened every hyphen in prose too: "stop - loss" (2026-11-25).
  it("are tabular where a figure is, never on the body", () => {
    const body = /\bbody\s*\{[^}]*\}/u.exec(code(TOKENS_CSS))?.[0] ?? "";
    expect(body).not.toContain("font-variant-numeric");
    expect(code(TOKENS_CSS)).toMatch(
      /\[class\*="text-card-money"\],\s*\[class\*="text-hero-money"\],\s*\[class\*="text-total"\]\s*\{\s*font-variant-numeric: tabular-nums;/u,
    );
  });

  // Taking tabular figures off the body took them off every figure that leaned on it: the live
  // timer changed width each second, and amounts stopped lining up (2026-11-25 council).
  it("stay tabular where they tick or stand in a column", () => {
    for (const file of [
      "components/conversation/step-row.tsx",
      "components/places/pane-holdings.tsx",
      "components/withdraw/withdraw-review.tsx",
      "components/cards/money/pick-detail.tsx",
      // A money sheet's figures and details, and its receipt row.
      "components/cards/dock/move-sheet.tsx",
      "components/cards/dock/receipt-row.tsx",
    ])
      expect(readFileSync(join(WEB, file), "utf8"), file).toContain("tabular-nums");
  });
});

describe("focus", () => {
  // A focus ring drawn as a faint shadow read 1.78:1 on the page and vanished with forced
  // colours on (2026-11-25 council). The primitives wear the solid outline instead.
  it("is the solid outline on every primitive, never a shadow ring", () => {
    const shadowed = readdirSync(join(WEB, "components/ui"))
      .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
      .filter((name) =>
        /focus(-visible)?:ring-/u.test(readFileSync(join(WEB, "components/ui", name), "utf8")),
      );
    expect(shadowed, "use focus-ring or focus-ring-inset (tokens.css)").toEqual([]);
    expect(code(TOKENS_CSS)).toMatch(
      /forced-colors: active[^}]*:focus-visible\s*\{\s*outline: 2px solid Highlight/u,
    );
  });

  // The ring is blue, drawn inside a button; on a blue or red fill it vanished, so a keyboard
  // couldn't see Send or Save was focused (2026-12-01 codex review). A filled one rings in paper.
  it("shows on a filled button, in the colour of its words", () => {
    const button = readFileSync(join(WEB, "components/ui/button.tsx"), "utf8");
    for (const fill of ["primary", "destructive"])
      expect(new RegExp(`\\b${fill}:\\s*"[^"]*focus-visible:outline-paper`, "u").test(button), fill).toBe(
        true,
      );
  });
});
