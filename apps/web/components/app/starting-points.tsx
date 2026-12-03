"use client";

import { appListing, STARTING_POINTS, type FactSource, type StartingPoint } from "@auni/shared";
import { Compass } from "lucide-react";
import { useEffect } from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { useThreads } from "@/components/app/use-threads";
import { LogoImage, preloadLogo } from "@/components/brand/marks";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useStartingPoints, useStartingPointsKept } from "@/lib/data/starting-points";
import { clockTime } from "@/lib/dates";

/** A point's picture, whether a coin, a market's own, or a way in to Auni itself. */
const PICTURE = 20;
/**
 * The list's lead, so with a row's inset its pictures stand under the box's words (the box's
 * pill is 20px in to its words, composer-shell.tsx), on an edge the page already has.
 */
const LEAD = 8;
/** The row's own inset, inside its pill. */
const INSET = 12;
/** From the picture to the words. */
const GAP = 10;
/**
 * What a row takes beside its words in the box's column: the list's lead, its picture with the
 * inset before it and the gap after it, and its inset at the end.
 */
export const BESIDE_WORDS = LEAD + INSET + PICTURE + GAP + INSET;
/**
 * The rows' widths of words while they're written: as many rows as come (STARTING_POINTS), so
 * nothing on the page moves when they arrive.
 */
const WAITING_WIDTHS = [212, 176, 238, 194].slice(0, STARTING_POINTS);

// Each point is a pill of one line, its picture then its words in one voice, read as one short
// prompt (what's true, then what to do about it). The rows are the box's own list, its pictures
// in one column under the box's words (LEAD: the box's 20px text inset is the list's 8 and a
// row's 12) and its words in the next, never a block centred on its own width lined up with
// nothing over it (2026-12-02 councils). Where a claim about the markets was read is one hover
// away.
const LIST = "flex w-full flex-col items-start gap-0.5 ps-2";
const ROW =
  "flex min-h-11 max-w-full items-center gap-2.5 rounded-full px-3 text-left text-ui text-ink sm:min-h-9";

/**
 * Ways into a new take, drawn from what Auni sees of the owner (core's starting points), each
 * wearing a picture of what it's about, as a list under the box, its pictures under the box's
 * words at every width (a block centred on its own width lined up with nothing, and rows each
 * centred put their pictures at three places: 2026-12-02 councils). One already taken is not
 * offered again (`taken`). Picking one puts its words in the box (pickStartingPoint).
 */
export function StartingPoints() {
  const { points: written, observedAt, waiting } = useStartingPoints();
  const { threads } = useThreads();
  const points = written.filter((point) => !taken(point, threads));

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
                {saysItAll(point) ? null : (
                  <span className="min-w-0 truncate">{point.statement}</span>
                )}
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
 * Whether a point's action is all it needs to say: its message is the action's own words ("Show
 * me around" sends "Show me around"), so a lead-in before it ("New to Auni?") is one more thing
 * to read before the owner's own take, and says nothing the tap doesn't (2026-12-02 shell
 * council). A point whose message carries more than its action keeps what's true before it.
 */
export function saysItAll(point: Pick<StartingPoint, "action" | "prompt">): boolean {
  return words(point.prompt) === words(point.action);
}

/**
 * Whether the owner already took a point: a chat began with its words. Core names a chat by the
 * words that started it, those over 48 characters cut at a word past the 24th and ended "..."
 * (places.ts, `chatTitle`), so a chat so named began with them; a point the owner changed before
 * sending was not taken as written, and stays. A way in taken is not offered again: a walk
 * through Auni, once walked.
 */
export function taken(
  point: Pick<StartingPoint, "prompt">,
  chats: readonly { readonly title: string }[],
): boolean {
  const prompt = words(point.prompt);
  return chats.some(({ title }) => {
    const named = words(title);
    if (named === prompt) return true;
    if (prompt.length <= TITLE_CHARS || !named.endsWith("...")) return false;
    const start = named.slice(0, -3);
    return start.length > TITLE_CHARS / 2 && prompt.startsWith(start);
  });
}

/** How long a chat's name may be before core cuts it (places.ts, `TITLE_CHARS`). */
const TITLE_CHARS = 48;

const words = (text: string) => text.replace(/\s+/gu, " ").trim();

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
 * outweighed them, never a ringed one, which read as "@" or a hole, and never a filled needle on
 * a grey one, which read as a leaf (2026-12-02 councils).
 */
function PointImage({ image }: { readonly image: string | null }) {
  const way = (
    <span className="grid size-5 place-items-center rounded-full bg-well text-ink">
      <Compass aria-hidden className="size-3.5" strokeWidth={2} />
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
