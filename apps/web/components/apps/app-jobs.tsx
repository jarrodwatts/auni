import { listed, type AppJob, type AppWire } from "@auni/shared";
import { ArrowRight, BellRing, Check } from "lucide-react";
import { Fragment } from "react";

import { LogoImage, NoMark } from "@/components/brand/marks";
import { Group, Tip } from "@/components/page/page";

import { Section } from "./sheet-section";

/**
 * One step of a job's scene, drawn as the real thing it is, with its whole sentence one hover
 * away (`says`): the owner's words as their bubble, a card as a tiny card with its hold, a
 * token's or a network's own logo, a figure as Auni shows one, a done tick, or a ping.
 */
type Step = { readonly says: string } & (
  | { readonly kind: "words"; readonly words: string }
  /** A card, with the trade it shows (from one coin to another) when it shows one. */
  | { readonly kind: "card"; readonly trade?: readonly [string, string] }
  | { readonly kind: "logo"; readonly src: string }
  | { readonly kind: "figure"; readonly figure: string }
  | { readonly kind: "done" }
  | { readonly kind: "ping" }
);

/**
 * Each job an app can do for Auni itself: its name over the apps that do it, and the job as a
 * scene of two steps, what goes in and what comes out, the app itself the arrow between them
 * (its logo is the sheet's, above, said once).
 */
export const JOBS: Record<
  AppJob,
  {
    /** Its name over the apps that do it in Apps, and over its scene: "Trades". */
    readonly short: string;
    /** The job said after "Also", for an app shown under another of its jobs: "prices tokens". */
    readonly does: string;
    readonly scene: (name: string) => readonly [Step, Step];
  }
> = {
  thinks: {
    short: "Thinks",
    does: "thinks",
    scene: (name) => [
      { kind: "words", words: "How am I doing?", says: "You say something to Auni" },
      { kind: "card", says: `${name} thinks it through, and Auni answers or puts a card to you` },
    ],
  },
  keys: {
    short: "Keys",
    does: "keeps your keys",
    scene: (name) => [
      { kind: "card", says: "You allow a move on its card" },
      { kind: "done", says: `${name} signs exactly what the card showed, and only then` },
    ],
  },
  trades: {
    short: "Trades",
    does: "routes trades",
    scene: (name) => [
      { kind: "words", words: "Buy MON", says: "You ask for a swap or a stock" },
      {
        kind: "card",
        trade: ["/brand/tokens/usdc.svg", "/brand/tokens/mon.png"],
        says: `${name} quotes it, and the best price goes on your card`,
      },
    ],
  },
  moves: {
    short: "Moves cash",
    does: "moves cash",
    scene: (name) => [
      { kind: "logo", src: "/brand/chains/base.svg", says: "Your cash is on one network" },
      {
        kind: "logo",
        src: "/brand/chains/monad.svg",
        says: `${name} carries it to the one it's needed on`,
      },
    ],
  },
  prices: {
    short: "Prices",
    does: "prices tokens",
    scene: (name) => [
      { kind: "logo", src: "/brand/tokens/usdc.svg", says: "A token in your wallet" },
      { kind: "figure", figure: "$1.00", says: `${name} names it and says what it's worth` },
    ],
  },
  watches: {
    short: "Watches",
    does: "watches the market",
    scene: (name) => [
      { kind: "words", words: "Tell me if BTC drops", says: "You ask Auni to watch for something" },
      { kind: "ping", says: `${name} keeps watching, and Auni tells you when it happens` },
    ],
  },
};

/**
 * What an app does for Auni itself, in one stage: each job a part, its name over its scene in
 * the middle, the scene two steps with an arrow between. The other apps that do the same job are
 * in Apps, behind the scenes, not here. One that another app is doing the job of says who, in
 * place of a scene that isn't playing.
 *
 *   +-------------------------------------+
 *   |               Trades                |
 *   |      ( Buy MON )  ->  [card]        |
 *   |-------------------------------------|
 *   |               Prices                |
 *   |        (usdc)  ->  $1.00            |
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
          className="flex flex-col items-center gap-4 px-4 pt-4 pb-5 text-center"
        >
          <h3 className="text-caption font-medium text-ink-2">{JOBS[job].short}</h3>
          <ol className="flex items-center justify-center gap-4">
            {JOBS[job].scene(app.name).map((step, at) => (
              <Fragment key={step.says}>
                {at > 0 ? (
                  <li aria-hidden className="grid place-items-center text-ink-3">
                    <ArrowRight className="size-4" />
                  </li>
                ) : null}
                <Tip tip={step.says}>
                  <li tabIndex={0} className="flex h-12 items-center rounded-inner focus-ring">
                    <StepPicture step={step} />
                    <span className="sr-only">{step.says}</span>
                  </li>
                </Tip>
              </Fragment>
            ))}
          </ol>
          {/* How it stands now: the login it thinks on, when its limit lifts. */}
          {index === 0 && app.standing ? (
            <p className="text-caption text-ink-2">{app.standing}</p>
          ) : null}
          {job === "thinks" && rule ? <p className="text-caption text-ink-2">{rule}</p> : null}
        </section>
      ))}
    </Group>
  );
}

/** A step as the thing itself, small, on the stage's wash. */
function StepPicture({ step }: { readonly step: Step }) {
  switch (step.kind) {
    case "words":
      // The owner's bubble, raised out of the wash as a field there is.
      return (
        <span aria-hidden className="rounded-field bg-raised px-3 py-1.5 text-ui text-ink">
          {step.words}
        </span>
      );
    case "card":
      // A card: what it moves (a line of words, or one coin to another) over its hold, the main
      // action's ink pill.
      return (
        <span
          aria-hidden
          className="flex h-12 w-16 flex-col justify-end gap-1.5 rounded-inner bg-raised p-2"
        >
          {step.trade ? (
            <span className="flex items-center justify-center gap-1 text-ink-3">
              <LogoImage src={step.trade[0]} size={14} fallback={<NoMark size={14} />} />
              <ArrowRight className="size-2.5" strokeWidth={2.5} />
              <LogoImage src={step.trade[1]} size={14} fallback={<NoMark size={14} />} />
            </span>
          ) : (
            <span className="h-1.5 w-2/3 rounded-full bg-ink/15" />
          )}
          <span className="h-2.5 w-full rounded-full bg-ink" />
        </span>
      );
    case "logo":
      return (
        <span aria-hidden className="flex">
          <LogoImage src={step.src} size={36} fallback={<NoMark size={36} />} />
        </span>
      );
    case "figure":
      return (
        <span aria-hidden className="text-title font-medium text-ink tabular-nums">
          {step.figure}
        </span>
      );
    case "done":
      return (
        <span aria-hidden className="grid size-9 place-items-center rounded-full bg-ink text-paper">
          <Check className="size-4.5" strokeWidth={2.5} />
        </span>
      );
    case "ping":
      return (
        <span
          aria-hidden
          className="grid size-9 place-items-center rounded-full bg-raised text-ink"
        >
          <BellRing className="size-4.5" />
        </span>
      );
  }
}
