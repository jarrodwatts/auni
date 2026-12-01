"use client";

import type { AppWire, RemoteAccessWire } from "@auni/shared";
import {
  ArrowUpRight,
  Laptop,
  LoaderCircle,
  Monitor,
  Plus,
  Power,
  Smartphone,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { AppSheet } from "@/components/apps/app-sheet";
import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { Button } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { CopyLine } from "@/components/ui/copy-line";
import { QrCodeCanvas } from "@/components/ui/qr-code";
import { Switch } from "@/components/ui/switch";
import { CoreApiError } from "@/lib/core";
import { useApps } from "@/lib/data/apps";
import {
  useDisableTailscale,
  useEnableTailscale,
  useInstallService,
  useMintPairingLink,
  useRemoteAccess,
  useRevokeOtherSessions,
  useRevokeSession,
  useUninstallService,
} from "@/lib/data/system";

import { KeepRunning } from "./always-on-pane";
import { browserName, lastSeen } from "./sessions";
import {
  ChatMark,
  Disclosure,
  Refusal,
  RowButton,
  Setting,
  SettingLink,
  SettingsGroup,
} from "./settings-layout";

const TAILSCALE_DOWNLOAD = "https://tailscale.com/download";
const TAILSCALE_DNS = "https://login.tailscale.com/admin/dns";
const PORTS = [443, 8443, 9443] as const;

/** Core's own words when it turns something down, else ours. */
const said = (error: unknown, otherwise: string) =>
  error instanceof CoreApiError && error.detail ? error.detail : otherwise;

/**
 * Your devices. First the computer Auni runs on, named over its group by its laptop and name, and
 * what Auni does there, its rows: run in the background, or move to a computer that stays on.
 * Then the browsers the owner reaches Auni from (the one they're on first, "This browser"), and
 * the one way to add another device. Then each chat app, a way to talk to Auni rather than a
 * device, in a group of its own. Each row is a name and how it stands, its detail on a tap; every
 * mark is the thing's own logo where it has one.
 *
 *   (lap) evo-t1
 *   [ (o)   Run in the background          Off > ]
 *   [ (=>)  Move to another computer           > ]
 *
 *   [ (C)   Chrome on Linux          This browser ]
 *   [ (+)   Add a device                         ]
 *
 *   [ (tg)  Telegram                      Set up > ]
 */
export function DevicesPane() {
  const remote = useRemoteAccess(true);
  if (!remote.data)
    return remote.isError ? (
      <Refusal>Couldn&apos;t load your devices. Close Settings and open it again.</Refusal>
    ) : (
      <div className="flex items-center justify-center gap-2 py-16 text-caption text-ink-2">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        Checking this computer
      </div>
    );
  return (
    <Devices
      data={remote.data}
      recheck={() => void remote.refetch()}
      checking={remote.isFetching}
    />
  );
}

function Devices({
  data,
  recheck,
  checking,
}: {
  readonly data: RemoteAccessWire;
  readonly recheck: () => void;
  readonly checking: boolean;
}) {
  const local = data.mode === "local";
  return (
    <>
      <SettingsGroup
        id="setting-machine"
        label={`${data.machine}, where Auni runs`}
        // The computer itself names the group, a step above a label: its rows are what Auni
        // does there.
        title={
          <span className="flex items-center gap-2 text-body sm:text-ui">
            <Laptop aria-hidden className="size-[18px]" strokeWidth={1.75} />
            {data.machine}
          </span>
        }
        tip={`Auni runs on ${data.machine}`}
      >
        <Running data={data} />
        {local ? (
          <Disclosure
            id="setting-handover"
            row
            icon={<MoveComputer />}
            title="Move to another computer"
          >
            <KeepRunning />
          </Disclosure>
        ) : null}
      </SettingsGroup>
      <Reach data={data} recheck={recheck} checking={checking} />
      <Chats />
    </>
  );
}

/**
 * Moving Auni to another computer, drawn as that: one laptop, an arrow, and the next laptop. In
 * the line glyphs' own stroke, which the row sets.
 */
function MoveComputer() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="2.5" width="10" height="7" rx="1.5" />
      <path d="M1 12.5h12" />
      <rect x="12" y="14" width="10" height="6" rx="1.5" />
      <path d="M11 22.5h12" />
      <path d="M14.5 5.5h3a2 2 0 0 1 2 2v3" />
      <path d="m17.5 8.5 2 2 2-2" />
    </svg>
  );
}

/**
 * Reaching Auni from the owner's phone, through Tailscale: the one thing it still needs, and once
 * it works, where to open it and its code for a phone's camera.
 */
