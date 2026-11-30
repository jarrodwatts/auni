"use client";

import type { AppWire } from "@auni/shared";
import { ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ThreadFailureNotice } from "@/components/app/thread-failure-notice";
import { Group, PageScroll, SettingsSection, Tips } from "@/components/page/page";
import { PlaceHeader } from "@/components/places/place-header";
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
 * Apps, as a T3 settings page in the workspace: the services the owner acts through, each a row
 * with what they hold there and the one thing in its way, and under them the services Auni uses
 * on its own, by the job each does. Their AI, their wallet and their chats live in Settings.
 * Any app opens its sheet, which the address keeps (`?app=<id>`), so a link can open one.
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
        <PlaceHeader root icon={null} title="Apps" />
        <PageScroll>
          {apps.isError && !apps.data ? (
            <ThreadFailureNotice failure={READ_FAILURE} onRetry={() => void apps.refetch()} />
          ) : !apps.data ? (
            <Loading />
          ) : (
            <>
              <SettingsSection
                aria-labelledby="apps-yours"
                title={<span id="apps-yours">Your apps</span>}
              >
                <Group>
                  {yours.map((app) => (
                    <AppRow key={app.id} app={app} onOpen={() => open(app.id)} />
                  ))}
                </Group>
              </SettingsSection>
              <BehindTheScenes apps={all} onOpen={open} />
            </>
          )}
        </PageScroll>
        {sheet ? (
          <AppSheet
            key={sheet.id}
            app={sheet}
            apps={all}
            onOpen={open}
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

/** One app the owner acts through: its logo and name, what it's for, and how it stands. */
function AppRow({ app, onOpen }: { readonly app: AppWire; readonly onOpen: () => void }) {
  const { money } = appStanding(app);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-testid="app-row"
      data-app={app.id}
      onClick={onOpen}
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-accent/50 sm:px-4"
    >
      <span className={cn("flex flex-none", !app.on && "opacity-55 grayscale")}>
        <AppMark id={app.id} name={app.name} size={32} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui font-medium text-ink">{app.name}</span>
        <span className="truncate text-caption leading-[18px] text-muted-foreground">
          {app.does}
        </span>
      </span>
      <span className="flex flex-none flex-col items-end gap-0.5">
        {money ? (
          <span
            className={cn(
              "text-ui font-medium tabular-nums",
              app.on ? "text-ink" : "text-muted-foreground",
            )}
          >
            {money}
          </span>
        ) : null}
        <AppBadge app={app} />
      </span>
      <ChevronRight aria-hidden className="size-4 flex-none text-muted-foreground" />
    </button>
  );
}

function Loading() {
  return (
    <div className="auni-appear-late flex flex-col gap-2.5">
      <Skeleton className="mx-4 h-5 w-28" />
      <Group>
        {[0, 1, 2].map((key) => (
          <div key={key} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-8 rounded-control" />
            <span className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-1/4" />
              <Skeleton className="h-3 w-1/6" />
            </span>
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </Group>
    </div>
  );
}
