"use client";

import type { AutomationFireWire, AutomationWire } from "@auni/shared";
import { Laptop, Trash2 } from "lucide-react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useThreads } from "@/components/app/use-threads";
import { useMe } from "@/components/personalization/use-me";
import { Auni } from "@/components/brand/auni";
import { AuniSheet } from "@/components/ui/auni-sheet";
import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { WatchScope } from "@/lib/data/automations";
import { useMediaQuery } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";

import { WatchIcon, watchSource } from "./watch-icon";
import {
  liveWatches,
  useDeleteWatch,
  useSetWatchPaused,
  useWatchFires,
  useWatches,
} from "./use-watches";
import { isToday, spokeAt } from "./watch-time";

const MONTH_MS = 30 * 24 * 60 * 60 * 1_000;

function things(count: number): string {
  return count === 1 ? "1 thing" : `${count} things`;
}

function spokeThisMonth(fires: readonly AutomationFireWire[]): string {
  const count = fires.filter(
    ({ firedAt, verdict }) => verdict === "wake" && Date.now() - Date.parse(firedAt) < MONTH_MS,
  ).length;
  if (count === 0) return "Quiet so far";
  return count === 1 ? "Spoke up once this month" : `Spoke up ${count} times this month`;
}

/** What Auni made of a fire before any turn: told now, kept for the brief, or just noted. */
function verdictLine({ verdict, reason }: AutomationFireWire): string {
  const said = reason ? `: ${reason}` : "";
  if (verdict === "wake") return `Told you${said}`;
  if (verdict === "brief") return `Saved for your brief${said}`;
  if (verdict === "note") return `Just noted${said}`;
  return "Deciding whether it matters";
}

/**
 * What Auni watches, as T3's sheet: Auni beside how many and how often it
 * spoke up; the latest times it did and what it made of them; then each watch as a row of one
 * group: what it looks out for, why Auni keeps it, who watches it, a switch to pause it and a
 * way to delete it.
 */
