import { listed, type AppJob, type AppWire } from "@auni/shared";
import { ArrowRight, BellRing, Check } from "lucide-react";
import { Fragment } from "react";

import { LogoImage, NoMark } from "@/components/brand/marks";
import { Group, Tip } from "@/components/page/page";

import { Section } from "./sheet-section";

/**
 * One step of a job's scene, drawn as the real thing it is, with its whole sentence one hover
 * away (`says`): the owner's words, quoted as said; a card as a tiny card with its hold; a token
 * or a network as its own logo and name, with its price when the step is a price; a done tick;
 * or a ping.
 */
type Step = { readonly says: string } & (
  | { readonly kind: "words"; readonly words: string }
  | { readonly kind: "card" }
  | { readonly kind: "coin"; readonly src: string; readonly name: string; readonly price?: string }
  | { readonly kind: "done" }
  | { readonly kind: "ping" }
);

const USDC = "/brand/tokens/usdc.svg";

/**
 * Each job an app can do for Auni itself: its name over the apps that do it, and the job as a
 * scene: what goes in and what comes out, the app itself the arrow between them (its logo is the
 * sheet's, above, said once), or one thing it gives, a token's price.
 */
export const JOBS: Record<
  AppJob,
  {
    /** Its name over the apps that do it in Apps, and over its scene: "Trades". */
    readonly short: string;
    /** The job said after "Also", for an app shown under another of its jobs: "prices tokens". */
    readonly does: string;
    readonly scene: (name: string) => readonly Step[];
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
      { kind: "coin", src: USDC, name: "USDC", says: "You ask for a swap or a stock" },
      {
        kind: "coin",
        src: "/brand/tokens/mon.png",
        name: "MON",
        says: `${name} quotes it, and the best price goes on your card`,
      },
    ],
  },
  moves: {
    short: "Moves cash",
    does: "moves cash",
    scene: (name) => [
      {
        kind: "coin",
        src: "/brand/chains/base.svg",
        name: "Base",
        says: "Your cash is on one network",
      },
      {
        kind: "coin",
        src: "/brand/chains/monad.svg",
        name: "Monad",
        says: `${name} carries it to the one it's needed on`,
      },
    ],
  },
  prices: {
    short: "Prices",
    does: "prices tokens",
    scene: (name) => [
      {
        kind: "coin",
        src: USDC,
        name: "USDC",
        price: "$1.00",
        says: `${name} names a token in your wallet and says what it's worth`,
      },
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
 * the middle (the sheet is read only, so all of it is on the hero's one axis), the scene its
 * steps with an arrow between. The other apps that do the same job are in Apps, behind the
 * scenes, not here. One that another app is doing the job of says who, in place of a scene that
 * isn't playing.
 *
 *   +-------------------------------------+
 *   |               Trades                |
 *   |      (usdc) USDC  ->  (mon) MON      |
 *   |-------------------------------------|
 *   |               Prices                |
 *   |          (usdc) USDC  $1.00          |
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
          <ol className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {JOBS[job].scene(app.name).map((step, at) => (
              <Fragment key={step.says}>
                {at > 0 ? (
                  <li aria-hidden className="grid place-items-center text-ink-3">
                    <ArrowRight className="size-4" />
                  </li>
                ) : null}
                <Tip tip={step.says}>
                  <li tabIndex={0} className="flex min-h-10 items-center rounded-inner focus-ring">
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
      // What the owner says, quoted as said: an example, never a pill that looks pressable.
      return (
        <span aria-hidden className="text-body font-medium text-ink sm:text-ui">
          &ldquo;{step.words}&rdquo;
        </span>
      );
    case "card":
      // A card: a line of what it moves over its hold, the main action's ink pill.
      return (
        <span
          aria-hidden
          className="flex w-20 flex-col gap-1.5 rounded-inner bg-raised p-1.5 shadow-knob"
        >
          <span className="mx-1 mt-1 h-1.5 w-1/2 rounded-full bg-ink/15" />
          <span className="grid h-5 place-items-center rounded-full bg-ink text-caption font-medium text-paper">
            Hold
          </span>
        </span>
      );
    case "coin":
      return (
        <span aria-hidden className="flex items-center gap-2">
          <LogoImage src={step.src} size={28} fallback={<NoMark size={28} />} />
          <span className="text-body font-medium text-ink sm:text-ui">{step.name}</span>
          {step.price ? (
            <span className="ms-2 text-body font-medium text-ink tabular-nums sm:text-ui">
              {step.price}
            </span>
          ) : null}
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
