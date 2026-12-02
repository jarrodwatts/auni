"use client";

import { currentZoneName, type BriefSchedule } from "@auni/shared";
import { LoaderCircle, Plus, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { useOwner } from "@/components/auth/owner-provider";
import { MoneyFeedback } from "@/components/cards/dock/feedback-settings";
import {
  useAddWatchedWallet,
  useMe,
  useRemoveWatchedWallet,
  useUpdateMe,
} from "@/components/personalization/use-me";
import { useShowThinking } from "@/components/places/stored-state";
import { shortAddress } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { Switch } from "@/components/ui/switch";
import { UNNAMED_OWNER } from "@/lib/account-display";
import { browserWallet, connect } from "@/lib/browser-wallet";
import { CoreApiError } from "@/lib/core";
import { wallClock } from "@/lib/dates";
import { LOOKS, useLook } from "@/lib/look";
import { cn } from "@/lib/utils";

import { briefChoice, briefFor, type BriefChoice } from "./brief";
import {
  Disclosure,
  Refusal,
  RowButton,
  Saved,
  SAVED_MS,
  Setting,
  SETTINGS_INPUT,
  SettingsGroup,
} from "./settings-layout";

/** The brief's time, a white field lifted out of the group's wash, its words in ink. */
const VALUE_FIELD =
  "h-10 min-w-[84px] rounded-field bg-well px-3 text-center text-body text-ink tabular-nums transition-colors duration-150 ease-standard outline-none focus-field disabled:opacity-40 sm:h-9 sm:text-ui";

/** A segmented control on a group's wash: its track a step darker, so every choice has its edge. */
const SEGMENTS = "bg-hover";

/** Every half hour of a day as "HH:MM", with the time set now among them if it is another. */
function briefTimes(now: string): readonly string[] {
  const halves = Array.from({ length: 48 }, (_, at) => {
    const hours = String(Math.floor(at / 2)).padStart(2, "0");
    return `${hours}:${at % 2 === 0 ? "00" : "30"}`;
  });
  return halves.includes(now) ? halves : [...halves, now].toSorted();
}

/** Core's own words when it turns something down, else ours. */
function refusal(error: unknown, otherwise: string): string {
  return error instanceof CoreApiError && error.detail ? error.detail : otherwise;
}

/** "Australia/Sydney" as a person says it: "Sydney"; "UTC" stays itself. */
const placeOf = (zone: string) => (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");

/** This browser's time zone, by its current name, as TimeZoneSync saves it. */
const browserZone = () => currentZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone);
const never = () => () => undefined;

/**
 * You: who the owner is to Auni first (their name, what it knows, the public things it reads),
 * then what it tells them unasked, and when, then how it looks and sounds here. Every row is one
 * grammar: its name, how it stands at its end where it's set, and a chevron that opens it in
 * place; only Look's two ways and the switches act where they stand. The list's row already
 * shows the owner's initial and name, and the bar says You, so no group needs a heading.
 *
 *   [ Name                 Sam  > ]      [ Daily brief             8:00 am  > ]
 *   [ What Auni knows           > ]      [ Look              ( Light | Dark ) ]
 *   [ X handle                  > ]      [ Show thinking               (on) ]
 *   [ Other wallets             > ]      [ Sound                       (on) ]
 */
export function YouPane() {
  return (
    <>
      <Known />
      <Look />
    </>
  );
}

/** The owner's name, as the field the Name row opens: Save once it's changed, or Enter. */
function Name() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = (typed ?? me.name ?? "").trim();
  const changed = typed !== null && name !== "" && name !== (me.name ?? "");

  const saveName = async () => {
    if (!changed) return setTyped(null);
    setOwner(await update.mutateAsync({ name }));
    setTyped(null);
    setSaved(true);
    window.setTimeout(() => setSaved(false), SAVED_MS);
  };

  return (
    <div className="flex flex-col gap-2.5">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void saveName().catch(() => undefined);
        }}
      >
        <input
          aria-label="Your name"
          maxLength={40}
          autoComplete="given-name"
          placeholder={UNNAMED_OWNER}
          value={typed ?? me.name ?? ""}
          onChange={(event) => setTyped(event.target.value)}
          className={cn(SETTINGS_INPUT, "min-w-0 flex-1 @lg/row:w-auto")}
        />
        {changed ? (
          <Button type="submit" size="sm" disabled={update.isPending}>
            Save
          </Button>
        ) : null}
        {saved ? <Saved /> : null}
      </form>
      {update.isError ? (
        <Refusal>{refusal(update.error, "Couldn't save that. Try again.")}</Refusal>
      ) : null}
    </div>
  );
}

