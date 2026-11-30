"use client";

import type { AppJob, AppWire } from "@auni/shared";

import { GroupLabel, SettingsSection, Tip } from "@/components/page/page";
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
 * The services Auni uses on its own, by the job each does: routing a trade, moving cash across
 * chains, pricing a token, watching the clock and the market, as plain rows two to a line. None
 * has a switch, since turning one off would quietly break what depends on it. Any of them opens
 * its sheet, which shows the job as a scene.
 */
export function BehindTheScenes({
  apps,
  onOpen,
}: {
  readonly apps: readonly AppWire[];
  readonly onOpen: (id: string) => void;
}) {
  const groups = byJob(apps);
  if (groups.length === 0) return null;
  return (
    <SettingsSection
      title="Behind the scenes"
      tip="What Auni uses on its own to find prices, route trades, and move cash"
    >
      {groups.map((group) => (
        <div key={group.job} className="flex flex-col gap-1.5">
          <GroupLabel>{JOBS[group.job].short}</GroupLabel>
          <ul className="grid gap-0.5 px-1 sm:grid-cols-2 sm:gap-x-4">
            {group.apps.map((app) => (
              <li key={app.id}>
                <Plumbing app={app} also={group.also[app.id]!} onOpen={() => onOpen(app.id)} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </SettingsSection>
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
        className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-accent/50"
      >
        <span className={cn("flex flex-none", !app.inUse && "opacity-55 grayscale")}>
          <AppMark id={app.id} name={app.name} size={20} />
        </span>
        <span className="min-w-0 flex-1 truncate text-ui text-ink">
          {app.name}
          {tip ? <span className="sr-only">. {tip}</span> : null}
        </span>
        <AppBadge app={app} />
      </button>
    </Tip>
  );
}
