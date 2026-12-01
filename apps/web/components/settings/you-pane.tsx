"use client";

import type { BriefSchedule } from "@auni/shared";
import { Globe, LoaderCircle, Plus, X } from "lucide-react";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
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
  ChatMark,
  Disclosure,
  Refusal,
  RowButton,
  Saved,
  SAVED_MS,
  Setting,
  SettingLink,
  SETTINGS_INPUT,
  SettingsGroup,
  useJumpTarget,
} from "./settings-layout";

/** Core's own words when it turns something down, else ours. */
function refusal(error: unknown, otherwise: string): string {
  return error instanceof CoreApiError && error.detail ? error.detail : otherwise;
}

/** The time zone this browser is in, when it can say. */
function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** "Australia/Sydney" as a person says it: "Sydney"; "UTC" stays itself. */
const placeOf = (zone: string) => (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");

/**
 * You: the owner as Auni knows them (their initial, their name, their time zone), then what it
 * tells them unasked and where, what it knows about them (which they can read and correct), and
 * how it looks here.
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
 * The owner, as the list shows them: their initial, their name (a field drawn as the name
 * itself, its fill showing as it's pointed at or typed in), and the time zone their brief and
 * timed watches keep, with this browser's offered where it differs.
 */
function Identity() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, setSaved] = useState<"name" | "zone" | null>(null);
  const name = (typed ?? me.name ?? "").trim();
  const changed = typed !== null && name !== "" && name !== (me.name ?? "");
  const here = browserTimeZone();
  const { ref: nameRef, lit: nameLit } = useJumpTarget<HTMLFormElement>("setting-name");
  const { ref: zoneRef, lit: zoneLit } = useJumpTarget<HTMLParagraphElement>("setting-time-zone");

  const flash = (what: "name" | "zone") => {
    setSaved(what);
    window.setTimeout(() => setSaved((now) => (now === what ? null : now)), SAVED_MS);
  };
  const saveName = async () => {
    if (!changed) return setTyped(null);
    setOwner(await update.mutateAsync({ name }));
    setTyped(null);
    flash("name");
  };

  return (
    <Group>
      <div className="flex items-center gap-3.5 px-4 py-3">
        <OwnerInitial name={name || me.name} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <form
            ref={nameRef}
            id="setting-name"
            tabIndex={-1}
            data-landing={nameLit || undefined}
            className={cn("-ms-2 max-w-full rounded-inner outline-none", LANDING)}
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
              className="h-8 max-w-full min-w-24 [field-sizing:content] rounded-inner bg-transparent px-2 text-heading text-ink transition-colors duration-150 outline-none placeholder:text-ink-2 hover:bg-hover focus:bg-well focus-field"
            />
          </form>
          <p
            ref={zoneRef}
            id="setting-time-zone"
            tabIndex={-1}
            data-landing={zoneLit || undefined}
            className={cn(
              "flex min-h-5 items-center gap-1.5 rounded-inner text-body text-ink-2 outline-none sm:text-ui",
              LANDING,
            )}
          >
            <Globe aria-hidden className="size-3.5" strokeWidth={1.75} />
            <span className="sr-only">Time zone: </span>
            {me.timeZone.replaceAll("_", " ")}
            {here && here !== me.timeZone && saved !== "zone" ? (
              <Button
                variant="link"
                size="xs"
                disabled={update.isPending}
                onClick={async () => {
                  setOwner(await update.mutateAsync({ time_zone: here }));
                  flash("zone");
                }}
                className="ms-1"
              >
                Use {placeOf(here)}
              </Button>
            ) : null}
          </p>
        </div>
        {saved ? <Saved>{saved === "zone" ? "Updated" : "Saved"}</Saved> : null}
      </div>
      {update.isError ? (
        <div className="px-4 py-3">
          <Refusal>{refusal(update.error, "Couldn't save that. Try again.")}</Refusal>
        </div>
      ) : null}
    </Group>
  );
}

