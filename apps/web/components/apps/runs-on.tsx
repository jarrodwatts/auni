"use client";

import type { AppJob, AppWire } from "@auni/shared";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Tip } from "@/components/page/page";
import { cn } from "@/lib/utils";

import { JOBS } from "./app-jobs";
import { AppMark } from "./app-mark";
import { needOf } from "./app-standing";
import { AppBadge } from "./app-badge";

/**
 * The jobs Apps shows the services for. Thinking and keeping the keys are the owner's AI and
 * wallet, which Settings holds.
 */
const SHOWN: readonly AppJob[] = ["trades", "moves", "prices", "watches"];

/**
 * An app the owner acts through, with a switch of its own: a venue, a research feed. Their AI,
 * their wallet and their chats are in Settings.
 */
export function isYours(app: AppWire): boolean {
  return app.canSwitch && app.pairing === null;
}

/** One that needs something first, then by name. */
function inOrder(a: AppWire, b: AppWire): number {
  return Number(!needOf(a)) - Number(!needOf(b)) || a.name.localeCompare(b.name);
}

/**
 * The services Auni uses on its own, each once: under the first of its jobs shown, with the
 * others it does (`also`, by app id), so one that both routes trades and prices tokens is one row.
 */
export function byJob(apps: readonly AppWire[]): readonly {
  readonly job: AppJob;
  readonly apps: readonly AppWire[];
  readonly also: Readonly<Record<string, readonly AppJob[]>>;
}[] {
  const behind = apps.filter(({ canSwitch }) => !canSwitch);
  const jobsOf = (app: AppWire) => SHOWN.filter((job) => app.jobs.includes(job));
  return SHOWN.map((job) => {
    const here = behind.filter((app) => jobsOf(app)[0] === job).toSorted(inOrder);
    return {
      job,
      apps: here,
      also: Object.fromEntries(here.map((app) => [app.id, jobsOf(app).slice(1)])),
    };
  }).filter((group) => group.apps.length > 0);
}

/**
 * The services Auni uses on its own, as a section of its own under the owner's apps: a hairline
 * as wide as the tiles, then its heading at the start and a chevron at the end, pointing down,
 * since it opens in place and goes nowhere (2026-12-02, Halo council: a row the size of a tile sat
 * in the grid as one of them; grey words alone under the grid floated as a link). How many there
 * are, and any that waits on the owner, are read aloud. Open, one stage holds a part for each job
 * (routing a swap, moving cash across chains, pricing a token, watching the clock and the market)
 * under its name, each service as its logo and name, and what it waits for beside it. None has a
 * switch, since turning one off would quietly break what depends on it. Any of them opens its
 * sheet, which shows the job as a scene.
 *
 *   ------------------------------------------
 *   Behind the scenes                        ⌄
 *   +----------------------------------------+      open
 *   | Swaps                                  |
 *   | (o) A router            (o) Another    |
 *   |     🔑 Needs a key                     |
 *   +----------------------------------------+
 */
export function BehindTheScenes({
  apps,
  onOpen,
}: {
  readonly apps: readonly AppWire[];
  readonly onOpen: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const groups = byJob(apps);
  if (groups.length === 0) return null;
  const all = groups.flatMap((group) => group.apps);
  const waiting = all.filter((app) => app.inUse && needOf(app) !== null);
  const says = waiting.map((app) => `${app.name}: ${needOf(app)!.toLowerCase()}`).join(". ");
  return (
    <section aria-labelledby="apps-behind" className="flex flex-col border-t border-hairline pt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="apps-behind-panel"
        onClick={() => setOpen((shown) => !shown)}
        className="-mx-2 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-field px-2 text-start text-ui font-medium text-ink transition-colors duration-150 ease-standard focus-ring hover:bg-hover"
      >
        <span id="apps-behind">
          Behind the scenes
          <span className="sr-only">
            , {all.length} services{says ? `. ${says}` : ""}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 flex-none text-ink-2 transition-transform duration-150 ease-standard motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id="apps-behind-panel"
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        {/* `relative`: words read aloud only, inside it, stay inside its clip. */}
        <div className="relative min-h-0 overflow-hidden" inert={!open}>
          <div className="mt-2 overflow-hidden rounded-stage wash-surface">
            {groups.map((group) => (
              <section
                key={group.job}
                aria-labelledby={`job-${group.job}`}
                className="flex flex-col gap-1 px-2 pt-3.5 pb-2 not-first:border-t not-first:border-hairline"
              >
                <h3 id={`job-${group.job}`} className="px-2 text-caption font-medium text-ink-2">
                  {JOBS[group.job].short}
                </h3>
                <ul className="grid grid-cols-2 sm:grid-cols-3 sm:gap-x-2">
                  {group.apps.map((app) => (
                    <li key={app.id} className="min-w-0">
                      <Plumbing
                        app={app}
                        also={group.also[app.id]!}
                        onOpen={() => onOpen(app.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * One service Auni uses: its logo and its name; the other jobs it does and what it is one hover
 * away; what it needs, if anything, on a line of its own under its name, as a tile says it, so
 * neither is cut short beside the other ("Jupit... Needs a ..."; 2026-12-02).
 */
function Plumbing({
  app,
  also,
  onOpen,
}: {
  readonly app: AppWire;
  readonly also: readonly AppJob[];
  readonly onOpen: () => void;
}) {
  const tip = [
    app.does,
    also.length > 0 ? `Also ${also.map((job) => JOBS[job].does).join(" and ")}` : null,
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <Tip tip={tip || undefined}>
      <button
        type="button"
        aria-haspopup="dialog"
        data-testid="runs-on-app"
        data-app={app.id}
        onClick={onOpen}
        className="flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-3 rounded-field px-2 py-2 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
      >
        <span className={cn("flex flex-none", !app.inUse && "opacity-55 grayscale")}>
          <AppMark id={app.id} name={app.name} size={24} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body text-ink sm:text-ui">
            {app.name}
            {tip ? <span className="sr-only">. {tip}</span> : null}
          </span>
          <AppBadge app={app} />
        </span>
      </button>
    </Tip>
  );
}
