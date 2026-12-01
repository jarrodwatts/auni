"use client";

import { appListing, type AppWire } from "@auni/shared";
import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  Flag,
  LoaderCircle,
  MessageCircle,
  Power,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { AssetLogo } from "@/components/brand/marks";
import { BrainRow } from "@/components/brains/brain-row";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Money } from "@/components/ui/money";
import { useBrains } from "@/lib/data/brains";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-viewport";

import { AppJobs } from "./app-jobs";
import { AddKeys, AppKeysNeeded, AppSettings, KeysSaved } from "./app-keys";
import { AppMark } from "./app-mark";
import { AppPairing } from "./app-pairing";
import {
  accountWord,
  keysFirst,
  keysNeeded,
  moneyInOut,
  switchPlace,
  waysToTry,
  type MoneyWay,
} from "./app-standing";
import { DecisionPanel, TurnFailed, useTurning, type Turning } from "./app-switch";
import { Section } from "./sheet-section";

/**
 * One app, opened from Apps, as Halo's one panel: in the middle of the screen, or up from the
 * bottom on a phone, as tall as what it holds. At its top, in the middle, the app's logo and name,
 * what the owner has there and the one thing to do next (the keys it still needs to trade, or
 * turning on one that's off); then, left, one stage for each thing there is: what keeps going
 * wrong for it, what is held there (the ways money moves sit with the cash they move), the one
 * thing to ask Auni about it, and what it does for Auni itself as scenes. Turning it off, and
 * reporting a problem with it, wait in its menu, in the corner across from its close, the same on
 * every app; one with nothing in it has none. What it does is read aloud, never written under
 * its name.
 *
 * While turning it off asks something (or says why not yet), the sheet is only the app, its money
 * and that: the ways money moves, the question and the menu step aside.
 *
 *   (⋯)                                  (×)
 *                   [logo]
 *                  Its name
 *                 $1,523.49
 *   | (o) Cash                         $950.15 |
 *   |     [ ↓ Put in   ] [ ↑ Take out  ]      |
 *   |------------------------------------------|
 *   | (o) BTC 3x long                  $573.34 |
 *   | (💬) What is funding costing me?        ↑ |
 */
