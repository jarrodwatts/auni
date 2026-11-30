"use client";

import type { DoctorFindingWire } from "@auni/shared";
import { ArrowUpRight, Check, CircleAlert, LoaderCircle, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { Group, SettingsSection, Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { CopyLine } from "@/components/ui/copy-line";
import { CoreApiError } from "@/lib/core";
import { useAbout, useCheckUpdate, useDiagnostics, useLogs, useRunRepair } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { HeldMove } from "./held-move";
import { chatLinks, healthOf, partName } from "./health";
import { Networks } from "./networks";
import {
  Disclosure,
  Refusal,
  Setting,
  SETTINGS_BUTTON,
  SETTINGS_PRIMARY_BUTTON,
  SettingsGroup,
  useJumpTarget,
} from "./settings-layout";

const REPO = "https://github.com/jarrodwatts/auni";

/**
 * Health: one line on whether everything's working, then only what needs the owner, each with
 * its fix where one is safe to run from here. Every check, the networks, the logs and the
 * terminal's commands wait behind disclosures for whoever wants them.
 */
export function HealthPane() {
  return (
    <>
      <Checks />
      <Help />
      <Disclosure
        id="setting-developers"
        title="For developers"
        holds={["setting-networks", "setting-logs", "setting-backup"]}
      >
        <Networks />
        <Backup />
        <Logs />
        <Paths />
      </Disclosure>
    </>
  );
}

function Checks() {
  const diagnostics = useDiagnostics(true);
  const repair = useRunRepair();
  const [fixing, setFixing] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; says: string; command?: string } | null>(
    null,
  );
  const [pairAgain, setPairAgain] = useState(false);
  const findings = diagnostics.data?.findings ?? [];
  const { headline, needs } = healthOf(findings);
  const { ref } = useJumpTarget<HTMLElement>("setting-checks");

  const fix = async (id: string) => {
    setFixing(id);
    setResult(null);
    setPairAgain(false);
    try {
      const done = await repair.mutateAsync(id);
      setResult({
        ok: done.ok,
        says: done.message,
        ...(done.sudoCommand ? { command: done.sudoCommand } : {}),
      });
    } catch (caught) {
      if (mustPairAgain(caught)) setPairAgain(true);
      else
        setResult({
          ok: false,
          says:
            caught instanceof CoreApiError && caught.detail
              ? caught.detail
              : "That fix didn't finish. Run auni doctor --fix in your terminal.",
        });
    } finally {
      setFixing(null);
    }
  };

  const checkedAt = diagnostics.data
    ? new Date(diagnostics.data.ranAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="flex flex-col gap-8">
      <SettingsSection
        ref={ref}
        id="setting-checks"
        tabIndex={-1}
        title="Checks"
        className="outline-none"
        end={
          <Tip tip="Check again">
            <Button
              variant="ghost"
              size="xs"
              disabled={diagnostics.isFetching}
              onClick={() => void diagnostics.refetch()}
            >
              <RefreshCw
                aria-hidden
                className={cn(diagnostics.isFetching && "animate-spin motion-reduce:animate-none")}
              />
              {checkedAt ?? "Check again"}
              <span className="sr-only">, check again</span>
            </Button>
          </Tip>
        }
      >
        <Group>
          {needs.length === 0 ? (
            <Setting
              lead={
                <span className="grid size-8 flex-none place-items-center rounded-full bg-muted text-ink">
                  {!diagnostics.data ? (
                    <LoaderCircle aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <Check aria-hidden className="size-4" />
                  )}
                </span>
              }
              label={
                diagnostics.data
                  ? headline
                  : diagnostics.isError
                    ? "Couldn't run health checks"
                    : "Running health checks"
              }
              hint={diagnostics.isError ? "Run auni doctor in your terminal." : undefined}
            />
          ) : null}
          {needs.map((finding, index) => {
            if (finding.heldMove)
              return <HeldMove key={finding.heldMove.id} move={finding.heldMove} />;
            const chats = chatLinks(finding.chats);
            return (
              <Setting
                key={`${finding.check}-${index}`}
                lead={
                  <span className="grid size-8 flex-none place-items-center rounded-full bg-waiting-surface text-waiting">
                    <CircleAlert aria-hidden className="size-4" />
                  </span>
                }
                label={partName(finding.check)}
                tip={sentence(finding.says)}
                hint={checkedAt ?? undefined}
                stacked={chats.length > 1}
              >
                {finding.repair ? (
                  <button
                    type="button"
                    title={finding.repair.does}
                    disabled={fixing !== null}
                    onClick={() => void fix(finding.repair!.id)}
                    className={SETTINGS_PRIMARY_BUTTON}
                  >
                    {fixing === finding.repair.id ? (
                      <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
                    ) : null}
                    Fix it
                  </button>
                ) : chats.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {chats.map(({ href, label }) => (
                      <Link
                        key={href}
                        href={href}
                        className={cn(SETTINGS_PRIMARY_BUTTON, "max-w-full")}
                      >
                        <span className="truncate">{label}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </Setting>
            );
          })}
        </Group>
      </SettingsSection>
      {result ? (
        <div
          role="status"
          className="flex flex-col gap-2 px-1 text-caption leading-[1.5] text-ink-soft"
        >
          <span>{result.says}</span>
          {result.command ? <CopyLine value={result.command} command /> : null}
        </div>
      ) : null}
      {pairAgain ? <PairAgain then="Then try Fix it again." /> : null}

      {findings.length > 0 ? (
        <Disclosure id="setting-every-check" title="Every check" hint={String(findings.length)}>
          <Group>
            {findings.map((finding, index) => (
              <EveryCheck key={`${finding.check}-${index}`} finding={finding} />
            ))}
          </Group>
        </Disclosure>
      ) : null}
    </div>
  );
}

/** A finding as the terminal says it, with what it's about first. */
function EveryCheck({ finding }: { readonly finding: DoctorFindingWire }) {
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-2.5 sm:px-4">
      <span className="mt-0.5 flex-none">
        {finding.status === "ok" ? (
          <Check aria-hidden className="size-4 text-muted-foreground" />
        ) : finding.status === "fix" ? (
          <CircleAlert aria-hidden className="size-4 text-waiting-mark" />
        ) : (
          <span aria-hidden className="block size-4" />
        )}
      </span>
      <span className="min-w-0 flex-1 text-ui">
        <span className="block text-ink">{partName(finding.check)}</span>
        <span className="block text-caption leading-[18px] break-words text-muted-foreground">
          {finding.says}
        </span>
      </span>
    </div>
  );
}

/** A finding's words as a sentence: its first letter up, a full stop at its end. */
function sentence(says: string): string {
  const said = says.charAt(0).toUpperCase() + says.slice(1);
  return /[.!?]$/u.test(said) ? said : `${said}.`;
}

/** The version running, whether a newer one is out, and how to take it. */
function Version() {
  const about = useAbout(true);
  const check = useCheckUpdate();
  const data = about.data;
  const named = (version: string) => (version.startsWith("v") ? version : `v${version}`);
  return (
    <>
      <Setting
        id="setting-version"
        label="Version"
        extra={
          data ? (
            <span className="font-mono text-caption text-muted-foreground">{data.version}</span>
          ) : null
        }
        tip={
          data?.checkout
            ? "Pull main for the latest"
            : data?.update.checked
              ? "Up to date"
              : "Free and open source, with no fees"
        }
        hint={
          !data
            ? undefined
            : data.update.available && data.update.latest
              ? `${named(data.update.latest)} is out`
              : data.checkout
                ? "From source"
                : undefined
        }
      >
        {data?.update.available ? null : (
          <button
            type="button"
            disabled={check.isPending}
            onClick={() => check.mutate()}
            className={SETTINGS_BUTTON}
          >
            {check.isPending ? (
              <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
            ) : null}
            Check for updates
          </button>
        )}
      </Setting>
      {data?.update.available && data.update.latest ? (
        <Setting
          label="Run this in your terminal to update"
          hint={data.update.note ?? undefined}
          stacked
        >
          <CopyLine value="auni update" command />
        </Setting>
      ) : null}
    </>
  );
}

function Help() {
  const links = [
    { label: "Report a problem", href: `${REPO}/issues/new` },
    { label: "How your money stays safe", href: `${REPO}/blob/main/SECURITY.md` },
    { label: "Auni's code", href: REPO },
  ];
  return (
    <SettingsGroup id="setting-help" title="Help">
      <Version />
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between gap-3 px-3.5 py-3 text-ui font-medium text-ink transition-colors duration-150 focus-ring-inset hover:bg-accent/50 sm:px-4"
        >
          {link.label}
          <ArrowUpRight aria-hidden className="size-4 text-muted-foreground" />
        </a>
      ))}
    </SettingsGroup>
  );
}

/** What the owner runs in their terminal to have their AI look into a problem, or back up. */
function Backup() {
  return (
    <SettingsGroup id="setting-backup" title="In your terminal">
      <Setting
        label="Ask your AI what's wrong"
        tip="Reads Auni's logs and code (never your keys) and can draft a bug report"
        stacked
      >
        <CopyLine value="auni triage" command />
      </Setting>
      <Setting label="Back up and restore" tip="Your records, routines, and settings" stacked>
        <div className="flex flex-col gap-2">
          <CopyLine value="auni export" command />
          <CopyLine value="auni import <backup-file>" command />
        </div>
      </Setting>
    </SettingsGroup>
  );
}

function Logs() {
  const [open, setOpen] = useState(false);
  const logs = useLogs(open);
  return (
    <SettingsGroup id="setting-logs" title="Logs">
      <Setting
        label="Recent logs"
        tip={
          logs.data?.path
            ? `The last 200 lines from ${logs.data.path}, with keys and tokens removed`
            : "The last 200 lines, with keys and tokens removed"
        }
        stacked={open}
      >
        {open ? (
          logs.isPending ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin text-faint" />
          ) : logs.data && logs.data.lines.length > 0 ? (
            <div className="flex flex-col gap-2">
              <pre className="max-h-[280px] overflow-auto rounded-control border border-border bg-code p-3 font-mono text-caption leading-[1.55] break-all whitespace-pre-wrap text-ink-soft">
                {logs.data.lines.join("\n")}
              </pre>
              <div>
                <button
                  type="button"
                  onClick={() => void navigator.clipboard.writeText(logs.data!.lines.join("\n"))}
                  className={SETTINGS_BUTTON}
                >
                  Copy logs
                </button>
              </div>
            </div>
          ) : (
            <p className="text-caption text-muted-foreground">Nothing logged yet.</p>
          )
        ) : (
          <button type="button" onClick={() => setOpen(true)} className={SETTINGS_BUTTON}>
            Show
          </button>
        )}
      </Setting>
      {logs.isError ? (
        <div className="px-3.5 py-3 sm:px-4">
          <Refusal>Couldn&apos;t read the logs just now.</Refusal>
        </div>
      ) : null}
    </SettingsGroup>
  );
}

function Paths() {
  const about = useAbout(true);
  const data = about.data;
  if (!data) return null;
  const rows = [
    { label: "Data folder", value: data.dataDir },
    { label: "Settings file", value: data.settingsFile },
    { label: "Runtime", value: `Node ${data.nodeVersion}, ${data.platform} ${data.arch}` },
  ];
  return (
    <SettingsGroup title="File locations">
      {rows.map((row) => (
        <Setting
          key={row.label}
          label={row.label}
          hint={<code className="font-mono text-caption break-all">{row.value}</code>}
        />
      ))}
    </SettingsGroup>
  );
}
