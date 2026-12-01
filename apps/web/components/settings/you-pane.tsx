"use client";

import type { BriefSchedule } from "@auni/shared";
import { LoaderCircle, Plus, X } from "lucide-react";
import { useState } from "react";

import { useOwner } from "@/components/auth/owner-provider";
import { OwnerInitial } from "@/components/brand/owner-initial";
import { MoneyFeedback } from "@/components/cards/dock/feedback-settings";
import { Group, LANDING } from "@/components/page/page";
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
  useJumpTarget,
} from "./settings-layout";

/** Core's own words when it turns something down, else ours. */
function refusal(error: unknown, otherwise: string): string {
  return error instanceof CoreApiError && error.detail ? error.detail : otherwise;
}

/** "Australia/Sydney" as a person says it: "Sydney"; "UTC" stays itself. */
const placeOf = (zone: string) => (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");

/**
 * You: the owner as Auni knows them (their initial and name), then what it tells them unasked,
 * when and where, what it knows about them (which they can read and correct), and how it looks
 * and sounds here. Each group's rows name themselves, so no group needs a heading.
 */
export function YouPane() {
  return (
    <>
      <Identity />
      <Messages />
      <Known />
      <Look />
    </>
  );
}

/**
 * The owner, as the list shows them: their initial and their name, a field drawn as the name
 * itself, its fill showing as it's pointed at or typed in.
 */
function Identity() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = (typed ?? me.name ?? "").trim();
  const changed = typed !== null && name !== "" && name !== (me.name ?? "");
  const { ref: nameRef, lit: nameLit } = useJumpTarget<HTMLFormElement>("setting-name");

  const saveName = async () => {
    if (!changed) return setTyped(null);
    setOwner(await update.mutateAsync({ name }));
    setTyped(null);
    setSaved(true);
    window.setTimeout(() => setSaved(false), SAVED_MS);
  };

  return (
    <Group>
      <div className="flex items-center gap-3.5 px-4 py-3">
        <OwnerInitial name={name || me.name} size="lg" />
        <form
          ref={nameRef}
          id="setting-name"
          tabIndex={-1}
          data-landing={nameLit || undefined}
          className={cn("-ms-2 min-w-0 flex-1 rounded-inner outline-none", LANDING)}
          onSubmit={(event) => {
            event.preventDefault();
            void saveName();
          }}
        >
          <input
            aria-label="Your name"
            maxLength={40}
            autoComplete="given-name"
            placeholder={UNNAMED_OWNER}
            value={typed ?? me.name ?? ""}
            onChange={(event) => setTyped(event.target.value)}
            onBlur={() => void saveName().catch(() => undefined)}
            className="h-9 max-w-full min-w-24 [field-sizing:content] rounded-inner bg-transparent px-2 text-heading text-ink transition-colors duration-150 outline-none placeholder:text-ink-2 hover:bg-hover focus:bg-well focus-field"
          />
        </form>
        {saved ? <Saved /> : null}
      </div>
      {update.isError ? (
        <div className="px-4 py-3">
          <Refusal>{refusal(update.error, "Couldn't save that. Try again.")}</Refusal>
        </div>
      ) : null}
    </Group>
  );
}

/**
 * What Auni tells the owner without being asked: the daily brief, its time on their clock (their
 * time zone beside it, kept the browser's by TimeZoneSync), and, once a chat app is paired, where
 * Auni writes besides here.
 */
function Messages() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const choice = briefChoice(me.brief);
  const at = me.brief?.at ?? "08:00";
  const paired = me.channels.filter((channel) => channel.paired);
  const zone = me.timeZone.replaceAll("_", " ");

  const setBrief = async (next: BriefChoice, time: string) => {
    const brief: BriefSchedule | null = briefFor(next, time, me.brief);
    setOwner(await update.mutateAsync({ brief }));
  };

  return (
    <SettingsGroup id={paired.length > 0 ? undefined : "setting-home"} label="Messages">
      <Setting
        id="setting-brief"
        label="Daily brief"
        tip="Your positions, watches, and anything waiting on you"
      >
        <ChoicePills
          label="Daily brief"
          options={[
            { value: "day", name: "Every day" },
            { value: "weekdays", name: "Weekdays" },
            ...(choice === "days" ? [{ value: "days" as const, name: "Some days" }] : []),
            ...(choice === "month" ? [{ value: "month" as const, name: "Monthly" }] : []),
            { value: "off", name: "Off" },
          ]}
          value={choice}
          disabled={update.isPending}
          onChange={(next) => void setBrief(next, at)}
          // Under its name on a phone, the row's whole width: one deliberate line of choices.
          className="w-full @lg/row:w-auto"
        />
      </Setting>
      {choice !== "off" ? (
        <Setting
          id="setting-time-zone"
          inline
          label="Time"
          tip={`On your clock, in your time zone (${zone})`}
        >
          <span className="flex items-center gap-2.5">
            <input
              type="time"
              aria-label="Brief time"
              value={at}
              disabled={update.isPending}
              onChange={(event) => {
                if (/^\d{2}:\d{2}$/u.test(event.target.value))
                  void setBrief(choice, event.target.value);
              }}
              // A field like the name's, in Geist's even figures; no browser clock (typing or the
              // phone's own picker sets it).
              className={cn(
                SETTINGS_INPUT,
                "h-10 w-[84px] px-0 text-center tabular-nums sm:h-9 @lg/row:w-[84px] [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-datetime-edit]:justify-center",
              )}
            />
            <span className="text-body text-ink-2 sm:text-ui">
              <span className="sr-only">Time zone: </span>
              {placeOf(me.timeZone)}
            </span>
          </span>
        </Setting>
      ) : null}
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
    </SettingsGroup>
  );
}

/**
 * What Auni knows about the owner, a row each, its detail one tap away: the notes it keeps
 * (which they can read and correct, the group's first row and its name), and the public things
 * it reads to write them, an X handle and wallets of theirs elsewhere it may only look at.
 */
function Known() {
  const me = useMe();
  const wallets = me.watchedWallets.length;
  return (
    <SettingsGroup id="setting-known" label="What Auni knows">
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
 * How Auni looks and sounds: light or dark, as one choice of two (more where an app brings a
 * look), on all the owner's devices; whether its thinking shows; and the money moment's sound,
 * and its taps where the device vibrates.
 */
function Look() {
  const [look, setLook] = useLook();
  const update = useUpdateMe();
  const { setOwner } = useOwner();
  const [thinking, setThinking] = useShowThinking();

  const pick = (id: string) => {
    setLook(id === "light" ? null : id);
    update.mutate({ look: id }, { onSuccess: setOwner });
  };

  return (
    <SettingsGroup label="Look and sound">
      <Setting id="setting-look" inline label="Look" tip="On all your devices">
        <ChoicePills
          label="Light or dark, on all your devices"
          options={LOOKS.map(({ id, name }) => ({ value: id, name }))}
          value={look ?? "light"}
          onChange={pick}
        />
      </Setting>
      <Setting id="setting-thinking" inline label="Show Auni's thinking" tip="On this device only">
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