/** What Auni tells the owner without being asked, when, and where. */
function Messages() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const { openSettings } = useAppDialogs();
  const choice = briefChoice(me.brief);
  const at = me.brief?.at ?? "08:00";
  const paired = me.channels.filter((channel) => channel.paired);

  const setBrief = async (next: BriefChoice, time: string) => {
    const brief: BriefSchedule | null = briefFor(next, time, me.brief);
    setOwner(await update.mutateAsync({ brief }));
  };

  return (
    <SettingsGroup title="Messages">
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
        />
      </Setting>
      {choice !== "off" ? (
        <Setting inline label="Time" tip="On your clock, in your time zone">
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
        </Setting>
      ) : null}
      {paired.length === 0 ? (
        // With no chat app paired, Auni writes only here: Telegram's off, set up in Devices.
        <SettingLink
          id="setting-home"
          icon={<ChatMark id="telegram" name="Telegram" size={24} />}
          label="Telegram"
          tip="Auni messages you there too, when a move lands or a watch fires"
          value="Off"
          onClick={() => openSettings("devices")}
        />
      ) : (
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
      )}
    </SettingsGroup>
  );
}

/**
 * What Auni knows about the owner, a row each, its detail one tap away: the notes it keeps
 * (which they can read and correct), and the public things it reads to write them, an X handle
 * and wallets of theirs elsewhere it may only look at.
 */
function Known() {
  const me = useMe();
  const wallets = me.watchedWallets.length;
  return (
    <SettingsGroup id="setting-known" title="What Auni knows">
      <Disclosure
        id="setting-notes"
        row
        title="Notes"
        hint={me.profileSummary ? undefined : "None yet"}
      >
        <Notes />
      </Disclosure>
      <Disclosure id="setting-x" row title="X handle" hint={me.xHandle ? `@${me.xHandle}` : "None"}>
        <XHandle />
      </Disclosure>
      <Disclosure
        id="setting-watched"
        row
        title="Other wallets"
        hint={wallets > 0 ? String(wallets) : "None"}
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
 * How Auni looks: each look as a small picture of the app drawn in it, the one worn ringed in
 * Auni's colour; then whether its thinking shows, and the money moment's sound and taps.
 */
function Look() {
  const [look, setLook] = useLook();
  const update = useUpdateMe();
  const { setOwner } = useOwner();
  const [thinking, setThinking] = useShowThinking();
  const active = look ?? "light";
  const { ref, lit } = useJumpTarget<HTMLDivElement>("setting-look");

  const pick = (id: string) => {
    setLook(id === "light" ? null : id);
    update.mutate({ look: id }, { onSuccess: setOwner });
  };

  return (
    <SettingsGroup title="Look">
      <div
        ref={ref}
        id="setting-look"
        tabIndex={-1}
        data-landing={lit || undefined}
        role="radiogroup"
        aria-label="Light or dark, on all your devices"
        className={cn("grid grid-cols-2 gap-3 p-4 outline-none sm:gap-4", LANDING)}
      >
        {LOOKS.map((entry) => (
          <LookSwatch
            key={entry.id}
            id={entry.id}
            name={entry.name}
            chosen={entry.id === active}
            onPick={() => pick(entry.id)}
          />
        ))}
      </div>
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

/**
 * One look, as the app drawn small in it: the sidebar, two lines of a reply, Auni's cobalt dot
 * and the composer with its send. Dark is drawn in the dark's own tokens (`look-dark`); a look an
 * app brings, which only the whole page can wear, is drawn in the light it starts from.
 */
function LookSwatch({
  id,
  name,
  chosen,
  onPick,
}: {
  readonly id: string;
  readonly name: string;
  readonly chosen: boolean;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      onClick={onPick}
      className="group flex min-w-0 flex-col items-center gap-2.5 rounded-field text-body font-medium text-ink outline-none sm:text-ui"
    >
      <span
        aria-hidden
        className={cn(
          id === "dark" ? "look-dark" : "look-light",
          "flex h-20 w-full overflow-hidden rounded-field bg-paper ring-offset-2 ring-offset-wash transition-shadow duration-150 group-focus-visible:ring-2 group-focus-visible:ring-auni sm:h-24",
          chosen && "ring-2 ring-auni",
        )}
      >
        <span className="w-1/4 flex-none bg-wash" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
          <span className="size-2 flex-none rounded-full bg-auni" />
          <span className="h-1.5 w-4/5 rounded-full bg-ink/15" />
          <span className="h-1.5 w-3/5 rounded-full bg-ink/15" />
          <span className="mt-auto flex h-4 items-center justify-end rounded-full bg-wash px-1 sm:h-5">
            <span className="size-2.5 rounded-full bg-ink sm:size-3" />
          </span>
        </span>
      </span>
      <span className={cn(chosen ? "text-ink" : "text-ink-2")}>{name}</span>
    </button>
  );
}