/** How often the brief comes, as its row says it. */
const BRIEF_SAID: Readonly<Record<BriefChoice, string>> = {
  day: "Every day",
  weekdays: "Weekdays",
  days: "Some days",
  month: "Monthly",
  off: "Off",
};

/**
 * What Auni tells the owner without being asked, as rows of the group it leads: the daily brief,
 * one row saying how it stands
 * ("8:00 am" daily, "Weekdays, 8:00 am", or "Off"), opening in place to how often and the time on their clock;
 * and, once a chat app is paired, where Auni writes besides here. TimeZoneSync keeps their time
 * zone this browser's, so the time is already local and its zone goes unsaid; only where they
 * differ (the zone saved elsewhere, not yet this browser's) is it named beside the time.
 *
 *   [ Daily brief                            8:00 am  v ]
 *   [ ( Every day |  Weekdays  |     Off      )          ]
 *   [ Time                                  [ 8:00 am ] ]
 */
function Brief() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const choice = briefChoice(me.brief);
  const at = me.brief?.at ?? "08:00";
  const paired = me.channels.filter((channel) => channel.paired);
  const zone = me.timeZone.replaceAll("_", " ");
  const here = useSyncExternalStore(never, browserZone, () => null);
  const away = here !== null && here !== me.timeZone;

  const setBrief = async (next: BriefChoice, time: string) => {
    const brief: BriefSchedule | null = briefFor(next, time, me.brief);
    setOwner(await update.mutateAsync({ brief }));
  };

  return (
    <>
      <Disclosure
        id="setting-brief"
        row
        title="Daily brief"
        // Daily, it says its time alone (its name says how often); else how often, then when.
        hint={
          choice === "off"
            ? BRIEF_SAID.off
            : `${choice === "day" ? "" : `${BRIEF_SAID[choice]}, `}${wallClock(at)}${away ? ` ${placeOf(me.timeZone)}` : ""}`
        }
      >
        <div className="flex flex-col gap-3">
          <ChoicePills
            label="How often the daily brief comes"
            options={[
              { value: "day", name: BRIEF_SAID.day },
              { value: "weekdays", name: BRIEF_SAID.weekdays },
              ...(choice === "days" ? [{ value: "days" as const, name: BRIEF_SAID.days }] : []),
              ...(choice === "month" ? [{ value: "month" as const, name: BRIEF_SAID.month }] : []),
              { value: "off", name: BRIEF_SAID.off },
            ]}
            value={choice}
            disabled={update.isPending}
            onChange={(next) => void setBrief(next, at)}
            // The row's whole width, each choice an equal share.
            className={cn(SEGMENTS, "flex w-full")}
          />
          {choice !== "off" ? (
            <label className="flex items-center justify-between gap-3 ps-1">
              <span className="text-body font-medium text-ink sm:text-ui">
                Time
                <span className="sr-only">, in your time zone ({zone})</span>
              </span>
              {/* Its time as every time is written (wallClock: "8:00 am"), never the browser's
                  own clock face, which reads "08:00" on a 24-hour one. Every half hour. */}
              <select
                value={at}
                disabled={update.isPending}
                onChange={(event) => void setBrief(choice, event.target.value)}
                className={cn(VALUE_FIELD, "w-auto cursor-pointer appearance-none")}
              >
                {briefTimes(at).map((time) => (
                  <option key={time} value={time}>
                    {wallClock(time)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </Disclosure>
      {/* Where Auni writes besides here, once a chat app is paired; setting one up is Devices'. */}
      {paired.length > 0 ? (
        <Setting
          id="setting-home"
          label="Messages go to"
          tip="When a move finishes or a watch fires"
        >
          <ChoicePills
            label="Where Auni messages you"
            options={[
              { value: "", name: "Where we last talked" },
              { value: "web", name: "Only here" },
              ...paired.map((channel) => ({ value: channel.id, name: `${channel.name} too` })),
            ]}
            value={me.home ?? ""}
            disabled={update.isPending}
            onChange={(picked) => update.mutate({ home_channel: picked || null })}
          />
        </Setting>
      ) : null}
    </>
  );
}

/**
 * Who the owner is to Auni, a row each, with how it stands at its end where it's set: their name,
 * the notes it keeps (which they can read and correct), and the public things it reads to write
 * them, an X handle and wallets of theirs elsewhere it may only look at. Each opens in place.
 */
function Known() {
  const me = useMe();
  const wallets = me.watchedWallets.length;
  return (
    <SettingsGroup id="setting-known" label="About you">
      <Disclosure id="setting-name" row title="Name" hint={me.name ?? undefined}>
        <Name />
      </Disclosure>
      <Disclosure id="setting-notes" row title="What Auni knows">
        <Notes />
      </Disclosure>
      <Disclosure
        id="setting-x"
        row
        title="X handle"
        hint={me.xHandle ? `@${me.xHandle}` : undefined}
      >
        <XHandle />
      </Disclosure>
      <Disclosure
        id="setting-watched"
        row
        title="Other wallets"
        hint={wallets > 0 ? String(wallets) : undefined}
      >
        <Watched />
      </Disclosure>
    </SettingsGroup>
  );
}

/** The notes Auni keeps on the owner, as a field they can correct, and the topics it read. */
function Notes() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const topics = me.profileSignals?.xTopics ?? [];
  const shown = typed ?? me.profileSummary ?? "";
  return (
    <div className="flex flex-col gap-3">
      <textarea
        aria-label="What Auni knows about you"
        rows={4}
        maxLength={1200}
        value={shown}
        onChange={(event) => setTyped(event.target.value)}
        placeholder="Into AI chips and Solana. Prefers holding to trading with leverage."
        className={cn(SETTINGS_INPUT, "h-auto min-h-[104px] py-3 leading-[1.5] @lg/row:w-full")}
      />
      {topics.length > 0 ? <p className="text-caption text-ink-2">{topics.join(", ")}</p> : null}
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          disabled={typed === null || update.isPending}
          onClick={async () => {
            setOwner(await update.mutateAsync({ profile_summary: shown.trim() || null }));
            setTyped(null);
            setSaved(true);
            window.setTimeout(() => setSaved(false), SAVED_MS);
          }}
        >
          Save
        </Button>
        {saved ? <Saved /> : null}
      </div>
    </div>
  );
}

/** The owner's X handle: Auni reads their public posts, with no sign-in. */
function XHandle() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const shown = typed ?? (me.xHandle ? `@${me.xHandle}` : "");

  const save = async (handle: string | null) => {
    setError(null);
    try {
      setOwner(await update.mutateAsync({ x_handle: handle }));
      setTyped(null);
      setSaved(true);
      window.setTimeout(() => setSaved(false), SAVED_MS);
    } catch (caught) {
      setError(refusal(caught, "Couldn't save that handle. Check the spelling and try again."));
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void save(shown.trim() || null);
        }}
      >
        <input
          aria-label="Your X handle"
          value={shown}
          placeholder="@handle"
          autoCapitalize="none"
          autoCorrect="off"
          onChange={(event) => {
            setTyped(event.target.value);
            setError(null);
          }}
          className={cn(SETTINGS_INPUT, "min-w-0 flex-1 @lg/row:w-auto")}
        />
        {typed !== null ? (
          <Button type="submit" size="sm" disabled={update.isPending}>
            Save
          </Button>
        ) : me.xHandle ? (
          <RowButton
            aria-label="Remove your X handle"
            disabled={update.isPending}
            onClick={() => void save(null)}
          >
            Remove
          </RowButton>
        ) : null}
        {saved ? <Saved /> : null}
      </form>
      {error ? <Refusal>{error}</Refusal> : null}
    </div>
  );
}

/**
 * Wallets of the owner's elsewhere, which Auni may read and never move: each as its short form
 * (a list's), then the field another goes in, and what Auni sees there.
 */
function Watched() {
  const me = useMe();
  const { setOwner } = useOwner();
  const add = useAddWatchedWallet();
  const remove = useRemoveWatchedWallet();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const holdings = me.profileSignals?.watchedHoldings ?? [];
  const wallets = me.watchedWallets;

  const watch = async (address: string, label?: string) => {
    setError(null);
    if (!address.trim()) return;
    try {
      setOwner(await add.mutateAsync({ address: address.trim(), ...(label ? { label } : {}) }));
      setTyped("");
    } catch (caught) {
      setError(refusal(caught, "Enter a 0x address, name.eth, or Solana address."));
    }
  };
  const fromBrowser = async () => {
    const provider = browserWallet();
    if (!provider) return;
    setConnecting(true);
    setError(null);
    try {
      await watch(await connect(provider), "Browser wallet");
    } catch (caught) {
      setError(refusal(caught, "Your browser wallet didn't share an address."));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {wallets.map((wallet) => (
        <div
          key={wallet.address}
          className="flex h-11 items-center gap-2 rounded-field bg-well ps-4 pe-1.5"
        >
          <span className="min-w-0 flex-1 truncate text-body text-ink sm:text-ui">
            {wallet.label ? <span className="me-2">{wallet.label}</span> : null}
            <span className="font-mono text-ink-2">{shortAddress(wallet.address)}</span>
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Stop watching ${wallet.label ?? wallet.address}`}
            disabled={remove.isPending}
            onClick={async () => setOwner(await remove.mutateAsync(wallet.address))}
            className="text-ink-2"
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      {wallets.length < 5 ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void watch(typed);
          }}
        >
          <input
            aria-label="A wallet address to watch"
            value={typed}
            placeholder="0x…, name.eth or Solana"
            autoCapitalize="none"
            autoCorrect="off"
            disabled={add.isPending}
            onChange={(event) => {
              setTyped(event.target.value);
              setError(null);
            }}
            className={cn(
              SETTINGS_INPUT,
              "min-w-[200px] flex-1 @lg/row:w-auto",
              typed && "font-mono",
            )}
          />
          <Button type="submit" size="sm" disabled={!typed.trim() || add.isPending}>
            {add.isPending ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : (
              <Plus aria-hidden />
            )}
            Watch
          </Button>
          {browserWallet() ? (
            <RowButton disabled={connecting || add.isPending} onClick={() => void fromBrowser()}>
              From my browser wallet
            </RowButton>
          ) : null}
        </form>
      ) : null}
      {error ? <Refusal>{error}</Refusal> : null}
      {holdings.length > 0 ? (
        <p className="text-caption text-ink-2">
          Auni sees{" "}
          {holdings
            .slice(0, 6)
            .map(({ symbol }) => symbol)
            .join(", ")}
          {holdings.length > 6 ? ` and ${holdings.length - 6} more` : ""}
        </p>
      ) : null}
    </div>
  );
}

/**
 * What Auni tells the owner unasked (the daily brief), then how it looks and sounds: light or
 * dark, as one choice of two (more where an app brings a look), on all the owner's devices;
 * whether its thinking shows; and the money moment's sound, and its taps where it vibrates.
 */
function Look() {
  const me = useMe();
  const [look, setLook] = useLook();
  const update = useUpdateMe();
  const { setOwner } = useOwner();
  const [thinking, setThinking] = useShowThinking();

  const pick = (id: string) => {
    setLook(id === "light" ? null : id);
    update.mutate({ look: id }, { onSuccess: setOwner });
  };

  return (
    <SettingsGroup
      id={me.channels.some(({ paired }) => paired) ? undefined : "setting-home"}
      label="Messages, look and sound"
    >
      <Brief />
      <Setting id="setting-look" inline label="Look" tip="On all your devices">
        <ChoicePills
          label="Light or dark, on all your devices"
          options={LOOKS.map(({ id, name }) => ({ value: id, name }))}
          value={look ?? "light"}
          onChange={pick}
          // Compact, so the row is as tall as its neighbours (its hit area stays 44px).
          className={cn(SEGMENTS, "p-0.5")}
          pillClassName="h-7 sm:h-7"
        />
      </Setting>
      <Setting
        id="setting-thinking"
        inline
        label="Show thinking"
        tip="Auni's thinking, in every chat, on this device"
      >
        <Switch
          aria-label="Show Auni's thinking"
          checked={thinking}
          onCheckedChange={setThinking}
        />
      </Setting>
      {/* The money moment: its one sound, and its taps where the device vibrates. */}
      <MoneyFeedback />
    </SettingsGroup>
  );
}