function Phone({
  data,
  recheck,
  checking,
}: {
  readonly data: RemoteAccessWire;
  readonly recheck: () => void;
  readonly checking: boolean;
}) {
  const enable = useEnableTailscale();
  const disable = useDisableTailscale();
  const [port, setPort] = useState<number>(443);
  const [command, setCommand] = useState<string | null>(null);
  const [restart, setRestart] = useState<{ says: string; command: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const ts = data.tailscale;
  const url = ts.url ?? (data.mode === "tailscale" ? data.address : null);
  const live = ts.configured || ts.served;
  const restartAuni =
    data.service.runningAs === "service" || data.service.installed
      ? "auni stop && auni service install"
      : "auni stop && auni";

  const start = () => {
    setError(null);
    setCommand(null);
    setRestart(null);
    setPairAgain(false);
  };
  const turnOn = async () => {
    start();
    try {
      const result = await enable.mutateAsync({ port });
      if (!result.ok) {
        if (result.sudoCommand) setCommand(result.sudoCommand);
        else
          setError(
            result.steps.find((step) => step.status === "fix")?.says ??
              "Tailscale didn't accept the change. Check again in a moment.",
          );
      } else if (result.needsRestart)
        setRestart({ says: "Restart Auni in your terminal", command: restartAuni });
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError(said(caught, "That didn't reach Auni, so nothing changed. Try again."));
    }
  };
  const turnOff = async () => {
    start();
    try {
      const result = await disable.mutateAsync();
      setRestart({
        says: "Restart Auni in your terminal to finish",
        command: result.serveOffCommand
          ? `${result.serveOffCommand} && ${restartAuni}`
          : restartAuni,
      });
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError(said(caught, "That didn't reach Auni, so nothing changed. Try again."));
    }
  };

  const checkAgain = (
    <RowButton disabled={checking} onClick={recheck}>
      {checking ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
      Check again
    </RowButton>
  );
  const say = (words: string) => <p className="text-caption text-ink-2">{words}</p>;

  // What the row opens to: the one thing to do now, then a step it asked for, a restart, or
  // what went wrong.
  const now =
    live && url ? (
      <div className="flex items-start gap-4">
        <QrCodeCanvas value={url} label="QR code to open Auni on your phone" size={112} />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <CopyLine value={url} />
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <a href={url} target="_blank" rel="noreferrer">
                Open
                <ArrowUpRight aria-hidden />
              </a>
            </Button>
            <RowButton disabled={disable.isPending} onClick={() => void turnOff()}>
              Turn off
            </RowButton>
          </div>
        </div>
      </div>
    ) : ts.state === "missing" ? (
      <>
        {say("The same account here and on your phone")}
        <div>
          <Button asChild size="sm">
            <a href={TAILSCALE_DOWNLOAD} target="_blank" rel="noreferrer">
              Get Tailscale
              <ArrowUpRight aria-hidden />
            </a>
          </Button>
        </div>
      </>
    ) : ts.state === "stopped" ? (
      <>
        {say(ts.problem ?? `Sign in to Tailscale on ${data.machine}`)}
        <CopyLine value="tailscale up" command />
        <div>{checkAgain}</div>
      </>
    ) : ts.state === "tagged" ? (
      <>
        {say(ts.problem ?? "Sign in to Tailscale as yourself, not a tag")}
        <div>{checkAgain}</div>
      </>
    ) : ts.state === "https_off" ? (
      <>
        {say("Turn on HTTPS Certificates in Tailscale's DNS")}
        <div className="flex flex-wrap gap-2">
          <RowButton asChild>
            <a href={TAILSCALE_DNS} target="_blank" rel="noreferrer">
              Open Tailscale
              <ArrowUpRight aria-hidden />
            </a>
          </RowButton>
          {checkAgain}
        </div>
      </>
    ) : (
      <div className="flex flex-wrap items-center gap-3">
        <ChoicePills
          label="HTTPS port"
          options={PORTS.map((each) => ({ value: String(each), name: String(each) }))}
          value={String(port)}
          onChange={(picked) => setPort(Number(picked))}
          pillClassName="tabular-nums"
        />
        <Button size="sm" disabled={enable.isPending} onClick={() => void turnOn()}>
          {enable.isPending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          Turn on
        </Button>
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      {now}
      {command ? (
        <>
          {say("Run this once in your terminal")}
          <CopyLine value={command} command />
          <div>
            <Button size="sm" disabled={enable.isPending} onClick={() => void turnOn()}>
              I ran it
            </Button>
          </div>
        </>
      ) : null}
      {restart ? (
        <>
          {say(restart.says)}
          <CopyLine value={restart.command} command />
        </>
      ) : null}
      {pairAgain ? <PairAgain then="Then try again." /> : error ? <Refusal>{error}</Refusal> : null}
    </div>
  );
}

/**
 * Each chat app Auni can talk in, as one row, its logo and name, saying how it stands ("Set up"
 * until it is); it opens the app's own sheet, where its key goes in, it's paired with the owner's
 * own chat, and switched.
 */
function Chats() {
  const apps = useApps();
  const [open, setOpen] = useState<string | null>(null);
  const all = apps.data?.apps ?? [];
  const chats = all.filter((app) => app.pairing !== null);
  const sheet = chats.find((app) => app.id === open);
  if (chats.length === 0) return null;
  return (
    <SettingsGroup label="Chat apps">
      {chats.map((app) => (
        <SettingLink
          key={app.id}
          id="setting-telegram"
          icon={<ChatMark id={app.id} name={app.name} size={24} />}
          label={app.name}
          tip={`Talk to Auni on ${app.name}`}
          value={chatStanding(app)}
          onClick={() => setOpen(app.id)}
        />
      ))}
      {sheet ? (
        <AppSheet
          key={sheet.id}
          app={sheet}
          apps={all}
          settingsFile={apps.data?.settingsFile ?? ""}
          whichBrain={apps.data?.whichBrain ?? null}
          open
          onOpenChange={(next) => (next ? undefined : setOpen(null))}
          onOpen={setOpen}
        />
      ) : null}
    </SettingsGroup>
  );
}

/** How a chat app stands, in a word or two: what pressing it does, until it's set up. */
function chatStanding(app: AppWire): string {
  if (!app.on) return "Off";
  if (app.pairing === "paired") return "Paired";
  if (app.pairing === "ready") return "Pair it";
  return "Set up";
}

/**
 * Whether Auni runs in the background, so it keeps running when the terminal closes and starts
 * again when the computer restarts (installed as a service): a switch where
 * Auni can install itself as a service from here; where only the terminal can (started by hand,
 * or run by the service it would remove), the command, one tap away.
 */
function Running({ data }: { readonly data: RemoteAccessWire }) {
  const install = useInstallService();
  const uninstall = useUninstallService();
  const [error, setError] = useState<string | null>(null);
  const [pairAgain, setPairAgain] = useState(false);
  const { service } = data;
  const busy = install.isPending || uninstall.isPending;

  const toggle = async () => {
    setError(null);
    setPairAgain(false);
    try {
      if (service.installed) await uninstall.mutateAsync();
      else await install.mutateAsync();
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else setError(said(caught, "That didn't reach Auni, so nothing changed. Try again."));
    }
  };

  // Started by hand, it hands over to the service from a terminal; run by the service, it can't
  // remove the service it runs in from here.
  const handOff =
    service.supported && !service.installed && service.runningAs && service.runningAs !== "service";
  const inside = service.supported && service.installed && service.runningAs === "service";
  const command = handOff
    ? "auni stop && auni service install"
    : inside
      ? "auni service uninstall"
      : null;

  const failed = pairAgain ? (
    <PairAgain then="Then try again." />
  ) : error ? (
    <Refusal>{error}</Refusal>
  ) : null;
  const icon = <Power strokeWidth={1.75} />;
  const tip = service.staysOn.stays
    ? "Starts by itself when this computer restarts"
    : service.staysOn.says;

  return (
    <>
      {command ? (
        // Only the terminal can do it: the command, one tap away.
        <Disclosure
          id="setting-running"
          row
          icon={icon}
          title={RUNNING}
          hint={service.installed ? "On" : "Off"}
        >
          <div className="flex flex-col gap-3">
            <p className="text-caption text-ink-2">Run this in your terminal</p>
            <CopyLine value={command} command />
          </div>
        </Disclosure>
      ) : (
        <Setting
          id="setting-running"
          inline
          lead={
            <span className="grid size-6 place-items-center text-ink-2 [&>svg]:size-5">{icon}</span>
          }
          label={RUNNING}
          tip={tip}
          under={failed ?? undefined}
        >
          {service.supported ? (
            <Switch
              aria-label={RUNNING}
              checked={service.installed}
              disabled={busy}
              onCheckedChange={() => void toggle()}
            />
          ) : (
            <span className="text-body text-ink-2 sm:text-ui">Not here</span>
          )}
        </Setting>
      )}
      {service.lingers === false && service.lingerCommand ? (
        <Setting
          label="Keep it running after you log out"
          tip="Run this once in your terminal"
          stacked
        >
          <CopyLine value={service.lingerCommand} command />
        </Setting>
      ) : null}
    </>
  );
}

/** The row that keeps Auni running when the owner isn't in its terminal, as it's named. */
const RUNNING = "Run in the background";

/**
 * Each browser's own mark, by the name it goes by: Chrome's logo in its own colours, as a chat
 * app's is beside it; Safari's and Firefox's as one-ink glyphs until theirs are drawn.
 */
const BROWSER_MARKS: Readonly<Record<string, { readonly src: string; readonly logo: boolean }>> = {
  Chrome: { src: "/brand/browsers/chrome.svg", logo: true },
  Safari: { src: "/brand/browsers/safari.svg", logo: false },
  Firefox: { src: "/brand/browsers/firefox.svg", logo: false },
};

/** A browser's mark at a row's start: its own, or the device it's on where it has none here. */
function BrowserMark({ name }: { readonly name: string }) {
  const mark = BROWSER_MARKS[name.split(" on ")[0] ?? ""];
  const Device = /iphone|android|ipad/iu.test(name) ? Smartphone : Monitor;
  return (
    <span aria-hidden className="grid size-6 flex-none place-items-center text-ink-2">
      {mark?.logo ? (
        <Image alt="" src={mark.src} width={24} height={24} unoptimized className="size-6" />
      ) : mark ? (
        <span
          className="size-[18px] bg-current"
          style={{ mask: `url(${mark.src}) center / contain no-repeat` }}
        />
      ) : (
        <Device className="size-5" strokeWidth={1.75} />
      )}
    </span>
  );
}

/**
 * Where the owner reaches Auni from: on this computer, each browser signed in (this one first,
 * "This browser"; any other with when it was last used and its sign-out), and the one way to add
 * another device, a phone's through Tailscale or a browser's by a link that works
 * once. Always on through Tailscale, nothing signs in: there's only the phone's way in.
 */
function Reach({
  data,
  recheck,
  checking,
}: {
  readonly data: RemoteAccessWire;
  readonly recheck: () => void;
  readonly checking: boolean;
}) {
  const revoke = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const [pairAgain, setPairAgain] = useState(false);
  const local = data.mode === "local";
  const others = data.sessions.filter((session) => !session.current).length;
  const sessions = data.sessions.toSorted((a, b) => Number(b.current) - Number(a.current));

  const guard = async (run: () => Promise<unknown>) => {
    setPairAgain(false);
    try {
      await run();
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
    }
  };

  return (
    <SettingsGroup id="setting-browsers" label="Where you reach Auni">
      {sessions.map((session) => {
        const name = session.label || browserName(session.userAgent);
        return (
          <Setting
            key={session.id}
            inline
            lead={<BrowserMark name={name} />}
            label={name}
            hint={session.current ? undefined : lastSeen(session.lastSeenAt ?? session.createdAt)}
          >
            {session.current ? (
              <span className="text-body text-ink-2 sm:text-ui">This browser</span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={revoke.isPending}
                onClick={() => void guard(() => revoke.mutateAsync(session.id))}
              >
                Sign out
              </Button>
            )}
          </Setting>
        );
      })}
      <Disclosure
        id="setting-phone"
        row
        chevron={false}
        icon={<Plus strokeWidth={1.75} />}
        title={local ? "Add a device" : "Open on your phone"}
        holds={["setting-another-browser"]}
      >
        <div className="flex flex-col gap-4">
          <Phone data={data} recheck={recheck} checking={checking} />
          {local ? (
            <div id="setting-another-browser" className="border-t border-hairline pt-4">
              <SignInLink guard={guard} />
            </div>
          ) : null}
        </div>
      </Disclosure>
      {others > 0 ? (
        <Setting
          inline
          label="Sign out everywhere else"
          hint={`${others} other ${others === 1 ? "browser" : "browsers"}`}
        >
          <Button
            variant="ghost"
            size="sm"
            disabled={revokeOthers.isPending}
            onClick={() => void guard(() => revokeOthers.mutateAsync())}
            className="text-danger"
          >
            Sign them out
          </Button>
        </Setting>
      ) : null}
      {pairAgain ? (
        <div className="px-4 py-3.5">
          <PairAgain then="Then try again." />
        </div>
      ) : null}
    </SettingsGroup>
  );
}

/** A link that signs another browser in once, within 15 minutes, and its code for a camera. */
function SignInLink({ guard }: { readonly guard: (run: () => Promise<unknown>) => Promise<void> }) {
  const mint = useMintPairingLink();
  if (mint.data)
    return (
      <div className="flex items-start gap-4">
        {mint.data.loopback ? null : (
          <QrCodeCanvas value={mint.data.url} label="QR code for the sign-in link" size={112} />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <CopyLine value={mint.data.url} focused />
          <p className="text-caption text-ink-2">
            {mint.data.loopback
              ? "Works on this computer only"
              : `Works once, until ${new Date(mint.data.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}
          </p>
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-ink-2">Or sign in a browser with a link</p>
      <div>
        <RowButton disabled={mint.isPending} onClick={() => void guard(() => mint.mutateAsync({}))}>
          {mint.isPending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
          Create link
        </RowButton>
      </div>
    </div>
  );
}
