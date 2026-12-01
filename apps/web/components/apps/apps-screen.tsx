"use client";

import type { AppWire } from "@auni/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ThreadFailureNotice } from "@/components/app/thread-failure-notice";
import { PageScroll, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
import { StarAsk } from "@/components/star/star-prompt";
import { Skeleton } from "@/components/ui/skeleton";
import { APP_SHEET_PARAM, appHref, dialogClosedHref } from "@/lib/app-links";
import { useApps } from "@/lib/data/apps";
import { cn } from "@/lib/utils";

import { AppMark } from "./app-mark";
import { AppSheet } from "./app-sheet";
import { AppBadge } from "./app-badge";
import { appStanding } from "./app-standing";
import { BehindTheScenes, isYours } from "./runs-on";

const READ_FAILURE = { message: "Couldn't load your apps.", action: "reload" } as const;

/** Where the owner's money is comes first, largest first; then by name, with one turned off last. */
function byWhatMatters(a: AppWire, b: AppWire): number {
  const usd = (app: AppWire) => Number(app.account?.usd ?? 0);
  return Number(!a.on) - Number(!b.on) || usd(b) - usd(a) || a.name.localeCompare(b.name);
}

/**
 * Apps: the services the owner acts through, each a tile with its logo, its name, and under it
 * what they hold there and what it waits for (a key); under them, a section of its own, folded,
 * the services Auni uses on its own. Their AI, their wallet and their chats live in Settings. Any
 * app opens its sheet, which the address keeps (`?app=<id>`), so a link can open one.
 *
 *   +--------------+ +--------------+ +--------------+
 *   | [logo]       | | [logo]       | | [logo]       |
 *   | A venue      | | Another      | | A feed       |
 *   | $4,000       | | $408.58 🔑   | | 🔑           |
 *   +--------------+ +--------------+ +--------------+
 *   ------------------------------------------------
 *   Behind the scenes                              ⌄
 *
 *   Star Auni?  ((gh) Star)  x                     the one-time ask, when it's on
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
        <PlaceHeader root title="Apps" className={ON_THE_GRID} />
        <PageScroll>
          {apps.isError && !apps.data ? (
            <ThreadFailureNotice failure={READ_FAILURE} onRetry={() => void apps.refetch()} />
          ) : !apps.data ? (
            <Loading />
          ) : (
            <div className="@container flex flex-col gap-6">
              <ul aria-label="Your apps" className={TILES}>
                {yours.map((app) => (
                  <li key={app.id} className="flex min-w-0">
                    <AppTile app={app} onOpen={() => open(app.id)} />
                  </li>
                ))}
              </ul>
              <BehindTheScenes apps={all} onOpen={open} />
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
 * The title on the tiles' left edge (2026-12-02, Halo council: the title started 20px in and
 * the grid 64). The page's column is 56rem in the middle of the scroller, inside its padding and
 * the 6px each side its scrollbar keeps; the header still clears the sidebar's toggle.
 */
const ON_THE_GRID =
  "pl-[calc(1rem+6px)] md:pl-[max(var(--header-start,20px),calc(1.5rem+6px),calc((100%-56rem)/2))]";

/** The tiles' grid, in a `@container`: two to a line on a phone, four where the page is wide. */
const TILES = "grid grid-cols-2 gap-3 @lg:grid-cols-3 @2xl:grid-cols-4";

/**
 * One app the owner acts through, as a tile as tall as what it holds: its logo; 16px under it its
 * name, and under that, read in one pass with it, what they hold there and what it waits on the
 * owner for. Off, its logo is faded.
 */
function AppTile({ app, onOpen }: { readonly app: AppWire; readonly onOpen: () => void }) {
  const { money } = appStanding(app);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-testid="app-row"
      data-app={app.id}
      onClick={onOpen}
      className="flex w-full min-w-0 cursor-pointer flex-col gap-4 rounded-stage wash-surface p-4 text-left transition-[background-color,scale] duration-150 ease-standard focus-ring hover:bg-ink/6 active:scale-[0.98] motion-reduce:active:scale-100"
    >
      <span className={cn("flex flex-none", !app.on && "opacity-55 grayscale")}>
        <AppMark id={app.id} name={app.name} size={40} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-ink sm:text-ui">
          {app.name}
          {app.does ? <span className="sr-only">. {app.does}</span> : null}
        </span>
        <span className="flex h-5 min-w-0 items-center gap-1.5">
          {money ? (
            <span
              className={cn(
                "truncate text-ui font-medium tabular-nums",
                app.on ? "text-ink" : "text-ink-2",
              )}
            >
              {money}
            </span>
          ) : null}
          <AppBadge app={app} />
        </span>
      </span>
    </button>
  );
}

function Loading() {
  return (
    <div className="auni-appear-late @container flex flex-col gap-3">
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
