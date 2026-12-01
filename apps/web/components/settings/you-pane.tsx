"use client";

import type { BriefSchedule } from "@auni/shared";
import { Eye, LoaderCircle, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { AppMark } from "@/components/apps/app-mark";
import { useOwner } from "@/components/auth/owner-provider";
import {
  useAddWatchedWallet,
  useMe,
  useRemoveWatchedWallet,
  useUpdateMe,
} from "@/components/personalization/use-me";
import { MoneyFeedback } from "@/components/cards/dock/feedback-settings";
import { Tip } from "@/components/page/page";
import { useShowThinking } from "@/components/places/stored-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { Switch } from "@/components/ui/switch";
import { UNNAMED_OWNER } from "@/lib/account-display";
import { browserWallet, connect } from "@/lib/browser-wallet";
import { CoreApiError } from "@/lib/core";
import { LOOKS, useLook } from "@/lib/look";
import { cn } from "@/lib/utils";

import { briefChoice, briefFor, type BriefChoice } from "./brief";
import {
  Refusal,
  Saved,
  SAVED_MS,
  Setting,
  SETTINGS_BUTTON,
  SETTINGS_INPUT,
  SETTINGS_PRIMARY_BUTTON,
  SettingsGroup,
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

/** "0x5aAe…eAed": the ends people check an address by. */
const short = (address: string) =>
  address.length > 16 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

/**
 * You: what Auni calls you and when it's your morning, what it tells you unasked and where,
 * what it knows about you (which the owner can read and correct), and how it looks here.
 */
export function YouPane() {
  return (
    <>
      <Basics />
      <Messages />
      <Known />
      <Look />
    </>
  );
}

function Basics() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, setSaved] = useState<"name" | "zone" | null>(null);
  const name = (typed ?? me.name ?? "").trim();
  const changed = typed !== null && name !== "" && name !== (me.name ?? "");
  const here = browserTimeZone();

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
    <SettingsGroup title="About you">
      <Setting id="setting-name" label="Your name" tip="What Auni calls you">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void saveName();
          }}
        >
          {saved === "name" ? <Saved /> : null}
          <input
            aria-label="Your name"
            maxLength={40}
            autoComplete="given-name"
            placeholder={UNNAMED_OWNER}
            value={typed ?? me.name ?? ""}
            onChange={(event) => setTyped(event.target.value)}
            onBlur={() => void saveName().catch(() => undefined)}
            className={SETTINGS_INPUT}
          />
        </form>
      </Setting>
      <Setting
        id="setting-time-zone"
        label="Time zone"
        tip="For your daily brief and timed watches"
      >
        <span className="text-ui text-ink">{me.timeZone.replaceAll("_", " ")}</span>
        {saved === "zone" ? (
          <Saved>Updated</Saved>
        ) : here && here !== me.timeZone ? (
          <button
            type="button"
            disabled={update.isPending}
            onClick={async () => {
              setOwner(await update.mutateAsync({ time_zone: here }));
              flash("zone");
            }}
            className={SETTINGS_BUTTON}
          >
            Use {here.replaceAll("_", " ")}
          </button>
        ) : null}
      </Setting>
      {update.isError ? (
        <div className="px-3.5 py-3 sm:px-4">
          <Refusal>{refusal(update.error, "Couldn't save that. Try again.")}</Refusal>
        </div>
      ) : null}
    </SettingsGroup>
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 @lg/row:justify-end">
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
          {choice !== "off" ? (
            <label className="flex items-center gap-2 text-body text-ink-2 sm:text-ui">
              at
              <input
                type="time"
                aria-label="Brief time"
                value={at}
                disabled={update.isPending}
                onChange={(event) => {
                  if (/^\d{2}:\d{2}$/u.test(event.target.value))
                    void setBrief(choice, event.target.value);
                }}
                // A field like the name's, in Geist's even figures, as tall as the pills beside
                // it; no browser clock (typing or the phone's own picker sets it).
                className={cn(
                  SETTINGS_INPUT,
                  "h-10 w-24 tabular-nums sm:h-9 @lg/row:w-24 [&::-webkit-calendar-picker-indicator]:hidden",
                )}
              />
            </label>
          ) : null}
        </div>
      </Setting>
      <Setting
        id="setting-home"
        label="Where Auni messages you"
        tip="When a move finishes or a watch fires"
        hint={
          paired.length === 0 ? (
            <button
              type="button"
              onClick={() => openSettings("devices")}
              className="inline-flex items-center gap-1.5 rounded-inner font-medium text-auni underline-offset-[3px] hover:underline focus-ring"
            >
              <AppMark id="telegram" size={14} />
              Add Telegram
            </button>
          ) : undefined
        }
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
    </SettingsGroup>
  );
}

/**
 * What Auni knows about the owner: the paragraph it keeps, which they can correct, and the
 * public things it reads to write it (an X handle, wallets it may only look at).
 */
