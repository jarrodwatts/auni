"use client";

import type { DoctorFindingWire } from "@auni/shared";
import {
  ArrowUpRight,
  Bug,
  Code,
  LoaderCircle,
  ShieldCheck,
  SquareTerminal,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { Auni } from "@/components/brand/auni";
import { Group, LANDING } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { CopyLine } from "@/components/ui/copy-line";
import { CoreApiError } from "@/lib/core";
import { useAbout, useCheckUpdate, useDiagnostics, useRunRepair } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { HeldMove } from "./held-move";
import { chatLinks, healthOf, partName } from "./health";
import {
  Setting,
  SettingLink,
  SettingsGroup,
  useJumpTarget,
} from "./settings-layout";

const REPO = "https://github.com/jarrodwatts/auni";

/**
 * Health: Auni itself, at rest while everything works, or asking, with the one thing that needs
 * the owner and its fix (several, as a list), and when it last looked; then help, and For
 * developers, a pane of its own.
 */
export function HealthPane() {
  const { openSettings } = useAppDialogs();
  return (
    <>
      <Checks />
      <Help />
      <SettingsGroup label="For developers">
        <SettingLink
          icon={<SquareTerminal strokeWidth={1.75} />}
          label="For developers"
          tip="Networks, every check, logs and the terminal's commands"
          onClick={() => openSettings("developers")}
        />
      </SettingsGroup>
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
  const { ref, lit } = useJumpTarget<HTMLElement>("setting-checks");
  // One thing to fix is said as itself, its fix under it; several, as a list under their count.
  const [one] = needs.length === 1 && !needs[0]!.heldMove ? needs : [];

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
  const title = diagnostics.data
    ? one
      ? firstClause(one.says)
      : headline
    : diagnostics.isError
      ? "Couldn't run the checks"
      : "Checking";

  return (
    <>
      <section
        ref={ref}
        id="setting-checks"
        tabIndex={-1}
        aria-label="Checks"
        data-landing={lit || undefined}
        className={cn(
          "flex flex-col items-center gap-2 rounded-stage pt-2 pb-1 text-center outline-none",
          LANDING,
        )}
      >
        <Auni
          state={
            !diagnostics.data
              ? diagnostics.isError
                ? "oops"
                : "thinking"
              : needs.length > 0
                ? "needs-you"
                : "idle"
          }
          size={56}
        />
        <h2 className="mt-2 text-title text-balance text-ink" aria-live="polite">
          {title}
          {one ? <span className="sr-only">. {sentence(one.says)}</span> : null}
        </h2>
        {one ? (
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Fixes finding={one} fixing={fixing} onFix={(id) => void fix(id)} size="md" />
          </div>
        ) : null}
        {/* When it last looked, which a tap has it look again. */}
        <Button
          variant="ghost"
          size="xs"
          disabled={diagnostics.isFetching}
          onClick={() => void diagnostics.refetch()}
          className={cn("font-normal text-ink-2", one && "mt-1")}
        >
          {diagnostics.isFetching
            ? "Checking"
            : checkedAt
              ? `Checked at ${checkedAt}`
              : "Check again"}
          <span className="sr-only">, check again</span>
        </Button>
      </section>
      {needs.length > 0 && !one ? (
        <Group>
          {needs.map((finding, index) =>
            finding.heldMove ? (
              <HeldMove key={finding.heldMove.id} move={finding.heldMove} />
            ) : (
              <Setting
                key={`${finding.check}-${index}`}
                inline={finding.chats.length <= 1}
                label={firstClause(finding.says)}
                tip={`${partName(finding.check)}: ${sentence(finding.says)}`}
                stacked={finding.chats.length > 1}
              >
                <div className="flex flex-wrap gap-2">
                  <Fixes finding={finding} fixing={fixing} onFix={(id) => void fix(id)} />
                </div>
              </Setting>
            ),
          )}
        </Group>
      ) : null}
      {diagnostics.isError ? <CopyLine value="auni doctor" command /> : null}
      {result || pairAgain ? (
        <div role="status" className="flex flex-col gap-2 px-4 text-caption text-ink">
          {result ? <span>{result.says}</span> : null}
          {result?.command ? <CopyLine value={result.command} command /> : null}
          {pairAgain ? <PairAgain then="Then try Fix it again." /> : null}
        </div>
      ) : null}
    </>
  );
}

/** A finding's fix where one is safe to run from here, else the chat that holds what it's about. */
function Fixes({
  finding,
  fixing,
  onFix,
  size = "sm",
}: {
  readonly finding: DoctorFindingWire;
  readonly fixing: string | null;
  readonly onFix: (id: string) => void;
  readonly size?: "sm" | "md";
}) {
  if (finding.repair) {
    const { id, does } = finding.repair;
    return (
      <Button size={size} title={does} disabled={fixing !== null} onClick={() => onFix(id)}>
        {fixing === id ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
        Fix it
      </Button>
    );
  }
  return chatLinks(finding.chats).map(({ href, label }) => (
    <Button key={href} asChild size={size} className="max-w-full">
      <Link href={href}>
        <span className="truncate">{label}</span>
      </Link>
    </Button>
  ));
}

/** A finding's words up to their first stop, as a row's one line: "1 move needs checking". */
function firstClause(says: string): string {
  const [first = says] = says.split(/(?<=\w)(?:\. |: )/u);
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** A finding's words as a sentence: its first letter up, a full stop at its end. */
function sentence(says: string): string {
  const said = says.charAt(0).toUpperCase() + says.slice(1);
  return /[.!?]$/u.test(said) ? said : `${said}.`;
}

/**
 * The version running, as a row that checks for a newer one when pressed; once one is out,
 * which, and how to take it.
 */
function Version() {
  const about = useAbout(true);
  const check = useCheckUpdate();
  const data = about.data;
  const named = (version: string) => version.replace(/^v/u, "");
  const runtime = data ? ` Node ${data.nodeVersion} on ${data.platform} ${data.arch}.` : "";
  const tip =
    (data?.checkout
      ? "From source: pull main for the latest."
      : data?.update.checked && !data.update.available
        ? "Up to date."
        : "Free and open source, with no fees.") + runtime;
  if (data?.update.available && data.update.latest)
    return (
      <Setting
        id="setting-version"
        lead={<Tag aria-hidden className="size-5 text-ink-2" strokeWidth={1.75} />}
        label={`${named(data.update.latest)} is out`}
        tip={tip}
        hint={data.update.note ?? undefined}
        under={<CopyLine value="auni update" command />}
      >
        <span className="text-body text-ink-2 tabular-nums sm:text-ui">
          {named(data.version)}
        </span>
      </Setting>
    );
  return (
    <SettingLink
      id="setting-version"
      icon={<Tag />}
      label={check.isPending ? "Checking for updates" : "Check for updates"}
      tip={tip}
      disabled={check.isPending}
      onClick={() => check.mutate()}
      end={
        data ? (
          <span className="flex-none text-body text-ink-2 tabular-nums sm:text-ui">
            {named(data.version)}
          </span>
        ) : (
          <span />
        )
      }
    />
  );
}

function Help() {
  const links: readonly { label: string; href: string; icon: ReactNode }[] = [
    { label: "Report a problem", href: `${REPO}/issues/new`, icon: <Bug /> },
    { label: "How your money stays safe", href: `${REPO}/blob/main/SECURITY.md`, icon: <ShieldCheck /> },
    { label: "Auni's code", href: REPO, icon: <Code /> },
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
          className="flex min-h-13 items-center gap-3 px-4 py-3 text-body font-medium text-ink transition-colors duration-150 focus-ring-inset hover:bg-hover sm:text-ui"
        >
          <span className="grid size-6 flex-none place-items-center text-ink-2 [&>svg]:size-5 [&>svg]:stroke-[1.75]">
            {link.icon}
          </span>
          <span className="min-w-0 flex-1 truncate">{link.label}</span>
          <ArrowUpRight aria-hidden className="size-4 flex-none text-ink-3" />
        </a>
      ))}
    </SettingsGroup>
  );
}
