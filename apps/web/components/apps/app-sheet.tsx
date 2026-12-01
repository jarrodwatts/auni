"use client";

import { appListing, type AppWire } from "@auni/shared";
import { ArrowDownLeft, ArrowUp, ArrowUpRight, Flag } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { Auni } from "@/components/brand/auni";
import { AssetLogo } from "@/components/brand/marks";
import { BrainRow } from "@/components/brains/brain-row";
import { AutoHeight } from "@/components/motion/auto-height";
import { Group, Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { Money } from "@/components/ui/money";
import { useBrains } from "@/lib/data/brains";
import { formatUsd } from "@/lib/money";
import { useMediaQuery } from "@/lib/use-viewport";

import { AppJobs } from "./app-jobs";
import { AppKeysNeeded, AppSettings, KeysSaved, KeysToAdd } from "./app-keys";
import { AppMark } from "./app-mark";
import { AppPairing } from "./app-pairing";
import { keysFirst, keysNeeded, moneyInOut, waysToTry, type MoneyWay } from "./app-standing";
import { AppSwitch } from "./app-switch";
import { Section } from "./sheet-section";

/**
 * One app, opened from Apps, as Halo's one panel: in the middle of the screen, or up from the
 * bottom on a phone, as tall as what it holds. At its top, in the middle, the app's logo and name,
 * what the owner has there and the two ways money moves; then, left, one stage for each thing
 * there is: what keeps going wrong for it, what is held there, its keys, what to ask Auni (each
 * starts a chat), what it does for Auni itself as scenes, and its switch. What it does is read
 * aloud, never written under its name: its logo, its money and what to ask show it.
 *
 *                 [logo]
 *                Its name
 *               $1,523.49
 *     [ ↙ Put money in ] [ ↗ Bring cash back ]
 *   | (o) Cash                       $950.15 |
 *   | (o) BTC 3x long                $573.34 |
 *   | Long BTC with $50                  (↑) |
 *   | (⏻) On                            (==) |
 *              Report a problem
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
  // Ways to try it show only while it's on, and only those that work now: one waiting on its
  // keys comes once they're in.
  const ways = waysToTry(app, app.on ? (appListing(app.id)?.starts ?? []) : []).now;
  const usd = app.account?.usd ?? null;
  const holds = usd !== null && Number(usd) >= 0.01;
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
  const switches = app.canSwitch && !onlyKeys;
  const keysLater = keysNeeded(app).length > 0 && !onlyKeys;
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
            {money ? <MoneyWays money={money} busy={busy} name={name} onAsk={ask} /> : null}
          </header>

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
          {app.account ? <Holdings app={app} /> : null}
          <AutoHeight className="has-[>div:empty]:hidden">
            {connected && keysNeeded(app).length === 0 ? <KeysSaved app={app} /> : null}
            {onlyKeys ? (
              <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setConnected(true)} />
            ) : null}
          </AutoHeight>
          {app.pairing ? <AppPairing app={app} name={name} /> : null}
          {ways.length > 0 ? (
            <Group aria-label="Ask Auni" className={connected ? "auni-stagger-in" : undefined}>
              {ways.map((way) => (
                <AskRow
                  key={way.title}
                  title={way.title}
                  busy={busy}
                  onAsk={() => ask(way.prompt)}
                />
              ))}
            </Group>
          ) : null}
          {/* One Auni's own work runs on says what that work is, as scenes. */}
          {app.canSwitch ? null : <AppJobs app={app} apps={apps} whichBrain={whichBrain} />}
          <AppSettings app={app} settingsFile={settingsFile} />
          {switches || keysLater ? (
            <Group>
              {keysLater ? <KeysToAdd app={app} onSaved={() => setConnected(true)} /> : null}
              {switches ? <AppSwitch app={app} name={name} busy={busy} onAsk={ask} /> : null}
            </Group>
          ) : null}
          <Button
            variant="ghost"
            size="xs"
            onClick={() => openReport({ app: app.id })}
            data-testid="app-report"
            className="self-center text-ink-2"
          >
            <Flag aria-hidden />
            Report a problem
            <span className="sr-only"> with {name}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The two ways money moves, under the amount: each a round button that asks Auni for it where the
 * app has a move for that, its words under it. While something is in the way (its keys, its
 * switch), they don't show: the sheet's last stage says what. The app's own words on a way it has
 * no move for are said under them, in the middle.
 *
 *      (↙)            (↗)
 *   Put money in  Bring cash back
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
  if (money.blocked) return null;
  const words = [money.in, money.out].flatMap((way) => (way && "words" in way ? way.words : []));
  return (
    <>
      <div className="mt-4 flex justify-center gap-6 sm:mt-5">
        <Way
          way={money.in}
          busy={busy}
          icon={<ArrowDownLeft aria-hidden />}
          label="Put money in"
          onAsk={() => onAsk(`I want to put money into ${name}.`)}
        />
        <Way
          way={money.out}
          busy={busy}
          icon={<ArrowUpRight aria-hidden />}
          label="Bring cash back"
          onAsk={() => onAsk(`I want to bring cash back from ${name}.`)}
        />
      </div>
      {words.map((line) => (
        <p key={line} className="mt-3 text-caption text-pretty text-ink-2">
          {line}
        </p>
      ))}
    </>
  );
}

