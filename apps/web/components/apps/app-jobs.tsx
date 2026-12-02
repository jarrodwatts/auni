import { listed, type AppJob, type AppWire } from "@auni/shared";
import { ArrowRight, BellRing, Check } from "lucide-react";
import { Fragment } from "react";

import { LogoImage, NoMark } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";

import { Section } from "./sheet-section";

/**
 * One step of a job's scene, drawn as the real thing it is, with its whole sentence one hover
 * away (`says`): the owner's words, quoted as said; a card as a tiny card with its hold; a token
 * or a network as its own logo and name, or a token's price as its pair ("MON/USD": never a
 * figure, which on a still scene would be made up, and go stale); a done tick; or a ping.
 */
type Step = { readonly says: string } & (
  | { readonly kind: "words"; readonly words: string }
  | { readonly kind: "card" }
  | { readonly kind: "coin"; readonly src: string; readonly name: string }
  | { readonly kind: "done" }
  | { readonly kind: "ping" }
);

const USDC = "/brand/tokens/usdc.svg";
const MON = "/brand/tokens/mon.png";

/**
 * Each job an app can do for Auni itself: its name over the apps that do it, and the job as a
 * scene: what goes in and what comes out, the app itself the arrow between them (its logo is the
 * sheet's, above, said once).
 */
export const JOBS: Record<
  AppJob,
  {
    /** Its name over the apps that do it in Apps, and beside its scene: "Swaps". */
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
    // Not "Trades", which read as the owner's own trades (2026-12-02, Halo council).
    short: "Swaps",
    does: "routes trades",
    scene: (name) => [
      { kind: "coin", src: USDC, name: "USDC", says: "You ask for a swap or a stock" },
      {
        kind: "coin",
        src: MON,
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
    // A token's price as its pair, one step: USDC's own $1.00 said nothing, and MON -> $ wore the
    // swap's arrow, so it read as a second swap (2026-12-02, Halo council rounds 3 and 4).
    scene: (name) => [
      { kind: "coin", src: MON, name: "MON/USD", says: `${name} says what a token is worth` },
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
 * What an app does for Auni itself, in one stage, a row for each job: its scene, the steps with
 * an arrow between, carries the row, and the job's name stands just before it in quieter ink,
 * the names one column as wide as the longest, so each name sits by its own scene (2026-12-02,
 * Halo council: a centred heading over a centred scene, twice, stood tall and read as a settings
 * page; apps-2 round 1: a name at the start and its scene at the far end read as a stretched
 * settings table). Each row's own space parts it from the next, so no hairline does. The other
 * apps that do the same job are in Apps, behind the scenes, not here. One that another app is
 * doing the job of says who, in place of a scene that isn't playing.
 *
 *   | Swaps    (usdc) USDC  ->  (mon) MON      |
 *   | Prices   (mon) MON/USD                   |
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
    <div className="grid min-w-0 grid-cols-[auto_1fr] gap-x-6 overflow-hidden rounded-stage wash-surface px-4 py-2">
      {app.jobs.map((job, index) => (
        <section
          key={job}
          aria-label={JOBS[job].short}
          className="col-span-2 grid grid-cols-subgrid items-center gap-y-1 py-2"
        >
          <h3 className="text-body font-medium text-ink-2 sm:text-ui">{JOBS[job].short}</h3>
          <ol className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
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
            <p className="col-start-2 text-caption text-ink-2">{app.standing}</p>
          ) : null}
          {job === "thinks" && rule ? (
            <p className="col-start-2 text-caption text-ink-2">{rule}</p>
          ) : null}
        </section>
      ))}
    </div>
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
          <LogoImage src={step.src} size={24} fallback={<NoMark size={24} />} />
          <span className="text-body font-medium text-ink sm:text-ui">{step.name}</span>
        </span>
      );
    case "done":
      return (
        <span aria-hidden className="grid size-7 place-items-center rounded-full bg-ink text-paper">
          <Check className="size-4" strokeWidth={2.5} />
        </span>
      );
    case "ping":
      return (
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-full bg-raised text-ink shadow-knob"
        >
          <BellRing className="size-4" />
        </span>
      );
  }
}
