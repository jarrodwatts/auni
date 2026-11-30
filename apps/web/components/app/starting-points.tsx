// The rows' look adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/
// components/CommandPaletteResults.tsx, its items), commit 50a1a636. MIT License, Copyright (c)
// 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { appListing, STARTING_POINTS, type FactSource } from "@auni/shared";
import Image from "next/image";
import { useEffect } from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { LogoImage, preloadLogo } from "@/components/brand/marks";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useStartingPoints, useStartingPointsKept } from "@/lib/data/starting-points";
import tightMascot from "@/public/brand/auni-mascot-tight.png";

/** A point's picture, whether a coin, a market's own or Auni's mascot. */
const PICTURE = 16;
/** The row's own left inset: T3's palette row, under the chip row's first chip. */
const INSET = 8;
/** From the picture to the words. */
const GAP = 8;
/** Where a row's words start, from the row's left edge. */
export const WORDS_START = INSET + PICTURE + GAP;
/**
 * The rows' widths of words while they're written: as many rows as come (STARTING_POINTS), so
 * nothing on the page moves when they arrive.
 */
const WAITING_WIDTHS = [212, 176, 238, 194].slice(0, STARTING_POINTS);

// Each point is a row of T3's command palette: its picture, then one line of what's true (in
// ink) and what to do (quieter). Where a claim about the markets was read is one hover away.
const ROW =
  "flex min-h-8 w-full items-start gap-2 rounded-item px-2 py-1.5 text-left text-ui sm:min-h-7";

/**
 * Ways into a new take, drawn from what Auni sees of the owner (core's starting points), each
 * wearing a picture of what it's about. Picking one puts its words in the box (pickStartingPoint).
 */
export function StartingPoints() {
  const { points, observedAt, waiting } = useStartingPoints();

  if (waiting)
    return (
      <div aria-busy aria-label="Finding places to start" className="flex flex-col gap-0.5">
        {WAITING_WIDTHS.map((width) => (
          <div key={width} className={ROW}>
            <span className="flex h-5 flex-none items-center">
              <Skeleton className="size-4 rounded-full" />
            </span>
            <span className="flex h-5 min-w-0 items-center">
              <Skeleton className="h-3 max-w-full" style={{ width }} />
            </span>
          </div>
        ))}
      </div>
    );

  return (
    <TooltipProvider>
      <ul aria-label="Starting points" className="flex flex-col gap-0.5">
        {points.map((point) => {
          const source = seenOn(point.sources, observedAt);
          const row = (
            <button
              type="button"
              onClick={() => pickStartingPoint(point)}
              className={`${ROW} transition-colors duration-150 ease-standard hover:bg-foreground/[0.09] focus-ring-inset`}
            >
              <PointImage image={point.image} />
              {/* Should a line still run long, what's true shortens; what to do never does. Core
                measures each line at 15px on a 360 wide phone (PHONE_TEXT_PX); it is 14 here. */}
              <span className="flex min-w-0 items-baseline gap-[0.25em]">
                <span className="min-w-0 truncate text-foreground">{point.statement}</span>
                <span className="flex-none whitespace-nowrap text-muted-foreground">
                  {point.action}
                </span>
              </span>
            </button>
          );
          return (
            <li key={`${point.statement} ${point.action}`}>
              {source ? (
                <Tooltip>
                  <TooltipTrigger asChild>{row}</TooltipTrigger>
                  <TooltipContent side="top" align="start">
                    {source}
                  </TooltipContent>
                </Tooltip>
              ) : (
                row
              )}
            </li>
          );
        })}
      </ul>
    </TooltipProvider>
  );
}

/**
 * A point picked, by click, tap or key alike: its words take the new chat's box, focused with the
 * caret at their end, for the owner to read, change, then send. A point's words carry more than
 * its line says (what Auni is asked to do), so none is ever sent unseen.
 */
export function pickStartingPoint(point: { readonly prompt: string }): void {
  requestComposerFocus("new", point.prompt, true);
}

/**
 * Keeps the starting points read wherever the app is open, and their pictures fetched, so a new
 * chat shows them whole at once rather than waiting for them to be written or to load.
 */
export function StartingPointsReady() {
  const points = useStartingPointsKept();
  useEffect(() => {
    for (const { image } of points) if (image) preloadLogo(image, PICTURE);
  }, [points]);
  return null;
}

/**
 * What a point is about: its picture in a circle, as the portfolio shows a logo, or Auni's
 * mascot, cropped to its drawing so it reads as large as a round picture. A picture that won't
 * load shows the mascot too, never an empty circle.
 */
function PointImage({ image }: { readonly image: string | null }) {
  const mascot = (
    <Image alt="" src={tightMascot} width={PICTURE} height={PICTURE} className="flex-none" />
  );
  return (
    <span aria-hidden className="flex h-5 flex-none items-center">
      {image ? <LogoImage src={image} size={PICTURE} fallback={mascot} /> : mascot}
    </span>
  );
}

/**
 * Where a point's claim about the markets came from, and when it was read: the app's name, or
 * for a part of Auni with no brand of its own (Prices) where it read, as its source says ("BTC on
 * the exchange it read"), then the time. Null for one resting only on the owner's own money and
 * takes, which Auni reads itself.
 */
export function seenOn(sources: readonly FactSource[], observedAt: string | null): string | null {
  const names = [
    ...new Set(
      sources.flatMap(({ app, label }) => {
        if (app === "auni") return [];
        const listing = appListing(app);
        return [listing?.glyph ? label : (listing?.name ?? app)];
      }),
    ),
  ];
  if (names.length === 0) return null;
  const from =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  if (!observedAt) return from!;
  const at = new Date(observedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${from} at ${at}`;
}
