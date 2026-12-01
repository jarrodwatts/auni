"use client";

import { appListing, type AppWire } from "@auni/shared";
import { ArrowDown, ArrowUp, Ellipsis, Flag, MessageCircle, Power } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { AssetLogo } from "@/components/brand/marks";
import { BrainRow } from "@/components/brains/brain-row";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { buttonVariants } from "@/components/ui/button";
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
import { DecisionPanel, SwitchRow, TurnFailed, useTurning } from "./app-switch";
import { Section } from "./sheet-section";

/**
 * One app, opened from Apps, as Halo's one panel: in the middle of the screen, or up from the
 * bottom on a phone, as tall as what it holds. At its top, in the middle, the app's logo and name,
 * what the owner has there and the one row of what to do with it (the two ways money moves, or
 * the keys it still needs to trade); then, left, one stage for each thing there is: what keeps
 * going wrong for it, what is held there, the one thing to ask Auni about it, what it does for
 * Auni itself as scenes, and its switch. Reporting a problem, and turning off one that can't
 * trade yet, wait in its menu, in the corner across from its close. What it does is read aloud,
 * never written under its name.
 *
 * While its switch asks something (off, or why not yet), the sheet is only the app, its money
 * and that: the ways to move money and the question step aside.
 *
 *   (⋯)                                  (×)
 *                   [logo]
 *                  Its name
 *                 $1,523.49
 *     [ ↓ Put money in ] [ ↑ Bring cash back ]
 *   | (o) Cash                         $950.15 |
 *   | (o) BTC 3x long                  $573.34 |
 *   ( 💬 What is funding costing me? )
 *   | (⏻) Its name                        (==) |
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
  // An app that only waits for a key opens with the cursor in its field, where there is a
  // keyboard already: on a phone that would throw one up over the sheet.
  const firstKey = useRef<HTMLInputElement>(null);
  const onlyKeys = keysFirst(app);
  // The moment its last key went in, said once, while this sheet stays open.
  const [connected, setConnected] = useState(false);
  const money = moneyInOut(app);
  const { busy, start } = useStartConversation();
  const { openReport } = useAppDialogs();
  // The chat a tap starts takes the place of this page, and the sheet goes with it.
  const ask = (prompt: string) => void start(prompt);
  const turning = useTurning(app, name);
  const { decision } = turning;
  const place = switchPlace(app);
  const keysLater = keysNeeded(app).length > 0 && !onlyKeys;
  // What is held there is listed as rows, unless it is the account itself (a word above).
  const rows = !word && app.account?.usd !== null && (app.account?.holdings.length ?? 0) > 0;
  // Why it must stay on sits under what is held there, which is the why.
  const refusedHere = decision?.kind === "refused" && rows;
  const panel = decision ? (
    <DecisionPanel decision={decision} turning={turning} busy={busy} onAsk={ask} />
  ) : null;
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
        <SheetMenu
          name={name}
          onTurnOff={place === "menu" && !decision ? () => turning.flip(false) : null}
          onReport={() => openReport({ app: app.id })}
        />
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <header className="flex flex-col items-center px-8 pt-2 text-center">
            <AppMark id={app.id} name={name} size={56} />
            <DialogTitle className="mt-4">{name}</DialogTitle>
            {app.does ? (
              <DialogDescription className="sr-only">{app.does}</DialogDescription>
            ) : null}
            {holds ? (
              <p className="mt-1">
                <span className="sr-only">You have </span>
                <Money value={formatUsd(usd)} className="text-money" />
              </p>
            ) : null}
            {word ? <AccountWord word={word.word} detail={word.detail} /> : null}
          </header>

          {/* What to do with the money there: the two ways it moves, or, until it can trade,
              the keys it needs. Neither while the switch asks something. */}
          {decision ? null : keysLater ? (
            <AddKeys app={app} onSaved={() => setConnected(true)} />
          ) : money ? (
            <MoneyWays money={money} busy={busy} name={name} onAsk={ask} />
          ) : null}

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
          {app.account && !word ? (
            <Holdings app={app}>{refusedHere ? panel : null}</Holdings>
          ) : null}
          <AutoHeight className="has-[>div:empty]:hidden">
            {connected && keysNeeded(app).length === 0 ? <KeysSaved app={app} /> : null}
            {onlyKeys ? (
              <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setConnected(true)} />
            ) : null}
          </AutoHeight>
          {app.pairing ? <AppPairing app={app} name={name} /> : null}
          {question && !decision ? (
            <AskPill
              title={question.title}
              busy={busy}
              onAsk={() => ask(question.prompt)}
              className={connected ? "auni-stagger-in" : undefined}
            />
          ) : null}
          {/* One Auni's own work runs on says what that work is, as scenes. */}
          {app.canSwitch ? null : <AppJobs app={app} apps={apps} whichBrain={whichBrain} />}
          <AppSettings app={app} settingsFile={settingsFile} />
          {place === "row" || (decision && !refusedHere) ? (
            <Group>
              <AutoHeight>
                {decision && !refusedHere ? (
                  panel
                ) : (
                  <SwitchRow app={app} name={name} turning={turning} locked={refusedHere} />
                )}
                <TurnFailed turning={turning} />
              </AutoHeight>
            </Group>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The sheet's menu, a quiet disc in the corner across from its close: what the owner rarely
 * needs here, so it never takes a line of the sheet. Reporting a problem with the app, and, for
 * one that can't trade until its keys are in, turning it off.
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

/** What the money there is, under it, when it is the account itself: "Savings", what it's held as one tap away. */
function AccountWord({ word, detail }: { readonly word: string; readonly detail: string }) {
  return (
    <Tip tip={detail}>
      <span tabIndex={0} className="mt-1 rounded-full text-ui text-ink-2 focus-ring">
        {word}
        <span className="sr-only">, {detail}</span>
      </span>
    </Tip>
  );
}

/**
 * The two ways money moves, under the amount: each a wash pill that asks Auni for it where the
 * app has a move for that, as equal halves. A way the app words instead (how a buy spends its
 * cash) is the same pill, its words one tap away. While something is in the way (its keys, its
 * switch), they don't show.
 *
 *   [ ↓ Put money in ] [ ↑ Bring cash back ]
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
  if (money.blocked || (!money.in && !money.out)) return null;
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2.5">
      <Way
        way={money.in}
        busy={busy}
        icon={<ArrowDown aria-hidden />}
        label="Put money in"
        onAsk={() => onAsk(`I want to put money into ${name}.`)}
      />
      <Way
        way={money.out}
        busy={busy}
        icon={<ArrowUp aria-hidden />}
        label="Bring cash back"
        onAsk={() => onAsk(`I want to bring cash back from ${name}.`)}
      />
    </div>
  );
}

/** One direction money moves, as a wash pill that asks Auni for it, or holds the app's words on it. */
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
  const look = buttonVariants({ variant: "secondary", className: "w-full" });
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

/**
 * What the owner has there, from Auni's last reading: each thing held, as a row of its picture,
 * its name and its value. The sheet's big number is their total, so a lone holding doesn't say
 * it again: it says what it is instead ("Yes, 620 shares"), where its value would be; with
 * several, what each is (how much BTC) is one tap away. The sheet is the app's, so nothing says
 * where it's held, and a holding whose picture is the app's own logo, which the sheet wears
 * above, has none. `children` is a part under them: why the app must stay on.
 */
function Holdings({ app, children }: { readonly app: AppWire; readonly children?: ReactNode }) {
  const account = app.account!;
  if (account.usd === null)
    return (
      <p className="text-center text-ui text-ink-2">Couldn&apos;t read your balance just now.</p>
    );
  if (account.holdings.length === 0) return null;
  const own = appListing(app.id)?.logo;
  const many = account.holdings.length > 1;
  // Its line ends where it is held ("620 shares on <app>"), which this sheet is already.
  const here = ` on ${app.name}`;
  const hereless = (detail: string) =>
    detail.endsWith(here) ? detail.slice(0, -here.length) : detail;
  return (
    <Group aria-label="You have">
      {account.holdings.map((holding) => {
        const detail = hereless(holding.detail);
        const row = (
          <div
            key={holding.id}
            tabIndex={many ? 0 : undefined}
            className="flex min-h-14 min-w-0 items-center gap-3 px-4 py-2.5 focus-ring-inset"
          >
            {holding.logoUrl === own ? null : <AssetLogo holding={holding} size={32} />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-medium text-pretty text-ink sm:text-ui">
                {holding.name}
                {many ? <span className="sr-only">, {detail}</span> : null}
              </span>
              {many ? null : <span className="text-caption text-ink-2">{detail}</span>}
            </span>
            {many ? (
              <span className="flex-none text-body font-medium text-ink tabular-nums sm:text-ui">
                {formatUsd(holding.usdValue)}
              </span>
            ) : null}
          </div>
        );
        return many ? (
          <Tip key={holding.id} tip={detail}>
            {row}
          </Tip>
        ) : (
          row
        );
      })}
      {children}
    </Group>
  );
}

/**
 * The one thing to ask Auni about this app, as a pill of its own, unlike the rows of what is
 * held: a speech mark and its words, and a tap sends them as the first message of a new chat.
 *
 *   ( 💬 What is funding costing me? )
 */
function AskPill({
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
        "flex min-h-11 w-fit max-w-full cursor-pointer items-center gap-2.5 self-start rounded-full bg-wash ps-3.5 pe-4 text-left transition-[background-color,scale] duration-150 ease-standard focus-ring hover:bg-ink/8 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 sm:min-h-10",
        className,
      )}
    >
      <MessageCircle aria-hidden className="size-4 flex-none text-ink-2" />
      <span className="min-w-0 truncate text-body text-ink sm:text-ui">{title}</span>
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
