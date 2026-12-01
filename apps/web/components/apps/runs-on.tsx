"use client";

import type { AppJob, AppWire } from "@auni/shared";
import { useState } from "react";

import { Fold, FoldChevron, Tip } from "@/components/page/page";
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

/** How many of their marks the folded row shows, overlapping, before its count says the rest. */
const STACKED = 5;

/**
 * The services Auni uses on its own, folded into one row under the owner's apps: their marks
 * overlapping, and its name (how many, and any that waits on the owner, read aloud; a key shows
 * on that one's own row, open). Open, the same
 * stage holds a part for each job (routing a trade, moving cash across chains, pricing a token,
 * watching the clock and the market) under its name. None has a switch, since turning one off
 * would quietly break what depends on it. Any of them opens its sheet, which shows the job as a
 * scene.
 *
 *   +----------------------------------------+
 *   | (o)(o)(o)(o)(o) Behind the scenes     › |
 *   |----------------------------------------|      open
 *   | Trades                                 |
 *   | (o) A router 🔑   (o) Another  ...      |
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
    <section aria-labelledby="apps-behind" className="overflow-hidden rounded-stage wash-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="apps-behind-panel"
        onClick={() => setOpen((shown) => !shown)}
        className="flex min-h-16 w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
      >
        <span aria-hidden className="flex flex-none items-center">
          {all.slice(0, STACKED).map((app, index) => (
            <span
              key={app.id}
              className={cn("flex rounded-inner bg-wash p-0.5", index > 0 && "-ms-2.5")}
            >
              <AppMark id={app.id} name={app.name} size={28} />
            </span>
          ))}
        </span>
        <span
          id="apps-behind"
          className="min-w-0 flex-1 truncate text-body font-medium text-ink sm:text-ui"
        >
          Behind the scenes
          <span className="sr-only">
            , {all.length} services{says ? `. ${says}` : ""}
          </span>
        </span>
        <FoldChevron open={open} />
      </button>
      <Fold open={open} id="apps-behind-panel">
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
                  <Plumbing app={app} also={group.also[app.id]!} onOpen={() => onOpen(app.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Fold>
    </section>
  );
}

/**
 * One service Auni uses: its logo and its name; the other jobs it does and what it is one hover
 * away; what it needs, if anything, as a badge.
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
        <span className="flex min-w-0 items-center gap-2">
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
