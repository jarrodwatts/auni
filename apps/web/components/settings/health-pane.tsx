"use client";

import { AUNI_REPO_URL, type DoctorFindingWire } from "@auni/shared";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { mustPairAgain, PairAgain } from "@/components/auth/pair-again";
import { Auni } from "@/components/brand/auni";
import { GLAD_MS, healthMood } from "@/components/brand/direction";
import { Group, LANDING, ROW_MARKED } from "@/components/page/page";
import { hasMarks, PlaceMarks } from "@/components/places/place-marks";
import { usePlaces } from "@/components/places/use-places";
import { Button, buttonVariants } from "@/components/ui/button";
import { CopyLine } from "@/components/ui/copy-line";
import { CoreApiError } from "@/lib/core";
import { useAbout, useCheckUpdate, useDiagnostics, useRunRepair } from "@/lib/data/system";
import { cn } from "@/lib/utils";

import { HeldMove } from "./held-move";
import { chatLinks, firstClause, healthOf, partName, sentence } from "./health";
import {
  OutLink,
  RowValue,
  Setting,
  SettingLink,
  SettingsGroup,
  useJumpTarget,
} from "./settings-layout";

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
  const { chats } = usePlaces();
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
  // they couldn't, waiting on the owner while one needs them, glad (the hop, once) when all pass,
  // then content.
  const settled = useHeld(diagnostics.data !== undefined && needs.length === 0, GLAD_MS);
  const mood = healthMood({
    read: diagnostics.data !== undefined,
    failed: diagnostics.isError,
    needs: needs.length,
    settled,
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

  // A move held in one chat is a row, as Needs you draws it: its card's logos in the marks'
  // column (Auni, waiting, is the summary's face, Settings' Health row and the Needs you tab, and
  // leads here only for a chat whose card has none: 2026-12-03 council), the chat's title (whole,
  // on a second line where a phone needs one), and at its end what the owner does there,
  // "Review", the white pill a row's action is (Paste, Send again), so it reads as a check that
  // needs them, never a stray link to a chat; the whole row the way there. Held in several, each
  // chat is named on a button under it.
  if (inChat) {
    const tip = `${partName(one.check)}: ${sentence(one.says)}`;
    const [only] = one.chats.length === 1 ? chatLinks(one.chats) : [];
    const words = (
      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium text-balance text-ink sm:text-ui">
          {chat ?? firstClause(one.says)}
        </span>
        <span className="sr-only">. {tip}</span>
      </span>
    );
    const place = chats.find(({ thread }) => thread.id === one.chats[0]?.id);
    const mark = (
      <span className="grid size-6 flex-none place-items-center">
        {place && one.chats.length === 1 && hasMarks(place) ? (
          <PlaceMarks place={place} size={24} />
        ) : (
          <Auni mood={mood} size={24} />
        )}
      </span>
    );
    return (
      <Group
        ref={ref as React.Ref<HTMLDivElement>}
        id="setting-checks"
        tabIndex={-1}
        aria-label="Checks"
        inset
        lit={lit}
        className="outline-none"
      >
        {only ? (
          <Link
            href={only.href}
            className={cn(
              "flex min-h-13 items-center gap-3 px-4 py-3.5 transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover",
              ROW_MARKED,
            )}
          >
            {mark}
            {words}
            <span
              className={cn(
                buttonVariants({ variant: "secondary", size: "xs" }),
                "flex-none bg-well sm:text-ui",
              )}
            >
              {only.label}
            </span>
          </Link>
        ) : (
          // One child: the group's hairline divides rows, never a row from its own buttons.
          <div className={cn("flex flex-col gap-3 px-4 py-3.5", ROW_MARKED)}>
            <div className="flex items-center gap-3">
              {mark}
              {words}
            </div>
            <div className="flex flex-wrap gap-2 ps-9">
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
        <Group inset>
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
 * Updates, as one row that checks when pressed (no chevron: it checks in place), with how it
 * stands at its end as every row in its group has: the version running, until a check finds
 * nothing newer ("Up to date"); one that finds a release names it, with how to take it. Its
 * build and Node's version are one hover away.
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
        label={`${named(data.update.latest)} is out`}
        tip={tip}
        hint={data.update.note ?? undefined}
        under={<CopyLine value="auni update" command />}
      />
    );
  const current = check.isSuccess && data?.update.checked;
  const stands = check.isPending
    ? null
    : current
      ? "Up to date"
      : data
        ? named(data.version)
        : null;
  return (
    <SettingLink
      id="setting-version"
      label={check.isPending ? "Checking for updates" : "Check for updates"}
      tip={tip}
      disabled={check.isPending}
      onClick={() => check.mutate()}
      // A check in place, not a way on: its value, and no chevron.
      end={
        <RowValue>
          {stands === null ? null : (
            <>
              {current ? null : <span className="sr-only">Version </span>}
              {stands}
            </>
          )}
        </RowValue>
      }
    />
  );
}

/** Whether `on` has held for `ms`: false again the moment it doesn't. */
function useHeld(on: boolean, ms: number): boolean {
  const [held, setHeld] = useState(false);
  if (!on && held) setHeld(false);
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on && held;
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
        label="Report a problem"
        tip="Drafts an issue on GitHub with Auni's version, for you to post"
        onClick={() => openSettings("report")}
      />
      <OutLink label="Security" href={`${AUNI_REPO_URL}/blob/main/SECURITY.md`} />
      <SettingLink
        label="For developers"
        tip="Networks, every check, logs, Auni's code and the terminal's commands"
        onClick={() => openSettings("developers")}
      />
    </SettingsGroup>
  );
}
