"use client";

import { appListing, type AppWire } from "@auni/shared";
import { Ellipsis, Flag, LoaderCircle, Power } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { AssetLogo } from "@/components/brand/marks";
import { BrainRow } from "@/components/brains/brain-row";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { GetKey } from "@/components/private-input/secret-input";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ListMoney, Money } from "@/components/ui/money";
import { useBrains } from "@/lib/data/brains";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-viewport";

import { AppJobs } from "./app-jobs";
import { AddKeys, AppKeysNeeded, AppSettings, CameOn, keysFrom } from "./app-keys";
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
import { DecisionAnswers, decisionLine, TurnFailed, useTurning, type Turning } from "./app-switch";
import { Section } from "./sheet-section";

/**
 * One app, opened from Apps, as Halo's one panel: in the middle of the screen, or up from the
 * bottom on a phone, as tall as what it holds. At its top, in the middle, the app's logo and name
 * and what the owner has there; then, left, one stage for each thing there is: what keeps going
 * wrong for it, what is held there (a row a line), what it does for Auni itself as scenes; at its
 * foot, where the thumb is, the one thing to do next (the keys it still needs to trade, turning
 * on one that's off, or money's two ways, Withdraw and Add money, as Money draws them), and under
 * it, as quiet words, the one thing to ask Auni about it. Turning it off, and reporting a problem
 * with it, wait in its menu, in the corner across from its close, the same on every app; one with
 * nothing in it, or that can't work until its key is in, has none. What it does is read aloud,
 * never written under its name.
 *
 *   (⋯)                                  (×)
 *                   [logo]
 *                  Its name
 *                 $1,523.49
 *   | (o) Cash                         $950.15 |
 *   | (o) BTC 3x long                  $573.34 |
 *   [    Withdraw    ] [   Add money    ]
 *            What is funding costing me?
 *
 * While its keys go in, they are the sheet: where to get them under its name, the fields at its
 * foot, and its close the one way back. The moment it comes on, Auni is glad beside its logo, and
 * the line under its name says what happened, clear of the money.
 *
 * While turning it off asks something (or says why not yet), the sheet is only that moment: its
 * title the question, the money it is about (the total and where off leaves it, under it, or the
 * open positions that keep it on and where the cash stays), the one thing to do and Keep on
 * under it. Its menu steps aside, and so does everything else but its close.
 *
 *                  [logo]                                  [logo]
 *              Turn off <app>?                        Turn off <app>?
 *                $4,000.00                  | (o) BTC 3x long          $573.34 |
 *              Stays in <app>                       Cash stays in <app>
 *   [            Turn off             ]     [      Ask Auni to close it      ]
 *                  Keep on                                Keep on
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
  // Keys one holding money waits on open in place of its main action, and are then the sheet.
  const [keysOpen, setKeysOpen] = useState(false);
  const keying = onlyKeys || (keysLater && keysOpen);
  useEffect(() => {
    if (keysOpen) firstKey.current?.focus();
  }, [keysOpen]);
  // The moment it came on while this sheet is open, said once with Auni glad: its last key went
  // in, or it went from off to on here and needs nothing more.
  const [keysIn, setKeysIn] = useState(false);
  const [wasOn, setWasOn] = useState(app.on);
  const [switchedOn, setSwitchedOn] = useState(false);
  if (app.on !== wasOn) {
    setWasOn(app.on);
    setSwitchedOn(app.on);
  }
  const cameOn =
    keysIn && keysNeeded(app).length === 0
      ? "keys"
      : switchedOn && app.needs.length === 0 && app.troubles.length === 0
        ? "switch"
        : null;
  const money = moneyInOut(app);
  const { busy, start } = useStartConversation();
  const { openReport } = useAppDialogs();
  // The chat a tap starts takes the place of this page, and the sheet goes with it.
  const ask = (prompt: string) => void start(prompt);
  const turning = useTurning(app, name);
  const { decision } = turning;
  // What is held there is listed as rows, unless it is the account itself (the big number alone).
  const held = !word && app.account?.usd !== null ? (app.account?.holdings ?? []) : [];
  // Why it must stay on is what is still open there, when Auni's own reading named it: then
  // those rows alone are the sheet, in place of its total and core's words (read aloud).
  const stillOpen = held.filter((holding) => !holding.cash);
  const blocker = decision?.kind === "refused" && decision.fix !== null && stillOpen.length > 0;
  const holdings = blocker ? stillOpen : decision ? [] : held;
  // The decision's line sits under the amount it is about; a refusal is about no amount.
  const line = decision && !blocker ? decisionLine(decision) : null;
  const total = holds && decision?.kind !== "refused";
  // Cash there, which the positions keeping it on leave where it is.
  const cashStays = blocker && held.some((holding) => holding.cash);
  // The ways money moves, at the foot. Not while something is asked, nor while something is in
  // the way (its keys, it's off).
  const moves = money && !money.blocked && (money.in || money.out) ? money : null;
  // Off waits in the menu, but not while the app can't work until its key is in: the key is the
  // one thing to do then, as Settings has it.
  const turnOff = place === "menu" && !decision && !onlyKeys ? () => turning.flip(false) : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        // One close rule for every app sheet, asking or not: its round close at the top end.
        showCloseButton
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
            <HeroMark app={app} glad={cameOn !== null && app.on} />
            {/* Asking about off, the title is the question, so what's under it is what off is
                about: the money and where it stays, or the position in the way. */}
            <DialogTitle className="mt-4">{decision ? `Turn off ${name}?` : name}</DialogTitle>
            {cameOn ? <CameOn app={app} by={cameOn} /> : null}
            {/* Its keys the sheet: where to get them, in the head, as a chat's key card says it
                in its own, on every app. */}
            {keying && keysFrom(app).link ? (
              <GetKey href={keysFrom(app).link!} many={keysFrom(app).many} className="mt-1" />
            ) : null}
            {app.does ? (
              <DialogDescription className="sr-only">{app.does}</DialogDescription>
            ) : null}
            {total ? (
              <p className="mt-1">
                <span className="sr-only">You have </span>
                <Money value={formatUsd(usd)} pad className="text-money" />
                {word ? (
                  <span className="sr-only">
                    , {word.word.toLowerCase()}, {word.detail}
                  </span>
                ) : null}
              </p>
            ) : null}
            {/* Read aloud with the answers, which take the focus as they open. */}
            {line ? (
              <p aria-hidden className="mt-1 text-body text-pretty text-ink-2 sm:text-ui">
                {line}
              </p>
            ) : null}
          </header>

          {decision ? null : (
            <>
              {app.jobs.includes("thinks") ? <BrainSection id={app.id} /> : null}
              {/* What keeps going wrong for it now comes before anything it could do. */}
              {app.troubles.length > 0 ? (
                <Group data-testid="app-troubles">
                  {app.troubles.map((trouble) => (
                    <Tip key={trouble.says} tip={trouble.says}>
                      <p
                        tabIndex={0}
                        className="flex items-center gap-3 px-4 py-3 focus-ring-inset"
                      >
                        <Auni mood="sorry" size={32} />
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
            </>
          )}
          {holdings.length > 0 ? (
            <div className="flex flex-col gap-3">
              <Holdings holdings={holdings} totalShown={total} name={name} />
              {cashStays ? (
                <p className="text-center text-body text-ink-2 sm:text-ui">Cash stays in {name}</p>
              ) : null}
            </div>
          ) : null}
          {decision ? (
            <DecisionAnswers
              decision={decision}
              turning={turning}
              busy={busy}
              onAsk={ask}
              says={
                decision.kind === "question"
                  ? `Turn ${name} off? ${decision.outcome}`
                  : decision.why
              }
              open={blocker ? stillOpen.length : undefined}
            />
          ) : (
            <>
              {app.pairing ? <AppPairing app={app} name={name} /> : null}
              {/* The one thing to do next, at the foot where the thumb is: turn it on, give the
                  keys it needs (the sheet's whole foot once opened), or move money; never two of
                  them, since money waits while the app is off or its keys are missing. */}
              <AutoHeight className="has-[>div:empty]:hidden">
                {place === "action" ? (
                  <TurnOn turning={turning} />
                ) : keying ? (
                  <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setKeysIn(true)} />
                ) : keysLater ? (
                  <AddKeys app={app} onOpen={() => setKeysOpen(true)} />
                ) : moves ? (
                  <MoneyWays money={moves} busy={busy} name={name} onAsk={ask} />
                ) : null}
              </AutoHeight>
              {question && !keying ? (
                <AskRow
                  title={question.title}
                  busy={busy}
                  onAsk={() => ask(question.prompt)}
                  className={cameOn ? "auni-stagger-in" : undefined}
                />
              ) : null}
              {/* One Auni's own work runs on says what that work is, as scenes. */}
              {app.canSwitch ? null : <AppJobs app={app} apps={apps} whichBrain={whichBrain} />}
              <AppSettings app={app} settingsFile={settingsFile} />
            </>
          )}
          <TurnFailed turning={turning} className="-mt-2 text-center" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The app's logo at the sheet's top, as every app's sheet wears it, faded while it's off. The
 * moment it comes on (`glad`), Auni is beside it, glad once (AUNI-MOMENTS: an app turning on,
 * 32px; the engine's glad hops and goes back to idle by itself), at the logo's foot on its far
 * side, so the logo keeps the sheet's middle and Auni is with the app it turned on, never under
 * the money (2026-12-02, Halo council, apps-2 round 1).
 *
 *            [logo](auni)
 */
function HeroMark({ app, glad }: { readonly app: AppWire; readonly glad: boolean }) {
  return (
    <span className="relative flex">
      <span className={cn("flex", !app.on && app.canSwitch && "opacity-55 grayscale")}>
        <AppMark id={app.id} name={app.name} size={56} />
      </span>
      {glad ? (
        <span className="absolute start-full bottom-0 ms-1">
          <Auni size={32} mood="glad" />
        </span>
      ) : null}
    </span>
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

/** An off app's one action, at the sheet's foot: turning it back on, at once, said in words alone. */
function TurnOn({ turning }: { readonly turning: Turning }) {
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={turning.pending}
      onClick={() => turning.flip(true)}
      data-testid="app-turn-on"
    >
      {turning.pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
      {turning.pending ? "Turning on" : "Turn on"}
    </Button>
  );
}

/**
 * Money's two ways at the sheet's foot, as every sheet's two actions are (DialogFooter): Withdraw
 * a wash pill, Add money the ink one on its right, in words alone, which say the way already
 * (2026-12-02, Halo council round 4: quiet words under Cash were the sheet's real actions drawn
 * as its quietest thing; apps-2 round 1: the arrows said it twice). Each asks Auni for it where
 * the app has a move for that; a way the app words instead (how a buy spends its cash) is the
 * same pill, its words one tap away.
 *
 *   [    Withdraw     ] [    Add money    ]
 */
function MoneyWays({
  money,
  busy,
  name,
  onAsk,
}: {
  readonly money: NonNullable<ReturnType<typeof moneyInOut>>;
  readonly busy: boolean;
  readonly name: string;
  readonly onAsk: (prompt: string) => void;
}) {
  return (
    <DialogFooter>
      <Way
        way={money.out}
        busy={busy}
        variant="secondary"
        label="Withdraw"
        onAsk={() => onAsk(`I want to bring cash back from ${name}.`)}
      />
      <Way
        way={money.in}
        busy={busy}
        variant="primary"
        label="Add money"
        onAsk={() => onAsk(`I want to put money into ${name}.`)}
      />
    </DialogFooter>
  );
}

/** One direction money moves, as a pill that asks Auni for it, or holds the app's words on it. */
function Way({
  way,
  busy,
  variant,
  label,
  onAsk,
}: {
  readonly way: MoneyWay;
  readonly busy: boolean;
  readonly variant: "primary" | "secondary";
  readonly label: string;
  readonly onAsk: () => void;
}) {
  if (!way) return null;
  if ("words" in way)
    return (
      <Tip tip={way.words}>
        <span tabIndex={0} className={buttonVariants({ variant, size: "lg" })}>
          {label}
          <span className="sr-only">. {way.words}</span>
        </span>
      </Tip>
    );
  return (
    <Button size="lg" variant={variant} disabled={busy || way.waits} onClick={onAsk}>
      {label}
    </Button>
  );
}

type AppHolding = NonNullable<AppWire["account"]>["holdings"][number];

/**
 * What the owner has there, from Auni's last reading: each thing held as a row of one line, its
 * picture, its name and, at its end, its value, the rows apart by their own space alone in the
 * one stage (2026-12-02, Halo council, apps-2 round 1: a hairline between two rows was one line
 * too many). The sheet's big number is their total, so a lone holding under it doesn't say it
 * again: its name leads and what it is ("Yes, 620 shares") is its second line, so a long name has
 * the row's whole width; its picture is what it is held in, the app's own logo where it has none
 * of its own, so every sheet's holdings look alike. With a value, what each is (how much BTC) is
 * one tap away. The sheet is the app's, so nothing says where it's held.
 *
 *   | (o) Cash                         $950.15 |
 *   | (o) BTC 3x long                  $573.34 |
 *
 *   | (o) Will the Fed cut rates in December?  |       a lone holding
 *   |     Yes, 620 shares                      |
 */
function Holdings({
  holdings,
  totalShown,
  name,
}: {
  readonly holdings: readonly AppHolding[];
  /** The sheet's big number, their total, is over them. */
  readonly totalShown: boolean;
  /** The app's, which a holding's line ends with ("620 shares on <app>") and this sheet says. */
  readonly name: string;
}) {
  // Each says its value unless it is the total over it, said once.
  const valued = holdings.length > 1 || !totalShown;
  const here = ` on ${name}`;
  const hereless = (detail: string) =>
    detail.endsWith(here) ? detail.slice(0, -here.length) : detail;
  return (
    <ul aria-label="You have" className="min-w-0 overflow-hidden rounded-stage wash-surface py-1">
      {holdings.map((holding) => {
        const detail = hereless(holding.detail);
        const row = (
          <div
            tabIndex={valued ? 0 : undefined}
            className="flex min-h-9 min-w-0 items-center gap-3 rounded-field focus-ring"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-medium text-pretty text-ink sm:text-ui">
                {holding.name}
                {valued ? <span className="sr-only">, {detail}</span> : null}
              </span>
              {valued ? null : (
                <span className="text-caption text-pretty text-ink-2">{detail}</span>
              )}
            </span>
            {valued ? (
              <ListMoney
                value={formatUsd(holding.usdValue)}
                className="flex-none text-body sm:text-ui"
              />
            ) : null}
          </div>
        );
        return (
          <li key={holding.id} className="flex min-w-0 items-center gap-3 px-4 py-2">
            <AssetLogo holding={holding} size={32} />
            <div className="flex min-w-0 flex-1 flex-col">
              {valued ? <Tip tip={detail}>{row}</Tip> : row}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The one thing to ask Auni about this app, under the sheet's action as quiet words in the
 * middle, as a card's Decline and a question's Keep on are: a tap starts a new chat with them as
 * its first message (2026-12-02, Halo council, apps-2 round 1: a row with a speech mark and a
 * chevron on the paper read as a stray list row under the pills).
 *
 *            What is funding costing me?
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
        "-my-2 mx-auto flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full px-4 py-2 text-center text-body font-medium text-pretty text-ink-2 transition-[background-color,color,scale] duration-150 ease-standard focus-ring hover:bg-hover hover:text-ink active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 sm:text-ui",
        className,
      )}
    >
      {title}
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
