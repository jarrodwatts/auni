"use client";

import { appListing, STARTING_POINTS, type FactSource } from "@auni/shared";
import { ChevronRight, Compass, type LucideIcon } from "lucide-react";
import { useEffect } from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { LogoImage, preloadLogo } from "@/components/brand/marks";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useStartingPoints, useStartingPointsKept } from "@/lib/data/starting-points";

/** A point's picture, whether a coin, a market's own, or a way in to Auni itself. */
const PICTURE = 20;
/** The row's own inset, inside its pill. */
const INSET = 12;
/** From the picture to the words. */
const GAP = 10;
/** What a row takes beside its words: its picture, the gap after it, and its inset either side. */
export const BESIDE_WORDS = INSET + PICTURE + GAP + INSET;
/**
 * The rows' widths of words while they're written: as many rows as come (STARTING_POINTS), so
 * nothing on the page moves when they arrive.
 */
const WAITING_WIDTHS = [212, 176, 238, 194].slice(0, STARTING_POINTS);

// Each point is a pill of one line, centred on the hero's axis: its picture, then its words in
// one voice, read as one short prompt (what's true, then what to do about it). Where a claim
// about the markets was read is one hover away.
const ROW =
  "mx-auto flex min-h-11 w-fit max-w-full items-center gap-2.5 rounded-full px-3 text-left text-ui text-ink sm:min-h-9";

/** A way in that isn't a point but a step of its own (first run's Bring your wallet). */
export interface StepWayIn {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly onSelect: () => void;
}

/**
 * Ways into a new take, drawn from what Auni sees of the owner (core's starting points), each
 * wearing a picture of what it's about. Each row is centred under the box, on the axis the
 * mascot, the question and the box stand on: a block of left-aligned rows centred as a whole
 * had a left edge that lined up with nothing above it. Picking one puts its words in the box
 * (pickStartingPoint). A `step` takes the last point's place, as many rows either way, its
 * chevron saying it opens a page rather than filling the box.
 */
export function StartingPoints({ step }: { readonly step?: StepWayIn }) {
  const { points, observedAt, waiting } = useStartingPoints();
  const shown = step ? STARTING_POINTS - 1 : STARTING_POINTS;
  const stepRow = step ? (
    <button
      type="button"
      onClick={step.onSelect}
      className={`${ROW} transition-colors duration-150 ease-standard hover:bg-wash focus-ring-inset`}
    >
      <span aria-hidden className="flex h-5 flex-none items-center">
        <WayDisc icon={step.icon} />
      </span>
      <span className="min-w-0 truncate text-ink">{step.label}</span>
      <ChevronRight aria-hidden className="-ms-1 size-4 flex-none text-ink-3" />
    </button>
  ) : null;

  if (waiting)
    return (
      <div aria-busy aria-label="Finding places to start" className="flex flex-col gap-0.5">
        {WAITING_WIDTHS.slice(0, shown).map((width) => (
          <div key={width} className={ROW}>
            <span className="flex h-5 flex-none items-center">
              <Skeleton className="size-5 rounded-full" />
            </span>
            <span className="flex h-5 min-w-0 items-center">
              <Skeleton className="h-3 max-w-full" style={{ width }} />
            </span>
          </div>
        ))}
        {stepRow}
      </div>
    );

  return (
    <TooltipProvider>
      <ul aria-label="Starting points" className="flex flex-col gap-0.5">
        {points.slice(0, shown).map((point) => {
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
        {stepRow ? <li>{stepRow}</li> : null}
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
 * itself (its first steps), or a picture that won't load, is a compass drawn as the logos are, a
 * solid ink disc with its mark knocked out: never a second Auni under the one over the question
 * (a 16px Auni read as a blue dot), and never a grey glyph beside full-colour logos.
 */
function PointImage({ image }: { readonly image: string | null }) {
  const way = <WayDisc icon={Compass} />;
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
  const at = new Date(observedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${from} at ${at}`;
}

/** A way in to Auni itself, as a picture: its glyph knocked out of an ink disc, a logo's size. */
function WayDisc({ icon: Icon }: { readonly icon: LucideIcon }) {
  return (
    <span className="grid size-5 place-items-center rounded-full bg-ink text-paper">
      <Icon className="size-3" strokeWidth={2.25} />
    </span>
  );
}
