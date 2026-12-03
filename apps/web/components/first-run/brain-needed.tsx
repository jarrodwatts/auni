"use client";

import type { BrainsWire } from "@auni/shared";
import { useEffect, useEffectEvent, useRef } from "react";

import { BrainMark } from "@/components/brains/brain-mark";
import { BrainRow } from "@/components/brains/brain-row";
import type { Report } from "@/components/brand/direction";
import { useAuni, useAuniReport } from "@/components/brand/director";
import { useMe } from "@/components/personalization/use-me";
import { useBrains, useBrainsSeen } from "@/lib/data/brains";

import { nothingThinks, readyBrain } from "./first-run";
import styles from "./first-run.module.css";
import { AuniWith } from "./stage";
import { whereAuniRuns } from "./where";

/** How long "Now I can think" shows before the take goes again. */
const CARRY_ON_MS = 1_400;

/** Auni's size here: a notice in the chat, as a failure's is. */
const NOTICE_AUNI = 48;

/**
 * An answer that only says no AI could think yet (core's `noBrain`), drawn as Auni asking for
 * one: Auni, the ask, and the owner's AIs, each made ready from here (install it, or its own
 * sign-in). The newest such answer tells the chat's director, so Auni waits on the owner, works
 * while an AI is made ready, and is glad (the hop, once) the moment one can think, joined to its
 * mark; then the message goes again in its own place, so the take carries on as if nothing had
 * been in the way. An older one is history: its words, and Auni still.
 *
 *   +--------------------------------------------+
 *   | (o)  Lend me your AI?                       |      (o) • • • [C]  Now I can think
 *   |      [C] Claude Code           ( Sign in )  |                     with Claude Code
 *   +--------------------------------------------+
 */
export function BrainNeeded({
  latest,
  onReady,
}: {
  /** Only the newest such answer asks; an older one is history. */
  readonly latest: boolean;
  readonly onReady: () => void;
}) {
  const rows = useBrains().data?.rows ?? [];
  const machine = whereAuniRuns(useMe().reach);
  const ready = readyBrain(rows);
  const carried = useRef(false);
  const carryOn = useEffectEvent(() => {
    carried.current = true;
    onReady();
  });
  const thinking = ready !== null;
  useEffect(() => {
    if (!latest || !thinking || carried.current) return undefined;
    const carry = setTimeout(carryOn, CARRY_ON_MS);
    return () => clearTimeout(carry);
  }, [latest, thinking]);
  useAuniReport(latest ? { kind: "ai", phase: phaseOf(rows, thinking) } : null);
  const live = useAuni();

  return (
    <section
      className={styles.brain}
      data-ready={ready ? "" : undefined}
      data-take-lands
      aria-live="polite"
    >
      <AuniWith
        size={NOTICE_AUNI}
        direction={latest ? live : { mood: "idle" }}
        still={!latest}
        beside={ready ? <BrainMark id={ready.id} size={NOTICE_AUNI} /> : null}
        className="flex-none"
      />
      <div className={styles.brainWords}>
        <h2 className="text-title text-balance text-ink">
          {ready ? `Now I can think with ${ready.name}` : "Lend me your AI?"}
        </h2>
        {ready ? null : (
          <ul className="mt-2 flex flex-col">
            {rows.map((item) => (
              <BrainRow key={item.row.id} item={item} machine={machine} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

type AiPhase = Extract<Report, { kind: "ai" }>["phase"];

/**
 * Where the owner's AIs stand, for Auni: one can think; Auni is making one ready (installing,
 * starting or checking a sign-in); one's code or page is the owner's to use; or none yet.
 */
function phaseOf(rows: BrainsWire["rows"], thinking: boolean): AiPhase {
  if (thinking) return "ready";
  const tasks = rows.map(({ task }) => task);
  if (tasks.some((task) => task?.kind === "signing-in" && task.view !== null)) return "yours";
  if (tasks.some((task) => task && task.kind !== "failed")) return "working";
  return "needed";
}

/**
 * Whether a message sent now can only be answered by Auni asking for an AI, as far as the brains
 * were last read: then the answer to come is drawn as that ask from the send, rather than steps
 * that can't happen.
 */
export function useNoBrainYet(): boolean {
  return nothingThinks(useBrainsSeen());
}
