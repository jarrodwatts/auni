"use client";

import { AUNI_REPO_URL, type DoctorFindingWire } from "@auni/shared";
import {
  Bug,
  ChevronRight,
  CircleArrowUp,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  SquareTerminal,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { Auni } from "@/components/brand/auni";
import { healthMood } from "@/components/brand/direction";
import { Group, LANDING } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { CopyLine } from "@/components/ui/copy-line";
import { CoreApiError } from "@/lib/core";
import { useAbout, useCheckUpdate, useDiagnostics, useRunRepair } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { HeldMove } from "./held-move";
import { chatLinks, firstClause, healthOf, partName, sentence } from "./health";
import { OutLink, Setting, SettingLink, SettingsGroup, useJumpTarget } from "./settings-layout";

/**
 * Health: Auni itself, at rest while everything works, or asking, with the one thing that needs
 * the owner named as the owner knows it and its fix (several, as a list); then one group of what
 * else lives here: updates, reporting a problem, how money stays safe, and For developers, a
 * pane of its own, where every check is. The checks run each time Health opens.
 */
export function HealthPane() {
  return (
    <>
      <Checks />
      <Help />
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
  // What waits in a chat (a move to check) is not Auni's own trouble: it is a row, as Needs you
  // draws it, its chat named and Review at its end, never Auni asking over the whole pane. Auni
  // leads only for what is Auni's (a check that failed, a fix to run) or all being well.
  const inChat = one !== undefined && one.chats.length > 0 && !one.repair;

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

  // Auni shows how the checks stand, by the director's rule: thinking while they run, sorry if
  // they couldn't, waiting on the owner while one needs them, glad (once) when all pass.
  const mood = healthMood({
    read: diagnostics.data !== undefined,
    failed: diagnostics.isError,
    needs: needs.length,
  });

  // What needs the owner leads ("1 move to check"); a move held in one chat is named under it as
  // the owner knows it, that chat's own title, and Review takes them there.
  const chat = one?.chats.length === 1 ? one.chats[0]!.title : null;
  const title = diagnostics.data
    ? one
      ? firstClause(one.says)
      : headline
    : diagnostics.isError
      ? "Couldn't run the checks"
      : "Checking";

  // A move held in one chat is a row, as Needs you draws one: Auni waiting on the owner, the
  // chat's title with what it holds under it, the whole row the way there. Held in several, each
  // chat is named on a button under it.
  if (inChat) {
    const tip = `${partName(one.check)}: ${sentence(one.says)}`;
    const [only] = one.chats.length === 1 ? chatLinks(one.chats) : [];
    const words = (
      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium text-pretty text-ink sm:text-ui">
          {chat ?? firstClause(one.says)}
        </span>
        {/* What the owner does there; how many it holds is the list's row and the tip. */}
        {chat ? (
          <span className="block text-caption text-ink-2">
            <span className="sr-only">. </span>
            Needs your review
          </span>
        ) : null}
        <span className="sr-only">. {tip}</span>
      </span>
    );
    return (
      <Group
        ref={ref as React.Ref<HTMLDivElement>}
        id="setting-checks"
        tabIndex={-1}
        aria-label="Checks"
        lit={lit}
        className="outline-none"
      >
        {only ? (
          <Link
            href={only.href}
            className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
          >
            <span className="grid w-8 flex-none place-items-center">
              <Auni mood={mood} size={32} />
            </span>
            {words}
            <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
          </Link>
        ) : (
          // One child: the group's hairline divides rows, never a row from its own buttons.
          <div className="flex flex-col gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="grid w-8 flex-none place-items-center">
                <Auni mood={mood} size={32} />
              </span>
              {words}
            </div>
            <div className="flex flex-wrap gap-2 ps-11">
              <Fixes finding={one} fixing={fixing} onFix={(id) => void fix(id)} />
            </div>
          </div>
        )}
      </Group>
    );
  }

  return (
    <>
      <section
        ref={ref}
        id="setting-checks"
        tabIndex={-1}
        aria-label="Checks"
        data-landing={lit || undefined}
        className={cn(
          "flex flex-col items-center rounded-stage pt-2 pb-2 text-center outline-none",
          LANDING,
        )}
      >
        <Auni mood={mood} size={48} />
        {/* Auni stands on its box's floor, so the gap to the title is all margin. */}
        <h2 className="mt-4 max-w-full text-title text-balance text-ink" aria-live="polite">
          {title}
          {one ? <span className="sr-only">. {sentence(one.says)}</span> : null}
        </h2>
        {chat ? (
          <p className="max-w-full truncate text-body text-ink-2 sm:text-ui">
            <span className="sr-only">In </span>
            {chat}
          </p>
        ) : null}
        {one ? (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Fixes finding={one} fixing={fixing} onFix={(id) => void fix(id)} size="md" />
          </div>
        ) : null}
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

/**
 * Updates, as one row that checks when pressed, the version running at its end as any row's
 * value (no chevron: it checks in place). A check that finds nothing newer says "Up to date";
 * one that finds a release names it, with how to take it.
 */
function Version() {
  const about = useAbout(true);
  const check = useCheckUpdate();
  const data = about.data;
  const named = (version: string) => version.replace(/^v/u, "");
  const runtime = data
    ? `Auni ${named(data.version)}, on Node ${data.nodeVersion}, ${data.platform} ${data.arch}.`
    : undefined;
  const tip = data?.checkout ? `${runtime} From source: pull main for the latest.` : runtime;
  if (data?.update.available && data.update.latest)
    return (
      <Setting
        id="setting-version"
        lead={<CircleArrowUp aria-hidden className="size-5 text-ink-2" strokeWidth={1.75} />}
        label={`${named(data.update.latest)} is out`}
        tip={tip}
        hint={data.update.note ?? undefined}
        under={<CopyLine value="auni update" command />}
      />
    );
  const current = check.isSuccess && data?.update.checked;
  return (
    <SettingLink
      id="setting-version"
      icon={<RefreshCw className={cn(check.isPending && "animate-spin")} />}
      label={
        check.isPending ? "Checking for updates" : current ? "Up to date" : "Check for updates"
      }
      tip={tip}
      disabled={check.isPending}
      onClick={() => check.mutate()}
      // A check in place, not a way on: no chevron.
      end={
        data ? (
          <span className="flex-none text-body text-ink-2 tabular-nums sm:text-ui">
            <span className="sr-only">Version </span>
            {named(data.version)}
          </span>
        ) : (
          false
        )
      }
    />
  );
}

/**
 * Everything else Health holds, in one group: updates, help, and For developers. Report a problem
 * is the report sheet an app's opens, here about Auni itself, as a pane; only what leaves Auni
 * (Security, on GitHub) wears the out-arrow.
 */
function Help() {
  const { openSettings } = useAppDialogs();
  return (
    <SettingsGroup id="setting-help" label="Help">
      <Version />
      <SettingLink
        icon={<Bug strokeWidth={1.75} />}
        label="Report a problem"
        tip="Drafts an issue on GitHub with Auni's version, for you to post"
        onClick={() => openSettings("report")}
      />
      <OutLink
        icon={<ShieldCheck />}
        label="Security"
        href={`${AUNI_REPO_URL}/blob/main/SECURITY.md`}
      />
      <SettingLink
        icon={<SquareTerminal strokeWidth={1.75} />}
        label="For developers"
        tip="Networks, every check, logs, Auni's code and the terminal's commands"
        onClick={() => openSettings("developers")}
      />
    </SettingsGroup>
  );
}
