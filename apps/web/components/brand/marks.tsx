import { servableImage } from "@auni/shared";
import { Coins } from "lucide-react";
import Image, { getImageProps } from "next/image";
import { useState, type ReactNode } from "react";

import {
  isTradeGlyph,
  logoInset,
  logoPlate,
  TradeGlyph,
} from "@/components/integrations/integration-mark";
import { namedArt } from "@/lib/coin-art";
import type { Holding } from "@/lib/data/views";
import { formatPercentChange } from "@/lib/money";
import { cn } from "@/lib/utils";

const CIRCLE =
  "relative inline-flex flex-none items-center justify-center overflow-hidden rounded-full bg-plate after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-mark-line after:ring-inset";

/** A logo is drawn at twice its size, so it stays sharp on a phone's screen. */
const logoPixels = (size: number) => size * 2;

/**
 * Fetches the logo LogoImage would draw at `size`, through the same optimizer address, so it
 * shows at once when it's drawn. Nothing for artwork LogoImage wouldn't load either.
 */
export function preloadLogo(src: string, size: number): void {
  if (!servableImage(src) || isTradeGlyph(src)) return;
  const pixels = logoPixels(size);
  const { props } = getImageProps({ alt: "", src, width: pixels, height: pixels });
  const image = new window.Image();
  if (props.srcSet) image.srcset = props.srcSet;
  image.src = props.src;
}

/**
 * A logo in a circle, every one under the same hairline so white, red and
 * cyan marks sit as one family. Artwork the optimizer can't serve, or that
 * fails to load, shows `fallback` instead.
 */
export function LogoImage({
  src,
  size,
  fallback,
  className,
}: {
  readonly src: string | null;
  readonly size: number;
  readonly fallback: ReactNode;
  readonly className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src || !servableImage(src)) return fallback;
  // A glyph of Auni's own is no logo, so it takes no logo's white plate.
  if (isTradeGlyph(src)) return <TradeGlyph size={size} src={src} />;
  const inset = logoInset(src);
  const plate = logoPlate(src);
  return (
    <span
      className={cn(CIRCLE, className)}
      // In pixels: a share given as a percentage would be of the row the mark sits in.
      style={{
        width: size,
        height: size,
        ...(inset ? { padding: size * inset } : {}),
        ...(plate ? { background: plate } : {}),
      }}
    >
      {/* Through the optimizer: the page's CSP admits only same-origin images. */}
      <Image
        alt=""
        className={cn(
          "size-full",
          inset ? "object-contain" : "object-cover",
          // xStocks artwork sets a dark triangle into the middle of each edge, its tip 31.5% of
          // the way in (measured on NVDAx, TSLAx, COINx, LLYx, NVOx): drawn at 1.5 times, the
          // circle stops short of every tip with room to spare, so none peeks in as a notch.
          src.includes("xstocks-metadata") && "scale-150",
        )}
        height={logoPixels(size)}
        onError={() => setFailed(src)}
        src={src}
        width={logoPixels(size)}
      />
    </span>
  );
}

/**
 * A mark of Auni's own where no logo stands (a way into Auni, an AI with no logo): its glyph in
 * ink on a wash disc, round as every logo in a list is, and with no ring, which is a logo's, so
 * a white one holds its edge (2026-12-02 shell council: a glyph on a hairline disc or tile beside
 * the logos read as a placeholder).
 */
export function WashMark({
  size,
  children,
}: {
  readonly size: number;
  readonly children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className="inline-flex flex-none items-center justify-center rounded-full bg-wash text-ink"
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}

/** The letter a thing without a logo wears: the first letter or digit of its name. */
function markLetter(name: string | null | undefined): string | null {
  const letter = name ? /[\p{L}\p{N}]/u.exec(name)?.[0] : undefined;
  return letter ? letter.toLocaleUpperCase() : null;
}

/**
 * What stands where a logo would when there is none: the art Auni ships for it, where it has some
 * (`namedArt`: Tether Gold, Kintsu), since a thing's own logo, never its initial, is how the owner
 * knows it; otherwise a token of Auni's own, the first letter of its `name` set in paper on a
 * disc of ink, so it reads as that thing's mark, drawn on purpose, and never as a broken picture
 * or an empty plate (Halo's audit: a missing mark is a lettered disc). With no name to take a
 * letter from, a coin.
 */
export function NoMark({
  size,
  name,
  className,
}: {
  readonly size: number;
  /** What it stands for, by name or ticker: "Tether Gold", "Kintsu". */
  readonly name?: string | null;
  readonly className?: string;
}) {
  const art = namedArt(name);
  const letter = <Letter size={size} name={name} className={className} />;
  return art ? <LogoImage src={art} size={size} fallback={letter} className={className} /> : letter;
}

/** A thing's first letter, or a coin, in paper on a disc of ink (see NoMark). */
function Letter({
  size,
  name,
  className,
}: {
  readonly size: number;
  readonly name?: string | null;
  readonly className?: string;
}) {
  const letter = markLetter(name);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex flex-none items-center justify-center rounded-full bg-ink leading-none font-medium text-paper select-none",
        size >= 40 ? "text-title" : size >= 28 ? "text-body" : "text-caption",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {letter ?? <Coins style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />}
    </span>
  );
}

/** A holding's logo; without one it can serve, the first letter of its name. */
export function AssetLogo({
  holding,
  size = 40,
  className,
}: {
  readonly holding: Pick<Holding, "logoUrl"> & { readonly name?: string | null };
  readonly size?: number;
  readonly className?: string;
}) {
  return (
    <LogoImage
      src={holding.logoUrl}
      size={size}
      fallback={<NoMark size={size} name={holding.name} className={className} />}
      className={className}
    />
  );
}

/**
 * A move as words with its sign ("+1.8%", "−4.6%"), in ink-2 as Halo sets every gain and loss:
 * the sign says which way, never a colour. The period it covers is spoken and shown on hover
 * rather than printed, so rows stay quiet while no move goes unlabelled.
 */
export function Change({
  pct,
  period,
  className,
}: {
  readonly pct: number;
  readonly period: string;
  readonly className?: string;
}) {
  const text = formatPercentChange(pct);
  const up = text.startsWith("+");
  const down = text.startsWith("−");
  return (
    <span
      title={`${text} ${period}`}
      className={cn("whitespace-nowrap text-ink-2 tabular-nums", className)}
    >
      <span className="sr-only">{up ? "up " : down ? "down " : ""}</span>
      {text}
      <span className="sr-only"> {period}</span>
    </span>
  );
}
