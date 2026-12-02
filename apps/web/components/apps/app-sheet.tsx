"use client";

import { appListing, type AppWire } from "@auni/shared";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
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
import { GetKey } from "@/components/private-input/secret-input";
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
import { ListMoney, Money } from "@/components/ui/money";
import { useBrains } from "@/lib/data/brains";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-viewport";

import { AppJobs } from "./app-jobs";
import { AddKeys, AppKeysNeeded, AppSettings, keysFrom, KeysSaved } from "./app-keys";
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
 * and what the owner has there, with the ways money moves under it when there is no cash row to
 * hold them; then, left, one stage for each thing there is: what keeps going wrong for it, what is
 * held there (the ways money moves sit with the cash they move), what it does for Auni itself as
 * scenes; at its foot, where the thumb is, the one thing to do next as the ink pill (the keys it
 * still needs to trade, or turning on one that's off), and under it the one thing to ask Auni
 * about it. Turning it off, and reporting a problem with it, wait in its menu, in the corner
 * across from its close, the same on every app; one with nothing in it has none. What it does is
 * read aloud, never written under its name.
 *
 *   (⋯)                                  (×)
 *                   [logo]
 *                  Its name
 *                 $1,523.49
 *   | (o) Cash                         $950.15 |
 *   |     ↓ Add money   ↑ Withdraw              |
 *   |     ------------------------------------ |
 *   | (o) BTC 3x long                  $573.34 |
 *     💬  What is funding costing me?         ›
 *
 * While turning it off asks something (or says why not yet), the sheet is only that moment: the
 * app, the money it is about (the total and what off does to it, under it, or only the open
 * positions that keep it on), the one thing to do and Keep on under it, the one way back. Its
 * close and its menu step aside, and so does everything else.
 *
 *                   [logo]                                  [logo]
 *                  Its name                                Its name
 *                   $4,000                   | (o) BTC 3x long          $573.34 |
 *               Stays in <app>               [       Close to turn off        ]
 *   [            Turn off             ]                    Keep on
 *                  Keep on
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
  const held = !word && app.account?.usd !== null ? (app.account?.holdings ?? []) : [];
  // Why it must stay on is what is still open there, when Auni's own reading named it: then
  // those rows alone are the sheet, in place of its total and core's words (read aloud).
  const stillOpen = held.filter((holding) => !holding.cash);
  const blocker = decision?.kind === "refused" && decision.fix !== null && stillOpen.length > 0;
  const holdings = blocker ? stillOpen : decision ? [] : held;
  // The decision's line sits under the amount it is about; a refusal is about no amount.
  const line = decision && !blocker ? decisionLine(decision) : null;
  const total = holds && decision?.kind !== "refused";
  // The ways money moves, with the cash they move when there is a row of it, else under the
  // total. Not while something is asked.
  const cashRow = holdings.some((holding) => holding.cash);
  // While something is in the way (its keys, it's off), they don't show.
  const moves = money && !money.blocked && (money.in || money.out) ? money : null;
  const ways =
    moves && !decision ? (
      <MoneyWays money={moves} busy={busy} name={name} onAsk={ask} inRow={cashRow} />
    ) : null;
  const turnOff = place === "menu" && !decision ? () => turning.flip(false) : null;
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
            <span className={cn("flex", !app.on && app.canSwitch && "opacity-55 grayscale")}>
              <HeroMark app={app} />
            </span>
            <DialogTitle className="mt-4">{name}</DialogTitle>
            {/* Its keys the whole sheet: where to get them, in the head, as a chat's key card
                says it in its own. */}
            {onlyKeys && keysFrom(app).link ? (
              <GetKey href={keysFrom(app).link!} many={keysFrom(app).many} className="mt-1" />
            ) : null}
            {app.does ? (
              <DialogDescription className="sr-only">{app.does}</DialogDescription>
            ) : null}
            {total ? (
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
            {/* Read aloud with the answers, which take the focus as they open. */}
            {line ? (
              <p aria-hidden className="mt-1 text-body text-pretty text-ink-2 sm:text-ui">
                {line}
              </p>
            ) : null}
            {ways && !cashRow ? <div className="mt-3">{ways}</div> : null}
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
            <Holdings
              app={app}
              holdings={holdings}
              totalShown={total}
              ways={cashRow ? ways : null}
            />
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
              <AutoHeight className="has-[>div:empty]:hidden">
                {connected && keysNeeded(app).length === 0 ? <KeysSaved app={app} /> : null}
                {onlyKeys ? (
                  <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setConnected(true)} />
                ) : null}
              </AutoHeight>
              {app.pairing ? <AppPairing app={app} name={name} /> : null}
              {/* The one thing to do next, at the foot where the thumb is: turn it on, or give
                  the keys it needs to trade. */}
              {place === "action" ? (
                <TurnOn turning={turning} />
              ) : keysLater ? (
                <AddKeys app={app} onSaved={() => setConnected(true)} />
              ) : null}
              {question ? (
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
            </>
          )}
          <TurnFailed turning={turning} className="-mt-2 text-center" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The app's logo at the sheet's top, alone, as every app's sheet wears it: one Auni itself runs
 * on says so in its words ("Behind the scenes"), never with Auni's mark beside its logo, which
 * is Auni's alone.
 */
function HeroMark({ app }: { readonly app: AppWire }) {
  return <AppMark id={app.id} name={app.name} size={56} />;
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

/** An off app's one action, at the sheet's foot: turning it back on, at once. */
function TurnOn({ turning }: { readonly turning: Turning }) {
  return (
    <Button
      size="lg"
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
 * The two ways money moves, as quiet words with their arrows, as a card's Decline is: the ink
 * pill stays the sheet's one pill (2026-12-02, Halo council: white pills inside the cash row
 * doubled its height and read as two more main actions). Inside the cash row they move
 * (`inRow`), they start where its name does; under the total, they sit in the middle. Each asks
 * Auni for it where the app has a move for that; a way the app words instead (how a buy spends
 * its cash) is the same words, its own one tap away.
 *
 *   ↓ Add money   ↑ Withdraw      Money's own words and arrows, for the same two ways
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
  return (
    <div className={cn("flex items-center gap-5", inRow ? "pt-0.5" : "justify-center gap-6")}>
      <Way
        way={money.in}
        busy={busy}
        icon={<ArrowDown aria-hidden />}
        label="Add money"
        onAsk={() => onAsk(`I want to put money into ${name}.`)}
      />
      <Way
        way={money.out}
        busy={busy}
        icon={<ArrowUp aria-hidden />}
        label="Withdraw"
        onAsk={() => onAsk(`I want to bring cash back from ${name}.`)}
      />
    </div>
  );
}

/** A quiet action: ink-2 words with their icon, ink while pointed at, 44px to tap on a phone. */
const QUIET =
  "auni-touch-target inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full text-ui font-medium text-ink-2 transition-colors duration-150 ease-standard hover:text-ink focus-ring disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4";

/** One direction money moves, as quiet words that ask Auni for it, or hold the app's words on it. */
function Way({
  way,
  busy,
  icon,
  label,
  onAsk,
}: {
  readonly way: MoneyWay;
  readonly busy: boolean;
  readonly icon: ReactNode;
  readonly label: string;
  readonly onAsk: () => void;
}) {
  if (!way) return null;
  if ("words" in way)
    return (
      <Tip tip={way.words}>
        <span tabIndex={0} className={QUIET}>
          {icon}
          {label}
          <span className="sr-only">. {way.words}</span>
        </span>
      </Tip>
    );
  return (
    <button type="button" disabled={busy || way.waits} onClick={onAsk} className={QUIET}>
      {icon}
      {label}
    </button>
  );
}

type AppHolding = NonNullable<AppWire["account"]>["holdings"][number];

/**
 * What the owner has there, from Auni's last reading: each thing held as a row of its picture,
 * its name and, at its end, its value, the rows parted by a hairline from the words' edge. The
 * sheet's big number is their total, so a lone holding under it doesn't say it again: its end
 * says what it is instead ("Yes" over "620 shares"), and when its picture would be the app's own
 * logo, the sheet's already, it has none. With a value, what each is (how much BTC) is one tap
 * away. The
 * sheet is the app's, so nothing says where it's held. The ways money moves (`ways`) sit under
 * the cash they move, in its words' column.
 *
 *   | (o) Cash                         $950.15 |
 *   |     ↓ Add money   ↑ Withdraw              |
 *   |     ------------------------------------ |
 *   | (o) BTC 3x long                  $573.34 |
 */
function Holdings({
  app,
  holdings,
  totalShown,
  ways,
}: {
  readonly app: AppWire;
  readonly holdings: readonly AppHolding[];
  /** The sheet's big number, their total, is over them. */
  readonly totalShown: boolean;
  readonly ways: ReactNode;
}) {
  // Each says its value unless it is the total over it, said once.
  const valued = holdings.length > 1 || !totalShown;
  const waysAt = holdings.find((holding) => holding.cash)?.id;
  const own = appListing(app.id)?.logo;
  // Its line ends where it is held ("620 shares on <app>"), which this sheet is already.
  const here = ` on ${app.name}`;
  const hereless = (detail: string) =>
    detail.endsWith(here) ? detail.slice(0, -here.length) : detail;
  return (
    <ul aria-label="You have" className="min-w-0 overflow-hidden rounded-stage wash-surface">
      {holdings.map((holding, at) => {
        const detail = hereless(holding.detail);
        const pictured = valued || holding.logoUrl !== own;
        // A lone holding's end is what it is, its first part over the rest: "Yes" / "620 shares".
        const [lead, ...rest] = detail.split(", ");
        const row = (
          <div
            tabIndex={valued ? 0 : undefined}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-field focus-ring",
              // With the ways under it, the two lines are as tall as one row's picture and more.
              holding.id === waysAt && ways ? "min-h-5" : "min-h-9",
            )}
          >
            <span className="min-w-0 flex-1 text-body font-medium text-pretty text-ink sm:text-ui">
              {holding.name}
              {valued ? <span className="sr-only">, {detail}</span> : null}
            </span>
            {valued ? (
              <ListMoney
                value={formatUsd(holding.usdValue)}
                className="flex-none text-body sm:text-ui"
              />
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
          <li key={holding.id} className="relative flex min-w-0 items-center gap-3 px-4 py-2.5">
            {at > 0 ? (
              <span aria-hidden className="absolute inset-x-4 top-0 ms-11 h-px bg-hairline" />
            ) : null}
            {pictured ? <AssetLogo holding={holding} size={32} /> : null}
            <div className="flex min-w-0 flex-1 flex-col">
              {valued ? <Tip tip={detail}>{row}</Tip> : row}
              {holding.id === waysAt ? ways : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The one thing to ask Auni about this app, as a row of its own under the rest: a speech mark in
 * the logos' column, the words, and a chevron, since a tap goes on to a new chat with them as its
 * first message. On paper, never a stage: a wash row read as one more holding, or as a composer
 * with nothing in it (2026-12-02, Halo council).
 *
 *     💬  What is funding costing me?         ›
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
        "-my-1.5 flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-3 rounded-stage px-4 py-2 text-left transition-[background-color,scale] duration-150 ease-standard focus-ring hover:bg-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100",
        className,
      )}
    >
      <span aria-hidden className="grid size-8 flex-none place-items-center text-ink-2">
        <MessageCircle className="size-5" />
      </span>
      <span className="min-w-0 flex-1 text-body font-medium text-pretty text-ink sm:text-ui">
        {title}
      </span>
      <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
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
