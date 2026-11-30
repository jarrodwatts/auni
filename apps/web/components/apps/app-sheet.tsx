"use client";

import { appListing, type AppWire } from "@auni/shared";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, Flag, Lock } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useStartConversation } from "@/components/app/use-start-conversation";
import { AutoHeight } from "@/components/motion/auto-height";
import { BrainRow } from "@/components/brains/brain-row";
import { AssetLogo } from "@/components/brand/marks";
import { DefLine, Tip } from "@/components/page/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuniSheet } from "@/components/ui/auni-sheet";
import { useBrains } from "@/lib/data/brains";
import { formatUsd } from "@/lib/money";
import { useMediaQuery } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";

import { AppJobs } from "./app-jobs";
import { AppKeysNeeded, AppSettings, KeysSaved } from "./app-keys";
import { AppMark } from "./app-mark";
import { AppPairing } from "./app-pairing";
import { keysNeeded, moneyInOut, waysToTry, type MoneyWay } from "./app-standing";
import { AppSwitch } from "./app-switch";
import { Section } from "./sheet-section";

/**
 * One app, opened from the Apps list, as T3's sheet: its mark, name and what it does; what keeps
 * going wrong for it; what the owner has there; the keys it still needs; ways to try it (each
 * starts a chat), those that wait for its keys shut with a lock; what it does for Auni itself as
 * three stops; money in and out; its other settings; and its switch. It comes from the right
 * where there is room and from the bottom on a phone.
 */