export function WatchSheet({
  scope,
  open,
  onOpenChange,
}: {
  readonly scope: WatchScope;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const watches = useWatches(scope).data ?? [];
  const fires = useWatchFires(scope, open).data ?? [];
  const thread = useThreads().threads.find(({ id }) => id === scope.threadId);
  const live = liveWatches(watches);
  const on = live.filter(({ status }) => status === "active").length;
  const shown = watches.filter((watch) => live.includes(watch) || watch.status === "failed");

  return (
    <AuniSheet
      open={open}
      onOpenChange={onOpenChange}
      side={wide ? "right" : "bottom"}
      title="What Auni watches"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-4 px-4 pt-5 pr-13 pb-3 sm:px-6 sm:pt-6 sm:pr-14 sm:pb-4">
          {/* Here, at rest: a watch on is Auni listening for the world, not the agent at work,
              which is the chat's own Auni to show. */}
          <Auni size={40} mood="idle" />
          <div className="min-w-0">
            <h2 className="text-title text-ink">
              {on > 0 ? `Watching ${things(on)}` : "Not watching right now"}
            </h2>
            <p className="truncate text-ui text-ink-2">
              {thread ? `${thread.title}, ` : null}
              {thread ? spokeThisMonth(fires).toLowerCase() : spokeThisMonth(fires)}
            </p>
          </div>
        </header>

        <div className="flex flex-col gap-6 px-4 pt-1 sm:px-6">
          {fires.length > 0 ? (
            <ol className="flex flex-col">
              {fires.slice(0, 3).map((fire, index) => (
                <li key={fire.id} className="flex flex-col py-1.5">
                  <span
                    className={cn(
                      "text-caption",
                      index === 0 && isToday(fire.firedAt) ? "font-medium text-ink" : "text-ink-2",
                    )}
                  >
                    {spokeAt(fire.firedAt)}
                    {fire.late ? ", about something that happened while I was asleep" : null}
                  </span>
                  <span className="text-ui text-ink">{fire.outcome ?? fire.description}</span>
                  <span className="text-caption text-ink-2">{verdictLine(fire)}</span>
                </li>
              ))}
            </ol>
          ) : null}

          {shown.length > 0 ? (
            <ul className="overflow-hidden rounded-stage bg-wash">
              {shown.map((watch) => (
                <li key={watch.id} className="group flex items-center gap-3 pl-3.5 sm:pl-4">
                  <WatchIcon watch={watch} />
                  {/* The hairline starts after the icon, as in a settings list. */}
                  <div className="flex min-w-0 flex-1 items-center gap-3 border-b border-hairline py-3 pr-3.5 group-last:border-b-0 sm:pr-4">
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-ui leading-5",
                          watch.status === "active" ? "text-ink" : "text-ink-2",
                        )}
                      >
                        {watch.description}
                      </p>
                      {watch.note && watch.note !== watch.description ? (
                        <p className="mt-0.5 line-clamp-2 text-caption leading-[1.4] text-ink-2">
                          {watch.note}
                        </p>
                      ) : null}
                      <WatchState watch={watch} />
                    </div>
                    {watch.status === "failed" ? null : <WatchSwitch watch={watch} />}
                    <DeleteWatch watch={watch} />
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <Sleeps />
        </div>
      </div>
    </AuniSheet>
  );
}

/**
 * That watches stop while a computer that sleeps does, and the way to keep it running: one quiet
 * line under them, only when it applies.
 */
function Sleeps() {
  const me = useMe();
  const { openSettings } = useAppDialogs();
  if (me.reach.staysOn.stays) return null;
  return (
    <p className="flex items-center gap-2 text-caption text-ink-2">
      <Laptop aria-hidden className="size-3.5 flex-none" />
      <span className="min-w-0">
        Pauses while {me.reach.machine} sleeps.{" "}
        <button
          type="button"
          onClick={() => openSettings("machine")}
          className="auni-text-link font-medium"
        >
          Keep running
        </button>
      </span>
    </p>
  );
}

/** Who watches it, then how it stands: "Prices, spoke up today". */
function WatchState({ watch }: { readonly watch: AutomationWire }) {
  const by = watchSource(watch)?.name ?? watch.source;
  if (watch.status === "failed")
    return (
      <p className="mt-0.5 text-caption text-danger">
        {by} stopped taking it. Ask me to set it up again.
      </p>
    );
  if (watch.status === "paused")
    return <p className="mt-0.5 text-caption text-ink-2">{by}, paused</p>;
  if (watch.lastFiredAt && isToday(watch.lastFiredAt))
    return <p className="mt-0.5 text-caption font-medium text-ink">{by}, spoke up today</p>;
  return (
    <p className="mt-0.5 text-caption text-ink-2">
      {watch.lastFiredAt
        ? `${by}, last spoke up ${spokeAt(watch.lastFiredAt)}`
        : `Watched by ${by}`}
    </p>
  );
}

function DeleteWatch({ watch }: { readonly watch: AutomationWire }) {
  const remove = useDeleteWatch();
  return (
    <button
      type="button"
      onClick={() => remove.mutate(watch.id)}
      aria-label={`Delete: ${watch.description}`}
      className={buttonVariants({ variant: "ghost", size: "icon-xs", className: "-mr-1" })}
    >
      <Trash2 aria-hidden />
    </button>
  );
}

function WatchSwitch({ watch }: { readonly watch: AutomationWire }) {
  const setPaused = useSetWatchPaused();
  return (
    <Switch
      checked={watch.status === "active"}
      onCheckedChange={(checked) => setPaused.mutate({ id: watch.id, paused: !checked })}
      aria-label={`${watch.status === "active" ? "Pause" : "Resume"}: ${watch.description}`}
      className="mt-0.5 flex-none"
    />
  );
}