function Known() {
  const me = useMe();
  const { setOwner } = useOwner();
  const update = useUpdateMe();
  const [editing, setEditing] = useState<string | null>(null);
  const topics = me.profileSignals?.xTopics ?? [];

  return (
    <SettingsGroup id="setting-known" title="What Auni knows">
      {editing !== null ? (
        <div className="px-3.5 py-3 sm:px-4">
          <div className="flex flex-col gap-3">
            <textarea
              aria-label="What Auni knows about you"
              rows={4}
              maxLength={1200}
              value={editing}
              onChange={(event) => setEditing(event.target.value)}
              placeholder="Into AI chips and Solana. Prefers holding to trading with leverage."
              className={cn(
                SETTINGS_INPUT,
                "h-auto min-h-[96px] py-2.5 leading-[1.5] @lg/row:w-full",
              )}
            />
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={SETTINGS_BUTTON}>
                Cancel
              </button>
              <button
                type="button"
                disabled={update.isPending}
                onClick={async () => {
                  setOwner(await update.mutateAsync({ profile_summary: editing.trim() || null }));
                  setEditing(null);
                }}
                className={SETTINGS_PRIMARY_BUTTON}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : (
        <Setting
          label={me.profileSummary ? "Your notes" : "Nothing yet"}
          tip={
            me.profileSummary
              ? "Auni keeps these from your chats; correct anything that's wrong"
              : "Auni builds this from your chats and anything you connect below"
          }
          hint={
            me.profileSummary ? (
              <>
                <span className="block text-ink">{me.profileSummary}</span>
                {topics.length > 0 ? <span className="block">{topics.join(", ")}</span> : null}
              </>
            ) : undefined
          }
        >
          <button
            type="button"
            onClick={() => setEditing(me.profileSummary ?? "")}
            className={SETTINGS_BUTTON}
          >
            <Pencil aria-hidden />
            {me.profileSummary ? "Edit" : "Write it"}
          </button>
        </Setting>
      )}
      <XHandle />
      <Watched />
    </SettingsGroup>
  );
}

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
    <Setting id="setting-x" label="Your X handle" tip="Public posts only, no sign-in">
      <form
        className="flex w-full items-center gap-2 @lg/row:w-auto"
        onSubmit={(event) => {
          event.preventDefault();
          void save(shown.trim() || null);
        }}
      >
        {saved ? <Saved /> : null}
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
          className={SETTINGS_INPUT}
        />
        {typed !== null ? (
          <button type="submit" disabled={update.isPending} className={SETTINGS_PRIMARY_BUTTON}>
            Save
          </button>
        ) : me.xHandle ? (
          <button
            type="button"
            aria-label="Remove your X handle"
            disabled={update.isPending}
            onClick={() => void save(null)}
            className={SETTINGS_BUTTON}
          >
            Remove
          </button>
        ) : null}
      </form>
      {error ? <Refusal>{error}</Refusal> : null}
    </Setting>
  );
}

/** Wallets of the owner's elsewhere, which Auni may read and never move. */
function Watched() {
  const me = useMe();
  const { setOwner } = useOwner();
  const add = useAddWatchedWallet();
  const remove = useRemoveWatchedWallet();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const holdings = me.profileSignals?.watchedHoldings ?? [];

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
    <Setting
      id="setting-watched"
      label="Wallets Auni watches"
      tip="Your wallets elsewhere, so Auni knows what you already hold"
      extra={
        <Tip tip="Auni can see them, never move them">
          <Badge tone="ink">
            <Eye aria-hidden />
            View only
          </Badge>
        </Tip>
      }
      stacked
    >
      {me.watchedWallets.length > 0 ? (
        <ul className="mb-3 flex flex-col gap-1.5">
          {me.watchedWallets.map((wallet) => (
            <li
              key={wallet.address}
              className="flex items-center gap-3 rounded-field border border-hairline/70 py-1 pr-1 pl-3"
            >
              <span className="min-w-0 flex-1 truncate text-caption text-ink">
                {wallet.label ? `${wallet.label} ` : ""}
                <span className="font-mono text-caption text-ink-2">{short(wallet.address)}</span>
              </span>
              <button
                type="button"
                aria-label={`Stop watching ${wallet.label ?? wallet.address}`}
                disabled={remove.isPending}
                onClick={async () => setOwner(await remove.mutateAsync(wallet.address))}
                className={buttonVariants({ variant: "ghost", size: "icon-xs" })}
              >
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {me.watchedWallets.length < 5 ? (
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
              "min-w-[200px] flex-1 font-mono placeholder:font-sans @lg/row:w-auto",
            )}
          />
          <button
            type="submit"
            disabled={!typed.trim() || add.isPending}
            className={SETTINGS_BUTTON}
          >
            {add.isPending ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Watch
          </button>
          {browserWallet() ? (
            <button
              type="button"
              disabled={connecting || add.isPending}
              onClick={() => void fromBrowser()}
              className={SETTINGS_BUTTON}
            >
              Use my browser wallet
            </button>
          ) : null}
        </form>
      ) : null}
      {error ? (
        <div className="mt-2">
          <Refusal>{error}</Refusal>
        </div>
      ) : null}
      {holdings.length > 0 ? (
        <p className="mt-3 text-caption leading-[1.5] text-ink-2">
          Auni sees{" "}
          {holdings
            .slice(0, 6)
            .map(({ symbol }) => symbol)
            .join(", ")}
          {holdings.length > 6 ? ` and ${holdings.length - 6} more` : ""} there.
        </p>
      ) : null}
    </Setting>
  );
}

/** How Auni looks on this device and every other, and whether its thinking shows. */
function Look() {
  const [look, setLook] = useLook();
  const update = useUpdateMe();
  const { setOwner } = useOwner();
  const [thinking, setThinking] = useShowThinking();
  const active = look ?? "light";

  const pick = (id: string) => {
    setLook(id === "light" ? null : id);
    update.mutate({ look: id }, { onSuccess: setOwner });
  };

  return (
    <SettingsGroup title="Display">
      <Setting id="setting-look" label="Light or dark" tip="On all your devices">
        <ChoicePills
          label="Light or dark"
          options={LOOKS.map((entry) => ({ value: entry.id, name: entry.name }))}
          value={active}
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
