"use client";

import { appListing, STARTING_POINTS, type FactSource } from "@auni/shared";
import { Compass } from "lucide-react";
import { useEffect } from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { LogoImage, preloadLogo } from "@/components/brand/marks";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useStartingPoints, useStartingPointsKept } from "@/lib/data/starting-points";
import { clockTime } from "@/lib/dates";

/** A point's picture, whether a coin, a market's own, or a way in to Auni itself. */
const PICTURE = 20;
/** The row's own inset, inside its pill. */
const INSET = 12;
/** From the picture to the words. */
const GAP = 10;
/**
 * What a row takes beside its words in the box's column: its picture with the inset before it
 * and the gap after it, and its inset at the end.
 */
export const BESIDE_WORDS = INSET + PICTURE + GAP + INSET;
/**
 * The rows' widths of words while they're written: as many rows as come (STARTING_POINTS), so
 * nothing on the page moves when they arrive.
 */
const WAITING_WIDTHS = [212, 176, 238, 194].slice(0, STARTING_POINTS);

// Each point is a pill of one line, its picture then its words in one voice, read as one short
// prompt (what's true, then what to do about it). The rows are one block as wide as its widest,
// left-aligned inside it: pictures in one column, words in the next. On a computer the block is
// centred under the box, on the hero's one axis. On a phone, where the box spans the page under
// them, the pictures stand on the box's own left edge of words (its 20px inset, composer-shell's
// `ps-5`, less a row's 12px), so the list and the box read from one line. Where a claim about
// the markets was read is one hover away.
const LIST =
  "ms-2 flex w-fit max-w-[calc(100%-0.5rem)] flex-col items-start gap-0.5 sm:mx-auto sm:max-w-full";
const ROW =
  "flex min-h-11 max-w-full items-center gap-2.5 rounded-full px-3 text-left text-ui text-ink sm:min-h-9";

/**
 * Ways into a new take, drawn from what Auni sees of the owner (core's starting points), each
 * wearing a picture of what it's about. They are a list, so they read from the left: on a
 * computer as one block centred under the box (rows each centred put their pictures at three
 * different places, and a block on the box's left edge gave a centred page a second axis), and
 * on a phone, where the box spans the page, from the left edge of the box's own words, which a
 * centred block lined up with nothing (2026-12-02 councils). Picking one puts its words in the
 * box (pickStartingPoint).
 */
export function StartingPoints() {
  const { points, observedAt, waiting } = useStartingPoints();

  if (waiting)
    return (
      <div aria-busy aria-label="Finding places to start" className={LIST}>
        {WAITING_WIDTHS.map((width) => (
          <div key={width} className={ROW}>
            <span className="flex h-5 flex-none items-center">
              <Skeleton className="size-5 rounded-full" />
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
      <ul aria-label="Starting points" className={LIST}>
        {points.map((point) => {
          const source = seenOn(point.sources, observedAt);
          const row = (
            <button
              type="button"
              onClick={() => pickStartingPoint(point)}
              className={`${ROW} transition-colors duration-150 ease-standard hover:bg-wash focus-ring-inset`}
            >
              <PointImage image={point.image} />
              {/* Should a line still run long, what's true shortens; what to do never does. Core
                measures each line at 15px on a 360 wide phone (PHONE_TEXT_PX); it is 14 here. */}
              <span className="flex min-w-0 items-baseline gap-[0.25em]">
                <span className="min-w-0 truncate">{point.statement}</span>
                <span className="flex-none whitespace-nowrap">{point.action}</span>
              </span>
            </button>
          );
          return (
            <li key={`${point.statement} ${point.action}`} className="max-w-full">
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
 * What a point is about: its picture in a circle, as the portfolio shows a logo. One about Auni
 * itself (its first steps), or a picture that won't load, is a compass on a filled disc, an ink
 * glyph on the field's own fill (`well`) with nothing round it, so its disc has the weight the
 * coins' filled discs have: never a second Auni under the one over the question (a 16px Auni read
 * as a blue dot), never a grey glyph beside full-colour logos, never a solid ink disc, which
 * outweighed them, and never a ringed one, which read as a hole beside them (2026-12-02 council).
 */
function PointImage({ image }: { readonly image: string | null }) {
  const way = (
    <span className="grid size-5 place-items-center rounded-full bg-well text-ink">
      <Compass className="size-3.5" strokeWidth={2} />
    </span>
  );
  return (
    <span aria-hidden className="flex h-5 flex-none items-center">
      {image ? <LogoImage src={image} size={PICTURE} fallback={way} /> : way}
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
  const at = clockTime(observedAt);
  return `${from} at ${at}`;
}
