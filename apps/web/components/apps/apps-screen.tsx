"use client";

import type { AppWire } from "@auni/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ThreadFailureNotice } from "@/components/app/thread-failure-notice";
import { PAGE_BAR, PAGE_COLUMN, PageScroll, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
import { StarAsk } from "@/components/star/star-prompt";
import { ListMoney } from "@/components/ui/money";
import { Skeleton } from "@/components/ui/skeleton";
import { APP_SHEET_PARAM, appHref, dialogClosedHref } from "@/lib/app-links";
import { useApps } from "@/lib/data/apps";
import { cn } from "@/lib/utils";

import { AppBadge, NeedMark } from "./app-badge";
import { AppSheet } from "./app-sheet";
import { appStanding, keysNeeded } from "./app-standing";
import { BehindTheScenes, isYours } from "./runs-on";

const READ_FAILURE = { message: "Couldn't load your apps.", action: "reload" } as const;

/** Where the owner's money is comes first, largest first; then by name, with one turned off last. */
function byWhatMatters(a: AppWire, b: AppWire): number {
  const usd = (app: AppWire) => Number(app.account?.usd ?? 0);
  return Number(!a.on) - Number(!b.on) || usd(b) - usd(a) || a.name.localeCompare(b.name);
}

/**
 * Apps: the services the owner acts through, each a tile of one shape, its logo, its name and
 * one value line (what they hold there, else what it waits for), the keys it still needs a badge
 * on its logo; under them, a section of its own, folded, the services Auni uses on its own. Their
 * AI, their wallet and their chats live in Settings. Any app opens its sheet, which the address
 * keeps (`?app=<id>`), so a link can open one. All of it stands in the page's one column
 * (PAGE_COLUMN), its title on the tiles' edge, the tiles a shelf of near-squares, four to a line
 * where the column has room and two on a phone.
 *
 *   Apps
 *   +------------+ +------------+ +------------+ +------------+
 *   | [logo]     | | [logo]     | | [logo]     | | [logo]     |
 *   |            | |            | |     (k)    | |     (k)    |
 *   | A venue    | | Another    | | Bets       | | A feed     |
 *   | $4,000.00  | | $1,523.49  | | $408.58    | | Needs a key|
 *   +------------+ +------------+ +------------+ +------------+
 *
 *   Behind the scenes                                         ⌄
 *
 *   ((gh) Star on GitHub (x))                    the one-time ask, the page's foot, 32px under
 *
 * Its title stands on the same left edge as the tiles (`--bar-inset` 0: the bar's usual 12px in
 * is where a list's marks start; a tile's edge is the line here).
 */
export function AppsScreen() {
  const apps = useApps();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openId = searchParams.get(APP_SHEET_PARAM);
  // The sheet keeps the app it last showed while it slides away.
  const [shown, setShown] = useState(openId);
  if (openId && openId !== shown) setShown(openId);

  // Opening a sheet adds a step to the browser's history, so Back closes it; closing it any
  // other way takes that step back out, so one Back then leaves Apps. A sheet a link opened
  // has no step of its own behind it, and one opened from another takes that one's place.
  const [stepFor, setStepFor] = useState<string | null>(null);
  const open = (id: string) => {
    if (openId) router.replace(appHref(id), { scroll: false });
    else router.push(appHref(id), { scroll: false });
    setStepFor(openId && stepFor !== openId ? null : id);
  };
  const close = () => {
    if (stepFor === openId) router.back();
    else
      router.replace(dialogClosedHref(pathname, searchParams.toString(), APP_SHEET_PARAM), {
        scroll: false,
      });
    setStepFor(null);
  };

  const all = apps.data?.apps ?? [];
  // Each row keeps the place it had when the page was opened: one just turned off stays put.
  const [places, setPlaces] = useState<ReadonlyMap<string, number> | null>(null);
  if (apps.data && !places)
    setPlaces(
      new Map(
        all
          .filter(isYours)
          .toSorted(byWhatMatters)
          .map(({ id }, place) => [id, place]),
      ),
    );
  const placeOf = (id: string) => places?.get(id) ?? Number.MAX_SAFE_INTEGER;
  const yours = all
    .filter(isYours)
    .toSorted((a, b) => placeOf(a.id) - placeOf(b.id) || byWhatMatters(a, b));
  const sheet = all.find(({ id }) => id === shown);

  return (
    <Tips>
      <section className="relative flex h-full min-h-0 min-w-0 flex-col">
        {/* The title on the tiles' own edge, which the eye follows down the page. */}
        <PlaceHeader root title="Apps" className={cn(PAGE_BAR, "[--bar-inset:0px]")} />
        <PageScroll>
          {apps.isError && !apps.data ? (
            <ThreadFailureNotice failure={READ_FAILURE} onRetry={() => void apps.refetch()} />
          ) : !apps.data ? (
            <Loading />
          ) : (
            <div className={cn(PAGE_COLUMN, "@container gap-8")}>
              {/* The fold sits 16px under the tiles, part of the same page, not a line adrift
                  (2026-12-02, Halo council, apps-2 round 2). */}
              <div className="flex flex-col gap-4">
                <ul aria-label="Your apps" className={TILES}>
                  {yours.map((app) => (
                    <li key={app.id} className="flex min-w-0">
                      <AppTile app={app} onOpen={() => open(app.id)} />
                    </li>
                  ))}
                </ul>
                <BehindTheScenes apps={all} onOpen={open} />
              </div>
              <StarAsk />
            </div>
          )}
        </PageScroll>
        {sheet ? (
          <AppSheet
            key={sheet.id}
            app={sheet}
            apps={all}
            settingsFile={apps.data?.settingsFile ?? ""}
            whichBrain={apps.data?.whichBrain ?? null}
            open={openId === sheet.id}
            onOpenChange={(next) => (next ? undefined : close())}
          />
        ) : null}
      </section>
    </Tips>
  );
}

/**
 * The tiles' grid, in the page's one column (PAGE_COLUMN): four to a line once the column is
 * 32rem wide, so each is near square and the line reads as one shelf (two to a line, the column's
 * whole width, drew wide flat slabs with their words in a corner; 2026-12-02, Halo council,
 * apps-2 round 1), and two on a phone's.
 */
const TILES = "grid grid-cols-2 gap-3 @lg:grid-cols-4";

/**
 * One app the owner acts through, as a tile of one shape whatever it holds: its logo (the keys it
 * still needs a badge on its corner, NeedMark); 16px under it its name, and under that, read in
 * one pass with it, one value line: what keeps going wrong for it, which is what to act on (its
 * worth is on its sheet), else what they hold there, else what it waits for. Off, its logo is
 * faded and its worth quieter, and the word is read aloud.
 */
function AppTile({ app, onOpen }: { readonly app: AppWire; readonly onOpen: () => void }) {
  const { money, badge } = appStanding(app);
  const value =
    badge?.tone === "loss" || !money ? (
      <AppBadge app={app} className="text-ui" />
    ) : (
      <>
        {/* A worth held, written whole as every list writes one ("$4,000.00", as the sidebar
            beside it does). */}
        <ListMoney value={money} className={cn("text-ui", !app.on && "text-ink-2")} />
        {badge ? <span className="sr-only">. {heard(app, badge.says)}</span> : null}
      </>
    );
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-testid="app-row"
      data-app={app.id}
      onClick={onOpen}
      className="flex w-full min-w-0 cursor-pointer flex-col gap-4 rounded-stage wash-surface p-4 text-left transition-[background-color,scale] duration-150 ease-standard focus-ring hover:bg-ink/6 active:scale-[0.98] motion-reduce:active:scale-100"
    >
      <NeedMark app={app} size={40} faded={!app.on} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-ink sm:text-ui">
          {app.name}
          {app.does ? <span className="sr-only">. {app.does}</span> : null}
        </span>
        <span className="flex min-h-5 min-w-0">{value}</span>
      </span>
    </button>
  );
}

/**
 * What a tile with money says aloud of what it waits for: keys it still needs by their names
 * ("Needs Builder API key, Builder secret and Builder passphrase"), since its key badge is drawn
 * and not read; anything else in its one word.
 */
function heard(app: AppWire, says: string): string {
  const keys = keysNeeded(app);
  if (keys.length === 0) return says;
  return `Needs ${new Intl.ListFormat("en", { type: "conjunction" }).format(keys.map((key) => key.label))}`;
}

function Loading() {
  return (
    <div className={cn(PAGE_COLUMN, "@container auni-appear-late gap-3")}>
      <div className={TILES}>
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="flex flex-col gap-4 rounded-stage bg-wash p-4">
            <Skeleton className="size-10 rounded-field" />
            <span className="flex h-10 flex-col justify-center gap-2">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
