import { listed, type AppJob, type AppWire } from "@auni/shared";
import {
  ArrowRight,
  BellRing,
  Coins,
  Eye,
  Hourglass,
  MessageCircle,
  MousePointerClick,
  PieChart,
  ReceiptText,
  Send,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Fragment } from "react";

import { Group, Tip } from "@/components/page/page";

import { AppMark } from "./app-mark";
import { Section } from "./sheet-section";

/**
 * One beat of a job's scene: what happens, behind a glyph, or behind the app's own mark, in a
 * word or two (`short`) with the whole of it one hover away (`says`).
 */
interface Beat {
  readonly icon: LucideIcon | "app";
  readonly short: string;
  readonly says: string;
}

/**
 * Each job an app can do for Auni itself: its name over the apps that do it, and the job as a
 * scene of three beats, what sets it off, what the app does, and what the owner sees.
 */
export const JOBS: Record<
  AppJob,
  {
    /** Its name over the apps that do it in Apps, and over its scene: "Trades". */
    readonly short: string;
    /** The job said after "Also", for an app shown under another of its jobs: "prices tokens". */
    readonly does: string;
    readonly scene: (name: string) => readonly [Beat, Beat, Beat];
  }
> = {
  thinks: {
    short: "Thinks",
    does: "thinks",
    scene: (name) => [
      { icon: MessageCircle, short: "You say", says: "You say something to Auni" },
      { icon: "app", short: "Thinks", says: `${name} thinks it through` },
      {
        icon: ReceiptText,
        short: "Auni answers",
        says: "Auni answers, or puts a card in front of you",
      },
    ],
  },
  keys: {
    short: "Keys",
    does: "keeps your keys",
    scene: (name) => [
      { icon: MousePointerClick, short: "You allow", says: "You allow a move on its card" },
      { icon: "app", short: "Signs", says: `${name} signs exactly what the card showed` },
      { icon: Send, short: "Money moves", says: "Only then does your money move" },
    ],
  },
  trades: {
    short: "Trades",
    does: "routes trades",
    scene: (name) => [
      { icon: MessageCircle, short: "You ask", says: "You ask for a swap or a stock" },
      { icon: "app", short: "Quotes", says: `Auni asks ${name} what it would cost` },
      {
        icon: ReceiptText,
        short: "Your card",
        says: "The best price Auni finds goes on your card",
      },
    ],
  },
  moves: {
    short: "Moves cash",
    does: "moves cash",
    scene: (name) => [
      {
        icon: Coins,
        short: "Cash moves",
        says: "Your cash is on one network and needed on another",
      },
      { icon: "app", short: "Carries it", says: `${name} carries it across` },
      { icon: Hourglass, short: "Lands", says: "Auni waits for it to land, then carries on" },
    ],
  },
  prices: {
    short: "Prices",
    does: "prices tokens",
    scene: (name) => [
      { icon: Wallet, short: "A token", says: "Auni finds a token in your wallet" },
      {
        icon: "app",
        short: "Names it",
        says: `Auni asks ${name} what it is and what it's worth`,
      },
      { icon: PieChart, short: "Its value", says: "You see it by name, with its current value" },
    ],
  },
  watches: {
    short: "Watches",
    does: "watches the market",
    scene: (name) => [
      { icon: Eye, short: "You ask", says: "You ask Auni to keep an eye on something" },
      { icon: "app", short: "Watches", says: `${name} keeps watching for it` },
      {
        icon: BellRing,
        short: "Auni tells you",
        says: "When it hits, Auni wakes up and tells you",
      },
    ],
  },
};

/**
 * What an app does for Auni itself, in one stage: each job a part, under its name, as three stops
 * left to right with the app in the middle (each stop's whole sentence one hover away). The other
 * apps that do the same job are in Apps, behind the scenes, not here. One that another app is
 * doing the job of says who, in place of a scene that isn't playing.
 *
 *   +-------------------------------------+
 *   | Trades                              |
 *   |   (o)   ->   [app]   ->   (o)       |
 *   | You ask     Quotes     Your card    |
 *   |-------------------------------------|
 *   | Prices ...                          |
 *   +-------------------------------------+
 */
export function AppJobs({
  app,
  apps,
  whichBrain,
}: {
  readonly app: AppWire;
  /** Every app in this Auni, to name the others that do the same job. */
  readonly apps: readonly AppWire[];
  /** Core's one sentence on which brain answers, said under a brain's scene. */
  readonly whichBrain: string | null;
}) {
  // A brain says the rule that picks it; any other app's job is plain from its scene.
  const rule = app.jobs.includes("thinks") ? whichBrain : null;
  if (!app.inUse) {
    const names = [
      ...new Set(
        apps
          .filter(
            (other) =>
              other.id !== app.id &&
              other.inUse &&
              other.jobs.some((job) => app.jobs.includes(job)),
          )
          .map(({ name }) => name)
          .toSorted((a, b) => a.localeCompare(b)),
      ),
    ];
    return (
      <Section title="Not in use">
        <p className="text-ui text-ink-2">
          {names.length > 1
            ? `${listed(names)} handle this right now.`
            : names.length === 1
              ? `${names[0]} handles this right now.`
              : "Another service handles this right now."}{" "}
          {rule ?? "Change which service Auni uses in your settings file."}
        </p>
      </Section>
    );
  }
  return (
    <Group>
      {app.jobs.map((job, index) => (
        <section
          key={job}
          aria-label={JOBS[job].short}
          className="flex flex-col gap-4 px-4 pt-3.5 pb-5"
        >
          <h3 className="text-caption font-medium text-ink-2">{JOBS[job].short}</h3>
          <ol className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start">
            {JOBS[job].scene(app.name).map((beat, step) => (
              <Fragment key={beat.says}>
                {step > 0 ? (
                  <li aria-hidden className="grid h-10 place-items-center text-ink-3">
                    <ArrowRight className="size-4" />
                  </li>
                ) : null}
                <Tip tip={beat.says}>
                  <li className="flex min-w-0 flex-col items-center gap-2 text-center text-caption text-ink-2">
                    {beat.icon === "app" ? (
                      <AppMark id={app.id} name={app.name} size={40} />
                    ) : (
                      <span
                        aria-hidden
                        className="grid size-10 place-items-center rounded-full bg-raised text-ink"
                      >
                        <beat.icon className="size-4.5" />
                      </span>
                    )}
                    <span className={beat.icon === "app" ? "font-medium text-ink" : undefined}>
                      {beat.short}
                      <span className="sr-only">: {beat.says}</span>
                    </span>
                  </li>
                </Tip>
              </Fragment>
            ))}
          </ol>
          {/* How it stands now: the login it thinks on, when its limit lifts. */}
          {index === 0 && app.standing ? (
            <p className="text-center text-caption text-ink-2">{app.standing}</p>
          ) : null}
          {job === "thinks" && rule ? (
            <p className="text-center text-caption text-ink-2">{rule}</p>
          ) : null}
        </section>
      ))}
    </Group>
  );
}