export function AppSheet({
  app,
  apps,
  settingsFile,
  whichBrain,
  open,
  onOpenChange,
}: {
  readonly app: AppWire;
  /** Every app in this Auni, for the others that do the same job. */
  readonly apps: readonly AppWire[];
  /** Where the owner's settings file is, for a setting only that file changes. */
  readonly settingsFile: string;
  /** Which brain answers, said in a brain's sheet; null with only one brain. */
  readonly whichBrain: string | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const wide = useMediaQuery("(min-width: 640px)");
  const { name } = app;
  // The one thing to ask: its first question (a move belongs on a card of its own, never beside
  // a question), only while it's on and only once it works: one waiting on its keys comes once
  // they're in.
  const question = waysToTry(app, app.on ? (appListing(app.id)?.starts ?? []) : []).now.find(
    (way) => !way.moves,
  );
  const usd = app.account?.usd ?? null;
  const holds = usd !== null && Number(usd) >= 0.01;
  const word = accountWord(app);
  const place = switchPlace(app);
  // Off, the sheet's one action is turning it on; what it needs comes once it's on. An app that
  // only waits for a key opens with the cursor in its field, where there is a keyboard already:
  // on a phone that would throw one up over the sheet.
  const firstKey = useRef<HTMLInputElement>(null);
  const onlyKeys = keysFirst(app) && app.on;
  const keysLater = keysNeeded(app).length > 0 && !keysFirst(app) && app.on;
  // The moment its last key went in, said once, while this sheet stays open.
  const [connected, setConnected] = useState(false);
  const money = moneyInOut(app);
  const { busy, start } = useStartConversation();
  const { openReport } = useAppDialogs();
  // The chat a tap starts takes the place of this page, and the sheet goes with it.
  const ask = (prompt: string) => void start(prompt);
  const turning = useTurning(app, name);
  const { decision } = turning;
  // What is held there is listed as rows, unless it is the account itself (the big number alone).
  const holdings = !word && app.account?.usd !== null ? (app.account?.holdings ?? []) : [];
  // Why it must stay on sits under what is held there, which is the why: the positions still
  // open, marked on their rows, when Auni's own reading named them.
  const refusedHere = decision?.kind === "refused" && holdings.length > 0;
  const marked = refusedHere && decision.fix !== null && holdings.some((holding) => !holding.cash);
  const panel = decision ? (
    <DecisionPanel decision={decision} turning={turning} busy={busy} onAsk={ask} shown={marked} />
  ) : null;
  // The ways money moves, with the cash they move when there is a row of it, else under the
  // total. Not while something is asked.
  const cashRow = holdings.some((holding) => holding.cash);
  const ways =
    money && !decision ? (
      <MoneyWays money={money} busy={busy} name={name} onAsk={ask} inRow={cashRow} />
    ) : null;
  const turnOff = place === "menu" && !decision ? () => turning.flip(false) : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        data-testid="app-sheet"
        data-app={app.id}
        {...(app.does ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={(event) => {
          if (!(wide && onlyKeys && firstKey.current)) return focusDialogTitle(event);
          event.preventDefault();
          firstKey.current.focus();
        }}
        className="gap-0 overscroll-contain"
      >
        {/* Reporting a problem is offered where there is one; a sheet with nothing in its menu
            (one Auni runs on, working) has only its close. */}
        {turnOff || (app.troubles.length > 0 && !decision) ? (
          <SheetMenu name={name} onTurnOff={turnOff} onReport={() => openReport({ app: app.id })} />
        ) : null}
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <header className="flex flex-col items-center px-8 pt-2 text-center">
            <span className={cn("flex", !app.on && app.canSwitch && "opacity-55 grayscale")}>
              <AppMark id={app.id} name={name} size={56} />
            </span>
            <DialogTitle className="mt-4">{name}</DialogTitle>
            {app.does ? (
              <DialogDescription className="sr-only">{app.does}</DialogDescription>
            ) : null}
            {holds ? (
              <p className="mt-1">
                <span className="sr-only">You have </span>
                <Money value={formatUsd(usd)} className="text-money" />
                {word ? (
                  <span className="sr-only">
                    , {word.word.toLowerCase()}, {word.detail}
                  </span>
                ) : null}
              </p>
            ) : null}
          </header>

          {/* The one thing to do next: turn it on, or give the keys it needs to trade; else the
              ways money moves, when there is no cash row to hold them. None while something is
              asked. */}
          {decision ? null : place === "action" ? (
            <TurnOn turning={turning} />
          ) : keysLater ? (
            <AddKeys app={app} onSaved={() => setConnected(true)} />
          ) : cashRow ? null : (
            ways
          )}

          {app.jobs.includes("thinks") ? <BrainSection id={app.id} /> : null}
          {/* What keeps going wrong for it now comes before anything it could do. */}
          {app.troubles.length > 0 ? (
            <Group data-testid="app-troubles">
              {app.troubles.map((trouble) => (
                <Tip key={trouble.says} tip={trouble.says}>
                  <p tabIndex={0} className="flex items-center gap-3 px-4 py-3 focus-ring-inset">
                    <Auni state="oops" size={32} />
                    <span className="min-w-0 text-body font-medium text-ink sm:text-ui">
                      {trouble.short}
                      <span className="sr-only">. {trouble.says}</span>
                    </span>
                  </p>
                </Tip>
              ))}
            </Group>
          ) : null}
          {app.account && app.account.usd === null ? (
            <p className="text-center text-ui text-ink-2">
              Couldn&apos;t read your balance just now.
            </p>
          ) : null}
          {holdings.length > 0 ? (
            <Holdings app={app} holdings={holdings} open={marked} ways={ways}>
              {refusedHere ? panel : null}
            </Holdings>
          ) : null}
          <AutoHeight className="has-[>div:empty]:hidden">
            {connected && keysNeeded(app).length === 0 ? <KeysSaved app={app} /> : null}
            {onlyKeys ? (
              <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setConnected(true)} />
            ) : null}
          </AutoHeight>
          {app.pairing ? <AppPairing app={app} name={name} /> : null}
          {question && !decision ? (
            <AskRow
              title={question.title}
              busy={busy}
              onAsk={() => ask(question.prompt)}
              className={connected ? "auni-stagger-in" : undefined}
            />
          ) : null}
          {/* One Auni's own work runs on says what that work is, as scenes. */}
          {app.canSwitch ? null : <AppJobs app={app} apps={apps} whichBrain={whichBrain} />}
          <AppSettings app={app} settingsFile={settingsFile} />
          {decision && !refusedHere ? <Group>{panel}</Group> : null}
          <TurnFailed turning={turning} className="-mt-2 text-center" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The sheet's menu, a quiet disc in the corner across from its close: what the owner rarely
 * needs here, so it never takes a line of the sheet. Turning the app off, and reporting a
 * problem with it.
 */
function SheetMenu({
  name,
  onTurnOff,
  onReport,
}: {
  readonly name: string;
  readonly onTurnOff: (() => void) | null;
  readonly onReport: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="app-menu"
        className={cn(
          buttonVariants({ variant: "secondary", size: "icon-sm" }),
          "absolute start-4 top-4 text-ink-2",
        )}
      >
        <Ellipsis aria-hidden />
        <span className="sr-only">More for {name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {onTurnOff ? (
          <DropdownMenuItem onSelect={onTurnOff} data-testid="app-menu-off">
            <Power aria-hidden />
            Turn off
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={onReport} data-testid="app-report">
          <Flag aria-hidden />
          Report a problem
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** An off app's one action, in the hero's action place: turning it back on, at once. */
function TurnOn({ turning }: { readonly turning: Turning }) {
  return (
    <Button
      className="w-full"
      disabled={turning.pending}
      onClick={() => turning.flip(true)}
      data-testid="app-turn-on"
    >
      {turning.pending ? (
        <LoaderCircle aria-hidden className="animate-spin" />
      ) : (
        <Power aria-hidden />
      )}
      {turning.pending ? "Turning on" : "Turn on"}
    </Button>
  );
}

/**
 * The two ways money moves, as a matched pair of pills that ask Auni for it where the app has a
 * move for that, as equal halves. Inside the cash row they move (`inRow`), they are raised out of
 * its stage and start where its name does; under the total, they are wash pills. A way the app
 * words instead (how a buy spends its cash) is the same pill, its words one tap away. While
 * something is in the way (its keys, it's off), they don't show.
 *
 *   [ ↓ Put in ] [ ↑ Take out ]
 */
function MoneyWays({
  money,
  busy,
  name,
  onAsk,
  inRow,
}: {
  readonly money: NonNullable<ReturnType<typeof moneyInOut>>;
  readonly busy: boolean;
  readonly name: string;
  readonly onAsk: (prompt: string) => void;
  readonly inRow: boolean;
}) {
  if (money.blocked || (!money.in && !money.out)) return null;
  const look = inRow
    ? cn(buttonVariants({ variant: "secondary", size: "sm" }), "w-full", ON_WASH)
    : buttonVariants({ variant: "secondary", className: "w-full" });
  return (
    <div className={cn("grid auto-cols-fr grid-flow-col gap-2", inRow && "ms-11 mt-1 mb-1.5")}>
      <Way
        way={money.in}
        busy={busy}
        look={look}
        icon={<ArrowDown aria-hidden />}
        label="Put in"
        onAsk={() => onAsk(`I want to put money into ${name}.`)}
      />
      <Way
        way={money.out}
        busy={busy}
        look={look}
        icon={<ArrowUp aria-hidden />}
        label="Take out"
        onAsk={() => onAsk(`I want to bring cash back from ${name}.`)}
      />
    </div>
  );
}

/** A pill on a stage's wash: raised out of it, as a field there is. */
const ON_WASH = "bg-raised hover:bg-raised/70";

/** One direction money moves, as a pill that asks Auni for it, or holds the app's words on it. */
function Way({
  way,
  busy,
  look,
  icon,
  label,
  onAsk,
}: {
  readonly way: MoneyWay;
  readonly busy: boolean;
  readonly look: string;
  readonly icon: ReactNode;
  readonly label: string;
  readonly onAsk: () => void;
}) {
  if (!way) return null;
  if ("words" in way)
    return (
      <Tip tip={way.words}>
        <span tabIndex={0} className={look}>
          {icon}
          {label}
          <span className="sr-only">. {way.words}</span>
        </span>
      </Tip>
    );
  return (
    <button type="button" disabled={busy || way.waits} onClick={onAsk} className={look}>
      {icon}
      {label}
    </button>
  );
}

type AppHolding = NonNullable<AppWire["account"]>["holdings"][number];

/**
 * What the owner has there, from Auni's last reading: each thing held as a row of its picture,
 * its name and, at its end, its value. The sheet's big number is their total, so a lone holding
 * doesn't say it again: its end says what it is instead ("Yes" over "620 shares"); with several,
 * what each is (how much BTC) is one tap away. The sheet is the app's, so nothing says where it's
 * held. The ways money moves (`ways`) sit under the cash they move; `open` marks the positions
 * still open, which keep the app on; `children` is a part under them all: why it must stay on.
 *
 *   | (o) Cash                         $950.15 |
 *   |     [ ↓ Put in   ] [ ↑ Take out  ]      |
 *   | (o) BTC 3x long                  $573.34 |
 *   |     Open                                 |
 */
function Holdings({
  app,
  holdings,
  open,
  ways,
  children,
}: {
  readonly app: AppWire;
  readonly holdings: readonly AppHolding[];
  readonly open: boolean;
  readonly ways: ReactNode;
  readonly children?: ReactNode;
}) {
  const many = holdings.length > 1;
  const waysAt = holdings.find((holding) => holding.cash)?.id;
  // Its line ends where it is held ("620 shares on <app>"), which this sheet is already.
  const here = ` on ${app.name}`;
  const hereless = (detail: string) =>
    detail.endsWith(here) ? detail.slice(0, -here.length) : detail;
  return (
    <Group aria-label="You have">
      {holdings.map((holding) => {
        const detail = hereless(holding.detail);
        const isOpen = open && !holding.cash;
        // A lone holding's end is what it is, its first part over the rest: "Yes" / "620 shares".
        const [lead, ...rest] = detail.split(", ");
        const row = (
          <div
            tabIndex={many ? 0 : undefined}
            className="flex min-h-9 min-w-0 items-center gap-3 focus-ring-inset"
          >
            <AssetLogo holding={holding} size={32} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-medium text-pretty text-ink sm:text-ui">
                {holding.name}
                {many ? <span className="sr-only">, {detail}</span> : null}
              </span>
              {isOpen ? <span className="text-caption text-ink-2">Open</span> : null}
            </span>
            {many ? (
              <span className="flex-none text-body font-medium text-ink tabular-nums sm:text-ui">
                {formatUsd(holding.usdValue)}
              </span>
            ) : (
              <span className="flex flex-none flex-col items-end text-end">
                <span className="text-body font-medium text-ink sm:text-ui">{lead}</span>
                {rest.length > 0 ? (
                  <span className="text-caption text-ink-2 tabular-nums">{rest.join(", ")}</span>
                ) : null}
              </span>
            )}
          </div>
        );
        return (
          <div key={holding.id} className="px-4 py-2.5">
            {many ? <Tip tip={detail}>{row}</Tip> : row}
            {holding.id === waysAt ? ways : null}
          </div>
        );
      })}
      {children}
    </Group>
  );
}

/**
 * The one thing to ask Auni about this app, as a row of its own under what is held there and as
 * wide: a speech mark where a holding has its picture, the words, and the send arrow at its end.
 * A tap sends them as the first message of a new chat.
 *
 *   | (💬) What is funding costing me?        ↑ |
 */
function AskRow({
  title,
  busy,
  onAsk,
  className,
}: {
  readonly title: string;
  readonly busy: boolean;
  readonly onAsk: () => void;
  readonly className?: string | undefined;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onAsk}
      className={cn(
        "flex min-h-14 w-full min-w-0 cursor-pointer items-center gap-3 rounded-stage bg-wash px-4 py-2.5 text-left transition-[background-color,scale] duration-150 ease-standard focus-ring hover:bg-ink/8 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100",
        className,
      )}
    >
      <span
        aria-hidden
        className="grid size-8 flex-none place-items-center rounded-full bg-raised text-ink-2"
      >
        <MessageCircle className="size-4" />
      </span>
      <span className="min-w-0 flex-1 text-body text-pretty text-ink sm:text-ui">{title}</span>
      <ArrowUp aria-hidden className="size-4 flex-none text-ink-3" />
    </button>
  );
}

/**
 * A brain's sign-in, as first run shows it: installed or not, signed in or not, and the one thing
 * to do about it from here, on any device.
 */
function BrainSection({ id }: { readonly id: string }) {
  const brains = useBrains();
  const item = brains.data?.rows.find(({ row }) => row.id === id);
  if (!item) return null;
  return (
    <Section title="Sign-in">
      <ul>
        <BrainRow item={item} machine={brains.data!.machine} named={false} />
      </ul>
    </Section>
  );
}
