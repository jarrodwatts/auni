"use client";

import { appListing, type AppWire } from "@auni/shared";
import { Ellipsis, Flag, LoaderCircle, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { AssetLogo, NoMark } from "@/components/brand/marks";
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
 * wrong for it, what is held there (a row a line), what it does for Auni itself as a scene; at its
 * foot, where the thumb is, the one thing to do next (the keys it still needs to trade, turning
 * on one that's off, or money's two ways, Withdraw and Add money, as Money draws them), and under
 * it, as quiet words, Turn off: a confirm's other way, where a card's Decline and a delete's
 * Cancel stand (2026-12-03 council: Turn off hid in a menu that only some apps had). What to ask
 * Auni about it and reporting a problem with it wait in its menu, in the corner across from its
 * close, on every app's sheet alike. What it does is read aloud, never written under its name.
 *
 *   (⋯)                                  (×)
 *                   [logo]
 *                  Its name
 *                 $1,523.49
 *   | (o) Cash                         $950.15 |
 *   | (o) BTC 3x long                  $573.34 |
 *   [    Withdraw    ] [   Add money    ]
 *                  Turn off
 *
 * While its keys go in, they are the sheet: where to get them (under its name, or by the fields
 * when its money stands there), the fields at its foot, and its close the one way back. The
 * moment it comes on, Auni is glad beside its logo, and the line under its name says what
 * happened, clear of the money.
 *
 * While turning it off asks something (or says why not yet), the sheet is only that moment, in
 * a confirm's one shape (as a delete's): the logo, its title the question or what must happen
 * first, the one thing it is about (the money and where off leaves it, or the open position in
 * the way), the one thing to do as the pill and Keep on as quiet words under it; no close and no
 * menu, so there is one way back.
 *
 *                  [logo]                                  [logo]
 *              Turn off <app>?                       Close position first
 *                $4,000.00                  | (o) BTC 3x long          $573.34 |
 *              Stays in <app>
 *   [            Turn off             ]     [        Ask Auni to close        ]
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
  // Its close is the one way out of every moment it holds (asking about off, its keys open, the
  // moment it came on), so the sheet opens afresh: one closed while it asked opens on the app.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      turning.keep();
      setKeysOpen(false);
      setKeysIn(false);
      setSwitchedOn(false);
    }
  }
  // What is held there is listed as rows, unless it is the account itself (the big number alone).
  const held = !word && app.account?.usd !== null ? (app.account?.holdings ?? []) : [];
  // Why it must stay on is what is still open there, when Auni's own reading named it: then
  // those rows alone are the sheet, in place of its total and core's words (read aloud).
  const stillOpen = held.filter((holding) => !holding.cash);
  const closeFirst = decision?.kind === "refused" && decision.fix !== null;
  const blocker = closeFirst && stillOpen.length > 0;
  const holdings = blocker ? stillOpen : decision ? [] : held;
  // The decision's line sits under the amount it is about, as one unit with it; a refusal is
  // about no amount.
  const line = decision && !blocker ? decisionLine(decision) : null;
  const total = holds && decision?.kind !== "refused";
  // Asking about off, the title is the question; when positions must close first, it says so, so
  // the position under it reads as the reason (2026-12-02, Halo council, apps-2 round 2: "Turn off
  // <app>?" over a sheet with no Turn off).
  const title = !decision
    ? name
    : closeFirst
      ? stillOpen.length === 1
        ? "Close position first"
        : "Close positions first"
      : `Turn off ${name}?`;
  // The ways money moves, at the foot. Not while something is asked, nor while something is in
  // the way (its keys, it's off).
  const moves = money && !money.blocked && (money.in || money.out) ? money : null;
  // Off is the quiet words at the foot, but not while the app can't work until its key is in:
  // the key is the one thing to do then, as Settings has it.
  const turnOff = place === "menu" && !decision && !onlyKeys ? () => turning.flip(false) : null;
  const askAbout = question && !keying && !decision ? question : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        // Its round close at the top end, but while it asks about off: a confirm's way back is
        // the quiet Keep on under its answer, as a delete's Cancel is.
        showCloseButton={!decision}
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
        {/* Asking Auni about it, where there is something to ask, and reporting a problem: on
            every app's sheet but while it asks about off. */}
        {decision ? null : (
          <SheetMenu
            name={name}
            ask={
              askAbout ? { title: askAbout.title, busy, onAsk: () => ask(askAbout.prompt) } : null
            }
            onReport={() => openReport({ app: app.id })}
          />
        )}
        {/* On a phone its foot keeps the air its head has (the head's 8px over the sheet's own),
            so a field at its foot isn't pinched against the round corners. */}
        <div className="flex min-w-0 flex-col gap-5 max-sm:pb-2 sm:gap-6">
          <header className="flex flex-col items-center px-8 pt-2 text-center">
            <HeroMark app={app} glad={cameOn !== null && app.on} />
            <DialogTitle className="mt-4">{title}</DialogTitle>
            {cameOn ? <CameOn app={app} by={cameOn} /> : null}
            {/* Its key the whole sheet: where to get it, under its name, as a chat's key card
                says it in its own. With its money in the head, the fields say it instead, so
                nothing parts its name from its worth. */}
            {onlyKeys && keysFrom(app).link ? (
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
              <p
                aria-hidden
                className={cn(
                  "text-body text-pretty text-ink-2 sm:text-ui",
                  total ? "-mt-1" : "mt-1",
                )}
              >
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
            <Holdings holdings={holdings} totalShown={total} app={app} />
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
                  <AppKeysNeeded
                    app={app}
                    focusRef={firstKey}
                    getKey={!onlyKeys}
                    onSaved={() => setKeysIn(true)}
                  />
                ) : keysLater ? (
                  <AddKeys app={app} onOpen={() => setKeysOpen(true)} />
                ) : moves ? (
                  <MoneyWays money={moves} busy={busy} name={name} onAsk={ask} />
                ) : null}
              </AutoHeight>
              {turnOff ? (
                <Button
                  variant="ghost"
                  className="-mt-4 self-center text-ink-2 hover:text-ink sm:-mt-5"
                  disabled={turning.pending}
                  onClick={turnOff}
                  data-testid="app-turn-off"
                >
                  Turn off
                </Button>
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
 * needs here, so it never takes a line of the sheet. The one thing to ask Auni about the app (a
 * tap starts a new chat with it as its first message) and reporting a problem with it.
 */
function SheetMenu({
  name,
  ask,
  onReport,
}: {
  readonly name: string;
  readonly ask: {
    readonly title: string;
    readonly busy: boolean;
    readonly onAsk: () => void;
  } | null;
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
        {ask ? (
          <DropdownMenuItem onSelect={ask.onAsk} disabled={ask.busy} data-testid="app-ask">
            <MessageCircle aria-hidden />
            {ask.title}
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
 * again: it is that number's caption, its name (at most two lines) over what it is ("Yes, 620
 * shares"), at the size of a line under a figure. Its picture is its own; one that has none wears
 * its app's logo everywhere else, which on the app's own sheet, under that logo, said it twice
 * (apps-2 round 2), so here it has none: alone, its words have the row; among others, its
 * letter keeps the rows' edge. With a value, what each is (how much BTC) is one tap away. The
 * sheet is the app's, so nothing says where it's held.
 *
 *   | (o) Cash                         $950.15 |
 *   | (o) BTC 3x long                  $573.34 |
 *
 *   | Will the Fed cut rates in December?      |       a lone holding
 *   | Yes, 620 shares                          |
 */
function Holdings({
  holdings,
  totalShown,
  app,
}: {
  readonly holdings: readonly AppHolding[];
  /** The sheet's big number, their total, is over them. */
  readonly totalShown: boolean;
  /** Whose sheet: its name ends a holding's line ("620 shares on <app>"), its logo is the sheet's. */
  readonly app: Pick<AppWire, "id" | "name">;
}) {
  // Each says its value unless it is the total over it, said once.
  const valued = holdings.length > 1 || !totalShown;
  const here = ` on ${app.name}`;
  const hereless = (detail: string) =>
    detail.endsWith(here) ? detail.slice(0, -here.length) : detail;
  const sheetLogo = appListing(app.id)?.logo ?? null;
  return (
    <ul aria-label="You have" className="min-w-0 overflow-hidden rounded-stage wash-surface py-1">
      {holdings.map((holding) => {
        const detail = hereless(holding.detail);
        const ownPicture = holding.logoUrl !== null && holding.logoUrl !== sheetLogo;
        const row = valued ? (
          <div
            tabIndex={0}
            className="flex min-h-9 min-w-0 items-center gap-3 rounded-field focus-ring"
          >
            <span className="min-w-0 flex-1 text-body font-medium text-pretty text-ink sm:text-ui">
              {holding.name}
              <span className="sr-only">, {detail}</span>
            </span>
            <ListMoney
              value={formatUsd(holding.usdValue)}
              className="flex-none text-body sm:text-ui"
            />
          </div>
        ) : (
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="line-clamp-2 text-ui font-medium text-pretty text-ink">
              {holding.name}
            </span>
            <span className="text-caption text-pretty text-ink-2">{detail}</span>
          </span>
        );
        return (
          <li key={holding.id} className="flex min-w-0 items-center gap-3 px-4 py-2">
            {ownPicture ? (
              <AssetLogo holding={holding} size={32} />
            ) : valued ? (
              <NoMark size={32} name={holding.name} />
            ) : null}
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