/** One direction money moves, as a round button that asks Auni for it; nothing for one the app words. */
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
  if (!way || "words" in way) return null;
  return (
    <button
      type="button"
      disabled={busy || way.waits}
      onClick={onAsk}
      className="group flex w-28 cursor-pointer flex-col items-center gap-2 rounded-field py-1 focus-ring disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        aria-hidden
        className="grid size-12 place-items-center rounded-full bg-wash text-ink transition-[background-color,scale] duration-150 ease-standard group-hover:bg-ink/8 group-active:scale-[0.94] motion-reduce:group-active:scale-100 [&>svg]:size-5"
      >
        {icon}
      </span>
      <span className="text-caption font-medium text-ink">{label}</span>
    </button>
  );
}

/**
 * What the owner has there, from Auni's last reading: each thing held, as a row. The sheet's big
 * number is their total, so a lone holding doesn't say it again, and the sheet is the app's, so
 * no line says where it's held.
 */
function Holdings({ app }: { readonly app: AppWire }) {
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
      {account.holdings.map((holding) => (
        <div key={holding.id} className="flex min-h-14 min-w-0 items-center gap-3 px-4 py-2.5">
          {holding.logoUrl === own ? (
            // The app's own logo, whole on its own tile, cut round like the pictures beside it.
            <span className="flex flex-none overflow-hidden rounded-full">
              <AppMark id={app.id} name={app.name} size={32} />
            </span>
          ) : (
            <AssetLogo holding={holding} size={32} />
          )}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body font-medium text-pretty text-ink sm:text-ui">
              {holding.name}
            </span>
            <span className="truncate text-caption text-ink-2">{hereless(holding.detail)}</span>
          </span>
          {many ? (
            <span className="flex-none text-body font-medium text-ink tabular-nums sm:text-ui">
              {formatUsd(holding.usdValue)}
            </span>
          ) : null}
        </div>
      ))}
    </Group>
  );
}

/**
 * One thing to ask Auni about this app: its words, and the send arrow the box has, since a tap
 * sends them as the first message of a new chat.
 */
function AskRow({
  title,
  busy,
  onAsk,
}: {
  readonly title: string;
  readonly busy: boolean;
  readonly onAsk: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onAsk}
      className="group flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-2 text-left sm:min-h-11 transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span className="min-w-0 flex-1 truncate text-body text-ink sm:text-ui">{title}</span>
      <span
        aria-hidden
        className="grid size-7 flex-none place-items-center rounded-full bg-raised text-ink-2 transition-colors duration-150 group-hover:bg-ink group-hover:text-paper"
      >
        <ArrowUp className="size-3.5" strokeWidth={2.25} />
      </span>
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