export function AppSheet({
  app,
  apps,
  settingsFile,
  whichBrain,
  open,
  onOpenChange,
  onOpen,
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
  /** Opens another app's sheet in place of this one. */
  readonly onOpen: (id: string) => void;
}) {
  const wide = useMediaQuery("(min-width: 640px)");
  // Ways to try it show only while it's on.
  const ways = waysToTry(app, app.on ? (appListing(app.id)?.starts ?? []) : []);
  const { name } = app;
  const holds = Number(app.account?.usd ?? 0) >= 0.01;
  // An app that only waits for a key opens with the cursor in its field, where there is a
  // keyboard already: on a phone that would throw one up over the sheet.
  const firstKey = useRef<HTMLInputElement>(null);
  const neededKeys = keysNeeded(app).length;
  const asksKey = neededKeys > 0;
  // The moment its last key went in, said once, while this sheet stays open.
  const [connected, setConnected] = useState(false);
  const money = moneyInOut(app);
  const { busy, start } = useStartConversation();
  const { openReport } = useAppDialogs();
  // The chat a tap starts takes the place of this page, and the sheet goes with it.
  const ask = (prompt: string) => void start(prompt);
  const shut = asksKey ? `After the ${neededKeys === 1 ? "key" : "keys"}` : "Once it's set up";
  return (
    <AuniSheet
      open={open}
      onOpenChange={onOpenChange}
      side={wide ? "right" : "bottom"}
      title={name}
      initialFocus={wide && asksKey ? firstKey : undefined}
    >
      <div
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]"
        data-testid="app-sheet"
        data-app={app.id}
      >
        <header className="flex items-center gap-4 px-4 pt-5 pr-13 pb-3 sm:px-6 sm:pt-6 sm:pr-14 sm:pb-4">
          <AppMark id={app.id} name={app.name} size={40} />
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-heading text-ink">
              <span className="truncate">{name}</span>
              {!app.canSwitch && app.inUse ? (
                <Tip tip={`Auni uses ${name} on its own, so there's no switch`}>
                  <Badge tone="ink">Always on</Badge>
                </Tip>
              ) : null}
            </h2>
            {app.does ? <p className="text-ui text-muted-foreground">{app.does}</p> : null}
          </div>
        </header>

        <div className="flex flex-col gap-6 px-4 pt-1 pb-6 sm:px-6">
          {app.jobs.includes("thinks") ? <BrainSection id={app.id} /> : null}
          {/* What keeps going wrong for it now comes before anything it could do. */}
          {app.troubles.length > 0 ? (
            <ul className="flex flex-col gap-2" data-testid="app-troubles">
              {app.troubles.map((trouble) => (
                <li
                  key={trouble.says}
                  className="flex gap-2.5 rounded-card border border-border px-3.5 py-3 text-ui"
                >
                  <CircleAlert aria-hidden className="mt-0.5 size-4 flex-none text-negative" />
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{trouble.short}</span>
                    <span className="block text-caption text-muted-foreground">{trouble.says}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {/* The owner's money comes first; with none there, what the app still needs does. */}
          {holds ? <Holdings app={app} /> : null}
          <AutoHeight className="has-[>div:empty]:hidden">
            {connected && !asksKey ? <KeysSaved app={app} /> : null}
            <AppKeysNeeded app={app} focusRef={firstKey} onSaved={() => setConnected(true)} />
          </AutoHeight>
          {app.pairing ? <AppPairing app={app} name={name} /> : null}
          {app.account && !holds ? <Holdings app={app} /> : null}
          {ways.now.length + ways.waiting.length > 0 ? (
            <Section title="Try it">
              <ul className={cn("flex flex-wrap gap-2", connected && "auni-stagger-in")}>
                {ways.now.map((way) => (
                  <li key={way.title} className="max-w-full">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => ask(way.prompt)}
                      className="max-w-full"
                    >
                      <span className="truncate">{way.title}</span>
                    </Button>
                  </li>
                ))}
                {ways.waiting.map((way) => (
                  <li key={way.title} className="max-w-full">
                    <Tip tip={shut}>
                      <span tabIndex={0} className="flex max-w-full rounded-control focus-ring">
                        <Button variant="outline" size="sm" disabled className="max-w-full">
                          <Lock aria-hidden />
                          <span className="truncate">{way.title}</span>
                          <span className="sr-only">, {shut.toLowerCase()}</span>
                        </Button>
                      </span>
                    </Tip>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          {/* One Auni's own work runs on says what that work is; one the owner acts through has its chips. */}
          {app.canSwitch ? null : (
            <AppJobs app={app} apps={apps} onOpen={onOpen} whichBrain={whichBrain} />
          )}
          {money ? (
            <section aria-label="Money in and out" className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Way
                  way={money.in}
                  busy={busy}
                  blocked={money.blocked}
                  icon={<ArrowDownLeft aria-hidden />}
                  label="Put money in"
                  onAsk={() => ask(`I want to put money into ${name}.`)}
                />
                <Way
                  way={money.out}
                  busy={busy}
                  blocked={money.blocked}
                  icon={<ArrowUpRight aria-hidden />}
                  label="Bring cash back"
                  onAsk={() => ask(`I want to bring cash back from ${name}.`)}
                />
              </div>
              {[money.in, money.out].map((way) =>
                way && "words" in way ? (
                  <p key={way.words} className="text-caption text-muted-foreground">
                    {way.words}
                  </p>
                ) : null,
              )}
            </section>
          ) : null}
          <AppSettings app={app} settingsFile={settingsFile} />
          {app.canSwitch ? <AppSwitch app={app} name={name} busy={busy} onAsk={ask} /> : null}
          <div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => openReport({ app: app.id })}
              data-testid="app-report"
            >
              <Flag aria-hidden />
              Report a problem
              <span className="sr-only"> with {name}</span>
            </Button>
          </div>
        </div>
      </div>
    </AuniSheet>
  );
}

/** What the owner has there, from Auni's last reading: the total, then each thing held. */
function Holdings({ app }: { readonly app: AppWire }) {
  const account = app.account!;
  if (account.usd === null)
    return (
      <p className="text-ui text-muted-foreground">
        Couldn&apos;t read your {app.name} balance just now. Try again in a moment.
      </p>
    );
  if (account.holdings.length === 0)
    return <p className="text-ui text-muted-foreground">No balance on {app.name} yet.</p>;
  const own = appListing(app.id)?.logo;
  return (
    <section aria-label="You have" className="flex flex-col gap-1">
      <p className="text-card-money text-ink tabular-nums">
        <span className="sr-only">You have </span>
        {formatUsd(account.usd)}
      </p>
      <div className="mt-2 flex flex-col">
        {account.holdings.map((holding) => (
          <DefLine
            key={holding.id}
            mark={
              holding.logoUrl === own ? (
                // The app's own logo, whole on its own tile, cut round like the pictures beside it.
                <span className="flex flex-none overflow-hidden rounded-full">
                  <AppMark id={app.id} name={app.name} size={20} />
                </span>
              ) : (
                <AssetLogo holding={holding} size={20} />
              )
            }
            name={holding.name}
            sub={holding.detail}
            value={formatUsd(holding.usdValue)}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * One direction money moves: a button that asks Auni for it where the app has a move for that,
 * shut while something is in the way (what, one hover away). The app's own words on how it
 * happens are said under the buttons instead.
 */
function Way({
  way,
  busy,
  blocked,
  icon,
  label,
  onAsk,
}: {
  readonly way: MoneyWay;
  readonly busy: boolean;
  readonly blocked: string | null;
  readonly icon: ReactNode;
  readonly label: string;
  readonly onAsk: () => void;
}) {
  if (!way || "words" in way) return null;
  const button = (
    <Button variant="outline" size="sm" disabled={busy || way.waits} onClick={onAsk}>
      {icon}
      {label}
      {way.waits && blocked ? <span className="sr-only">. {blocked}</span> : null}
    </Button>
  );
  return way.waits && blocked ? (
    <Tip tip={blocked}>
      <span tabIndex={0} className="flex rounded-control focus-ring">
        {button}
      </span>
    </Tip>
  ) : (
    button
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
